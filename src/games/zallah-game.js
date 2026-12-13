import fs from 'node:fs';
import path from 'node:path';
import { gunzipSync } from 'node:zlib';
import { fileURLToPath } from 'node:url';
import { getRankLevel } from '../ranks.js';
import { getBigGame, lockBigGame, unlockBigGame } from './big-game-lock.js';

const dir = path.dirname(fileURLToPath(import.meta.url));
const packedWords = ['part1', 'part2a', 'part2b', 'part3', 'part4']
  .map(part => fs.readFileSync(path.join(dir, 'assets', `zallah-words.${part}.b64`), 'utf8').trim())
  .join('');
const puzzles = gunzipSync(Buffer.from(packedWords, 'base64')).toString('utf8').split('\n')
  .map((line, index) => {
    const [prompt, answer, hint] = line.split('\t');
    return { id: String(index + 1), prompt, answer, hint };
  })
  .filter(p => p.prompt && p.answer);

const games = new Map();
const DEFAULT_TARGET = 10;
const NEXT_MS = 3500;
const ROUND_MS = 120000;

export function normalizeArabicZallah(text) {
  return String(text || '')
    .replace(/[\u064B-\u065F\u0670\u0640]/g, '')
    .replace(/[أإآٱ]/g, 'ا')
    .replace(/ى/g, 'ي')
    .replace(/ة/g, 'ه')
    .replace(/[^\u0600-\u06FFa-zA-Z0-9\s]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

export function evaluateZallahGuess(guess, entry) {
  const guessWords = normalizeArabicZallah(guess).split(' ').filter(Boolean);
  const answerWords = normalizeArabicZallah(entry?.answer).split(' ').filter(Boolean);
  if (!guessWords.length || answerWords.length !== 2) return 'none';
  const [first, second] = answerWords;
  if (guessWords.length === 2 && guessWords[0] === first && guessWords[1] === second) return 'both';
  if (guessWords.length === 1 && (guessWords[0] === first || guessWords[0] === second)) return 'partial';
  if (guessWords.length === 2) {
    const firstRight = guessWords[0] === first;
    const secondRight = guessWords[1] === second;
    if (firstRight !== secondRight || (guessWords[0] === second && guessWords[1] === first)) return 'partial';
  }
  if (guessWords.length === 3) {
    const hasFirst = guessWords.includes(first);
    const hasSecond = guessWords.includes(second);
    if (hasFirst !== hasSecond) return 'partial';
  }
  return 'none';
}

const displayName = user => [user?.first_name, user?.last_name].filter(Boolean).join(' ').trim() || (user?.username ? `@${user.username}` : 'لاعب');
const isAdmin = async (userId, chatId) => Number(await getRankLevel(userId, chatId)) >= 2;
const commandText = text => normalizeArabicZallah(text).replace(/\s+/g, ' ').trim();

function clearTimers(game) {
  clearTimeout(game.roundTimer);
  clearTimeout(game.nextTimer);
  game.roundTimer = null;
  game.nextTimer = null;
}

function formatScores(game, title = '📊 نتائج لعبة زلّة:') {
  const ranked = [...game.scores.values()].sort((a, b) => b.score - a.score);
  if (!ranked.length) return `${title}\n\nلا توجد نقاط مسجلة حتى الآن.`;
  return `${title}\n\n${ranked.map((p, i) => `${i + 1}. ${p.name} — ${p.score} / ${game.targetScore}`).join('\n')}`;
}

function pickPuzzle(game) {
  let available = puzzles.filter(p => !game.usedIds.has(p.id));
  if (!available.length) {
    game.usedIds.clear();
    available = puzzles;
  }
  const puzzle = available[Math.floor(Math.random() * available.length)];
  game.usedIds.add(puzzle.id);
  return puzzle;
}

function hintMarkup(game) {
  return { inline_keyboard: [[{ text: game.puzzle.prompt, callback_data: `zl:${game.chatId}:${game.roundSeq}` }]] };
}

export function createZallahGame(bot) {
  const send = (chatId, text, reply_markup) => bot.api.sendMessage(chatId, text, reply_markup ? { reply_markup } : {});

  async function react(chatId, messageId, emoji) {
    if (!messageId) return;
    try { await bot.api.setMessageReaction(chatId, messageId, [{ type: 'emoji', emoji }]); } catch {}
  }

  async function finish(game, winner = null, manual = false) {
    if (!game.active) return;
    game.active = false;
    game.locked = true;
    clearTimers(game);
    unlockBigGame(game.chatId, 'zallah');
    if (manual) {
      await send(game.chatId, `🛑 أنهى المشرف لعبة زلّة.\n\n${formatScores(game, '📊 النتائج النهائية:')}`);
    } else {
      await send(game.chatId, `🏆 انتهت لعبة زلّة!\nالفائز: ${winner?.name || 'لاعب'} (${winner?.score || game.targetScore} نقطة)\n\n${formatScores(game, '📊 النتائج النهائية:')}`);
    }
    games.delete(Number(game.chatId));
  }

  async function nextRound(game) {
    if (!game.active) return;
    clearTimers(game);
    game.puzzle = pickPuzzle(game);
    game.roundSeq += 1;
    game.locked = false;
    game.hintUnlockedByStarter = false;
    await send(game.chatId, 'زلّة', hintMarkup(game));
    const currentSeq = game.roundSeq;
    game.roundTimer = setTimeout(async () => {
      if (!game.active || game.locked || game.roundSeq !== currentSeq) return;
      game.locked = true;
      await send(game.chatId, '⏱️ خلص الوقت!');
      await nextRound(game);
    }, ROUND_MS);
    game.roundTimer.unref?.();
  }

  async function handleMessage(ctx) {
    const msg = ctx.message;
    const chat = ctx.chat;
    const user = ctx.from;
    const raw = msg?.text?.trim();
    if (!raw || !chat?.id || !user?.id || !['group', 'supergroup'].includes(chat.type)) return false;
    const cid = Number(chat.id);
    const normalized = commandText(raw);
    const startMatch = normalized.match(/^زله(?:\s+(\d+))?$/);
    let game = games.get(cid);

    if (startMatch) {
      if (!await isAdmin(user.id, cid)) {
        await ctx.reply('❌ بدء لعبة زلّة للمشرفين والإدمن فقط.');
        return true;
      }
      const target = startMatch[1] ? Number(startMatch[1]) : DEFAULT_TARGET;
      if (!Number.isSafeInteger(target) || target < 1 || target > 1000000) {
        await ctx.reply('❌ حدد نقاط فوز صحيحة من 1 إلى 1000000.');
        return true;
      }
      const lock = getBigGame(cid);
      if (lock && lock.key !== 'zallah') {
        await ctx.reply(`⚠️ توجد ${lock.name || 'لعبة جماعية'} شغالة في هذا القروب.`);
        return true;
      }
      if (game?.active) {
        await ctx.reply('⚠️ لعبة زلّة شغالة بالفعل. اكتب «انهاء» أولًا إذا تبي تبدأ من جديد.');
        return true;
      }
      if (!lockBigGame(cid, 'zallah', 'لعبة زلّة')) {
        await ctx.reply('⚠️ توجد لعبة جماعية أخرى شغالة في هذا القروب.');
        return true;
      }
      game = {
        chatId: cid,
        active: true,
        locked: false,
        targetScore: target,
        starterId: String(user.id),
        starterName: displayName(user),
        roundSeq: 0,
        puzzle: null,
        hintUnlockedByStarter: false,
        usedIds: new Set(),
        scores: new Map(),
        roundTimer: null,
        nextTimer: null,
      };
      games.set(cid, game);
      await ctx.reply(`🎮 بدأت لعبة زلّة!\n🎯 نقاط الفوز: ${target}\n\nغيّر حرفًا واحدًا من كل كلمة واكتب الكلمتين معًا. أول لاعب يصل للنقاط المطلوبة يفوز.`);
      await nextRound(game);
      return true;
    }

    if (!game?.active) return false;
    if (['النتائج', 'النتايج', 'النقاط'].includes(normalized)) {
      await ctx.reply(formatScores(game));
      return true;
    }
    if (normalized === 'انهاء' || normalized === 'ايقاف') {
      if (!await isAdmin(user.id, cid)) {
        await ctx.reply('❌ إنهاء لعبة زلّة للمشرفين والإدمن فقط.');
        return true;
      }
      await finish(game, null, true);
      return true;
    }
    if (normalized === 'تخطي' || normalized === 'التالي') {
      if (game.locked) return true;
      game.locked = true;
      clearTimers(game);
      await send(cid, `⏭️ تم تخطي الجولة!\n\n✅ ${game.puzzle.answer}`);
      game.nextTimer = setTimeout(() => void nextRound(game), NEXT_MS);
      game.nextTimer.unref?.();
      return true;
    }
    if (!game.locked && game.puzzle && raw === game.puzzle.prompt) {
      await send(cid, 'زلّة', hintMarkup(game));
      return true;
    }
    if (game.locked || !game.puzzle) return false;

    const result = evaluateZallahGuess(raw, game.puzzle);
    if (result === 'partial') {
      await react(cid, msg.message_id, '👀');
      return true;
    }
    if (result !== 'both') return false;

    game.locked = true;
    clearTimers(game);
    await react(cid, msg.message_id, '👏');
    const key = String(user.id);
    const player = game.scores.get(key) || { name: displayName(user), score: 0 };
    player.name = displayName(user);
    player.score += 1;
    game.scores.set(key, player);
    await send(cid, `إجابة صحيحة!! ${player.name} 👏\n\n✅ ${game.puzzle.answer}`);

    if (player.score >= game.targetScore) {
      game.nextTimer = setTimeout(() => void finish(game, player), NEXT_MS);
    } else {
      game.nextTimer = setTimeout(() => void nextRound(game), NEXT_MS);
    }
    game.nextTimer.unref?.();
    return true;
  }

  async function handleCallback(ctx) {
    const query = ctx.callbackQuery;
    const data = String(query?.data || '');
    if (!data.startsWith('zl:')) return false;
    const parts = data.split(':');
    const cid = Number(query.message?.chat?.id);
    const game = games.get(cid);
    const seq = Number(parts[2]);
    if (parts.length !== 3 || Number(parts[1]) !== cid || !game?.active || game.locked || seq !== game.roundSeq) {
      await ctx.answerCallbackQuery({ text: 'انتهت هذه الجولة بالفعل!' });
      return true;
    }
    const clickerId = String(query.from?.id || '');
    if (!game.hintUnlockedByStarter && game.starterId && clickerId !== game.starterId) {
      await ctx.answerCallbackQuery({ text: `🔒 التلميح مقفل: يجب أن يضغط ${game.starterName} أولًا.`, show_alert: true });
      return true;
    }
    game.hintUnlockedByStarter = true;
    await ctx.answerCallbackQuery({ text: `💡 تلميح: ${game.puzzle.hint || 'غيّر حرفًا واحدًا من كل كلمة واكتب الكلمتين معًا!'}`, show_alert: true });
    return true;
  }

  return { handleMessage, handleCallback, puzzlesCount: puzzles.length };
}
