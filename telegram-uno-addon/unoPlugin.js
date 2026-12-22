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
const STICKER_FILE = path.join(__dirname, 'stickerIds.json');

const gamesByChat = new Map();
const playerActiveChat = new Map();
const notifySubscribers = new Map();
const turnTimers = new Map();

const FAST_TURN_SECONDS = Math.max(10, Number(process.env.FAST_TURN_SECONDS) || 60);
const FAST_TIME_REDUCTION = Math.max(5, Number(process.env.FAST_TIME_REDUCTION) || 20);
const MIN_FAST_SECONDS = Math.max(5, Number(process.env.MIN_FAST_SECONDS) || 10);

const COLOR_SHORT = { red: 'r', yellow: 'y', blue: 'b', green: 'g' };
const VALUE_FILE = {
  draw2: 'draw',
  reverse: 'reverse',
  skip: 'skip',
  wild: 'colorchooser',
  wild_draw4: 'draw_four',
};

let stickerPackInfo = { link: '', ids: {} };

function loadStickerPack() {
  if (Object.keys(stickerPackInfo.ids).length > 0) return stickerPackInfo;
  if (fs.existsSync(STICKER_FILE)) {
    try {
      stickerPackInfo = JSON.parse(fs.readFileSync(STICKER_FILE, 'utf8'));
    } catch {
      stickerPackInfo = { link: '', ids: {} };
    }
  }
  return stickerPackInfo;
}

loadStickerPack();

function formatPlayer(p) {
  if (!p) return '-';
  return p.username ? `${p.name} (@${p.username})` : p.name;
}

function stickerIdFor(card, muted = false) {
  const pack = loadStickerPack();
  const id =
    card.color === 'wild'
      ? `${muted ? 'gray_' : ''}${VALUE_FILE[card.value]}`
      : `${muted ? 'gray_' : ''}${COLOR_SHORT[card.color]}_${VALUE_FILE[card.value] || card.value}`;
  return pack.ids[id] || null;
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

function clearTurnTimer(chatId) {
  const existing = turnTimers.get(chatId);
  if (existing) {
    clearTimeout(existing);
    turnTimers.delete(chatId);
  }
}

function cleanupPlayerLinks(game) {
  for (const p of game.players) {
    if (playerActiveChat.get(p.id) === game.chatId) {
      playerActiveChat.delete(p.id);
    }
  }
}

function scheduleTurnTimer(api, game) {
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
      await api
        .sendMessage(
          live.chatId,
          message,
          ended ? undefined : { reply_markup: inlinePlayMarkup(live) }
        )
        .catch(() => {});
    }
    if (ended) {
      clearTurnTimer(live.chatId);
      cleanupPlayerLinks(live);
      gamesByChat.delete(live.chatId);
    } else {
      scheduleTurnTimer(api, live);
    }
  }, waitSec * 1000);
  turnTimers.set(game.chatId, timer);
}

async function sendTurnPrompt(api, game) {
  const cur = game.players[game.currentIndex];
  if (!cur) return;
  const t = TEXT[game.lang];
  const timerHint =
    game.mode === 'fast'
      ? ` (⏱️ ${Math.max(MIN_FAST_SECONDS, cur.waitingTime ?? FAST_TURN_SECONDS)}s)`
      : '';
  await api.sendMessage(game.chatId, `${t.nextPlayer(formatPlayer(cur))}${timerHint}`, {
    reply_markup: inlinePlayMarkup(game),
  });
  scheduleTurnTimer(api, game);
}

async function beginGame(api, game) {
  const t = TEXT[game.lang];
  if (game.players.length < 2) {
    await api.sendMessage(game.chatId, t.needTwo);
    return;
  }
  const starter = startGame(game, FAST_TURN_SECONDS);
  game.actionSeq = (game.actionSeq || 1) + 1;
  const sid = stickerIdFor(starter, false);
  if (sid && game.mode !== 'text') {
    await api.sendSticker(game.chatId, sid).catch(() => {});
  }
  const first = game.players[game.currentIndex];
  const timerHint = game.mode === 'fast' ? `\n⏱️ ${FAST_TURN_SECONDS}s` : '';
  await api.sendMessage(game.chatId, `${t.started(formatPlayer(first))}${timerHint}`, {
    reply_markup: inlinePlayMarkup(game),
  });
  scheduleTurnTimer(api, game);
}

async function executeAction(api, game, user, text, fromSticker = false) {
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
    await api.sendMessage(chatId, summary, { reply_markup: inlinePlayMarkup(game) });
    return true;
  }

  if (text.startsWith('uno:color:') && game.phase === 'choose_color' && game.pendingWildPlayerId === user.id) {
    const color = text.slice('uno:color:'.length);
    if (!['red', 'yellow', 'blue', 'green'].includes(color)) return true;
    game.activeColor = color;
    game.phase = 'playing';
    game.pendingWildPlayerId = null;
    game.actionSeq = (game.actionSeq || 1) + 1;
    advance(game, 1);
    await api.sendMessage(chatId, t.colorChosen(user.first_name, color));
    await sendTurnPrompt(api, game);
    return true;
  }

  if (game.phase !== 'playing') return false;
  const cur = game.players[game.currentIndex];
  if (!cur || cur.id !== user.id) return false;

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
    await api.sendMessage(chatId, t.drew(cur.name, cards.length));
    await sendTurnPrompt(api, game);
    return true;
  }

  if (text === 'uno:pass' && game.lastDrawnCardId) {
    game.lastDrawnCardId = null;
    game.actionSeq = (game.actionSeq || 1) + 1;
    advance(game, 1);
    await api.sendMessage(chatId, t.passed());
    await sendTurnPrompt(api, game);
    return true;
  }

  if (text === 'uno:bluff' && game.pendingBluff) {
    const bluff = game.pendingBluff;
    game.pendingBluff = null;
    game.drawCounter = 0;
    game.actionSeq = (game.actionSeq || 1) + 1;
    const actor = game.players.find((p) => p.id === bluff.actorId);
    if (bluff.hadMatchingColor && actor) {
      actor.hand.push(...drawCards(game, 4));
      await api.sendMessage(chatId, t.bluffCaught(cur.name, actor.name));
    } else {
      cur.hand.push(...drawCards(game, 6));
      await api.sendMessage(chatId, t.bluffFailed(cur.name, bluff.actorName));
    }
    advance(game, 1);
    await sendTurnPrompt(api, game);
    return true;
  }

  if (text.startsWith('uno:play:')) {
    const cardId = text.slice('uno:play:'.length);
    const idx = cur.hand.findIndex((c) => c.id === cardId);
    if (idx === -1) return true;
    const card = cur.hand[idx];
    if (!isPlayable(game, card, user.id)) return true;

    const prevColor = game.activeColor;
    const hadMatch = cur.hand.some((c) => c.id !== card.id && c.color === prevColor);
    cur.hand.splice(idx, 1);
    game.discard.push(card);
    game.lastDrawnCardId = null;
    game.pendingBluff = null;
    game.actionSeq = (game.actionSeq || 1) + 1;

    if (game.mode === 'text') {
      await api.sendMessage(chatId, t.played(cur.name, cardDisplay(card, game.lang)));
    } else if (!fromSticker) {
      const sid = stickerIdFor(card, false);
      if (sid) await api.sendSticker(chatId, sid).catch(() => {});
    }

    if (cur.hand.length === 1) {
      await api.sendMessage(chatId, t.uno());
    }

    if (cur.hand.length === 0) {
      clearTurnTimer(chatId);
      cleanupPlayerLinks(game);
      await api.sendMessage(chatId, t.winner(cur.name));
      gamesByChat.delete(chatId);
      return true;
    }

    if (card.color === 'wild') {
      if (card.value === 'wild_draw4') {
        game.drawCounter += 4;
        game.pendingBluff = { actorId: cur.id, actorName: cur.name, prevColor, hadMatchingColor: hadMatch };
      }
      game.phase = 'choose_color';
      game.pendingWildPlayerId = cur.id;
      await api.sendMessage(chatId, t.chooseColor(), { reply_markup: colorMarkup() });
      scheduleTurnTimer(api, game);
      return true;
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
    await sendTurnPrompt(api, game);
    return true;
  }

  return false;
}

export function hasActiveUnoGame(chatId) {
  return gamesByChat.has(chatId);
}

export async function handleUnoHelpCommand(ctx) {
  if (!ctx.chat || ctx.chat.type === 'private') return false;
  const game = gamesByChat.get(ctx.chat.id);
  if (!game) return false;
  await ctx.api.sendMessage(ctx.chat.id, TEXT[game.lang].help);
  return true;
}

/**
 * Call inside nawaf-games bot.command("start", ...) so /start starts a UNO lobby in groups
 * without breaking the bot's existing /start handler.
 */
export async function handleUnoStartCommand(ctx) {
  if (!ctx.chat || ctx.chat.type === 'private') return false;
  const game = gamesByChat.get(ctx.chat.id);
  if (!game || game.phase !== 'lobby') return false;
  await beginGame(ctx.api, game);
  return true;
}

/**
 * Call inside nawaf-games bot.on("message", ...) before fallback handlers.
 * Returns true if the message belonged to UNO, otherwise false.
 */
export async function handleUnoMessage(ctx) {
  const msg = ctx.message;
  if (!msg || !ctx.chat || !ctx.from || !msg.text) return false;
  const chatId = ctx.chat.id;
  const user = ctx.from;
  const raw = msg.text.trim();

  if (raw.startsWith('uno:')) {
    const game = gamesByChat.get(chatId);
    if (!game) return false;
    await executeAction(ctx.api, game, user, raw, false);
    return true;
  }

  if (!raw.startsWith('/')) return false;
  const [cmdRaw, argRaw] = raw.split(/\s+/);
  const cmd = cmdRaw.split('@')[0].toLowerCase();
  const arg = (argRaw || '').toLowerCase();
  const game = gamesByChat.get(chatId);
  const lang = game?.lang || 'en';
  const t = TEXT[lang];

  if (cmd === '/stickers') {
    const pack = loadStickerPack();
    const link = pack.link || 'Run: npm run setup-stickers';
    await ctx.api.sendMessage(chatId, `🎨 ${link}`);
    return true;
  }

  if (cmd === '/notify_me') {
    if (!notifySubscribers.has(chatId)) notifySubscribers.set(chatId, new Set());
    notifySubscribers.get(chatId).add(user.id);
    await ctx.api.sendMessage(
      chatId,
      lang === 'ar'
        ? '🔔 اشتركت بالتنبيه. سأرسل لك رسالة خاصة عند إنشاء لعبة UNO جديدة.'
        : '🔔 You are subscribed. I will DM you when a new UNO game is created.'
    );
    return true;
  }

  if (cmd === '/new') {
    if (game) {
      clearTurnTimer(chatId);
      cleanupPlayerLinks(game);
    }
    const g = createGame(chatId, { id: user.id, name: user.first_name, username: user.username || null }, 'en', 'classic');
    g.open = true;
    g.actionSeq = 1;
    gamesByChat.set(chatId, g);
    playerActiveChat.set(user.id, chatId);
    const subscribers = notifySubscribers.get(chatId);
    if (subscribers?.size) {
      for (const subscriberId of [...subscribers]) {
        const delivered = await ctx.api.sendMessage(
          subscriberId,
          '🎮 بدأت لعبة UNO جديدة في المجموعة. اكتب /join داخل المجموعة للانضمام.'
        ).then(() => true).catch(() => false);
        if (delivered) subscribers.delete(subscriberId);
      }
      if (subscribers.size === 0) notifySubscribers.delete(chatId);
    }
    await ctx.api.sendMessage(chatId, TEXT[g.lang].newGame(), { reply_markup: lobbyMarkup(g.lang) });
    return true;
  }

  if (!game) return false;

  if (cmd === '/lang') {
    if (game.phase !== 'lobby') return true;
    game.lang = arg === 'ar' || arg === 'en' ? arg : game.lang === 'ar' ? 'en' : 'ar';
    await ctx.api.sendMessage(
      chatId,
      game.lang === 'ar' ? '🇸🇦 تم اختيار العربية' : '🇬🇧 English selected',
      { reply_markup: lobbyMarkup(game.lang) }
    );
    return true;
  }

  if (cmd === '/mode' || cmd === '/modes') {
    if (game.phase !== 'lobby') return true;
    const modes = ['classic', 'fast', 'wild', 'text'];
    game.mode = modes.includes(arg) ? arg : modes[(modes.indexOf(game.mode) + 1) % modes.length];
    await ctx.api.sendMessage(chatId, `Mode: ${TEXT[game.lang].modes[game.mode]}`, {
      reply_markup: lobbyMarkup(game.lang),
    });
    return true;
  }

  if (cmd === '/open') {
    if (game.phase !== 'lobby') return true;
    game.open = true;
    await ctx.api.sendMessage(chatId, t.opened);
    return true;
  }

  if (cmd === '/close') {
    if (game.phase !== 'lobby') return true;
    game.open = false;
    await ctx.api.sendMessage(chatId, t.closed);
    return true;
  }

  if (cmd === '/join') {
    if (game.phase !== 'lobby') {
      await ctx.api.sendMessage(chatId, lang === 'ar' ? 'بدأت اللعبة بالفعل، لا يمكن الانضمام الآن.' : 'The game has already started; joining is closed.');
      return true;
    }
    if (game.open === false && game.phase === 'lobby') {
      await ctx.api.sendMessage(chatId, t.closed);
      return true;
    }
    if (game.players.some((p) => p.id === user.id)) return true;
    game.players.push({ id: user.id, name: user.first_name, username: user.username || null, hand: [] });
    playerActiveChat.set(user.id, chatId);
    const label = formatPlayer(user.username ? { name: user.first_name, username: user.username } : { name: user.first_name });
    await ctx.api.sendMessage(chatId, t.joined(label, game.players.length));
    return true;
  }

  if (cmd === '/leave') {
    game.players = game.players.filter((p) => p.id !== user.id);
    if (playerActiveChat.get(user.id) === chatId) playerActiveChat.delete(user.id);
    await ctx.api.sendMessage(chatId, t.left(user.first_name));
    if (game.players.length < 2 && game.phase !== 'lobby') {
      clearTurnTimer(chatId);
      cleanupPlayerLinks(game);
      gamesByChat.delete(chatId);
      await ctx.api.sendMessage(chatId, t.killed);
    } else if (game.currentIndex >= game.players.length) {
      game.currentIndex = 0;
    }
    return true;
  }

  if (cmd === '/start' && game.phase === 'lobby') {
    await beginGame(ctx.api, game);
    return true;
  }

  if (cmd === '/skip' && (game.phase === 'playing' || game.phase === 'choose_color')) {
    const skipped = game.players[game.currentIndex];
    game.phase = 'playing';
    game.pendingWildPlayerId = null;
    game.lastDrawnCardId = null;
    game.actionSeq = (game.actionSeq || 1) + 1;
    advance(game, 1);
    await ctx.api.sendMessage(chatId, t.skipped(formatPlayer(skipped), formatPlayer(game.players[game.currentIndex])), {
      reply_markup: inlinePlayMarkup(game),
    });
    scheduleTurnTimer(ctx.api, game);
    return true;
  }

  if (cmd === '/kill') {
    clearTurnTimer(chatId);
    cleanupPlayerLinks(game);
    gamesByChat.delete(chatId);
    await ctx.api.sendMessage(chatId, t.killed);
    return true;
  }

  return false;
}

/**
 * Register with: bot.callbackQuery(/^uno_/, handleUnoCallback);
 */
export async function handleUnoCallback(ctx) {
  const cq = ctx.callbackQuery;
  const chatId = cq?.message?.chat?.id;
  const user = cq?.from;
  const data = cq?.data || '';
  const game = chatId ? gamesByChat.get(chatId) : null;
  if (!game) {
    await ctx.answerCallbackQuery().catch(() => {});
    return true;
  }
  const t = TEXT[game.lang];

  if (data.startsWith('uno_lang:') && game.phase === 'lobby') {
    game.lang = data.endsWith('en') ? 'en' : 'ar';
    await ctx.answerCallbackQuery().catch(() => {});
    await ctx.api
      .editMessageText(chatId, cq.message.message_id, TEXT[game.lang].newGame(), {
        reply_markup: lobbyMarkup(game.lang),
      })
      .catch(() => {});
    return true;
  }

  if (data === 'uno_start' && game.phase === 'lobby') {
    await ctx.answerCallbackQuery().catch(() => {});
    await beginGame(ctx.api, game);
    return true;
  }

  if (data.startsWith('uno_color:') && game.phase === 'choose_color' && game.pendingWildPlayerId === user.id) {
    const color = data.split(':')[1];
    if (!['red', 'yellow', 'blue', 'green'].includes(color)) {
      await ctx.answerCallbackQuery().catch(() => {});
      return true;
    }
    game.activeColor = color;
    game.phase = 'playing';
    game.pendingWildPlayerId = null;
    game.actionSeq = (game.actionSeq || 1) + 1;
    advance(game, 1);
    await ctx.answerCallbackQuery().catch(() => {});
    await ctx.api.sendMessage(chatId, t.colorChosen(user.first_name, color));
    await sendTurnPrompt(ctx.api, game);
    return true;
  }

  await ctx.answerCallbackQuery().catch(() => {});
  return true;
}

/**
 * Call first inside nawaf-games bot.on("inline_query", ...).
 * Returns true if handled for an active UNO player, otherwise false so other inline games work normally.
 */
export async function handleUnoInlineQuery(ctx) {
  const iq = ctx.inlineQuery;
  if (!iq) return false;
  const userId = iq.from.id;
  const chatId = playerActiveChat.get(userId);
  const game = chatId ? gamesByChat.get(chatId) : null;
  if (!game || (game.phase !== 'playing' && game.phase !== 'choose_color')) return false;
  const player = game.players.find((p) => p.id === userId);
  if (!player) return false;

  const pack = loadStickerPack();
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
    await ctx.answerInlineQuery(results, { cache_time: 0, is_personal: true });
    return true;
  }

  if (isMyTurn) {
    if (game.lastDrawnCardId) {
      const passSid = pack.ids['option_pass2'];
      results.push(
        passSid
          ? { type: 'sticker', id: `act_pass:${seq}`, sticker_file_id: passSid }
          : { type: 'article', id: `act_pass:${seq}`, title: 'Pass', input_message_content: { message_text: 'uno:pass' } }
      );
    } else {
      const drawSid = pack.ids['option_draw2'];
      results.push(
        drawSid
          ? { type: 'sticker', id: `act_draw:${seq}`, sticker_file_id: drawSid }
          : {
              type: 'article',
              id: `act_draw:${seq}`,
              title: `Drawing ${game.drawCounter || 1}`,
              input_message_content: { message_text: 'uno:draw' },
            }
      );
    }

    if (game.pendingBluff) {
      const bluffSid = pack.ids['option_bluff'];
      results.push(
        bluffSid
          ? { type: 'sticker', id: `act_bluff:${seq}`, sticker_file_id: bluffSid }
          : {
              type: 'article',
              id: `act_bluff:${seq}`,
              title: "I'm calling your bluff!",
              input_message_content: { message_text: 'uno:bluff' },
            }
      );
    }
  }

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

  const infoSid = pack.ids['option_info'];
  results.push(
    infoSid
      ? { type: 'sticker', id: `act_info:${seq}`, sticker_file_id: infoSid }
      : { type: 'article', id: `act_info:${seq}`, title: 'Game info', input_message_content: { message_text: 'uno:info' } }
  );

  await ctx.answerInlineQuery(results.slice(0, 48), { cache_time: 0, is_personal: true });
  return true;
}

/**
 * Call first inside nawaf-games bot.on("chosen_inline_result", ...).
 * Returns true if handled as a UNO action, otherwise false so other inline games keep working.
 */
export async function handleUnoChosenInlineResult(ctx) {
  const cir = ctx.chosenInlineResult;
  if (!cir) return false;
  const user = cir.from;
  const chatId = playerActiveChat.get(user.id);
  const game = chatId ? gamesByChat.get(chatId) : null;
  if (!game) return false;

  const [rawId, seqStr] = String(cir.result_id || '').split(':');
  const isUnoResult =
    rawId === 'act_draw' ||
    rawId === 'act_pass' ||
    rawId === 'act_bluff' ||
    rawId === 'act_info' ||
    rawId.startsWith('clr_') ||
    rawId.startsWith('p_') ||
    rawId.startsWith('n_');
  if (!isUnoResult) return false;
  if (seqStr && Number(seqStr) !== (game.actionSeq || 1)) return true;

  if (rawId === 'act_draw') await executeAction(ctx.api, game, user, 'uno:draw', true);
  else if (rawId === 'act_pass') await executeAction(ctx.api, game, user, 'uno:pass', true);
  else if (rawId === 'act_bluff') await executeAction(ctx.api, game, user, 'uno:bluff', true);
  else if (rawId === 'act_info') await executeAction(ctx.api, game, user, 'uno:info', true);
  else if (rawId.startsWith('clr_')) await executeAction(ctx.api, game, user, `uno:color:${rawId.slice(4)}`, true);
  else if (rawId.startsWith('p_')) await executeAction(ctx.api, game, user, `uno:play:${rawId.slice(2)}`, true);
  return true;
}
