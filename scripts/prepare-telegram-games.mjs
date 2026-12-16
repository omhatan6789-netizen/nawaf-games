import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
const root = process.cwd();
const zip = path.join(root, 'imports', 'telegram-games-bot.zip');
const temp = path.join(root, '.tmp-telegram-games');
const source = path.join(temp, 'telegram-games-bot');
const dest = path.join(root, 'src', 'games', 'assets', 'telegram-games-bot');
if (!fs.existsSync(zip)) throw new Error('Missing imports/telegram-games-bot.zip');
fs.rmSync(temp, { recursive: true, force: true });
fs.mkdirSync(temp, { recursive: true });
execFileSync('unzip', ['-q', '-o', zip, '-d', temp]);
for (const file of ['gamesBotEngine.js', 'renderCards.js', 'gamesData.json']) {
  if (!fs.existsSync(path.join(source, file))) throw new Error('Missing addon file: ' + file);
}
fs.rmSync(dest, { recursive: true, force: true });
fs.mkdirSync(dest, { recursive: true });
for (const file of ['gamesBotEngine.js', 'renderCards.js', 'gamesData.json']) fs.copyFileSync(path.join(source, file), path.join(dest, file));
fs.cpSync(path.join(source, 'fonts'), path.join(dest, 'fonts'), { recursive: true });
const enginePath = path.join(dest, 'gamesBotEngine.js');
let engine = fs.readFileSync(enginePath, 'utf8');
function replaceOnce(before, after, label) {
  if (engine.includes(before)) {
    engine = engine.replace(before, after);
    return;
  }
  const fallbackNeedles = {
    'flags points': 'round.entry.country',
    'word games points': 'round.entry.answers[0]',
    'scramble points': 'round.entry.word',
  };
  const needle = fallbackNeedles[label];
  if (needle) {
    const line = engine.split('\n').find((value) => value.includes('إجابة صحيحة!!') && value.includes(needle));
    if (line) {
      engine = engine.replace(line, after);
      return;
    }
  }
  throw new Error('Could not patch ' + label);
}
replaceOnce("import { renderGameCardPng } from './renderCards.js';",
"import { renderGameCardPng } from './renderCards.js';\nimport { getBigGame, lockBigGame, unlockBigGame } from '../../big-game-lock.js';\nimport { addPoints } from '../../../points.js';", 'big-game lock and points imports');
replaceOnce("  reactToMessage,\n  roundTimeoutMs = 90000,", "  reactToMessage,\n  editMessageReplyMarkup,\n  roundTimeoutMs = 90000,", 'edit markup option');
replaceOnce("  async function startGameRound(chatId, gameId) {\n    const session = getOrCreateSession(chatId);",
"  async function startGameRound(chatId, gameId) {\n    const activeLock = getBigGame(chatId);\n    if (activeLock && activeLock.key !== 'telegram-games') { await sendMessage(chatId, '⚠️ توجد لعبة جماعية أخرى شغالة في هذا القروب.'); return null; }\n    if (!activeLock && !lockBigGame(chatId, 'telegram-games', 'تحديات الصور')) { await sendMessage(chatId, '⚠️ توجد لعبة جماعية أخرى شغالة في هذا القروب.'); return null; }\n    const session = getOrCreateSession(chatId);", 'exclusive game lock');
replaceOnce("    const sent = await sendPhoto(chatId, pngBuffer, '');",
"    const sent = await sendPhoto(chatId, pngBuffer, '', { inline_keyboard: [[{ text: '\\u200B', callback_data: 'tgames:noop' }]] });", 'initial blank winner button');
replaceOnce("      session.active = false;\n      const answerLabel = getRoundAnswerText(round);",
"      session.active = false;\n      unlockBigGame(chatId, 'telegram-games');\n      const answerLabel = getRoundAnswerText(round);", 'timeout lock release');
replaceOnce("  async function handleTextMessage({ chatId, messageId, userName, text }) {",
"  async function handleTextMessage({ chatId, messageId, userId, username, userName, text }) {", 'user identity');
replaceOnce("const data = JSON.parse(fs.readFileSync(dataPath, 'utf8'));", "const data = JSON.parse(fs.readFileSync(dataPath, 'utf8'));\n  const formatPoints = (value) => String(Math.max(0, Number(value) || 0)).replace(/\\d/g, digit => '₀₁₂₃₄₅₆₇₈₉'[Number(digit)]);\n  const escapeHtml = (value) => String(value ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/\\\"/g, '&quot;');", 'points formatter');
replaceOnce("await sendMessage(chatId, `إجابة صحيحة!! ${displayName} 👏\n\n✅ ${round.entry.country}`);", "const balance = await addPoints({ id: userId, username, first_name: displayName, is_bot: false }, 30);\n        await sendMessage(chatId, `إجابة صحيحة!! ${escapeHtml(displayName)} 👏\n\n✅ ${escapeHtml(round.entry.country)} <code>${formatPoints(balance)}</code>`, { parse_mode: 'HTML' });", 'flags points');
replaceOnce("await sendMessage(chatId, `إجابة صحيحة!! ${displayName} 👏\n\n✅ ${round.entry.answers[0]}`);", "const balance = await addPoints({ id: userId, username, first_name: displayName, is_bot: false }, 30);\n        await sendMessage(chatId, `إجابة صحيحة!! ${escapeHtml(displayName)} 👏\n\n✅ ${escapeHtml(round.entry.answers[0])} <code>${formatPoints(balance)}</code>`, { parse_mode: 'HTML' });", 'word games points');
replaceOnce("await sendMessage(chatId, `إجابة صحيحة!! ${escapeHtml(displayName)} 👏\n\n✅ ${round.entry.word}`);", "const balance = await addPoints({ id: userId, username, first_name: displayName, is_bot: false }, 30);\n        await sendMessage(chatId, `إجابة صحيحة!! ${escapeHtml(displayName)} 👏\n\n✅ ${escapeHtml(round.entry.word)} <code>${formatPoints(balance)}</code>`, { parse_mode: 'HTML' });", 'scramble points');
const winnerCode = "        unlockBigGame(chatId, 'telegram-games');\n        if (round.messageId && editMessageReplyMarkup && userId) {\n          const profileUrl = username ? 'https://t.me/' + username : 'tg://user?id=' + userId;\n          await editMessageReplyMarkup(chatId, round.messageId, { inline_keyboard: [[{ text: displayName, url: profileUrl }]] });\n        }";
const marker = "        clearTimers(session);\n        await safeReact(chatId, messageId, '👏');";
if (engine.split(marker).length - 1 !== 3) throw new Error('Expected three winner branches');
engine = engine.replaceAll(marker, "        clearTimers(session);\n" + winnerCode + "\n        await safeReact(chatId, messageId, '👏');");
replaceOnce("      userId: ctx.from?.id,\n      userName: getDisplayName(ctx.from),",
"      userId: ctx.from?.id,\n      username: ctx.from?.username,\n      userName: getDisplayName(ctx.from),", 'grammy user identity');
replaceOnce("    sendPhoto: async (chatId, photoBuffer, caption) => {",
"    sendPhoto: async (chatId, photoBuffer, caption, replyMarkup) => {", 'grammy sendPhoto signature');
replaceOnce("        caption ? { caption } : undefined",
"        { ...(caption ? { caption } : {}), ...(replyMarkup ? { reply_markup: replyMarkup } : {}) }", 'grammy sendPhoto markup');
replaceOnce("    sendMessage: (chatId, text) => bot.api.sendMessage(chatId, text),",
"    sendMessage: (chatId, text) => bot.api.sendMessage(chatId, text),\n    editMessageReplyMarkup: (chatId, messageId, replyMarkup) => bot.api.editMessageReplyMarkup(chatId, messageId, replyMarkup),", 'grammy edit markup adapter');
fs.writeFileSync(enginePath, engine, 'utf8');
console.log('Prepared five Telegram image games and assets.');
