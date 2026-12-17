import { InputFile } from "grammy";
import { createRequire } from "node:module";
import { Resvg } from "@resvg/resvg-js";
const require = createRequire(import.meta.url);
const { GIFEncoder, applyPalette, quantize } = require("gifenc");
import { getRankLevel } from "../ranks.js";
import { addPoints } from "../points.js";
import { getBigGame, lockBigGame, unlockBigGame } from "./big-game-lock.js";

export const activePenaltyGames = new Map();
const SHOOTER_TIME = 20_000, GOALIE_TIME = 35_000, WIN_POINTS = 50;
const CLASSIC = ["right", "center", "left"];
const ADVANCED = ["top-right", "top-left", "bottom-right", "center", "bottom-left"];
const AR = { right:"يمين", center:"وسط", left:"يسار", "top-right":"فوق يمين", "top-left":"فوق يسار", "bottom-right":"تحت يمين", "bottom-left":"تحت يسار" };
const EMOJI = { right:"👉🏻", center:"🎯", left:"👈🏻", "top-right":"↗️", "top-left":"↖️", "bottom-right":"↘️", "bottom-left":"↙️" };
const TEXT_DIR = { "يمين":"right", "وسط":"center", "يسار":"left", "فوق يمين":"top-right", "فوق يسار":"top-left", "تحت يمين":"bottom-right", "تحت يسار":"bottom-left", right:"right", center:"center", left:"left" };
const nameOf = (u) => u ? [u.first_name, u.last_name].filter(Boolean).join(" ") || u.username || "لاعب" : "لاعب";
const teamName = (t) => t === "red" ? "🔴 الفريق الأحمر" : "🔵 الفريق الأزرق";
const teamEmoji = (t) => t === "red" ? "🔴" : "🔵";
const isAdmin = async (id, chat) => (await getRankLevel(id, chat)) > 0;
const pause = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
const cancel = (g, key) => { if (g[key]) clearTimeout(g[key]); g[key] = null; };
const cancelTimers = (g) => { cancel(g, "shooterTask"); cancel(g, "goalieTask"); };
const dirs = (g) => g.variant === "advanced" ? ADVANCED : CLASSIC;
function shuffle(a) {
  const x = [...a];
  for (let i = x.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [x[i], x[j]] = [x[j], x[i]]; }
  return x;
}
function keyboard(chat, g) {
  const b = dirs(g).map((d) => ({ text: EMOJI[d] + " " + AR[d], callback_data: "penalty:direction:" + chat + ":" + d }));
  return { inline_keyboard: g.variant === "advanced" ? [b.slice(0, 2), b.slice(2)] : [b] };
}
function svgScene(g, result, progress = 0) {
  const direction = g.shooterChoice || "center";
  const targetX = direction.includes("left") || direction === "left" ? 425 : direction.includes("right") || direction === "right" ? 775 : 600;
  const targetY = direction.startsWith("top-") ? 285 : direction.startsWith("bottom-") ? 390 : 335;
  const ballX = result === "ready" ? 600 : result === "missed" ? 600 + progress * 260 : 600 + (targetX - 600) * progress;
  const ballY = result === "ready" ? 565 : result === "missed" ? 565 - progress * 420 : 565 + (targetY - 565) * progress;

  const resultText = result === "goal" ? "GOAL!" : result === "saved" ? "SAVED!" : result === "missed" ? "WIDE!" : result === "victory" ? "CHAMPIONS!" : "PENALTY SHOOTOUT";
  const resultColor = result === "goal" || result === "victory" ? "#39e58c" : result === "saved" ? "#7fc5ff" : result === "missed" ? "#ffbd66" : "#ffffff";
  const advanced = g.variant === "advanced";
  const lights = Array.from({length:14}, (_,i) => '<circle cx="' + (35+i*87) + '" cy="' + (185+(i%3)*32) + '" r="5" fill="#d9efff" opacity=".8"/>').join("");
  const lines = Array.from({length:7}, (_,i) => '<path d="M' + (120+i*160) + ' 395v270" stroke="#fff" opacity=".08" stroke-width="2"/>').join("");
  const redShirt = g.currentTeam === "red" ? "#df4553" : "#347fe7";
  const blueShirt = g.currentTeam === "red" ? "#347fe7" : "#df4553";
  return '<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="675" viewBox="0 0 1200 675">' +
    '<defs><linearGradient id="sky" x2="0" y2="1"><stop stop-color="#061426"/><stop offset=".62" stop-color="#1a405b"/><stop offset="1" stop-color="#0b442e"/></linearGradient><linearGradient id="grass" x2="0" y2="1"><stop stop-color="#18864e"/><stop offset="1" stop-color="#063b29"/></linearGradient></defs>' +
    '<rect width="1200" height="675" fill="url(#sky)"/><path d="M0 245H1200M0 310H1200M0 375H1200" stroke="#27465e" stroke-width="18"/>' + lights +
    '<rect y="390" width="1200" height="285" fill="url(#grass)"/><path d="M0 525H1200M0 610H1200M120 390V675M1080 390V675" stroke="#fff" opacity=".14" stroke-width="3"/>' + lines +
    '<ellipse cx="600" cy="590" rx="170" ry="65" fill="none" stroke="#fff" opacity=".16" stroke-width="3"/>' +
    '<g transform="translate(365 245)" fill="none" stroke="#f2fbff" stroke-width="10"><rect width="470" height="175" rx="6"/><path d="M0 35H470M0 70H470M0 105H470M0 140H470M58 0V175M116 0V175M174 0V175M232 0V175M290 0V175M348 0V175M406 0V175" opacity=".3" stroke-width="2"/></g>' +
    '<g transform="translate(190 340)"><ellipse cx="65" cy="220" rx="80" ry="18" fill="#001b18" opacity=".5"/><circle cx="65" cy="45" r="34" fill="#a36b4c"/><path d="M29 84Q65 65 101 84L119 175H11Z" fill="' + redShirt + '" stroke="#fff" stroke-width="4"/><path d="M28 174L18 220M102 174L112 220" stroke="#111d2a" stroke-width="20" stroke-linecap="round"/><path d="M14 110L-12 158M108 110L137 146" stroke="#a36b4c" stroke-width="18" stroke-linecap="round"/><text x="65" y="139" text-anchor="middle" fill="#fff" font-size="30" font-weight="bold">9</text></g>' +
    '<g transform="translate(880 340)"><ellipse cx="65" cy="220" rx="80" ry="18" fill="#001b18" opacity=".5"/><circle cx="65" cy="45" r="34" fill="#a36b4c"/><path d="M29 84Q65 65 101 84L119 175H11Z" fill="' + blueShirt + '" stroke="#fff" stroke-width="4"/><path d="M28 174L18 220M102 174L112 220" stroke="#111d2a" stroke-width="20" stroke-linecap="round"/><path d="M20 105L-28 75M110 105L158 75" stroke="#a36b4c" stroke-width="18" stroke-linecap="round"/><circle cx="-31" cy="72" r="13" fill="#fff"/><circle cx="161" cy="72" r="13" fill="#fff"/><text x="65" y="139" text-anchor="middle" fill="#fff" font-size="30" font-weight="bold">1</text></g>' +
    '<circle cx="' + ballX + '" cy="' + ballY + '" r="22" fill="#fff" stroke="#17212c" stroke-width="5"/><path d="M' + (ballX-12) + ' ' + (ballY-7) + 'l12-8 12 8-4 15h-16z" fill="#17212c"/>' +
    '<rect x="280" y="24" width="640" height="130" rx="26" fill="#071522" fill-opacity=".94" stroke="#42617a" stroke-width="2"/>' +
    '<text x="600" y="68" text-anchor="middle" fill="#8bcaff" font-size="22" font-family="Arial" letter-spacing="5">NAWAF GAMES</text><text x="600" y="119" text-anchor="middle" fill="' + resultColor + '" font-size="38" font-weight="900" font-family="Arial">' + resultText + '</text>' +
    '<rect x="410" y="165" width="380" height="65" rx="17" fill="#071522" fill-opacity=".95" stroke="#54758d"/><text x="600" y="208" text-anchor="middle" fill="#fff" font-size="30" font-weight="bold" font-family="Arial">RED  ' + g.score.red + '  —  ' + g.score.blue + '  BLUE</text>' +
    '<text x="600" y="655" text-anchor="middle" fill="#e0edf6" font-size="21" font-family="Arial">' + (advanced ? "ADVANCED • 5 DIRECTIONS" : "CLASSIC • 3 DIRECTIONS") + ' | ROUND ' + Math.ceil(g.kickNumber/2) + '</text></svg>';
}
async function renderPenaltyGif(g, result) {
  const frameCount = result === "ready" ? 10 : 12;
  const encoder = GIFEncoder();
  for (let i = 0; i < frameCount; i++) {
    const progress = i / (frameCount - 1);
    const svg = svgScene(g, result, progress);
    const rendered = new Resvg(svg, { fitTo: { mode: "width", value: 480 }, font: { loadSystemFonts: true } }).render();
    const rgba = rendered.pixels;
    const palette = quantize(rgba, 128);
    const indexed = applyPalette(rgba, palette);
    encoder.writeFrame(indexed, rendered.width, rendered.height, {
      palette, delay: result === "ready" ? 100 : 85, repeat: 0,
    });
  }
  encoder.finish();
  return Buffer.from(encoder.bytes());
}
async function sendScene(api, chat, g, caption, result, withKeyboard) {
  const gif = await renderPenaltyGif(g, result);
  return api.sendAnimation(chat, new InputFile(gif, "penalty-shootout.gif"), {
    caption, ...(withKeyboard ? {reply_markup:keyboard(chat,g)} : {}),
  });
}
function freshGame(chat, variant, ownerId) {
  return {
    chatId:chat, ownerId, variant, statsGameKey:String(Date.now())+"-"+Math.random(),
    phase:"registration", players:new Map(), order:[],
    red:{shooters:[],goalies:[]}, blue:{shooters:[],goalies:[]},
    shootIndex:{red:0,blue:0}, goalieIndex:{red:0,blue:0}, usedPlayers:new Set(),
    score:{red:0,blue:0}, totalRounds:variant === "advanced" ? 5 : 3, kickNumber:1, currentTeam:"red",
    currentShooter:null, currentGoalie:null, shooterChoice:null, goalieChoice:null,
    shooterTimedOut:false, goalieTimedOut:false, shooterTask:null, goalieTask:null,
    readyMessageId:null, resolving:false, fazaaLeft:{red:2,blue:2}, fazaaUsedThisKick:false,
  };
}
function clearTeams(g) {
  for (const t of ["red","blue"]) { g[t]={shooters:[],goalies:[]}; g.shootIndex[t]=0; g.goalieIndex[t]=0; }
  g.usedPlayers.clear();
}
async function startPenalty(ctx, variant) {
  if (ctx.chat?.type === "private") { await ctx.reply("❌ لعبة البلنتيات تبدأ من القروب."); return true; }
  if (!["group","supergroup"].includes(ctx.chat?.type)) return false;
  if (!(await isAdmin(ctx.from.id,ctx.chat.id))) { await ctx.reply("❌ هذا الأمر للرتب فقط."); return true; }
  const active = getBigGame(ctx.chat.id);
  if (active) { await ctx.reply("❌ فيه لعبة شغالة حاليًا: "+active.name+"\n\n🛑 أنهِ اللعبة الحالية أولاً."); return true; }
  const label = variant === "advanced" ? "البلنتيات المتطورة 🔥" : "البلنتيات ⚽";
  if (!lockBigGame(ctx.chat.id,"penalties",label)) return true;
  activePenaltyGames.set(ctx.chat.id,freshGame(ctx.chat.id,variant,ctx.from.id));
  await ctx.reply((variant === "advanced"
    ? "🔥 تم فتح تسجيل البلنتيات المتطورة (5 زوايا + فزعة للحارس مرتين لكل فريق)!"
    : "⚽ تم فتح تسجيل البلنتيات بالطور العادي (يمين، وسط، يسار).") +
    "\n\n• للانضمام: دخول\n• للانسحاب قبل بدء الركلات: .خروج\n• بعد دخول لاعبين أو أكثر يكتب الأدمن: .وزع");
  return true;
}
export async function handlePenaltyMessage(ctx) {
  const text=ctx.message?.text?.trim();
  if (!text || !ctx.chat || !ctx.from) return false;
  if (text==="بلنتيات") return startPenalty(ctx,"classic");
  if (text==="بلنتيات متطورة" || text==="البلنتيات المتطورة") return startPenalty(ctx,"advanced");
  return false;
}
export async function joinPenaltyGame(ctx) {
  const g=activePenaltyGames.get(ctx.chat?.id);
  if (!g || g.phase!=="registration") return false;
  if (g.players.has(ctx.from.id)) { await ctx.reply("❌ أنت داخل اللعبة بالفعل يا "+nameOf(ctx.from)+"."); return true; }
  g.players.set(ctx.from.id,ctx.from); g.order.push(ctx.from.id);
  await ctx.reply("✅ دخل "+nameOf(ctx.from)+" ⚽\nعدد اللاعبين: "+g.players.size);
  return true;
}
export async function leavePenaltyGame(ctx) {
  const g=activePenaltyGames.get(ctx.chat?.id);
  if (!g) return false;
  if (!["registration","manual","distributed"].includes(g.phase)) { await ctx.reply("❌ ما تقدر تطلع بعد بدء ركلات الترجيح."); return true; }
  if (!g.players.has(ctx.from.id)) { await ctx.reply("ℹ️ أنت مو مسجل في مباراة البلنتيات."); return true; }
  const name=nameOf(g.players.get(ctx.from.id));
  g.players.delete(ctx.from.id); g.order=g.order.filter((id)=>id!==ctx.from.id);
  clearTeams(g); g.phase="registration";
  await ctx.reply("🚪 خرج "+name+" من المباراة.\nالمتبقين: "+g.players.size);
  return true;
}
export async function distributePenalties(ctx) {
  const chat=ctx.chat?.id,g=activePenaltyGames.get(chat);
  if (!g) return false;
  if (!(await isAdmin(ctx.from.id,chat))) return true;
  if (g.phase!=="registration") return true;
  if (g.players.size<2) { await ctx.reply("❌ نحتاج لاعبين (2) على الأقل."); return true; }
  await ctx.reply("🛡️ اختر طريقة توزيع لاعبي البلنتيات:",{reply_markup:{inline_keyboard:[[
    {text:"🎲 عشوائي",callback_data:"penalty:distribution:"+chat+":random"},
    {text:"✍️ يدوي",callback_data:"penalty:distribution:"+chat+":manual"},
  ]]}});
  return true;
}
function randomTeams(g) {
  clearTeams(g); const ids=shuffle(g.order);
  if (ids.length===2) {
    g.red.shooters=[ids[0]];g.red.goalies=[ids[0]];
    g.blue.shooters=[ids[1]];g.blue.goalies=[ids[1]];
  } else {
    const half=Math.ceil(ids.length/2);
    for (const [team,members] of [["red",ids.slice(0,half)],["blue",ids.slice(half)]]) {
      const list=shuffle(members);
      if (list.length===1) {g[team].shooters=[list[0]];g[team].goalies=[list[0]];}
      else {g[team].goalies=[list[0]];g[team].shooters=list.slice(1);}
    }
  }
  g.phase="distributed";
}
function roster(g) {
  const names=(t,r)=>g[t][r].map((id)=>nameOf(g.players.get(id))).join("، ")||"—";
  return "🎯 اكتمل توزيع لاعبي البلنتيات!\n\n🔴 الفريق الأحمر:\n🎯 المسددون: "+names("red","shooters")+"\n🛡️ الحراس: "+names("red","goalies")+
    "\n\n🔵 الفريق الأزرق:\n🎯 المسددون: "+names("blue","shooters")+"\n🛡️ الحراس: "+names("blue","goalies")+"\n\nالأدمن يكتب .ابدا لبدء ركلات الترجيح! 🚀";
}
async function sendRoster(api,chat) {const g=activePenaltyGames.get(chat);if(g)await api.sendMessage(chat,roster(g));}
async function manualDistribution(api,chat) {
  const g=activePenaltyGames.get(chat);if(!g)return;g.phase="manual";
  const lines=g.order.map((id,i)=>(i+1)+". "+nameOf(g.players.get(id)));
  await api.sendMessage(chat,"🎯 التوزيع اليدوي للبلنتيات\n\n"+lines.join("\n")+"\n\nاستخدم:\n.احمر رقم رقم*\n.ازرق رقم رقم*\n\nضع * بجانب الرقم ليكون اللاعب حارسًا.\nمثال: .احمر 2 1*");
}
export async function manualTeamCommand(ctx) {
  const g=activePenaltyGames.get(ctx.chat?.id),text=ctx.message?.text?.trim();
  if (!g || g.phase!=="manual" || !text) return false;
  if (!(await isAdmin(ctx.from.id,ctx.chat.id))) return true;
  const parts=text.split(/\s+/),cmd=parts[0];
  if (![".احمر",".ازرق"].includes(cmd)||parts.length<2) return false;
  const team=cmd===".احمر"?"red":"blue",chosen=[];
  for (const raw of parts.slice(1)) {
    const keeper=raw.endsWith("*"),value=keeper?raw.slice(0,-1):raw,n=Number(value);
    if (!Number.isInteger(n)||n<1||n>g.order.length) {await ctx.reply("❌ رقم اللاعب غير صحيح: "+value);return true;}
    chosen.push([g.order[n-1],keeper]);
  }
  if (new Set(chosen.map(([id])=>id)).size!==chosen.length) {await ctx.reply("❌ لا تكرر رقم اللاعب في نفس الأمر.");return true;}
  for (const [id] of chosen) if (g.usedPlayers.has(id)) {await ctx.reply("❌ اللاعب "+nameOf(g.players.get(id))+" تم توزيعه بالفعل.");return true;}
  for (const [id,keeper] of chosen) {g[team][keeper?"goalies":"shooters"].push(id);g.usedPlayers.add(id);}
  const remaining=g.order.map((id,i)=>g.usedPlayers.has(id)?null:i+1).filter(Boolean);
  await ctx.reply("📋 حالة التوزيع:\n🔴 المسددون: "+g.red.shooters.map((id)=>nameOf(g.players.get(id))).join("، ")+"\n🛡️ الحراس: "+g.red.goalies.map((id)=>nameOf(g.players.get(id))).join("، ")+
    "\n🔵 المسددون: "+g.blue.shooters.map((id)=>nameOf(g.players.get(id))).join("، ")+"\n🛡️ الحراس: "+g.blue.goalies.map((id)=>nameOf(g.players.get(id))).join("، ")+
    (remaining.length?"\n\nالمتبقون: "+remaining.join("، "):""));
  await checkManualCompletion(ctx.api,ctx.chat.id);
  return true;
}
async function checkManualCompletion(api,chat) {
  const g=activePenaltyGames.get(chat);
  if (!g||g.order.some((id)=>!g.usedPlayers.has(id))) return;
  for (const t of ["red","blue"]) {
    const members=[...new Set([...g[t].shooters,...g[t].goalies])];
    if (members.length===1) {g[t].shooters=[members[0]];g[t].goalies=[members[0]];}
    if (!g[t].shooters.length||!g[t].goalies.length) {
      await api.sendMessage(chat,"❌ التوزيع غير مكتمل. يجب أن يكون لكل فريق مسدد وحارس، وضع * بجانب رقم الحارس.");
      return;
    }
  }
  g.phase="distributed";await sendRoster(api,chat);
}
export async function handlePenaltyDistributionCallback(ctx) {
  const p=(ctx.callbackQuery?.data||"").split(":");
  if (p.length!==4) {await ctx.answerCallbackQuery();return;}
  const chat=Number(p[2]),g=activePenaltyGames.get(chat);
  if (!g) {await ctx.answerCallbackQuery({text:"❌ انتهت المباراة.",show_alert:true});return;}
  if (!(await isAdmin(ctx.from.id,chat))) {await ctx.answerCallbackQuery({text:"❌ ما عندك صلاحية.",show_alert:true});return;}
  if (g.phase!=="registration") {await ctx.answerCallbackQuery({text:"❌ انتهى وقت التوزيع.",show_alert:true});return;}
  await ctx.answerCallbackQuery();try{await ctx.deleteMessage();}catch{}
  if (p[3]==="random") {randomTeams(g);await sendRoster(ctx.api,chat);}
  else if (p[3]==="manual") await manualDistribution(ctx.api,chat);
}
function nextPlayer(g,team,role) {
  const list=g[team][role],key=role==="shooters"?"shootIndex":"goalieIndex";
  const i=g[key][team]%list.length;g[key][team]++;return list[i];
}
function caption(g) {
  const def=g.currentTeam==="red"?"blue":"red";
  return "🎮 الجولة "+Math.ceil(g.kickNumber/2)+(g.kickNumber>g.totalRounds*2?" — ركلات إضافية":"")+" | "+teamEmoji(g.currentTeam)+
    (g.variant==="advanced"?"\n🔥 البلنتيات المتطورة (5 زوايا)":"\n⚽ البلنتيات العادية (3 زوايا)")+
    "\n\n🎯 المسدد: "+nameOf(g.players.get(g.currentShooter))+" "+teamEmoji(g.currentTeam)+(g.shooterChoice?" (✅ جاهز)":" (⏳ ينتظر 20 ثانية)")+
    "\n🛡️ الحارس: "+nameOf(g.players.get(g.currentGoalie))+" "+teamEmoji(def)+(g.goalieChoice?" (✅ جاهز)":" (⏳ ينتظر الاختيار)")+
    (g.variant==="advanced"?"\n🆘 فزعة الحارس المتبقية: "+g.fazaaLeft[def]+"/2":"")+
    "\n\n"+(g.shooterChoice?"اختر زاوية التصدي من الأزرار:":"المسدد يختار زاوية التسديد أولاً:");
}
async function updateCaption(api,chat,g) {
  if (!g.readyMessageId)return;
  try{await api.editMessageCaption(chat,g.readyMessageId,caption(g),{reply_markup:keyboard(chat,g)});}catch{}
}
async function startKick(api,chat) {
  const g=activePenaltyGames.get(chat);if(!g||g.phase!=="shootout")return;
  const def=g.currentTeam==="red"?"blue":"red";
  g.currentShooter=nextPlayer(g,g.currentTeam,"shooters");
  g.currentGoalie=nextPlayer(g,def,"goalies");
  g.shooterChoice=null;g.goalieChoice=null;g.shooterTimedOut=false;g.goalieTimedOut=false;
  g.resolving=false;g.fazaaUsedThisKick=false;g.readyMessageId=null;
  g.shooterTask=setTimeout(()=>choiceTimeout(api,chat,"shooter"),SHOOTER_TIME);
  const sent=await sendScene(api,chat,g,caption(g),"ready",true);
  g.readyMessageId=sent.message_id;
}
export async function beginPenalties(ctx) {
  const chat=ctx.chat?.id,g=activePenaltyGames.get(chat);
  if(!g)return false;
  if(!(await isAdmin(ctx.from.id,chat)))return true;
  if(g.phase!=="distributed"){await ctx.reply("❌ لم يكتمل توزيع اللاعبين بعد. اكتب .وزع أولاً.");return true;}
  g.phase="shootout";g.kickNumber=1;g.currentTeam="red";g.score={red:0,blue:0};
  g.fazaaLeft={red:2,blue:2};g.shootIndex={red:0,blue:0};g.goalieIndex={red:0,blue:0};
  await startKick(ctx.api,chat);return true;
}
async function choiceTimeout(api,chat,role) {
  const g=activePenaltyGames.get(chat);if(!g||g.phase!=="shootout"||g.resolving)return;
  if(role==="shooter"&&!g.shooterChoice){g.shooterTimedOut=true;g.shooterChoice="__timeout__";await resolveKick(api,chat);return;}
  if(role==="goalie"&&g.shooterChoice&&!g.goalieChoice){g.goalieTimedOut=true;g.goalieChoice="__timeout__";await resolveKick(api,chat);}
}
async function chooseDirection(api,chat,userId,direction,ctx=null) {
  const g=activePenaltyGames.get(chat);
  const answer=async(text,alert=false)=>{if(ctx)await ctx.answerCallbackQuery({text,show_alert:alert});};
  if(!g||g.phase!=="shootout"||g.resolving){await answer("❌ لا توجد ركلة نشطة.",true);return false;}
  if(!dirs(g).includes(direction)){await answer("❌ هذا الاتجاه غير متاح في هذا الطور.",true);return true;}
  if(!g.players.has(userId)){await answer("❌ أنت لست مشاركًا في المباراة.",true);return true;}
  if(ctx && ctx.callbackQuery?.message?.message_id!==g.readyMessageId){await answer("هذه الركلة قديمة.",true);return true;}
  if(userId===g.currentShooter){
    if(g.shooterChoice){await answer("❌ اخترت اتجاهك بالفعل.");return true;}
    g.shooterChoice=direction;cancel(g,"shooterTask");
    await answer("✅ تم تسجيل التسديدة.");
    g.goalieTask=setTimeout(()=>choiceTimeout(api,chat,"goalie"),GOALIE_TIME);
    await updateCaption(api,chat,g);return true;
  }
  if(userId===g.currentGoalie){
    if(!g.shooterChoice||g.goalieChoice){await answer("⏳ انتظر اختيار المسدد أو لقد اخترت بالفعل.");return true;}
    g.goalieChoice=direction;cancel(g,"goalieTask");
    await answer("✅ تم تسجيل التصدي.");await updateCaption(api,chat,g);
    await resolveKick(api,chat);return true;
  }
  await answer("❌ الاختيار للمسدد والحارس فقط.",true);return true;
}
export async function handlePenaltyDirectionCallback(ctx) {
  const p=(ctx.callbackQuery?.data||"").split(":");
  if(p.length!==4){await ctx.answerCallbackQuery();return;}
  await chooseDirection(ctx.api,Number(p[2]),ctx.from.id,p[3],ctx);
}
export async function handlePenaltyDirectionMessage(ctx) {
  const direction=TEXT_DIR[ctx.message?.text?.trim()];
  if(!direction||!ctx.chat||!ctx.from)return false;
  const g=activePenaltyGames.get(ctx.chat.id);
  if(!g||g.phase!=="shootout"||g.resolving)return false;
  if(!g.players.has(ctx.from.id)||![g.currentShooter,g.currentGoalie].includes(ctx.from.id))return false;
  if(!dirs(g).includes(direction))return true;
  try{await ctx.deleteMessage();}catch{}
  return chooseDirection(ctx.api,ctx.chat.id,ctx.from.id,direction);
}
export async function usePenaltyFazaa(ctx) {
  const chat=ctx.chat?.id,g=activePenaltyGames.get(chat);
  if(!g)return false;
  if(g.variant!=="advanced"){await ctx.reply("⚠️ أمر .فزعة متاح فقط في البلنتيات المتطورة.");return true;}
  if(g.phase!=="shootout"||!g.shooterChoice||g.shooterTimedOut||g.goalieChoice){await ctx.reply("⏳ استخدم .فزعة بعد اختيار المسدد وقبل اختيار الحارس.");return true;}
  if(ctx.from.id!==g.currentGoalie){await ctx.reply("❌ أمر .فزعة متاح للحارس الحالي فقط.");return true;}
  if(g.fazaaUsedThisKick){await ctx.reply("⚠️ تم استخدام الفزعة في هذه الركلة بالفعل.");return true;}
  const def=g.currentTeam==="red"?"blue":"red",left=g.fazaaLeft[def];
  if(left<=0){await ctx.reply("❌ نفدت محاولات الفزعة لهذا الفريق.");return true;}
  const wrong=shuffle(ADVANCED.filter((d)=>d!==g.shooterChoice));
  const count=Math.random()<0.15?1:2;
  const hints=shuffle([g.shooterChoice,...wrong.slice(0,count)]);
  g.fazaaLeft[def]--;g.fazaaUsedThisKick=true;
  await ctx.reply("🆘 فزعة الحارس ("+nameOf(g.players.get(g.currentGoalie))+") — المتبقي "+g.fazaaLeft[def]+"/2\n🎯 التسديدة بين: "+hints.map((d)=>AR[d]).join(" - "));
  return true;
}
function winnerNow(g) {
  const redTaken=Math.ceil(g.kickNumber/2),blueTaken=Math.floor(g.kickNumber/2);
  if(g.kickNumber<=g.totalRounds*2){
    const rr=g.totalRounds-redTaken,br=g.totalRounds-blueTaken;
    if(g.score.red>g.score.blue+br)return "red";
    if(g.score.blue>g.score.red+rr)return "blue";
    if(redTaken===g.totalRounds&&blueTaken===g.totalRounds&&g.score.red!==g.score.blue)return g.score.red>g.score.blue?"red":"blue";
    return null;
  }
  if(g.kickNumber%2===0&&g.score.red!==g.score.blue)return g.score.red>g.score.blue?"red":"blue";
  return null;
}
async function resolveKick(api,chat) {
  const g=activePenaltyGames.get(chat);
  if(!g||g.phase!=="shootout"||g.resolving)return;
  g.resolving=true;g.phase="resolving";cancelTimers(g);
  const shooter=g.players.get(g.currentShooter),goalie=g.players.get(g.currentGoalie);
  const shooting=g.currentTeam,def=shooting==="red"?"blue":"red";
  const goal=!g.shooterTimedOut&&(g.goalieTimedOut||g.shooterChoice!==g.goalieChoice);
  if(goal)g.score[shooting]++;
  await api.sendMessage(chat,"بيصدها الحارس! ولا يسجلها المسدد؟ 🔥");
  await pause(3000);
  const result=g.shooterTimedOut?"missed":goal?"goal":"saved";
  let text;
  if(g.shooterTimedOut)text="💨 انتهى وقت المسدد (20 ثانية) بدون اختيار!\n\n❌ ضاعت الكرة خارج الملعب!";
  else if(g.goalieTimedOut)text="⏱️ انتهى وقت الحارس (35 ثانية) ولم يتحرك!\n\n⚽ قوووول تلقائي لصالح "+nameOf(shooter)+"!";
  else if(goal)text="⚽ قوووول!! هدف لصالح "+nameOf(shooter)+" ("+teamName(shooting)+") 🔥\n\n🎯 المسدد سدد في "+AR[g.shooterChoice]+" "+EMOJI[g.shooterChoice]+" والحارس ارتمى إلى "+AR[g.goalieChoice]+" "+EMOJI[g.goalieChoice]+"!";
  else text="🧤 ياساتر صدها الحارس! مستحيل! 💥\n\n🛡️ الحارس "+nameOf(goalie)+" ("+teamName(def)+") تصدى للكرة في "+AR[g.goalieChoice]+" "+EMOJI[g.goalieChoice]+"!";
  const score="\n\n📊 النتيجة: 🔴 الأحمر "+g.score.red+" - "+g.score.blue+" الأزرق 🔵";
  try{await sendScene(api,chat,g,text+score,result,false);}
  catch(e){console.error("Penalty scene failed:",e?.message||e);await api.sendMessage(chat,text+score);}
  g.phase="round_result";g.resolving=false;
  const winner=winnerNow(g);
  if(winner){await finishPenaltyGame(api,chat,winner);return;}
  await api.sendMessage(chat,"⏸️ اكتب .كمل للركلة التالية.");
}
export async function continuePenalties(ctx) {
  const chat=ctx.chat?.id,g=activePenaltyGames.get(chat);
  if(!g)return false;
  if(!(await isAdmin(ctx.from.id,chat)))return true;
  if(g.phase!=="round_result"){await ctx.reply("ℹ️ لا توجد ركلة مكتملة للمتابعة الآن.");return true;}
  g.kickNumber++;g.currentTeam=g.currentTeam==="red"?"blue":"red";g.phase="shootout";
  await startKick(ctx.api,chat);return true;
}
async function finishPenaltyGame(api,chat,winner) {
  const g=activePenaltyGames.get(chat);if(!g||g.phase==="finished")return;
  g.phase="finished";cancelTimers(g);activePenaltyGames.delete(chat);unlockBigGame(chat,"penalties");
  try { await sendScene(api,chat,g,"🏆 انتهت مباراة البلنتيات! 🏆\n\n🎉 الفائز: "+teamName(winner),"victory",false); } catch (e) { console.error("Penalty victory animation failed:",e?.message||e); }\n  await api.sendMessage(chat,"🏆 انتهت مباراة البلنتيات! 🏆\n\n🎉 الفائز: "+teamName(winner)+
    "\n\n📊 النتيجة النهائية: 🔴 الأحمر "+g.score.red+" - "+g.score.blue+" الأزرق 🔵");
  const winners=[...new Set([...g[winner].shooters,...g[winner].goalies])],lines=["✨ جوائز الفريق الفائز ✨"];
  for(const id of winners){const player=g.players.get(id);if(!player)continue;try{await addPoints(player,WIN_POINTS);}catch(e){console.error("Penalty award:",e?.message||e);}lines.push("• "+nameOf(player)+" — حصل على "+WIN_POINTS+" نقطة! 🎖️");}
  try{await api.sendMessage(chat,lines.join("\n"));}catch{}
}
export async function endPenaltyGame(ctx) {
  const chat=ctx.chat?.id,g=activePenaltyGames.get(chat);
  if(!g)return false;
  if(!(await isAdmin(ctx.from.id,chat)))return true;
  cancelTimers(g);activePenaltyGames.delete(chat);unlockBigGame(chat,"penalties");
  await ctx.reply("🛑 تم إنهاء مباراة البلنتيات.");return true;
}
