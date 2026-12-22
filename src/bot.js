import { Bot } from "grammy";
import { spawn } from "node:child_process";
import { handleAiAssistantMessage } from "./ai-assistant.js";
import { handlePoolGemsCommand } from "./pool-gems.js";
import { handleButtonColorMessage, applyButtonColors } from "./button-colors.js";
import { handlePointsMessage } from "./handlers/points.js";
import { recordGroupTextMessage } from "./activity.js";
import { handleActivityCommand, handleTopCallback } from "./handlers/activity-commands.js";
import { handleRankCommand } from "./handlers/ranks.js";
import { handleResetCommand, handleResetCallback } from "./handlers/reset-stats.js";
import { handleRoleManagementCommand, handleRolesClearCallback } from "./handlers/role-management.js";
import { handleCommandLockFlow, enforceCommandLock, handleUserPermissionCommand } from "./handlers/command-permissions.js";
import { handleReplyManagement, checkAutoReplies, hasReplySession } from "./replies.js";
import { handleBlockedWords, handleBlockedWordCallback, hasBlockedWordSession, cleanupBlockedWarningsLoop } from "./handlers/blocked-words.js";
import { handleModerationCommand, handleModerationCallback, handleRepetitionPunishmentCallback, handleMutedMessage, moderationExpiryLoop } from "./handlers/moderation.js";
import { handleRepetitionCommand, handleRepetitionMessage } from "./handlers/repetition.js";
import { handleDeleteMessages } from "./handlers/delete-messages.js";
import { handleUserIdCommand } from "./handlers/user-id.js";
import { handleProfileReplies } from "./profile-replies.js";
import { handleEconomyMessage, handleEconomyCallback } from "./handlers/economy.js";
import { handleEconomyExtraMessage, handleEconomyExtraCallback } from "./handlers/economy-extra.js";
import { handleMandatorySubscriptionCommand, enforceMandatorySubscription, recordPrivateStart } from "./mandatory-subscription.js";
import { handleEmojiReactionsMessage } from "./emoji-reactions.js";
import { handleStartCommand, handleStartEditorCommand, handleStartEditorCallback, handleStartEditorMessage, clearStartEditorSessionForCommand } from "./start-editor.js";
import { handleDeveloperPanelCommand, handleDeveloperPanelCallback, handleDeveloperPanelMessage, trackDeveloperBotChat } from "./developer-panel.js";
import { handleGamesManagerMessage } from "./handlers/games-manager.js";
import { handleInlineGamesQuery, handleInlineGameChosen } from "./inline-games.js";
import { handleCustomCommandManagement, resolveCustomAlias, hasCustomCommandSession } from "./custom-commands.js";
import { handleTemporaryMessages, handleTemporaryMessageCallback, startTemporaryMessageScheduler } from "./temporary-messages.js";
import { handleWhisperMessage, handleWhisperStart, handleWhisperCallback } from "./whispers.js";
import { handleYouTubeAudioMessage, handleYouTubeAudioCallback } from "./youtube-audio.js";
import { handleCommandsMenuMessage, handleCommandsMenuCallback } from "./commands-menu.js";
import { handleSendMessage } from "./send.js";
import { handleMiniAppPanelMessage, handleMiniAppPanelCallback } from "./mini-app-panel.js";
import { handleRpsMessage, handleRpsCallback } from "./games/rock-paper-scissors.js";
import { handleXoMessage, handleXoCallback } from "./games/xo.js";
import { handleHideAndSeekMessage, handleHideAndSeekCallback } from "./games/hide-and-seek.js";
import { handleBigGameRouterMessage } from "./games/big-game-router.js";
import { handleLiarMessage, handleLiarCallback } from "./games/liar.js";
import { handleWordRaceMessage, handleWordRaceCallback } from "./games/word-race.js";
import { handleLetterCellsMessage, handleLetterCellsCallback } from "./games/letter-cells.js";
import { handleImageQuizMessage, handleImageQuizPhoto, handleImageQuizCallback } from "./games/image-quiz.js";
import { handleKeyboardGameMessage } from "./games/keyboard-game.js";
import { handleNodotsMessage } from "./games/nodots-game.js";
import { attachTelegramGamesBot, handleTelegramGamesMessage } from "./games/telegram-games.js";
import { handleDemonNawafMessage, handleDemonNawafCallback, startDemonNawaf } from "./games/demon-nawaf.js";
import { createQuranGame } from "./games/quran-game.js";
import { createZallahGame } from "./games/zallah-game.js";
import { handlePenaltyMessage, handlePenaltyCallback } from "../telegram-bot/bot.ts";
import {
  handleUnoStartCommand,
  handleUnoHelpCommand,
  handleUnoMessage,
  handleUnoCallback,
  handleUnoInlineQuery,
  handleUnoChosenInlineResult,
} from "../telegram-uno-addon/unoPlugin.js";


const aliasExecutionKeys = new Set();

export function createBot() {
  const token = process.env.BOT_TOKEN;
  if (!token) {
    console.warn("BOT_TOKEN is not set; Telegram bot polling is disabled.");
    return null;
  }

  const bot = new Bot(token);

  attachTelegramGamesBot(bot);
  const quranGame = createQuranGame(bot);
  const zallahGame = createZallahGame(bot);
  bot.api.config.use(async (prev, method, payload, signal) => prev(method, await applyButtonColors(payload), signal));

  // In groups, attach normal bot replies to the message that triggered them.
  bot.use(async (ctx, next) => {
    if (["group", "supergroup"].includes(ctx.chat?.type) && ctx.msg?.message_id) {
      const originalReply = ctx.reply.bind(ctx);
      ctx.reply = (text, other = {}, ...rest) => originalReply(text, {
        ...other,
        reply_parameters: other?.reply_parameters ?? { message_id: ctx.msg.message_id },
      }, ...rest);
    }
    await next();
  });

  // Delete slash-prefixed messages after their handlers have run.
  bot.use(async (ctx, next) => {
    await next();
    const text = ctx.message?.text;
    if (typeof text === "string" && text.startsWith("/")) {
      try {
        await ctx.deleteMessage();
      } catch (error) {
        console.warn("Could not delete slash command:", error?.description || error?.message);
      }
    }
  });

  // Re-dispatch aliases as a fresh Telegram update so every handler type,
  // including multi-step and dedicated command handlers, runs normally.
  bot.use(async (ctx, next) => {
    const message = ctx.message;
    if (!message?.text || !ctx.chat?.id || !message.message_id) return next();
    // A pending add/delete flow must receive the exact text the user sends,
    // even when that text happens to match an existing alias.
    if (hasCustomCommandSession(ctx.from?.id)) return next();
    const managementText = message.text.trim().replace(/\s+/g, " ");
    if (["اضف امر", "مسح امر", "الاوامر المضافة", "مسح الاوامر المضافة", "اضف خلية الحروف", "حذف خلية الحروف"].includes(managementText)) return next();
    const key = `${ctx.chat.id}:${message.message_id}`;
    if (aliasExecutionKeys.has(key)) return next();

    let originalCommand = null;
    try {
      originalCommand = await resolveCustomAlias(message.text);
    } catch (error) {
      console.error("Loading custom command aliases failed:", error);
      return next();
    }
    if (!originalCommand || originalCommand === message.text) return next();

    aliasExecutionKeys.add(key);
    try {
      await bot.handleUpdate({
        ...ctx.update,
        message: { ...message, text: originalCommand },
      });
    } finally {
      aliasExecutionKeys.delete(key);
    }
  });


  bot.callbackQuery(/^nodots:solved$/, async (ctx) => { await ctx.answerCallbackQuery(); });
  bot.callbackQuery(/^tgames:noop$/, async (ctx) => { await ctx.answerCallbackQuery(); });

  bot.on("inline_query", async (ctx) => {
  if (await handleUnoInlineQuery(ctx)) return;
  return handleInlineGamesQuery(ctx, quranGame);
});
  bot.on("chosen_inline_result", async (ctx) => {
  if (await handleUnoChosenInlineResult(ctx)) return;
  return handleInlineGameChosen(ctx, quranGame);
});
  bot.callbackQuery(/^tmp:/, handleTemporaryMessageCallback);
  bot.callbackQuery(/^wh_(temp|open):/, handleWhisperCallback);
  bot.callbackQuery(/^ytpick:/, handleYouTubeAudioCallback);
  bot.callbackQuery(/^rps:/, handleRpsCallback);
  bot.callbackQuery(/^xo:/, handleXoCallback);
  bot.callbackQuery(/^(hide|search):/, handleHideAndSeekCallback);
  bot.callbackQuery(/^liar:/, handleLiarCallback);
  bot.callbackQuery(/^liar_vote:/, handleLiarCallback);
  bot.callbackQuery(/^liar_guess:/, handleLiarCallback);
  bot.callbackQuery(/^wr:/, handleWordRaceCallback);
  bot.callbackQuery(/^qw:/, quranGame.handleCallback);
  bot.callbackQuery(/^zl:/, zallahGame.handleCallback);
  bot.callbackQuery(/^hc:/, handleLetterCellsCallback);
  bot.callbackQuery(/^iq:/, handleImageQuizCallback);
  bot.callbackQuery(/^dn:/, handleDemonNawafCallback);
  bot.callbackQuery(/^uno_/, handleUnoCallback);
  bot.callbackQuery(/^penalty:/, async (ctx) => {
    if (!(await handlePenaltyCallback(ctx))) await ctx.answerCallbackQuery();
  });
  bot.callbackQuery(/^cmdmenu:/, async (ctx) => { await handleCommandsMenuCallback(ctx); });
  bot.callbackQuery(/^minipanel:/, async (ctx) => { await handleMiniAppPanelCallback(ctx); });

  bot.command("start", async (ctx) => {
    if (await handleUnoStartCommand(ctx)) return;
    if (String(ctx.match || "").trim() === "demon_nawaf") { await startDemonNawaf(ctx); return; }
    if (await handleWhisperStart(ctx)) return;
    try { await recordPrivateStart(ctx); }
    catch (error) { console.error("Recording private /start failed:", error); }
    await handleStartCommand(ctx);
  });

  bot.callbackQuery(/^tasliyat:bank:/, handleEconomyCallback);
  bot.callbackQuery(/^tasliyat:transfer_message:/, handleEconomyExtraCallback);
  bot.callbackQuery(/^topmenu:/, handleTopCallback);
  bot.callbackQuery(/^statsreset:/, handleResetCallback);
  bot.callbackQuery(/^roles_clear:/, handleRolesClearCallback);
  bot.callbackQuery(/^bw:/, handleBlockedWordCallback);
  bot.callbackQuery(/^moderation:clear:/, handleModerationCallback);
  bot.callbackQuery(/^repetition_punish:/, handleRepetitionPunishmentCallback);
  bot.callbackQuery(/^startedit:/, handleStartEditorCallback);
  bot.callbackQuery(/^devpanel:/, handleDeveloperPanelCallback);
  bot.on("my_chat_member", trackDeveloperBotChat);
  bot.hears("تعديل ستارت", handleStartEditorCommand);

  bot.command("help", async (ctx) => {
    if (await handleUnoHelpCommand(ctx)) return;
    return handleCommandsMenuMessage(ctx);
  });

  let unoStickerSetupRunning = false;
  bot.command("setup_uno_stickers", async (ctx) => {
    if (String(ctx.from?.id || "") !== String(process.env.OWNER_ID || "")) return;
    if (unoStickerSetupRunning) { await ctx.reply("UNO sticker setup is already running."); return; }
    unoStickerSetupRunning = true;
    await ctx.reply("بدأ رفع ملصقات UNO...");
    const child = spawn(process.execPath, ["telegram-uno-addon/setupStickers.js"], { cwd: process.cwd(), env: process.env, stdio: ["ignore", "pipe", "pipe"] });
    let output = "";
    child.stdout.on("data", chunk => { output = (output + chunk.toString()).slice(-12000); console.log("[UNO_STICKER_SETUP]", chunk.toString().trim()); });
    child.stderr.on("data", chunk => console.error("[UNO_STICKER_SETUP_ERROR]", chunk.toString().trim()));
    child.on("close", async code => {
      unoStickerSetupRunning = false;
      console.log("[UNO_STICKER_SETUP_RESULT]", output);
      try { await ctx.api.sendMessage(ctx.chat.id, code === 0 ? "انتهى رفع ملصقات UNO. جاري التحقق من النتائج." : "فشل رفع ملصقات UNO. راجع سجل التشغيل."); } catch {}
    });
  });

  bot.command("ping", async (ctx) => {
    await ctx.reply("البوت يعمل ✅");
  });

  bot.on("message", async (ctx) => {
    try {
      clearStartEditorSessionForCommand(ctx);
      if (await handleUnoMessage(ctx)) return;

      if (await handlePoolGemsCommand(ctx)) return;
      if (await handleButtonColorMessage(ctx)) return;
      if (await handleSendMessage(ctx)) return;
      if (await handleMiniAppPanelMessage(ctx)) return;
      if (await handleCustomCommandManagement(ctx)) return;
      if (await handleTemporaryMessages(ctx)) return;
      if (await handleWhisperMessage(ctx)) return;
      if (await handleYouTubeAudioMessage(ctx)) return;
      if (await handleRpsMessage(ctx)) return;
      if (await handleXoMessage(ctx)) return;
      if (await handleLiarMessage(ctx)) return;
      if (await handleWordRaceMessage(ctx)) return;
      if (await handlePenaltyMessage(ctx)) return;
      if (await quranGame.handleMessage(ctx)) return;
      if (await zallahGame.handleMessage(ctx)) return;
      if (await handleLetterCellsMessage(ctx)) return;
      if (await handleKeyboardGameMessage(ctx)) return;
      if (await handleNodotsMessage(ctx)) return;
      if (await handleTelegramGamesMessage(ctx)) return;
      if (await handleImageQuizMessage(ctx)) return;
      if (await handleImageQuizPhoto(ctx)) return;
      if (await handleDemonNawafMessage(ctx)) return;
      if (await handleBigGameRouterMessage(ctx)) return;
      if (await handleHideAndSeekMessage(ctx)) return;
      if (await handleDeveloperPanelMessage(ctx)) return;
      if (await handleDeveloperPanelCommand(ctx)) return;
      if (await handleMandatorySubscriptionCommand(ctx)) return;
      if (await enforceMandatorySubscription(ctx)) return;
      if (await handleEmojiReactionsMessage(ctx)) return;
      if (await handleGamesManagerMessage(ctx)) return;
      recordGroupTextMessage(ctx);
      if (await handleMutedMessage(ctx)) return;
      if (hasBlockedWordSession(ctx.from?.id, ctx.chat?.id) || await handleBlockedWords(ctx)) return;
      if (await handleCommandLockFlow(ctx)) return;

      if (hasReplySession(ctx.from?.id)) {
        await handleReplyManagement(ctx);
        return;
      }

      if (await handleEconomyExtraMessage(ctx)) return;
      if (typeof ctx.message?.text !== "string") return;
      if (await handleUserPermissionCommand(ctx)) return;
      if (await handleEconomyMessage(ctx)) return;
      if (await handleProfileReplies(ctx)) return;
      if (await enforceCommandLock(ctx)) return;
      if (await handleReplyManagement(ctx)) return;

      if (await handleRepetitionCommand(ctx)) return;
      await handleRoleManagementCommand(ctx);
      if (await handleModerationCommand(ctx)) return;
      if (await handleDeleteMessages(ctx)) return;
      if (await handleUserIdCommand(ctx)) return;
      await handleResetCommand(ctx);
      await handleRankCommand(ctx);
      await handleActivityCommand(ctx);
      await handlePointsMessage(ctx);
      await checkAutoReplies(ctx);
      await handleRepetitionMessage(ctx);
      if (await handleStartEditorMessage(ctx)) return;
      if (await handleAiAssistantMessage(ctx)) return;
    } catch (error) {
      console.error("Message handler failed:", error);
      try { await ctx.reply("❌ حصل خطأ أثناء تنفيذ الأمر، حاول مرة ثانية."); } catch {}
    }
  });

  startTemporaryMessageScheduler(bot.api);
  cleanupBlockedWarningsLoop().catch(error => console.error("Blocked warnings loop failed:", error));
  moderationExpiryLoop(bot).catch(error => console.error("Moderation expiry loop failed:", error));
  bot.catch((err) => {
    const cause = err?.error;
    console.error("Telegram bot error:", cause?.description || cause?.message || err?.message || "Unknown Telegram error");
  });
  return bot;
}
