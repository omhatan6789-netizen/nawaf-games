import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { brotliDecompressSync } from "node:zlib";
import { Resvg } from "@resvg/resvg-js";
import { InputFile } from "grammy";
import { addPoints } from "../points.js";
import { getBigGame, lockBigGame, unlockBigGame } from "./big-game-lock.js";

const dir = path.dirname(fileURLToPath(import.meta.url));
const packed = fs.readFileSync(path.join(dir, "assets", "nodots-words.br.b64"), "utf8").trim();
const words = JSON.parse(brotliDecompressSync(Buffer.from(packed, "base64")).toString("utf8"));
const sessions = new Map();
const ROUND_MS = 90000;
const POINTS_REWARD = 30;
const START_COMMANDS = new Set(["بدون نقاط", "بدون نقطه", "بدون نقطة", "لعبة بدون نقاط", "ابدا بدون نقاط", "ابدأ بدون نقاط"]);
const SUBSCRIPT = "₀₁₂₃₄₅₆₇₈₉";
const htmlEscape = value => String(value ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/\"/g, '&quot;');
const nameOf = user => [user?.first_name, user?.last_name].filter(Boolean).join(" ").trim() || user?.username || "لاعب";
const normalize = value => String(value || "").replace(/[\u064B-\u065F\u0670\u0640]/g, "").replace(/[أإآٱ]/g, "ا").replace(/ى/g, "ي").replace(/ة/g, "ه").replace(/[^\u0600-\u06FFa-zA-Z0-9\s]/g, " ").replace(/\s+/g, " ").trim();
function evaluate(guess, entry) {
  const a = normalize(guess), b = normalize(entry?.word);
  if (!a || !b) return "none";
  if (a === b) return "all";
  const answerWords = b.split(" ").filter(Boolean);
  if (answerWords.length < 2) return "none";
  return a.split(" ").some(word => answerWords.includes(word)) ? "partial" : "none";
}
function subscripts(number) {
  return String(Math.max(0, Number(number) || 0)).replace(/\d/g, digit => SUBSCRIPT[Number(digit)]);
}
function esc(value) {
  return String(value ?? "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;").replace(/'/g, "&apos;");
}
function splitLines(value) {
  const parts = String(value || "").trim().split(/\s+/);
  if (parts.length <= 2) return [parts.join(" ")];
  let best = 1, diff = Infinity;
  for (let i = 1; i < parts.length; i++) {
    const d = Math.abs(parts.slice(0, i).join(" ").length - parts.slice(i).join(" ").length);
    if (d < diff) { diff = d; best = i; }
  }
  return [parts.slice(0, best).join(" "), parts.slice(best).join(" ")];
}
function renderCard(entry) {
  const lines = splitLines(entry.dotless);
  const size = lines.length === 1 ? (lines[0].length > 10 ? 64 : lines[0].length > 7 ? 78 : 96) : (Math.max(...lines.map(x => x.length)) > 15 ? 48 : 58);
  const y = lines.length === 1 ? [275] : [235, 315];
  const text = lines.map((line, i) => {
    const value = esc(line);
    return '<text x="450" y="' + (y[i] + 5) + '" text-anchor="middle" fill="#020611" opacity=".8" font-family="DejaVu Sans" font-size="' + size + '" font-weight="bold">' + value + '</text><text x="450" y="' + y[i] + '" text-anchor="middle" fill="#fff" font-family="DejaVu Sans" font-size="' + size + '" font-weight="bold">' + value + '</text>';
  }).join("");
  const wordCount = Number(entry.wordCount) || String(entry.word).split(/\s+/).length;
  const letterCount = Number(entry.length) || [...String(entry.word).replace(/\s/g, "")].length;
  const svg = '<svg xmlns="http://www.w3.org/2000/svg" width="900" height="500" viewBox="0 0 900 500"><defs><linearGradient id="bg" x2="1" y2="1"><stop stop-color="#070d1a"/><stop offset=".5" stop-color="#172a4d"/><stop offset="1" stop-color="#060b16"/></linearGradient><linearGradient id="gold" x2="1" y2="1"><stop stop-color="#f7dc94"/><stop offset="1" stop-color="#a87931"/></linearGradient></defs><rect width="900" height="500" rx="30" fill="url(#bg)"/><rect x="20" y="20" width="860" height="460" rx="28" fill="none" stroke="url(#gold)" stroke-width="3"/><rect x="335" y="45" width="230" height="58" rx="15" fill="#142444" stroke="#e5bb76" stroke-width="2"/><text x="450" y="84" text-anchor="middle" fill="#fae09c" font-family="DejaVu Sans" font-size="30" font-weight="bold">بدون نقاط</text><rect x="80" y="130" width="740" height="245" rx="24" fill="#101f3b" stroke="#6b95d1" stroke-width="2"/>' + text + '<text x="450" y="425" text-anchor="middle" fill="#f3d488" font-family="DejaVu Sans" font-size="22">' + (wordCount > 1 ? "أعد النقاط واكتب الإجابة" : "أعد النقاط واكتب الكلمة") + '</text><text x="175" y="455" text-anchor="middle" fill="#f3d488" font-family="DejaVu Sans" font-size="18">الحروف: ' + letterCount + '</text><text x="725" y="455" text-anchor="middle" fill="#f3d488" font-family="DejaVu Sans" font-size="18">الكلمات: ' + wordCount + '</text></svg>';
  return new Resvg(svg, { font: { loadSystemFonts: true, defaultFontFamily: "DejaVu Sans" } }).render().asPng();
}
function renderSolvedCard(entry, winner) {
  const answer = esc(entry.word);
  const name = esc(winner);
  const svg = '<svg xmlns="http://www.w3.org/2000/svg" width="900" height="500" viewBox="0 0 900 500"><defs><linearGradient id="bg" x2="1" y2="1"><stop stop-color="#070d1a"/><stop offset=".5" stop-color="#172a4d"/><stop offset="1" stop-color="#060b16"/></linearGradient><linearGradient id="gold" x2="1" y2="1"><stop stop-color="#f7dc94"/><stop offset="1" stop-color="#a87931"/></linearGradient></defs><rect width="900" height="500" rx="30" fill="url(#bg)"/><rect x="20" y="20" width="860" height="460" rx="28" fill="none" stroke="url(#gold)" stroke-width="3"/><rect x="335" y="45" width="230" height="58" rx="15" fill="#142444" stroke="#e5bb76" stroke-width="2"/><text x="450" y="84" text-anchor="middle" fill="#fae09c" font-family="DejaVu Sans" font-size="30" font-weight="bold">بدون نقاط</text><rect x="80" y="130" width="740" height="245" rx="24" fill="#101f3b" stroke="#6b95d1" stroke-width="2"/><text x="450" y="245" text-anchor="middle" fill="#ffffff" font-family="DejaVu Sans" font-size="58" font-weight="bold">' + answer + '</text><text x="450" y="310" text-anchor="middle" fill="#7de0a5" font-family="DejaVu Sans" font-size="28" font-weight="bold">تم حل السؤال!</text><text x="450" y="425" text-anchor="middle" fill="#f3d488" font-family="DejaVu Sans" font-size="27">الفائز: ' + name + '</text></svg>';
  return new Resvg(svg, { font: { loadSystemFonts: true, defaultFontFamily: "DejaVu Sans" } }).render().asPng();
}
function winnerKeyboard(name) {
  return { inline_keyboard: [[{ text: name, callback_data: "nodots:solved" }]] };
}
function clearTimer(session) {
  if (session.timer) clearTimeout(session.timer);
  session.timer = null;
}
function pickWord(session) {
  let available = words.filter(word => !session.used.has(word.id));
  if (!available.length) {
    session.used.clear();
    available = words.filter(word => word.id !== session.currentWord?.id);
  }
  const chosen = available[Math.floor(Math.random() * available.length)];
  session.used.add(chosen.id);
  return chosen;
}
async function react(ctx, emoji) {
  try {
    await ctx.api.setMessageReaction(ctx.chat.id, ctx.message.message_id, [{ type: "emoji", emoji }]);
  } catch (error) {
    console.warn("NoDots reaction failed:", error?.description || error?.message || error);
  }
}
async function startRound(ctx, session) {
  const lock = getBigGame(ctx.chat.id);
  if (lock && lock.key !== "nodots") {
    await ctx.reply("⚠️ توجد لعبة جماعية أخرى شغالة في هذا القروب.");
    return false;
  }
  if (!lock && !lockBigGame(ctx.chat.id, "nodots", "لعبة بدون نقاط")) {
    await ctx.reply("⚠️ توجد لعبة جماعية أخرى شغالة في هذا القروب.");
    return false;
  }
  clearTimer(session);
  session.currentWord = pickWord(session);
  session.roundLocked = false;
  session.active = true;
  session.roundSeq += 1;
  const seq = session.roundSeq;
  try {
    const png = renderCard(session.currentWord);
    const sent = await ctx.api.sendPhoto(ctx.chat.id, new InputFile(png, "nodots.png"), { reply_markup: { inline_keyboard: [[{ text: "\u200B", callback_data: "nodots:solved" }]] } });
    session.cardMessageId = sent.message_id;
  } catch (error) {
    session.active = false;
    session.roundLocked = true;
    unlockBigGame(ctx.chat.id, "nodots");
    throw error;
  }
  session.timer = setTimeout(async () => {
    if (!session.active || session.roundLocked || session.roundSeq !== seq) return;
    session.active = false;
    session.roundLocked = true;
    session.timer = null;
    unlockBigGame(ctx.chat.id, "nodots");
    try {
      await ctx.api.sendMessage(ctx.chat.id, "⏱️ انتهى الوقت!\n\n✅ " + session.currentWord.word);
    } catch (error) {
      console.error("NoDots timeout message failed:", error);
    }
  }, ROUND_MS);
  session.timer.unref?.();
  return true;
}
export async function handleNodotsMessage(ctx) {
  const msg = ctx.message;
  const chat = ctx.chat;
  const user = ctx.from;
  const raw = msg?.text?.trim();
  if (!raw || !chat || !user || !["group", "supergroup"].includes(chat.type)) return false;
  const command = raw.replace(/\s+/g, " ").replace(/@\S+$/, "");
  let session = sessions.get(chat.id);
  if (START_COMMANDS.has(command)) {
    if (!session) {
      session = { chatId: chat.id, active: false, roundLocked: true, roundSeq: 0, currentWord: null, used: new Set(), timer: null };
      sessions.set(chat.id, session);
    }
    if (session.active && !session.roundLocked && session.currentWord) {
      const sent = await ctx.api.sendPhoto(chat.id, new InputFile(renderCard(session.currentWord), "nodots.png"), { reply_markup: { inline_keyboard: [[{ text: "\u200B", callback_data: "nodots:solved" }]] } });
      session.cardMessageId = sent.message_id;
      return true;
    }
    return await startRound(ctx, session);
  }
  if (!session?.active || session.roundLocked || !session.currentWord) return false;
  const result = evaluate(raw, session.currentWord);
  if (result === "partial") {
    await react(ctx, "👀");
    return true;
  }
  if (result !== "all") return false;

  session.roundLocked = true;
  session.active = false;
  clearTimer(session);
  unlockBigGame(chat.id, "nodots");
  await react(ctx, "👏");
  const winnerName = nameOf(user);
  if (session.cardMessageId) {
    try {
      await ctx.api.editMessageMedia(chat.id, session.cardMessageId, { type: "photo", media: new InputFile(renderSolvedCard(session.currentWord, winnerName), "nodots-solved.png") }, { reply_markup: winnerKeyboard(winnerName) });
    } catch (error) {
      console.warn("NoDots solved card edit failed:", error?.description || error?.message || error);
    }
  }
  let balance;
  try {
    balance = await addPoints(user, POINTS_REWARD);
  } catch (error) {
    console.error("NoDots points award failed:", error);
    await ctx.api.sendMessage(chat.id, "إجابة صحيحة!! " + htmlEscape(winnerName) + " 👏\\n\\n✅ " + htmlEscape(session.currentWord.word) + "\\n⚠️ تعذر إضافة النقاط حاليًا.", { parse_mode: "HTML" });
    return true;
  }
  await ctx.api.sendMessage(chat.id, "إجابة صحيحة!! " + htmlEscape(winnerName) + " 👏\\n\\n✅ " + htmlEscape(session.currentWord.word) + " <code>" + subscripts(balance) + "</code>", { parse_mode: "HTML" });
  return true;
}
export const nodotsWordsCount = words.length;
