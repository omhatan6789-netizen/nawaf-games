import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { renderGameCardPng } from './renderCards.js';
import { getBigGame, lockBigGame, unlockBigGame } from '../../big-game-lock.js';
import { addPoints } from '../../../points.js';

const POINTS_REWARD = 30;
const SUBSCRIPT_DIGITS = '₀₁₂₃₄₅₆₇₈₉';
function formatSubscriptPoints(value) {
  return String(Math.max(0, Number(value) || 0)).replace(/\d/g, digit => SUBSCRIPT_DIGITS[Number(digit)]);
}

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const DEFAULT_DATA_PATH = path.join(__dirname, 'gamesData.json');
const DEFAULT_CUSTOM_PATH = path.join(__dirname, 'customGamesData.json');

export const GAMES_CATALOG = [
  { id: 'flags', label: '🏳️ تحدي الأعلام', trigger: '.اعلام' },
  { id: 'plural', label: '📚 تحدي الجمع', trigger: '.جمع' },
  { id: 'singular', label: '🪶 تحدي المفرد', trigger: '.مفرد' },
  { id: 'opposite', label: '⚖️ تحدي الضد', trigger: '.ضد' },
  { id: 'scramble', label: '🔀 ترتيب الحروف', trigger: 'ترتيب الحروف' },
];

export function normalizeArabic(text) {
  return String(text || '')
    .replace(/[\u064B-\u065F\u0670\u0640]/g, '')
    .replace(/[أإآٱ]/g, 'ا')
    .replace(/ى/g, 'ي')
    .replace(/ة/g, 'ه')
    .replace(/[^\u0600-\u06FFa-zA-Z0-9\s]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function normalizeNoAl(text) {
  return normalizeArabic(text)
    .replace(/^ال(?=[\u0600-\u06FF]{3,})/, '')
    .trim();
}

export function isAcceptedTextGuess(guess, answers) {
  const normRaw = normalizeArabic(guess);
  const normNoAl = normalizeNoAl(guess);
  if (!normRaw) return false;
  return answers.some((a) => {
    const aRaw = normalizeArabic(a);
    const aNoAl = normalizeNoAl(a);
    return normRaw === aRaw || normNoAl === aNoAl;
  });
}

function isIsraelWord(guess) {
  const norm = normalizeArabic(guess)
    .replace(/^(?:دوله|دولة|علم)\s+/, '')
    .trim();
  return (
    norm === 'اسرائيل' ||
    norm === 'اسراييل' ||
    norm === 'اسرائل' ||
    norm === 'اسراءيل' ||
    norm === 'اسرايل'
  );
}

export function scrambleArabicLetters(word) {
  const chars = [...String(word || '').replace(/\s+/g, '')];
  if (chars.length <= 1) return chars;
  for (let attempt = 0; attempt < 15; attempt += 1) {
    const copy = [...chars];
    for (let i = copy.length - 1; i > 0; i -= 1) {
      const j = Math.floor(Math.random() * (i + 1));
      [copy[i], copy[j]] = [copy[j], copy[i]];
    }
    if (copy.join('') !== chars.join('')) return copy;
  }
  return [...chars].reverse();
}

function resolveGameTrigger(text) {
  const trimmed = String(text || '').trim().replace(/\s+/g, ' ');
  const hasDot = trimmed.startsWith('.');
  const norm = normalizeArabic(trimmed);

  if (hasDot) {
    if (norm === 'اعلام' || norm === 'الاعلام' || norm === 'تحدي الاعلام') return 'flags';
    if (norm === 'جمع' || norm === 'الجمع' || norm === 'تحدي الجمع') return 'plural';
    if (norm === 'مفرد' || norm === 'المفرد' || norm === 'تحدي المفرد') return 'singular';
    if (norm === 'ضد' || norm === 'الضد' || norm === 'عكس' || norm === 'العكس' || norm === 'تحدي الضد') return 'opposite';
    if (norm === 'ترتيب الحروف' || norm === 'ترتيب' || norm === 'حروف') return 'scramble';
  }

  if (trimmed === '/flags') return 'flags';
  if (trimmed === '/plural') return 'plural';
  if (trimmed === '/singular') return 'singular';
  if (trimmed === '/opposite') return 'opposite';
  if (norm === 'ترتيب الحروف' || norm === 'ترتيب' || norm === 'حروف' || trimmed === '/scramble') return 'scramble';
  return null;
}

function parseAddPhotoCommand(rawText) {
  const trimmed = String(rawText || '').trim().replace(/\s+/g, ' ');
  const m = trimmed.match(/^(?:أضف|اضف|اضافة|اضافه|ضيف|اضيف|سوي|انشئ|أنشئ)\s+(?:صورة|صوره|صور)\s*(.*)$/i);
  if (!m) return null;

  const tail = String(m[1] || '').trim().replace(/^\.+/, '');
  if (!tail) return { gameId: null, inlinePayload: '' };

  const patterns = [
    { gameId: 'scramble', re: /^(?:لعبه\s+|لعبة\s+)?(?:ترتيب\s+الحروف|ترتيب|حروف)(?:$|\s+(.*))$/i },
    { gameId: 'plural', re: /^(?:لعبه\s+|لعبة\s+)?(?:تحدي\s+الجمع|الجمع|جمع)(?:$|\s+(.*))$/i },
    { gameId: 'singular', re: /^(?:لعبه\s+|لعبة\s+)?(?:تحدي\s+المفرد|المفرد|مفرد)(?:$|\s+(.*))$/i },
    { gameId: 'opposite', re: /^(?:لعبه\s+|لعبة\s+)?(?:تحدي\s+الضد|الضد|ضد|العكس|عكس)(?:$|\s+(.*))$/i },
    { gameId: 'flags', re: /^(?:لعبه\s+|لعبة\s+)?(?:تحدي\s+الأعلام|تحدي\s+الاعلام|الأعلام|الاعلام|أعلام|اعلام|علم)(?:$|\s+(.*))$/i },
  ];

  for (const p of patterns) {
    const gm = tail.match(p.re);
    if (gm) {
      return { gameId: p.gameId, inlinePayload: String(gm[1] || '').trim() };
    }
  }
  return { gameId: null, inlinePayload: '' };
}

function parseWordPairInput(rawInput, prePrompt = '') {
  const clean = String(rawInput || '').trim().replace(/\s+/g, ' ');
  if (!clean) return null;

  if (prePrompt) {
    return { prompt: prePrompt, answer: clean };
  }

  const sepParts = clean.split(/\s*[:\-=/،|]+\s*/).map((s) => s.trim()).filter(Boolean);
  if (sepParts.length >= 2) {
    return { prompt: sepParts[0], answer: sepParts.slice(1).join(' ').trim() };
  }

  const words = clean.split(' ').filter(Boolean);
  if (words.length === 2) {
    return { prompt: words[0], answer: words[1] };
  }
  return null;
}

export function createGamesBotHandler({
  sendPhoto,
  sendMessage,
  reactToMessage,
  editMessageReplyMarkup,
  roundTimeoutMs = 90000,
  dataPath = DEFAULT_DATA_PATH,
  customDataPath = DEFAULT_CUSTOM_PATH,
}) {
  if (typeof sendPhoto !== 'function' || typeof sendMessage !== 'function') {
    throw new Error('createGamesBotHandler requires sendPhoto and sendMessage');
  }

  const data = JSON.parse(fs.readFileSync(dataPath, 'utf8'));
  const CUSTOM_KEYS = ['plural', 'singular', 'opposite', 'scramble', 'flags'];

  let customStore = { plural: [], singular: [], opposite: [], scramble: [], flags: [] };
  if (customDataPath && fs.existsSync(customDataPath)) {
    try {
      const loaded = JSON.parse(fs.readFileSync(customDataPath, 'utf8'));
      for (const k of CUSTOM_KEYS) {
        if (Array.isArray(loaded[k]) && loaded[k].length > 0 && Array.isArray(data[k])) {
          customStore[k] = loaded[k];
          data[k].push(...loaded[k]);
        }
      }
    } catch {
      // ignore corrupted custom cache
    }
  }

  function saveCustomEntry(gameId, entry) {
    if (!customStore[gameId]) customStore[gameId] = [];
    customStore[gameId].push(entry);
    if (!Array.isArray(data[gameId])) data[gameId] = [];
    data[gameId].push(entry);
    if (customDataPath) {
      try {
        fs.writeFileSync(customDataPath, JSON.stringify(customStore, null, 2), 'utf8');
      } catch {
        // ignore write errors in read-only sandboxes
      }
    }
  }

  const sessions = new Map();

  function clearTimers(session) {
    if (session.roundTimer) {
      clearTimeout(session.roundTimer);
      session.roundTimer = null;
    }
  }

  function pickUnique(list, usedSet, lastId = null) {
    let candidates = list.filter((x) => !usedSet.has(x.id) && x.id !== lastId);
    if (candidates.length === 0) {
      usedSet.clear();
      candidates = list.filter((x) => x.id !== lastId);
    }
    const pool = candidates.length > 0 ? candidates : list;
    const chosen = pool[Math.floor(Math.random() * pool.length)];
    usedSet.add(chosen.id);
    return chosen;
  }

  function getOrCreateSession(chatId) {
    const key = String(chatId);
    let session = sessions.get(key);
    if (!session) {
      session = {
        chatId: key,
        active: false,
        roundSeq: 0,
        currentRound: null,
        pendingAddByUser: new Map(),
        usedByGame: {
          flags: new Set(),
          plural: new Set(),
          singular: new Set(),
          opposite: new Set(),
          scramble: new Set(),
        },
        lastIdByGame: {
          flags: null,
          plural: null,
          singular: null,
          opposite: null,
          scramble: null,
        },
        roundTimer: null,
      };
      sessions.set(key, session);
    }
    return session;
  }

  async function safeReact(chatId, messageId, emoji) {
    if (!reactToMessage || !messageId) return;
    try {
      await reactToMessage(chatId, messageId, emoji);
    } catch {
      // ignore reaction permissions error
    }
  }

  function getRoundAnswerText(round) {
    if (round.gameId === 'flags') return round.entry.country;
    if (round.gameId === 'plural' || round.gameId === 'singular' || round.gameId === 'opposite') {
      return round.entry.answers[0];
    }
    if (round.gameId === 'scramble') return round.entry.word;
    return '';
  }

  async function startGameRound(chatId, gameId) {
    const activeLock = getBigGame(chatId);
    if (activeLock && activeLock.key !== 'telegram-games') { await sendMessage(chatId, '⚠️ توجد لعبة جماعية أخرى شغالة في هذا القروب.'); return null; }
    if (!activeLock && !lockBigGame(chatId, 'telegram-games', 'تحديات الصور')) { await sendMessage(chatId, '⚠️ توجد لعبة جماعية أخرى شغالة في هذا القروب.'); return null; }
    const session = getOrCreateSession(chatId);
    clearTimers(session);

    session.roundSeq += 1;
    const seq = session.roundSeq;
    let round = null;
    let pngBuffer = null;

    if (gameId === 'flags') {
      const flag = pickUnique(data.flags, session.usedByGame.flags, session.lastIdByGame.flags);
      session.lastIdByGame.flags = flag.id;
      round = { seq, gameId: 'flags', id: flag.id, entry: flag, locked: false };
      pngBuffer = renderGameCardPng({
        gameId: 'flags',
        region: flag.region,
        svgBody: flag.svgBody,
      });
    } else if (gameId === 'plural' || gameId === 'singular' || gameId === 'opposite') {
      const item = pickUnique(data[gameId], session.usedByGame[gameId], session.lastIdByGame[gameId]);
      session.lastIdByGame[gameId] = item.id;
      round = { seq, gameId, id: item.id, entry: item, locked: false };
      pngBuffer = renderGameCardPng({
        gameId,
        prompt: item.prompt,
      });
    } else if (gameId === 'scramble') {
      const s = pickUnique(data.scramble, session.usedByGame.scramble, session.lastIdByGame.scramble);
      session.lastIdByGame.scramble = s.id;
      const letters = scrambleArabicLetters(s.word);
      round = { seq, gameId: 'scramble', id: s.id, entry: s, letters, locked: false };
      pngBuffer = renderGameCardPng({
        gameId: 'scramble',
        category: s.category,
        letters,
      });
    } else {
      return null;
    }

    session.active = true;
    session.currentRound = round;
    const sent = await sendPhoto(chatId, pngBuffer, '', { inline_keyboard: [[{ text: '\u200B', callback_data: 'tgames:noop' }]] });
    round.messageId = sent?.message_id ?? sent?.result?.message_id ?? null;

    session.roundTimer = setTimeout(async () => {
      if (!session.active || !session.currentRound || session.currentRound.seq !== seq || session.currentRound.locked) {
        return;
      }
      session.currentRound.locked = true;
      session.active = false;
      unlockBigGame(chatId, 'telegram-games');
      const answerLabel = getRoundAnswerText(round);
      await sendMessage(chatId, `⏱️ انتهى الوقت!\n\n✅ ${answerLabel}`);
    }, roundTimeoutMs);

    return round;
  }

  async function sendAddHelpMessage(chatId) {
    const helpText = [
      '🎨 شرح طريقة إضافة صور جديدة لكل لعبة:',
      '',
      '🔀 ترتيب الحروف:',
      'اكتب: اضف صورة ترتيب الحروف',
      'ثم أرسل الكلمة (مثل: دولاب)',
      '',
      '📚 الجمع:',
      'اكتب: اضف صورة جمع',
      'ثم أرسل: الكلمة : جمعها (مثل: كتاب : كتب)',
      '',
      '🪶 المفرد:',
      'اكتب: اضف صورة مفرد',
      'ثم أرسل: الكلمة : مفردها (مثل: كتب : كتاب)',
      '',
      '⚖️ الضد:',
      'اكتب: اضف صورة ضد',
      'ثم أرسل: الكلمة : ضدها (مثل: شجاع : جبان)',
      '',
      '🏳️ الأعلام:',
      'اكتب: اضف صورة اعلام',
      'ثم أرسل اسم الدولة أو إيموجي العلم 🇯🇵',
      '',
      '🕹️ أوامر بدء اللعب (بدون أزرار):',
      `.اعلام (${data.flags.length}) · .جمع (${data.plural.length}) · .مفرد (${data.singular.length}) · .ضد (${data.opposite.length}) · ترتيب الحروف (${data.scramble.length})`,
    ].join('\n');
    await sendMessage(chatId, helpText);
  }

  function promptForAddGame(gameId) {
    if (gameId === 'scramble') {
      return '🔀 اكتب الكلمة اللي تبي تضيف لها صورة في «ترتيب الحروف» (مثل: دولاب):';
    }
    if (gameId === 'plural') {
      return '📚 اكتب الكلمة وجمعها لإضافة صورة في «الجمع» (مثل: كتاب : كتب)\nأو اكتب الكلمة المفردة أولاً:';
    }
    if (gameId === 'singular') {
      return '🪶 اكتب الجمع ومفرده لإضافة صورة في «المفرد» (مثل: كتب : كتاب)\nأو اكتب الكلمة الجمع أولاً:';
    }
    if (gameId === 'opposite') {
      return '⚖️ اكتب الكلمة وضدها لإضافة صورة في «الضد» (مثل: شجاع : جبان)\nأو اكتب الكلمة أولاً:';
    }
    return '🏳️ اكتب اسم الدولة (مثل: اليابان أو السعودية) أو أرسل إيموجي العلم 🇯🇵 لإنشاء صورتها:';
  }

  async function processCustomCardInput(chatId, session, userKey, pending, rawInput) {
    const inputClean = String(rawInput || '').trim().replace(/\s+/g, ' ');
    const norm = normalizeArabic(inputClean);

    if (norm === 'الغاء' || norm === 'تراجع') {
      session.pendingAddByUser.delete(userKey);
      await sendMessage(chatId, '🛑 تم إلغاء إضافة الصورة.');
      return true;
    }

    if (pending.gameId === 'scramble') {
      const parts = inputClean.split(/\s*[-–|]\s*/);
      const word = parts[0].trim();
      const category = (parts[1] || 'مضاف').trim();
      const chars = [...word.replace(/\s+/g, '')];
      if (chars.length < 2) {
        await sendMessage(chatId, 'اكتب كلمة من حرفين على الأقل (مثل: دولاب).');
        return true;
      }
      session.pendingAddByUser.delete(userKey);
      const cleanWord = word.replace(/\s+/g, ' ').trim();
      const letters = scrambleArabicLetters(cleanWord);
      const entry = {
        id: `custom_sc_${Date.now()}_${Math.floor(Math.random() * 1000)}`,
        word: cleanWord,
        category,
      };
      saveCustomEntry('scramble', entry);
      const pngBuffer = renderGameCardPng({
        gameId: 'scramble',
        category,
        letters,
      });
      await sendPhoto(
        chatId,
        pngBuffer,
        `✅ تم إنشاء صورة «ترتيب الحروف» وإضافتها للعبة!\nالحروف المبعثرة: ${letters.join(' ')}\nالإجابة المعتمدة: ${cleanWord}`
      );
      return true;
    }

    if (pending.gameId === 'plural' || pending.gameId === 'singular' || pending.gameId === 'opposite') {
      const parsed = parseWordPairInput(inputClean, pending.prePrompt || '');
      if (!parsed) {
        if (!pending.prePrompt && inputClean.split(' ').length === 1) {
          pending.prePrompt = inputClean;
          const askAns =
            pending.gameId === 'plural'
              ? `تمام! الكلمة هي «${inputClean}»، الحين اكتب جمعها:`
              : pending.gameId === 'singular'
                ? `تمام! الكلمة هي «${inputClean}»، الحين اكتب مفردها:`
                : `تمام! الكلمة هي «${inputClean}»، الحين اكتب ضدها:`;
          await sendMessage(chatId, askAns);
          return true;
        }
        const ex =
          pending.gameId === 'plural'
            ? 'كتاب : كتب'
            : pending.gameId === 'singular'
              ? 'كتب : كتاب'
              : 'شجاع : جبان';
        await sendMessage(chatId, `اكتب الكلمة والإجابة بهالشكل: ${ex}`);
        return true;
      }

      session.pendingAddByUser.delete(userKey);
      const entry = {
        id: `custom_${pending.gameId}_${Date.now()}_${Math.floor(Math.random() * 1000)}`,
        prompt: parsed.prompt,
        answers: [parsed.answer],
      };
      saveCustomEntry(pending.gameId, entry);
      const pngBuffer = renderGameCardPng({
        gameId: pending.gameId,
        prompt: entry.prompt,
      });
      const label =
        pending.gameId === 'plural'
          ? 'تحدي الجمع'
          : pending.gameId === 'singular'
            ? 'تحدي المفرد'
            : 'تحدي الضد';
      await sendPhoto(
        chatId,
        pngBuffer,
        `✅ تم إنشاء صورة «${label}» وإضافتها للعبة!\n«${entry.prompt}» ← الإجابة: ${parsed.answer}`
      );
      return true;
    }

    if (pending.gameId === 'flags') {
      const stripped = inputClean.replace(/^(?:علم\s+دولة|علم|دولة)\s+/i, '').trim();
      const matched = data.flags.find(
        (f) => f.emoji === inputClean || isAcceptedTextGuess(stripped, f.answers)
      );
      if (!matched) {
        await sendMessage(
          chatId,
          'لم أتعرف على اسم هذه الدولة. اكتب اسم دولة معروف بالعربي (مثل: اليابان، السعودية، البرازيل) أو أرسل إيموجي العلم 🇯🇵'
        );
        return true;
      }
      session.pendingAddByUser.delete(userKey);
      const pngBuffer = renderGameCardPng({
        gameId: 'flags',
        region: matched.region,
        svgBody: matched.svgBody,
      });
      await sendPhoto(
        chatId,
        pngBuffer,
        `✅ تم إنشاء بطاقة علم «${matched.country}» (${matched.region})!\nالإجابة المعتمدة: ${matched.country}`
      );
      return true;
    }

    return false;
  }

  async function handleTextMessage({ chatId, messageId, userId, username, user, userName, text }) {
    const clean = String(text || '').trim().replace(/\s+/g, ' ').replace(/@\S+$/, '');
    if (!clean) return false;

    const session = getOrCreateSession(chatId);
    const displayName = String(userName || 'لاعب').trim() || 'لاعب';
    const userKey = displayName;

    // 1. Check ".شرح" command
    const norm = normalizeArabic(clean);
    if (clean.startsWith('.') && norm === 'شرح') {
      session.pendingAddByUser.delete(userKey);
      await sendAddHelpMessage(chatId);
      return true;
    }

    // 2. Check "اضف صورة + اسم اللعبة" command
    const addCmd = parseAddPhotoCommand(clean);
    if (addCmd) {
      if (!addCmd.gameId) {
        await sendAddHelpMessage(chatId);
        return true;
      }
      const pending = { gameId: addCmd.gameId, prePrompt: '', createdAt: Date.now() };
      if (addCmd.inlinePayload) {
        return processCustomCardInput(chatId, session, userKey, pending, addCmd.inlinePayload);
      }
      session.pendingAddByUser.set(userKey, pending);
      await sendMessage(chatId, promptForAddGame(addCmd.gameId));
      return true;
    }

    // 3. Direct game triggers start a fresh non-repeating random round (even if previous wasn't answered)
    const triggeredGame = resolveGameTrigger(clean);
    if (triggeredGame) {
      session.pendingAddByUser.delete(userKey);
      await startGameRound(chatId, triggeredGame);
      return true;
    }

    // 4. If user has an active pending "اضف صورة" step, handle it before active game guess
    const pendingAdd = session.pendingAddByUser.get(userKey);
    if (pendingAdd && Date.now() - pendingAdd.createdAt < 5 * 60 * 1000) {
      return processCustomCardInput(chatId, session, userKey, pendingAdd, clean);
    }

    // 5. Check active game round (ignores "العاب", "النتائج", "ايقاف" etc.)
    if (!session.active || !session.currentRound || session.currentRound.locked) {
      return false;
    }

    const round = session.currentRound;

    if (round.gameId === 'flags') {
      if (round.entry.iso === 'il' && isIsraelWord(clean)) {
        await sendMessage(chatId, 'لا هذي اسمها زبالة ✅');
        return true;
      }
      if (isAcceptedTextGuess(clean, round.entry.answers)) {
        round.locked = true;
        session.active = false;
        clearTimers(session);
        unlockBigGame(chatId, 'telegram-games');
        if (round.messageId && editMessageReplyMarkup && userId) {
          const profileUrl = username ? 'https://t.me/' + username : 'tg://user?id=' + userId;
          await editMessageReplyMarkup(chatId, round.messageId, { inline_keyboard: [[{ text: displayName, url: profileUrl }]] });
        }
        await safeReact(chatId, messageId, '👏');
        let balance;
        try {
          balance = await addPoints(user || { id: userId, username, first_name: displayName }, POINTS_REWARD);
        } catch (error) {
          console.error('Telegram image games points award failed:', error);
          await sendMessage(chatId, `إجابة صحيحة!! ${displayName} 👏\\n\\n✅ ${round.entry.country}\\n⚠️ تعذر إضافة النقاط حاليًا.`);
          return true;
        }
        await sendMessage(chatId, `إجابة صحيحة!! ${displayName} 👏\\n\\n✅ ${round.entry.country} ${formatSubscriptPoints(balance)}`);
        return true;
      }
      return false;
    }

    if (round.gameId === 'plural' || round.gameId === 'singular' || round.gameId === 'opposite') {
      if (isAcceptedTextGuess(clean, round.entry.answers)) {
        round.locked = true;
        session.active = false;
        clearTimers(session);
        unlockBigGame(chatId, 'telegram-games');
        if (round.messageId && editMessageReplyMarkup && userId) {
          const profileUrl = username ? 'https://t.me/' + username : 'tg://user?id=' + userId;
          await editMessageReplyMarkup(chatId, round.messageId, { inline_keyboard: [[{ text: displayName, url: profileUrl }]] });
        }
        await safeReact(chatId, messageId, '👏');
        let balance;
        try {
          balance = await addPoints(user || { id: userId, username, first_name: displayName }, POINTS_REWARD);
        } catch (error) {
          console.error('Telegram image games points award failed:', error);
          await sendMessage(chatId, `إجابة صحيحة!! ${displayName} 👏\\n\\n✅ ${round.entry.answers[0]}\\n⚠️ تعذر إضافة النقاط حاليًا.`);
          return true;
        }
        await sendMessage(chatId, `إجابة صحيحة!! ${displayName} 👏\\n\\n✅ ${round.entry.answers[0]} ${formatSubscriptPoints(balance)}`);
        return true;
      }
      return false;
    }

    if (round.gameId === 'scramble') {
      if (isAcceptedTextGuess(clean, [round.entry.word])) {
        round.locked = true;
        session.active = false;
        clearTimers(session);
        unlockBigGame(chatId, 'telegram-games');
        if (round.messageId && editMessageReplyMarkup && userId) {
          const profileUrl = username ? 'https://t.me/' + username : 'tg://user?id=' + userId;
          await editMessageReplyMarkup(chatId, round.messageId, { inline_keyboard: [[{ text: displayName, url: profileUrl }]] });
        }
        await safeReact(chatId, messageId, '👏');
        let balance;
        try {
          balance = await addPoints(user || { id: userId, username, first_name: displayName }, POINTS_REWARD);
        } catch (error) {
          console.error('Telegram image games points award failed:', error);
          await sendMessage(chatId, `إجابة صحيحة!! ${displayName} 👏\\n\\n✅ ${round.entry.word}\\n⚠️ تعذر إضافة النقاط حاليًا.`);
          return true;
        }
        await sendMessage(chatId, `إجابة صحيحة!! ${displayName} 👏\\n\\n✅ ${round.entry.word} ${formatSubscriptPoints(balance)}`);
        return true;
      }
      return false;
    }

    return false;
  }

  return {
    handleTextMessage,
    handleCallbackQuery: async () => false,
    startGameRound,
    sendAddHelpMessage,
    gamesCount: GAMES_CATALOG.length,
    getBankStats() {
      return {
        flags: data.flags.length,
        plural: data.plural.length,
        singular: data.singular.length,
        opposite: data.opposite.length,
        scramble: data.scramble.length,
      };
    },
    stopAll() {
      for (const s of sessions.values()) {
        clearTimers(s);
        s.active = false;
      }
    },
  };
}

function getDisplayName(from) {
  return [from?.first_name, from?.last_name].filter(Boolean).join(' ').trim() || from?.username || 'لاعب';
}

export function attachGamesToTelegraf(bot, config = {}) {
  const handler = createGamesBotHandler({
    sendPhoto: (chatId, photoBuffer, caption) =>
      bot.telegram.sendPhoto(
        chatId,
        { source: photoBuffer, filename: 'game-card.png' },
        { ...(caption ? { caption } : {}), ...(replyMarkup ? { reply_markup: replyMarkup } : {}) }
      ),
    sendMessage: (chatId, text) => bot.telegram.sendMessage(chatId, text),
    reactToMessage: (chatId, messageId, emoji) =>
      bot.telegram.callApi('setMessageReaction', {
        chat_id: chatId,
        message_id: messageId,
        reaction: [{ type: 'emoji', emoji }],
      }),
    ...config,
  });

  bot.on('text', async (ctx, next) => {
    const handled = await handler.handleTextMessage({
      chatId: ctx.chat.id,
      messageId: ctx.message.message_id,
      userId: ctx.from?.id,
      username: ctx.from?.username,
      userName: getDisplayName(ctx.from),
      text: ctx.message.text,
    });
    if (!handled && typeof next === 'function') return next();
  });

  return handler;
}

export function attachGamesToNodeTelegramBot(bot, config = {}) {
  const handler = createGamesBotHandler({
    sendPhoto: (chatId, photoBuffer, caption) =>
      bot.sendPhoto(
        chatId,
        photoBuffer,
        caption ? { caption } : {},
        { filename: 'game-card.png', contentType: 'image/png' }
      ),
    sendMessage: (chatId, text) => bot.sendMessage(chatId, text),
    reactToMessage: async (chatId, messageId, emoji) => {
      if (bot.token) {
        const res = await fetch(`https://api.telegram.org/bot${bot.token}/setMessageReaction`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ chat_id: chatId, message_id: messageId, reaction: [{ type: 'emoji', emoji }] }),
        });
        return res.json();
      }
    },
    ...config,
  });

  bot.on('message', async (msg) => {
    if (!msg.text) return;
    await handler.handleTextMessage({
      chatId: msg.chat.id,
      messageId: msg.message_id,
      userId: msg.from?.id,
      userName: getDisplayName(msg.from),
      text: msg.text,
    });
  });

  return handler;
}

export function attachGamesToGrammy(bot, config = {}) {
  const handler = createGamesBotHandler({
    sendPhoto: async (chatId, photoBuffer, caption, replyMarkup) => {
      const { InputFile } = await import('grammy');
      return bot.api.sendPhoto(
        chatId,
        new InputFile(photoBuffer, 'game-card.png'),
        caption ? { caption } : undefined
      );
    },
    sendMessage: (chatId, text) => bot.api.sendMessage(chatId, text),
    editMessageReplyMarkup: (chatId, messageId, replyMarkup) => bot.api.editMessageReplyMarkup(chatId, messageId, replyMarkup),
    reactToMessage: (chatId, messageId, emoji) =>
      bot.api.setMessageReaction(chatId, messageId, [{ type: 'emoji', emoji }]),
    ...config,
  });

  bot.on('message:text', async (ctx, next) => {
    const handled = await handler.handleTextMessage({
      chatId: ctx.chat.id,
      messageId: ctx.message.message_id,
      userId: ctx.from?.id,
      userName: getDisplayName(ctx.from),
      text: ctx.message.text,
    });
    if (!handled) await next();
  });

  return handler;
}
