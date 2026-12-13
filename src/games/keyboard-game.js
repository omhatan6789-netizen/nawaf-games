import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { InputFile } from "grammy";
import { getRankLevel } from "../ranks.js";
import { lockBigGame, unlockBigGame } from "./big-game-lock.js";

const here = path.dirname(fileURLToPath(import.meta.url));
const assetDir = path.join(here, "assets", "keyboard");
const words = JSON.parse(fs.readFileSync(path.join(assetDir, "words.json"), "utf8"));
const imageDir = path.join(assetDir, "images");
const games = new Map();
const TARGET = 10;
const ROUND_MS = 150_000;
const NEXT_ROUND_MS = 4_000;

const isGroup = chat => ["group", "supergroup"].includes(chat?.type);
const isAdmin = async (userId, chatId) => Number(await getRankLevel(userId, chatId)) >= 2;
const playerName = user => [user?.first_name, user?.last_name].filter(Boolean).join(" ").trim()
  || (user?.username ? "@" + user.username : "لاعب");
const normalize = value => String(value ?? "").trim().toLowerCase()
  .normalize("NFKC")
  .replace(/[\u064B-\u065F\u0670\u0640]/g, "")
  .replace(/[أإآٱ]/g, "ا").replace(/ى/g, "ي").replace(/ة/g, "ه")
  .replace(/[ؤئ]/g, "ء").replace(/\s+/g, "");

function stopTimers(game) {
  if (game.roundTimer) clearTimeout(game.roundTimer);
  if (game.nextTimer) clearTimeout(game.nextTimer);
  if (game.clueTimer) clearTimeout(game.clueTimer);
  game.roundTimer = null;
  game.nextTimer = null;
  game.clueTimer = null;
}

function getResults(game, final = false) {
  const players = [...game.players.values()].sort((a, b) => b.score - a.score || a.name.localeCompare(b.name));
  if (!players.length) return "لا يوجد لاعبون في اللعبة.";
  const heading = final ? "🏁 النتائج النهائية" : "📊 نتائج لعبة الكيبورد";
  return heading + "\n\n" + players.map((p, index) => {
    const remaining = Math.max(0, TARGET - p.score);
    return (index + 1) + ". " + p.name + " — " + p.score + "/" + TARGET
      + (final ? "" : " (باقي له " + remaining + " للفوز)");
  }).join("\n");
}

function pickWord(game) {
  let available = words.filter(item => !game.used.has(item.id));
  if (!available.length) {
    game.used.clear();
    available = [...words];
  }
  const selected = available[Math.floor(Math.random() * available.length)];
  game.used.add(selected.id);
  return selected;
}

async function finish(ctx, game, winner = null, manual = false) {
  if (game.finished) return;
  game.finished = true;
  game.active = false;
  stopTimers(game);
  const title = manual
    ? "🛑 تم إنهاء لعبة الكيبورد بواسطة المشرف."
    : winner ? "🏆 الفائز: " + (game.players.get(winner)?.name || "لاعب") : "🏁 انتهت لعبة الكيبورد.";
  await ctx.api.sendMessage(game.chatId, title + "\n\n" + getResults(game, true));
  games.delete(game.chatId);
  unlockBigGame(game.chatId, "keyboard");
}

async function nextRound(ctx, game) {
  if (!game.active || game.finished) return;
  stopTimers(game);
  const item = pickWord(game);
  const filePath = path.join(imageDir, item.id + ".png");
  if (!fs.existsSync(filePath)) {
    await ctx.api.sendMessage(game.chatId, "❌ صورة الكلمة غير موجودة: " + item.id);
    return finish(ctx, game, null, true);
  }
  game.current = item;
  game.locked = false;
  const photo = new InputFile(fs.readFileSync(filePath), item.id + ".png");
  await ctx.api.sendPhoto(game.chatId, photo, {
    caption: "⌨️ لعبة الكيبورد\n⏱️ أمامكم دقيقتان ونصف لتخمين الكلمة."
  });
  game.clueTimer = setTimeout(async () => {\n    if (!game.active || game.locked || game.finished || !item.clue) return;\n    await ctx.api.sendMessage(game.chatId, "💡 تلميح: " + item.clue);\n  }, 60_000);\n  game.clueTimer.unref?.();\n  game.roundTimer = setTimeout(async () => {
    if (!game.active || game.locked || game.finished) return;
    game.locked = true;
    await ctx.api.sendMessage(game.chatId,
      "⏰ انتهى وقت الصورة!\nالإجابة: " + item.word + "\n\nالصورة التالية بعد 4 ثوانٍ.");
    game.nextTimer = setTimeout(() => void nextRound(ctx, game), NEXT_ROUND_MS);
    game.nextTimer.unref?.();
  }, ROUND_MS);
  game.roundTimer.unref?.();
}

async function handleAnswer(ctx, game, answer) {
  if (!game.active || game.finished || game.locked || !game.current || !game.players.has(ctx.from.id)) return false;
  const accepted = [game.current.word, ...(game.current.extraAnswers || [])];
  if (!accepted.some(value => normalize(value) === normalize(answer))) return false;

  game.locked = true;
  stopTimers(game);
  const player = game.players.get(ctx.from.id);
  player.score += 1;
  if (player.score >= TARGET) {
    await ctx.api.sendMessage(game.chatId,
      "🎉 إجابة صحيحة!\n" + player.name + " — " + game.current.word
      + "\n🏆 وصل إلى " + TARGET + " نقاط وفاز باللعبة!");
    return finish(ctx, game, ctx.from.id);
  }
  await ctx.api.sendMessage(game.chatId,
    "✅ إجابة صحيحة!\n" + player.name + " — " + game.current.word
    + "\n🎯 نقاطك: " + player.score + "/" + TARGET
    + "\n📊 اكتب النتائج لمعرفة الترتيب.");
  game.nextTimer = setTimeout(() => void nextRound(ctx, game), NEXT_ROUND_MS);
  game.nextTimer.unref?.();
  return true;
}

export async function handleKeyboardGameMessage(ctx) {
  if (!ctx.chat || !ctx.from || !isGroup(ctx.chat) || typeof ctx.message?.text !== "string") return false;
  const text = ctx.message.text.trim().replace(/\s+/g, " ");
  let game = games.get(Number(ctx.chat.id));

  if (["الكيبورد", "لعبة الكيبورد", "لعبه الكيبورد"].includes(text)) {
    if (game) {
      await ctx.reply("⚠️ توجد لعبة كيبورد قائمة بالفعل في هذا القروب.");
      return true;
    }
    if (!await isAdmin(ctx.from.id, ctx.chat.id)) {
      await ctx.reply("❌ إنشاء لعبة الكيبورد للمشرفين فقط.");
      return true;
    }
    if (!lockBigGame(ctx.chat.id, "keyboard", "لعبة الكيبورد")) {
      await ctx.reply("⚠️ توجد لعبة جماعية أخرى قائمة بالفعل في هذا القروب.");
      return true;
    }
    game = {
      chatId: Number(ctx.chat.id),
      hostId: ctx.from.id,
      players: new Map(),
      used: new Set(),
      current: null,
      started: false,
      active: false,
      finished: false,
      locked: false,
      roundTimer: null,
      nextTimer: null
    };
    games.set(game.chatId, game);
    try {
      await ctx.reply(
        "<b>لعبة الكيبورد ⌨️</b>\n\nاكتب <code>دخول</code> للانضمام.\nاكتب <code>خروج</code> للمغادرة.\nالمشرف يكتب <code>.ابدا</code> لبدء اللعبة.",
        { parse_mode: "HTML" }
      );
    } catch (error) {
      games.delete(game.chatId);
      unlockBigGame(game.chatId, "keyboard");
      throw error;
    }
    return true;
  }

  if (!game) return false;

  if (text === "دخول") {
    if (game.started) {
      await ctx.reply("❌ بدأت اللعبة، لا يمكن الانضمام الآن.");
      return true;
    }
    if (game.players.has(ctx.from.id)) {
      await ctx.reply("⚠️ أنت داخل اللعبة بالفعل.");
      return true;
    }
    game.players.set(ctx.from.id, { id: ctx.from.id, name: playerName(ctx.from), score: 0 });
    await ctx.reply("✅ تم دخول " + playerName(ctx.from) + " إلى لعبة الكيبورد.\n👥 عدد اللاعبين: " + game.players.size);
    return true;
  }

  if (text === "خروج") {
    const player = game.players.get(ctx.from.id);
    if (!player) {
      await ctx.reply("❌ أنت لست داخل لعبة الكيبورد.");
      return true;
    }
    game.players.delete(ctx.from.id);
    await ctx.reply("🚪 تم خروجك من لعبة الكيبورد.");
    if (game.started) {
      await ctx.api.sendMessage(game.chatId, "🚪 غادر " + player.name + " اللعبة.");
      if (!game.players.size) await finish(ctx, game, null, true);
    }
    return true;
  }

  if (["النتائج", "النتايج"].includes(text)) {
    await ctx.reply(getResults(game));
    return true;
  }

  if (text === ".ابدا") {
    if (!await isAdmin(ctx.from.id, ctx.chat.id)) {
      await ctx.reply("❌ بدء اللعبة للمشرفين/الأدمن فقط.");
      return true;
    }
    if (game.started) {
      await ctx.reply("⚠️ اللعبة بدأت بالفعل.");
      return true;
    }
    if (!game.players.size) {
      await ctx.reply("❌ لازم يدخل لاعب واحد على الأقل قبل بدء اللعبة.");
      return true;
    }
    game.started = true;
    game.active = true;
    await ctx.reply(
      "<b>تم بدأ لعبة الكيبورد ⌨️</b>\n\n"
      + "هدف الفوز: <b>10</b>\n"
      + "وقت كل صورة: <b>دقيقتين ونص</b>\n\n"
      + "للدخول اكتب <code>دخول</code>\n"
      + "المشرف/الادمن يكتب <code>.ابدا</code> لبدء اللعبة.",
      { parse_mode: "HTML" }
    );
    await nextRound(ctx, game);
    return true;
  }

  if (text === ".انهاء") {
    if (!await isAdmin(ctx.from.id, ctx.chat.id)) {
      await ctx.reply("❌ إنهاء اللعبة للمشرفين/الأدمن فقط.");
      return true;
    }
    await finish(ctx, game, null, true);
    return true;
  }

  return handleAnswer(ctx, game, text);
}
