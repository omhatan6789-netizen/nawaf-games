import { InputFile } from "grammy";
import { createGamesBotHandler } from "./assets/telegram-games-bot/gamesBotEngine.js";

const handler = createGamesBotHandler({
  sendPhoto: (chatId, photoBuffer, caption, replyMarkup) =>
    globalThis.__telegramGamesBot.api.sendPhoto(
      chatId,
      new InputFile(photoBuffer, "game-card.png"),
      { ...(caption ? { caption } : {}), ...(replyMarkup ? { reply_markup: replyMarkup } : {}) }
    ),
  sendMessage: (chatId, text) => globalThis.__telegramGamesBot.api.sendMessage(chatId, text),
  reactToMessage: (chatId, messageId, emoji) =>
    globalThis.__telegramGamesBot.api.setMessageReaction(chatId, messageId, [{ type: "emoji", emoji }]),
  editMessageReplyMarkup: (chatId, messageId, replyMarkup) =>
    globalThis.__telegramGamesBot.api.editMessageReplyMarkup(chatId, messageId, replyMarkup),
});

export function attachTelegramGamesBot(bot) {
  globalThis.__telegramGamesBot = bot;
  return handler;
}

export async function handleTelegramGamesMessage(ctx) {
  if (!ctx.chat || !ctx.from || !["group", "supergroup"].includes(ctx.chat.type)) return false;
  if (typeof ctx.message?.text !== "string") return false;
  return handler.handleTextMessage({
    chatId: ctx.chat.id,
    messageId: ctx.message.message_id,
    userId: ctx.from.id,
    username: ctx.from.username,
    userName: [ctx.from.first_name, ctx.from.last_name].filter(Boolean).join(" ").trim() || ctx.from.username || "لاعب",
    text: ctx.message.text,
  });
}

export const telegramGamesBankStats = handler.getBankStats();
