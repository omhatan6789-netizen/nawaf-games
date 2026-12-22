import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  TEXT,
  advance,
  applyFastTimeout,
  cardDisplay,
  createGame,
  drawCards,
  isPlayable,
  startGame,
  topCard,
} from './unoEngine.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

function loadEnvFallback() {
  for (const envPath of [path.join(__dirname, '.env'), path.join(__dirname, '..', '.env')]) {
    if (!fs.existsSync(envPath)) continue;
    const lines = fs.readFileSync(envPath, 'utf8').split(/\r?\n/);
    for (const raw of lines) {
      const line = raw.trim();
      if (!line || line.startsWith('#')) continue;
      const eq = line.indexOf('=');
      if (eq === -1) continue;
      const key = line.slice(0, eq).trim();
      let val = line.slice(eq + 1).trim();
      if ((val.startsWith('"') && val.endsWith('"')) || (val.startsWith("'") && val.endsWith("'"))) {
        val = val.slice(1, -1);
      }
      if (key && !(key in process.env)) {
        process.env[key] = val;
      }
    }
  }
}

loadEnvFallback();

const BOT_TOKEN = (process.env.BOT_TOKEN || '').trim();
if (!BOT_TOKEN) {
  console.error('Set BOT_TOKEN in environment or .env / ../.env before running bot.js');
  process.exit(1);
}

const API = `https://api.telegram.org/bot${BOT_TOKEN}`;
let stickerPackInfo = { link: '', ids: {} };
const stickerFile = path.join(__dirname, 'stickerIds.json');
if (fs.existsSync(stickerFile)) {
  stickerPackInfo = JSON.parse(fs.readFileSync(stickerFile, 'utf8'));
}

const gamesByChat = new Map();
const playerActiveChat = new Map();
const notifySubscribers = new Map();
const turnTimers = new Map();

const FAST_TURN_SECONDS = Math.max(10, Number(process.env.FAST_TURN_SECONDS) || 60);
const FAST_TIME_REDUCTION = Math.max(5, Number(process.env.FAST_TIME_REDUCTION) || 20);
const MIN_FAST_SECONDS = Math.max(5, Number(process.env.MIN_FAST_SECONDS) || 10);

function clearTurnTimer(chatId) {
  const existing = turnTimers.get(chatId);
  if (existing) {
    clearTimeout(existing);
    turnTimers.delete(chatId);
  }
}

function scheduleTurnTimer(game) {
  clearTurnTimer(game.chatId);
  if (game.mode !== 'fast' || (game.phase !== 'playing' && game.phase !== 'choose_color')) return;
  const targetId =
    game.phase === 'choose_color' ? game.pendingWildPlayerId : game.players[game.currentIndex]?.id;
  const target = game.players.find((p) => p.id === targetId);
  if (!target) return;
  const waitSec = Math.max(MIN_FAST_SECONDS, target.waitingTime ?? FAST_TURN_SECONDS);
  const timer = setTimeout(async () => {
    turnTimers.delete(game.chatId);
    const live = gamesByChat.get(game.chatId);
    if (!live || live !== game) return;
    const { message, ended } = applyFastTimeout(live, FAST_TIME_REDUCTION, MIN_FAST_SECONDS);
    if (message) {
      await callApi('sendMessage', {
        chat_id: live.chatId,
        text: message,
        ...(ended ? {} : { reply_markup: inlinePlayMarkup(live) }),
      });
    }
    if (ended) {
      clearTurnTimer(live.chatId);
      gamesByChat.delete(live.chatId);
    } else {
      scheduleTurnTimer(live);
    }
  }, waitSec * 1000);
  turnTimers.set(game.chatId, timer);
}

const COLOR_SHORT = { red: 'r', yellow: 'y', blue: 'b', green: 'g' };
const VALUE_FILE = { draw2: 'draw', reverse: 'reverse', skip: 'skip', wild: 'colorchooser', wild_draw4: 'draw_four' };

async function callApi(method, payload) {
  const res = await fetch(`${API}/${method}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
  return res.json();
}

function formatPlayer(p) {
  if (!p) return '-';
  return p.username ? `${p.name} (@${p.username})` : p.name;
}

function stickerIdFor(card, muted = false) {
  const id =
    card.color === 'wild'
      ? `${muted ? 'gray_' : ''}${VALUE_FILE[card.value]}`
      : `${muted ? 'gray_' : ''}${COLOR_SHORT[card.color]}_${VALUE_FILE[card.value] || card.value}`;
  return stickerPackInfo.ids[id] || null;
}

function lobbyMarkup(lang) {
  return {
    inline_keyboard: [
      [
        { text: '🇬🇧 English', callback_data: 'uno_lang:en' },
        { text: '🇸🇦 العربية', callback_data: 'uno_lang:ar' },
      ],
      [{ text: lang === 'ar' ? '🚀 بدء اللعبة (/start)' : '🚀 Start Game (/start)', callback_data: 'uno_start' }],
    ],
  };
}

function colorMarkup() {
  return {
    inline_keyboard: [
      [
        { text: '❤️ Red', callback_data: 'uno_color:red' },
        { text: '💛 Yellow', callback_data: 'uno_color:yellow' },
        { text: '💙 Blue', callback_data: 'uno_color:blue' },
        { text: '💚 Green', callback_data: 'uno_color:green' },
      ],
    ],
  };
}

function inlinePlayMarkup(game) {
  const t = TEXT[game.lang];
  return {
    inline_keyboard: [[{ text: t.turnBtn, switch_inline_query_current_chat: '' }]],
  };
}

async function sendTurnPrompt(game) {
  const cur = game.players[game.currentIndex];
  if (!cur) return;
  const t = TEXT[game.lang];
  const timerHint =
    game.mode === 'fast'
      ? ` (⏱️ ${Math.max(MIN_FAST_SECONDS, cur.waitingTime ?? FAST_TURN_SECONDS)}s)`
      : '';
  await callApi('sendMessage', {
    chat_id: game.chatId,
    text: `${t.nextPlayer(formatPlayer(cur))}${timerHint}`,
    reply_markup: inlinePlayMarkup(game),
  });
  scheduleTurnTimer(game);
}

async function handleCommand(msg) {
  const chatId = msg.chat.id;
  const user = msg.from;
  const raw = (msg.text || '').trim();
  const [cmdRaw, argRaw] = raw.split(/\s+/);
  const cmd = cmdRaw.split('@')[0].toLowerCase();
  const arg = (argRaw || '').toLowerCase();
  const game = gamesByChat.get(chatId);
  const lang = game?.lang || 'en';
  const t = TEXT[lang];

  if (cmd === '/help') {
    await callApi('sendMessage', { chat_id: chatId, text: t.help });
    return;
  }

  if (cmd === '/stickers') {
    const link = stickerPackInfo.link || 'Run: npm run setup-stickers';
    await callApi('sendMessage', { chat_id: chatId, text: `🎨 ${link}` });
    return;
  }

  if (cmd === '/notify_me') {
    if (!notifySubscribers.has(chatId)) notifySubscribers.set(chatId, new Set());
    notifySubscribers.get(chatId).add(user.id);
    await callApi('sendMessage', {
      chat_id: chatId,
      text: lang === 'ar' ? '🔔 سيتم تنبيهك عند فتح قيم جديد!' : '🔔 You will be notified when a new game starts!',
    });
    return;
  }

  if (cmd === '/new') {
    const g = createGame(chatId, { id: user.id, name: user.first_name, username: user.username || null }, lang, 'classic');
    g.actionSeq = 1;
    gamesByChat.set(chatId, g);
    playerActiveChat.set(user.id, chatId);
    await callApi('sendMessage', {
      chat_id: chatId,
      text: t.newGame(),
      reply_markup: lobbyMarkup(g.lang),
    });
    return;
  }

  if (!game) return;

  if (cmd === '/lang') {
    if (game.phase !== 'lobby') return;
    if (arg === 'ar' || arg === 'en') game.lang = arg;
    else game.lang = game.lang === 'ar' ? 'en' : 'ar';
    await callApi('sendMessage', {
      chat_id: chatId,
      text: game.lang === 'ar' ? '🇸🇦 تم اختيار العربية' : '🇬🇧 English selected',
      reply_markup: lobbyMarkup(game.lang),
    });
    return;
  }

  if ((cmd === '/mode' || cmd === '/modes') && game.phase === 'lobby') {
    const modes = ['classic', 'fast', 'wild', 'text'];
    game.mode = modes.includes(arg) ? arg : modes[(modes.indexOf(game.mode) + 1) % modes.length];
    await callApi('sendMessage', { chat_id: chatId, text: t.modes[game.mode] });
    return;
  }

  if (cmd === '/open') {
    game.lobbyOpen = true;
    await callApi('sendMessage', { chat_id: chatId, text: t.opened });
    return;
  }

  if (cmd === '/close') {
    game.lobbyOpen = false;
    await callApi('sendMessage', { chat_id: chatId, text: t.closed });
    return;
  }

  if (cmd === '/join' && game.phase === 'lobby') {
    if (!game.lobbyOpen) {
      await callApi('sendMessage', { chat_id: chatId, text: t.closed });
      return;
    }
    if (game.players.some((p) => p.id === user.id)) return;
    game.players.push({ id: user.id, name: user.first_name, username: user.username || null, hand: [] });
    playerActiveChat.set(user.id, chatId);
    await callApi('sendMessage', { chat_id: chatId, text: t.joined(formatPlayer(user.username ? { name: user.first_name, username: user.username } : { name: user.first_name }), game.players.length) });
    return;
  }

  if (cmd === '/leave') {
    game.players = game.players.filter((p) => p.id !== user.id);
    if (playerActiveChat.get(user.id) === chatId) playerActiveChat.delete(user.id);
    await callApi('sendMessage', { chat_id: chatId, text: t.left(user.first_name) });
    if (game.players.length < 2 && game.phase === 'playing') {
      clearTurnTimer(chatId);
      gamesByChat.delete(chatId);
      await callApi('sendMessage', { chat_id: chatId, text: t.killed });
    }
    return;
  }

  if (cmd === '/start' && game.phase === 'lobby') {
    if (game.players.length < 2) {
      await callApi('sendMessage', { chat_id: chatId, text: t.needTwo });
      return;
    }
    const starter = startGame(game, FAST_TURN_SECONDS);
    const sid = stickerIdFor(starter, false);
    if (sid) await callApi('sendSticker', { chat_id: chatId, sticker: sid });
    const first = game.players[game.currentIndex];
    const timerHint = game.mode === 'fast' ? `\n⏱️ ${FAST_TURN_SECONDS}s` : '';
    await callApi('sendMessage', {
      chat_id: chatId,
      text: `${t.started(formatPlayer(first))}${timerHint}`,
      reply_markup: inlinePlayMarkup(game),
    });
    scheduleTurnTimer(game);
    return;
  }

  if (cmd === '/skip' && game.phase === 'playing') {
    const skipped = game.players[game.currentIndex];
    advance(game, 1);
    game.lastDrawnCardId = null;
    await callApi('sendMessage', {
      chat_id: chatId,
      text: t.skipped(formatPlayer(skipped), formatPlayer(game.players[game.currentIndex])),
      reply_markup: inlinePlayMarkup(game),
    });
    scheduleTurnTimer(game);
    return;
  }

  if (cmd === '/kill') {
    clearTurnTimer(chatId);
    gamesByChat.delete(chatId);
    await callApi('sendMessage', { chat_id: chatId, text: t.killed });
  }
}

async function handleCallback(cq) {
  const chatId = cq.message?.chat?.id;
  const user = cq.from;
  const data = cq.data || '';
  const game = gamesByChat.get(chatId);
  if (!game) return;
  const t = TEXT[game.lang];

  if (data.startsWith('uno_lang:') && game.phase === 'lobby') {
    game.lang = data.endsWith('en') ? 'en' : 'ar';
    await callApi('answerCallbackQuery', { callback_query_id: cq.id });
    await callApi('editMessageText', {
      chat_id: chatId,
      message_id: cq.message.message_id,
      text: TEXT[game.lang].newGame(),
      reply_markup: lobbyMarkup(game.lang),
    });
    return;
  }

  if (data === 'uno_start' && game.phase === 'lobby') {
    await callApi('answerCallbackQuery', { callback_query_id: cq.id });
    if (game.players.length < 2) {
      await callApi('sendMessage', { chat_id: chatId, text: t.needTwo });
      return;
    }
    const starter = startGame(game, FAST_TURN_SECONDS);
    const sid = stickerIdFor(starter, false);
    if (sid) await callApi('sendSticker', { chat_id: chatId, sticker: sid });
    const first = game.players[game.currentIndex];
    const timerHint = game.mode === 'fast' ? `\n⏱️ ${FAST_TURN_SECONDS}s` : '';
    await callApi('sendMessage', {
      chat_id: chatId,
      text: `${t.started(formatPlayer(first))}${timerHint}`,
      reply_markup: inlinePlayMarkup(game),
    });
    scheduleTurnTimer(game);
    return;
  }

  if (data.startsWith('uno_color:') && game.phase === 'choose_color' && game.pendingWildPlayerId === user.id) {
    const color = data.split(':')[1];
    game.activeColor = color;
    game.phase = 'playing';
    game.pendingWildPlayerId = null;
    advance(game, 1);
    await callApi('answerCallbackQuery', { callback_query_id: cq.id });
    await callApi('sendMessage', { chat_id: chatId, text: t.colorChosen(user.first_name, color) });
    await sendTurnPrompt(game);
  }
}

async function handleInlineQuery(iq) {
  const userId = iq.from.id;
  const chatId = playerActiveChat.get(userId);
  const game = chatId ? gamesByChat.get(chatId) : null;
  if (!game || game.phase !== 'playing') {
    await callApi('answerInlineQuery', { inline_query_id: iq.id, results: [], cache_time: 1 });
    return;
  }
  const player = game.players.find((p) => p.id === userId);
  if (!player) return;

  const isMyTurn = game.players[game.currentIndex]?.id === userId;
  const results = [];
  const seq = game.actionSeq || 1;

  if (game.phase === 'choose_color' && game.pendingWildPlayerId === userId) {
    for (const c of ['red', 'yellow', 'blue', 'green']) {
      results.push({
        type: 'article',
        id: `clr_${c}:${seq}`,
        title: c === 'red' ? '❤️ Red' : c === 'yellow' ? '💛 Yellow' : c === 'blue' ? '💙 Blue' : '💚 Green',
        input_message_content: { message_text: `uno:color:${c}` },
      });
    }
    await callApi('answerInlineQuery', {
      inline_query_id: iq.id,
      results,
      cache_time: 0,
      is_personal: true,
    });
    return;
  }

  if (isMyTurn) {
    // 1) Draw (option_draw2 icon) or Pass (option_pass2 icon)
    if (game.lastDrawnCardId) {
      const passSid = stickerPackInfo.ids['option_pass2'];
      results.push(
        passSid
          ? { type: 'sticker', id: `act_pass:${seq}`, sticker_file_id: passSid }
          : { type: 'article', id: `act_pass:${seq}`, title: 'Pass', input_message_content: { message_text: 'uno:pass' } }
      );
    } else {
      const drawSid = stickerPackInfo.ids['option_draw2'];
      results.push(
        drawSid
          ? { type: 'sticker', id: `act_draw:${seq}`, sticker_file_id: drawSid }
          : { type: 'article', id: `act_draw:${seq}`, title: `Drawing ${game.drawCounter || 1}`, input_message_content: { message_text: 'uno:draw' } }
      );
    }

    // 2) Call Bluff (option_bluff) when +4 played
    if (game.pendingBluff) {
      const bluffSid = stickerPackInfo.ids['option_bluff'];
      results.push(
        bluffSid
          ? { type: 'sticker', id: `act_bluff:${seq}`, sticker_file_id: bluffSid }
          : { type: 'article', id: `act_bluff:${seq}`, title: "I'm calling your bluff!", input_message_content: { message_text: 'uno:bluff' } }
      );
    }
  }

  // 3) Sorted hand cards: classic/*.png (bright) & classic_lowsat/*.png (muted)
  const sortedHand = [...player.hand].sort(
    (a, b) => Number(isMyTurn && isPlayable(game, b, userId)) - Number(isMyTurn && isPlayable(game, a, userId))
  );
  for (const card of sortedHand) {
    const playable = isMyTurn && isPlayable(game, card, userId);
    const sid = stickerIdFor(card, !playable);
    if (sid) {
      results.push({
        type: 'sticker',
        id: `${playable ? 'p' : 'n'}_${card.id}:${seq}`,
        sticker_file_id: sid,
        // In text mode send the card name; in sticker mode send the actual sticker (handled via chosen_inline_result)
        ...(playable && game.mode === 'text'
          ? { input_message_content: { message_text: `uno:play:${card.id}` } }
          : !playable
            ? {
                input_message_content: {
                  message_text:
                    game.lang === 'ar'
                      ? `اللاعب الحالي: ${formatPlayer(game.players[game.currentIndex])}\nآخر ورقة: ${topCard(game) ? cardDisplay(topCard(game), 'ar') : '-'}`
                      : `Current player: ${formatPlayer(game.players[game.currentIndex])}\nLast card: ${topCard(game) ? cardDisplay(topCard(game), 'en') : '-'}`,
                },
              }
            : {}),
      });
    } else {
      results.push({
        type: 'article',
        id: `${playable ? 'p' : 'n'}_${card.id}:${seq}`,
        title: `${playable ? '✅' : '🔒'} ${cardDisplay(card, game.lang)}`,
        input_message_content: { message_text: playable ? `uno:play:${card.id}` : 'uno:noop' },
      });
    }
  }

  // 4) Game Info (?) at the end (option_info)
  const infoSid = stickerPackInfo.ids['option_info'];
  results.push(
    infoSid
      ? { type: 'sticker', id: `act_info:${seq}`, sticker_file_id: infoSid }
      : { type: 'article', id: `act_info:${seq}`, title: 'Game info', input_message_content: { message_text: 'uno:info' } }
  );

  await callApi('answerInlineQuery', {
    inline_query_id: iq.id,
    results: results.slice(0, 48),
    cache_time: 0,
    is_personal: true,
  });
}

async function executeAction(game, user, text, fromSticker = false) {
  const chatId = game.chatId;
  const t = TEXT[game.lang];

  if (text === 'uno:info') {
    const top = topCard(game);
    const list = game.players.map((p) => `${formatPlayer(p)} (${p.hand.length})`).join(' -> ');
    const curName = formatPlayer(game.players[game.currentIndex]);
    const summary =
      game.lang === 'ar'
        ? `اللاعب الحالي: ${curName}\nآخر ورقة: ${top ? cardDisplay(top, 'ar') : '-'}\nاللاعبون: ${list}`
        : `Current player: ${curName}\nLast card: ${top ? cardDisplay(top, 'en') : '-'}\nPlayers: ${list}`;
    await callApi('sendMessage', {
      chat_id: chatId,
      text: summary,
      reply_markup: inlinePlayMarkup(game),
    });
    return;
  }

  if (text.startsWith('uno:color:') && game.phase === 'choose_color' && game.pendingWildPlayerId === user.id) {
    const color = text.slice('uno:color:'.length);
    if (!['red', 'yellow', 'blue', 'green'].includes(color)) return;
    game.activeColor = color;
    game.phase = 'playing';
    game.pendingWildPlayerId = null;
    game.actionSeq = (game.actionSeq || 1) + 1;
    advance(game, 1);
    await callApi('sendMessage', { chat_id: chatId, text: t.colorChosen(user.first_name, color) });
    await sendTurnPrompt(game);
    return;
  }

  if (game.phase !== 'playing') return;
  const cur = game.players[game.currentIndex];
  if (!cur || cur.id !== user.id) return;

  if (text === 'uno:draw') {
    const top = topCard(game);
    const before = game.drawCounter;
    const count = before > 0 ? before : 1;
    const cards = drawCards(game, count);
    cur.hand.push(...cards);
    if (before > 0) {
      game.drawCounter = 0;
      game.pendingBluff = null;
      game.lastDrawnCardId = null;
      if (top && (top.value === 'draw2' || top.value === 'wild_draw4')) advance(game, 1);
    } else if (cards[0]) {
      game.lastDrawnCardId = cards[0].id;
    }
    game.actionSeq = (game.actionSeq || 1) + 1;
    await callApi('sendMessage', { chat_id: chatId, text: t.drew(cur.name, cards.length) });
    await sendTurnPrompt(game);
    return;
  }

  if (text === 'uno:pass' && game.lastDrawnCardId) {
    game.lastDrawnCardId = null;
    game.actionSeq = (game.actionSeq || 1) + 1;
    advance(game, 1);
    await callApi('sendMessage', { chat_id: chatId, text: t.passed() });
    await sendTurnPrompt(game);
    return;
  }

  if (text === 'uno:bluff' && game.pendingBluff) {
    const bluff = game.pendingBluff;
    game.pendingBluff = null;
    game.drawCounter = 0;
    game.actionSeq = (game.actionSeq || 1) + 1;
    const actor = game.players.find((p) => p.id === bluff.actorId);
    if (bluff.hadMatchingColor && actor) {
      actor.hand.push(...drawCards(game, 4));
      await callApi('sendMessage', { chat_id: chatId, text: t.bluffCaught(cur.name, actor.name) });
    } else {
      cur.hand.push(...drawCards(game, 6));
      await callApi('sendMessage', { chat_id: chatId, text: t.bluffFailed(cur.name, bluff.actorName) });
    }
    advance(game, 1);
    await sendTurnPrompt(game);
    return;
  }

  if (text.startsWith('uno:play:')) {
    const cardId = text.slice('uno:play:'.length);
    const idx = cur.hand.findIndex((c) => c.id === cardId);
    if (idx === -1) return;
    const card = cur.hand[idx];
    if (!isPlayable(game, card, user.id)) return;
    const prevColor = game.activeColor;
    const hadMatch = cur.hand.some((c) => c.id !== card.id && c.color === prevColor);
    cur.hand.splice(idx, 1);
    game.discard.push(card);
    game.lastDrawnCardId = null;
    game.pendingBluff = null;
    game.actionSeq = (game.actionSeq || 1) + 1;

    if (game.mode === 'text') {
      await callApi('sendMessage', { chat_id: chatId, text: t.played(cur.name, cardDisplay(card, game.lang)) });
    } else if (!fromSticker) {
      const sid = stickerIdFor(card, false);
      if (sid) await callApi('sendSticker', { chat_id: chatId, sticker: sid });
    }

    if (cur.hand.length === 1) {
      await callApi('sendMessage', { chat_id: chatId, text: t.uno() });
    }

    if (cur.hand.length === 0) {
      clearTurnTimer(chatId);
      await callApi('sendMessage', { chat_id: chatId, text: t.winner(cur.name) });
      gamesByChat.delete(chatId);
      return;
    }

    if (card.color === 'wild') {
      if (card.value === 'wild_draw4') {
        game.drawCounter += 4;
        game.pendingBluff = { actorId: cur.id, actorName: cur.name, prevColor, hadMatchingColor: hadMatch };
      }
      game.phase = 'choose_color';
      game.pendingWildPlayerId = cur.id;
      await callApi('sendMessage', {
        chat_id: chatId,
        text: t.chooseColor(),
        reply_markup: colorMarkup(),
      });
      scheduleTurnTimer(game);
      return;
    }

    game.activeColor = card.color;
    if (card.value === 'reverse') {
      if (game.players.length === 2) advance(game, 2);
      else {
        game.direction = game.direction === 1 ? -1 : 1;
        advance(game, 1);
      }
    } else if (card.value === 'skip') {
      advance(game, 2);
    } else if (card.value === 'draw2') {
      game.drawCounter += 2;
      advance(game, 1);
    } else {
      advance(game, 1);
    }
    await sendTurnPrompt(game);
  }
}

async function handleActionMessage(msg) {
  const game = gamesByChat.get(msg.chat.id);
  if (!game) return;
  await executeAction(game, msg.from, msg.text || '', false);
}

async function handleChosenInlineResult(cir) {
  const user = cir.from;
  const chatId = playerActiveChat.get(user.id);
  const game = chatId ? gamesByChat.get(chatId) : null;
  if (!game) return;
  const [rawId, seqStr] = String(cir.result_id || '').split(':');
  // Ignore stale taps from previous turns
  if (seqStr && Number(seqStr) !== (game.actionSeq || 1)) return;

  if (rawId === 'act_draw') await executeAction(game, user, 'uno:draw', true);
  else if (rawId === 'act_pass') await executeAction(game, user, 'uno:pass', true);
  else if (rawId === 'act_bluff') await executeAction(game, user, 'uno:bluff', true);
  else if (rawId === 'act_info') await executeAction(game, user, 'uno:info', true);
  else if (rawId.startsWith('clr_')) await executeAction(game, user, `uno:color:${rawId.slice(4)}`, true);
  else if (rawId.startsWith('p_')) await executeAction(game, user, `uno:play:${rawId.slice(2)}`, true);
}

let offset = 0;
async function poll() {
  try {
    const data = await callApi('getUpdates', { offset, timeout: 25 });
    if (data.ok && Array.isArray(data.result)) {
      for (const upd of data.result) {
        offset = upd.update_id + 1;
        if (upd.message?.text?.startsWith('/')) await handleCommand(upd.message);
        else if (upd.message?.text?.startsWith('uno:')) await handleActionMessage(upd.message);
        else if (upd.callback_query) await handleCallback(upd.callback_query);
        else if (upd.inline_query) await handleInlineQuery(upd.inline_query);
        else if (upd.chosen_inline_result) await handleChosenInlineResult(upd.chosen_inline_result);
      }
    }
  } catch (err) {
    console.error('Poll error:', err.message);
  }
  setTimeout(poll, 300);
}

console.log('UNO Bot running...');
poll();
