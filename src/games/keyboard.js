import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { InputFile } from "grammy";
import { getRankLevel } from "../ranks.js";
import { lockBigGame, unlockBigGame } from "./big-game-lock.js";

const here = path.dirname(fileURLToPath(import.meta.url));
const words = JSON.parse(fs.readFileSync(path.join(here, "assets/keyboard/words.json"), "utf8"));
const images = path.join(here, "assets/keyboard/images");
const sessions = new Map();
const TARGET = 10;
const ROUND_MS = 150000;
const HINT_MS = 60000;
const NEXT_MS = 5000;

const normalize = value => String(value || "").trim().toLowerCase()
  .replace(/[\u064B-\u065F\u0670\u0640]/g, "")
  .replace(/[أإآٱ]/g, "ا").replace(/ة/g, "ه").replace(/ى/g, "ي")
  .replace(/[ؤئ]/g, "ء").replace(/^ال(?=[أ-يءا])/g, "").replace(/\s+/g, "");
const group = chat => ["group", "supergroup"].includes(chat?.type);
const nameOf = user => [user?.first_name, user?.last_name].filter(Boolean).join(" ").trim() || (user?.username ? "@" + user.username : "لاعب");
const stateOf = chatId => sessions.get(Number(chatId));
const admin = async (userId, chatId) => Number(await getRankLevel(userId, chatId)) >= 2;

function clearTimers(s) {
  if (s.roundTimer) clearTimeout(s.roundTimer);
  if (s.nextTimer) clearTimeout(s.nextTimer);
  s.roundTimer = s.nextTimer = null;
}
function markup(s) {
  const rows = [];
  if (!s.started) rows.push([{ text: "انضمام للعبة 👥", callback_data: "kb:join" }], [{ text: "🚀 بدء اللعبة", callback_data: "kb:start" }]);
  else rows.push([{ text: "💡 تلميح", callback_data: "kb:hint" }, { text: "📊 النتائج", callback_data: "kb:results" }]);
  rows.push([{ text: "🚪 خروج", callback_data: "kb:leave" }, { text: "🛑 إنهاء اللعبة", callback_data: "kb:end" }]);
  return { inline_keyboard: rows };
}
function scores(s, final = false) {
  const players = [...s.players.values()].sort((a,b) => b.score - a.score);
  return players.length
    ? (final ? "🏁 النتائج النهائية" : "📊 نتائج لعبة الكيبورد") + "\n\n" + players.map((p,i) => `${i+1}. ${p.name} — ${p.score} / ${TARGET}`).join("\n")
    : (final ? "لم يشارك أي لاعب." : "لا توجد نتائج حتى الآن.");
}
function lobby(s) {
  const list = [...s.players.values()].map((p,i) => `${i+1}. ${p.name}`).join("\n") || "لا يوجد لاعبون حتى الآن";
  return `⌨️ لعبة الكيبورد\n\n👑 المنظّم: ${s.hostName}\n\n👥 اللاعبون (${s.players.size}):\n${list}\n\nينضم اللاعبون من زر «انضمام للعبة»، وبعدها يبدأ المنظّم اللعبة.\n\n🏆 أول لاعب يصل إلى ${TARGET} نقاط يفوز.`;
}
async function refreshLobby(ctx,s) {
  if (s.lobbyId) await ctx.api.editMessageText(s.chatId,s.lobbyId,lobby(s),{reply_markup:markup(s)}).catch(()=>{});
}
function nextWord(s) {
  let available = words.filter(w => !s.used.has(w.id));
  if (!available.length) { s.used.clear(); available = s.current ? words.filter(w => w.id !== s.current.id) : [...words]; }
  const word = available[Math.floor(Math.random()*available.length)];
  s.used.add(word.id);
  return word;
}
async function finish(ctx,s,winner=null,manual=false) {
  if (s.finished) return;
  s.finished = true; s.active = false; clearTimers(s);
  const champion = winner ? s.players.get(Number(winner)) : null;
  const heading = manual ? "🛑 تم إنهاء لعبة الكيبورد بواسطة المشرف." : champion ? `🏆 الفائز: ${champion.name}` : "🏁 انتهت لعبة الكيبورد.";
  await ctx.api.sendMessage(s.chatId,`${heading}\n\n${scores(s,true)}`);
  sessions.delete(Number(s.chatId));
  unlockBigGame(s.chatId,"keyboard");
}
async function sendRound(ctx,s) {
  if (!s.active) return;
  clearTimers(s);
  const entry = nextWord(s);
  const image = path.join(images,`${entry.id}.png`);
  if (!fs.existsSync(image)) return finish(ctx,s,null,true);
  s.current = entry; s.roundAt = Date.now(); s.locked = false; s.hintUsed = false;
  await ctx.api.sendPhoto(s.chatId,new InputFile(fs.readFileSync(image),`${entry.id}.png`));
  s.roundTimer = setTimeout(async () => {
    if (!s.active || s.locked) return;
    s.locked = true;
    await ctx.api.sendMessage(s.chatId,`⏰ انتهى وقت الصورة!\n\nالإجابة: ${s.current.word}\n\nالصورة التالية بعد 5 ثوانٍ.`);
    s.nextTimer = setTimeout(() => void sendRound(ctx,s),NEXT_MS);
    s.nextTimer.unref?.();
  },ROUND_MS);
  s.roundTimer.unref?.();
}
async function hint(ctx,s) {
  if (!s.active || !s.current || s.locked) return ctx.answerCallbackQuery({text:"لا توجد صورة نشطة الآن."});
  if (!s.players.has(ctx.from.id)) return ctx.answerCallbackQuery({text:"انضم للعبة أولًا.",show_alert:true});
  const left = HINT_MS - (Date.now()-s.roundAt);
  if (left > 0) return ctx.answerCallbackQuery({text:`التلميح يفتح بعد ${Math.ceil(left/1000)} ثانية.`,show_alert:true});
  if (s.hintUsed) return ctx.answerCallbackQuery({text:"تم استخدام التلميح لهذه الصورة."});
  s.hintUsed = true;
  await ctx.answerCallbackQuery({text:"تم إرسال التلميح."});
  await ctx.api.sendMessage(s.chatId,`💡 تلميح:\nالحرف الأول: (${s.current.word[0] || ""})\nالتصنيف: ${s.current.category}`);
}
async function answer(ctx,s,text) {
  if (!s.active || s.locked || !s.current || !s.players.has(ctx.from.id)) return false;
  const accepted = [s.current.word,...(s.current.extraAnswers || [])].some(a => normalize(a) === normalize(text));
  if (!accepted) return false;
  s.locked = true; clearTimers(s);
  const p = s.players.get(ctx.from.id); p.score++;
  if (p.score >= TARGET) { await finish(ctx,s,ctx.from.id); return true; }
  await ctx.api.sendMessage(s.chatId,`أحسنت!! يا ${p.name}\n\nالإجابة: ${s.current.word}\n\n🎯 نقاطك: ${p.score} / ${TARGET}`);
  s.nextTimer = setTimeout(() => void sendRound(ctx,s),NEXT_MS);
  s.nextTimer.unref?.();
  return true;
}

export async function handleKeyboardGameMessage(ctx) {
  if (!ctx.chat || !ctx.from || !group(ctx.chat) || typeof ctx.message?.text !== "string") return false;
  const text = ctx.message.text.trim().replace(/\s+/g," ");
  let s = stateOf(ctx.chat.id);
  if (["الكيبورد","كيبورد","لعبة الكيبورد"].includes(text)) {
    if (s) { await ctx.reply("⚠️ توجد لعبة كيبورد قائمة بالفعل في هذا القروب."); return true; }
    if (!await admin(ctx.from.id,ctx.chat.id)) { await ctx.reply("❌ إنشاء لعبة الكيبورد للمشرفين فقط."); return true; }
    if (!lockBigGame(ctx.chat.id,"keyboard","لعبة الكيبورد")) { await ctx.reply("⚠️ توجد لعبة جماعية أخرى قائمة بالفعل في هذا القروب."); return true; }
    s = {chatId:Number(ctx.chat.id),hostId:ctx.from.id,hostName:nameOf(ctx.from),players:new Map(),started:false,active:false,finished:false,current:null,used:new Set(),roundAt:0,locked:false,hintUsed:false,roundTimer:null,nextTimer:null,lobbyId:null};
    sessions.set(Number(ctx.chat.id),s);
    try { const msg = await ctx.reply(lobby(s),{reply_markup:markup(s)}); s.lobbyId = msg.message_id; }
    catch (e) { sessions.delete(Number(ctx.chat.id)); unlockBigGame(ctx.chat.id,"keyboard"); throw e; }
    return true;
  }
  if (!s) return false;
  if (["خروج من الكيبورد","انسحاب الكيبورد"].includes(text)) {
    if (!s.players.has(ctx.from.id)) return false;
    const p=s.players.get(ctx.from.id); s.players.delete(ctx.from.id);
    await ctx.reply("🚪 تم خروجك من لعبة الكيبورد.");
    if (!s.started) await refreshLobby(ctx,s);
    else if (!s.players.size) await finish(ctx,s,null,true);
    else await ctx.api.sendMessage(s.chatId,`🚪 خرج ${p.name} من اللعبة.`);
    return true;
  }
  if (["النتائج","النتايج","النقاط","نتائج الكيبورد"].includes(text)) { await ctx.reply(scores(s)); return true; }
  if (["هنت","تلميح"].includes(text) && s.active && s.current && !s.locked && s.players.has(ctx.from.id)) {
    const left=HINT_MS-(Date.now()-s.roundAt);
    if (left>0) await ctx.reply(`⏳ التلميح يفتح بعد ${Math.ceil(left/1000)} ثانية.`);
    else if (s.hintUsed) await ctx.reply("تم استخدام التلميح لهذه الصورة.");
    else { s.hintUsed=true; await ctx.reply(`💡 تلميح:\nالحرف الأول: (${s.current.word[0] || ""})\nالتصنيف: ${s.current.category}`); }
    return true;
  }
  if (["انهاء الكيبورد","ايقاف الكيبورد","انهاء","ايقاف"].includes(text) && !s.finished) {
    if (!await admin(ctx.from.id,ctx.chat.id)) { await ctx.reply("❌ إنهاء اللعبة للمشرفين فقط."); return true; }
    await finish(ctx,s,null,true); return true;
  }
  return answer(ctx,s,text);
}

export async function handleKeyboardGameCallback(ctx) {
  const data=ctx.callbackQuery?.data || "";
  if (!data.startsWith("kb:")) return false;
  const chatId=ctx.callbackQuery.message?.chat?.id;
  const s=chatId ? stateOf(chatId) : null;
  if (!s) { await ctx.answerCallbackQuery({text:"لا توجد لعبة كيبورد نشطة.",show_alert:true}); return true; }
  if (data==="kb:join") {
    if (s.started) await ctx.answerCallbackQuery({text:"اللعبة بدأت، لا يمكن الانضمام الآن.",show_alert:true});
    else if (s.players.has(ctx.from.id)) await ctx.answerCallbackQuery({text:"أنت منضم بالفعل."});
    else { s.players.set(ctx.from.id,{id:ctx.from.id,name:nameOf(ctx.from),score:0}); await ctx.answerCallbackQuery({text:"تم انضمامك للعبة!"}); await refreshLobby(ctx,s); }
    return true;
  }
  if (data==="kb:leave") {
    const p=s.players.get(ctx.from.id);
    if (!p) await ctx.answerCallbackQuery({text:"أنت لست ضمن اللاعبين."});
    else { s.players.delete(ctx.from.id); await ctx.answerCallbackQuery({text:"خرجت من اللعبة."}); if (!s.started) await refreshLobby(ctx,s); else if (!s.players.size) await finish(ctx,s,null,true); else await ctx.api.sendMessage(chatId,`🚪 خرج ${p.name} من اللعبة.`); }
    return true;
  }
  if (data==="kb:start") {
    if (s.started) await ctx.answerCallbackQuery({text:"اللعبة بدأت بالفعل."});
    else if (!await admin(ctx.from.id,chatId)) await ctx.answerCallbackQuery({text:"بدء اللعبة للمشرفين فقط.",show_alert:true});
    else if (!s.players.size) await ctx.answerCallbackQuery({text:"لازم ينضم لاعب واحد على الأقل.",show_alert:true});
    else {
      s.started=true; s.active=true; await ctx.answerCallbackQuery({text:"بدأت اللعبة!"});
      await ctx.api.editMessageText(chatId,s.lobbyId,`🚀 بدأت لعبة الكيبورد!\n\n👥 عدد اللاعبين: ${s.players.size}\n🎯 الهدف: ${TARGET} نقاط\n⏱️ وقت كل صورة: دقيقتان ونصف\n💡 التلميح يفتح بعد دقيقة.`,{reply_markup:markup(s)}).catch(()=>{});
      await sendRound(ctx,s);
    }
    return true;
  }
  if (data==="kb:hint") { await hint(ctx,s); return true; }
  if (data==="kb:results") { await ctx.answerCallbackQuery(); await ctx.api.sendMessage(chatId,scores(s)); return true; }
  if (data==="kb:end") {
    if (!await admin(ctx.from.id,chatId)) await ctx.answerCallbackQuery({text:"إنهاء اللعبة للمشرفين فقط.",show_alert:true});
    else { await ctx.answerCallbackQuery({text:"تم إنهاء اللعبة."}); await finish(ctx,s,null,true); }
    return true;
  }
  await ctx.answerCallbackQuery();
  return true;
}
