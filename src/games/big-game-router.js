import { activeHideGames, joinHideGame, beginHideGame, endHideGame } from "./hide-and-seek.js";
import { getBigGame } from "./big-game-lock.js";
import { activeLiarGames, joinLiarGame, leaveLiarGame, beginLiarGame, endLiarGame, forceLiarVoting } from "./liar.js";
import { activeWordRaces, handleWordRaceRouter } from "./word-race.js";
import { activeImageQuizzes, handleImageQuizRouter } from "./image-quiz.js";

export function getActiveBigGame(chatId) {
  const active = getBigGame(chatId);
  if (!active) return null;
  if (active.key === "hide" && activeHideGames.has(Number(chatId))) return "hide";
  if (active.key === "liar" && activeLiarGames.has(Number(chatId))) return "liar";
  if (active.key === "word_race" && activeWordRaces.has(Number(chatId))) return "word_race";
  if (active.key === "image_quiz" && activeImageQuizzes.has(Number(chatId))) return "image_quiz";
  return active.key;
}

export async function handleBigGameRouterMessage(ctx) {
  const text = ctx.message?.text?.trim().replace(/\s+/g, " ");
  if (!text || !ctx.chat || !ctx.from) return false;
  const game = getActiveBigGame(ctx.chat.id);
  if (!game) return false;

  if (text === "دخول") {
    if (game === "hide") return joinHideGame(ctx);
    if (game === "liar") return joinLiarGame(ctx);
    if (game === "word_race") return handleWordRaceRouter(ctx, text);
    if (game === "image_quiz") return handleImageQuizRouter(ctx, text);
    return false;
  }
  if (text === ".خروج" || text === "خروج") {
    if (game === "liar") return leaveLiarGame(ctx);
    if (game === "word_race") return handleWordRaceRouter(ctx, text);
    if (game === "image_quiz") return handleImageQuizRouter(ctx, text);
    return false;
  }
  if (text === ".ابدا") {
    if (game === "hide") return beginHideGame(ctx);
    if (game === "liar") return beginLiarGame(ctx);
    if (game === "word_race") return handleWordRaceRouter(ctx, text);
    if (game === "image_quiz") return handleImageQuizRouter(ctx, text);
    return false;
  }
  if (text === ".فزعة") {
    return false;
  }
  if (text === ".وزع") {
    if (game === "word_race") return handleWordRaceRouter(ctx, text);
    return false;
  }
  if (text === ".كمل") {
    if (game === "word_race") return handleWordRaceRouter(ctx, text);
    if (game === "image_quiz") return handleImageQuizRouter(ctx, text);
    return false;
  }
  if (/^\.(?:احمر|ازرق)(?:\s+\d+\*?)+$/.test(text)) {
    if (game === "word_race") return handleWordRaceRouter(ctx, text);
    return false;
  }
  if (text === ".اضافة" || /^\.اضافة\s+(?:احمر|ازرق|اخضر|اصفر)$/.test(text)) {
    if (game === "word_race") return handleWordRaceRouter(ctx, text);
    if (game === "image_quiz") return handleImageQuizRouter(ctx, text);
    return false;
  }
  if (text === ".التصويت") {
    if (game === "liar") return forceLiarVoting(ctx);
    return false;
  }
  if (text === ".انهاء") {
    if (game === "hide") return endHideGame(ctx);
    if (game === "liar") return endLiarGame(ctx);
    if (game === "word_race") return handleWordRaceRouter(ctx, text);
    if (game === "image_quiz") return handleImageQuizRouter(ctx, text);
    return false;
  }
  return false;
}
