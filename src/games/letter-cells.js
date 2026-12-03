import { randomBytes } from "node:crypto";
import { readFile } from "node:fs/promises";
import { pool } from "../db.js";
import { getRankLevel } from "../ranks.js";
import { InputFile } from "grammy";
import sharp from "sharp";
import { lockBigGame, unlockBigGame } from "./big-game-lock.js";

export const activeLetterCells = new Map();
const questionSessions = new Map();
const OWNER_ID = 8453977662;
let boardBufferPromise;
const escapeHtml = value => String(value ?? "").replaceAll("&","&amp;").replaceAll("<","&lt;").replaceAll(">","&gt;").replaceAll('"',"&quot;");
const db = () => { if (!pool) throw new Error("DATABASE_URL is not configured"); return pool; };
async function ensureQuestionTable() {
  await db().query(`CREATE TABLE IF NOT EXISTS letter_cells_questions (
    id BIGSERIAL PRIMARY KEY, letter TEXT NOT NULL, question TEXT NOT NULL UNIQUE,
    answers JSONB NOT NULL, created_by BIGINT, created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
  )`);
}
async function canManageQuestions(ctx) {
  return Number(ctx.from?.id) === OWNER_ID || await getRankLevel(ctx.from.id, ctx.chat.id) >= 2;
}
function firstLetter(answer) {
  const s=normalize(answer); return [...s][0] || "";
}
async function getQuestion(letter) {
  await ensureQuestionTable();
  const custom=await db().query("SELECT question,answers FROM letter_cells_questions WHERE letter=$1 ORDER BY random() LIMIT 1",[letter]);
  if(custom.rowCount) return [custom.rows[0].question, Array.isArray(custom.rows[0].answers) ? custom.rows[0].answers : JSON.parse(custom.rows[0].answers)];
  const options=QUESTIONS[letter] || [];
  if(!options.length) return null;
  return options[Math.floor(Math.random()*options.length)];
}

// هذه هي الحروف الـ25 نفسها الظاهرة في صورة اللعبة، مع تغيير ترتيبها في كل مباراة.
const LETTERS = [..."ضطفمشاصثخظقتزهرذسكعجوغدلي"];
const QUESTIONS = {
  "ا": [["من هو أول الخلفاء الراشدين؟", ["أبو بكر الصديق"]], ["ما اسم الكتاب الذي أُنزل على موسى عليه السلام؟", ["التوراة"]], ["ما عاصمة دولة الإمارات؟", ["أبوظبي", "ابوظبي"]]],
  "ض": [["ما اسم صلاة تُصلّى عند حدوث كسوف الشمس؟", ["صلاة الكسوف"]], ["ما عكس كلمة النفع؟", ["ضرر"]]],
  "ط": [["ما اسم الطائر الذي كلّم الله نبيه سليمان في قصته؟", ["طائر الهدهد", "الهدهد"]], ["ما اسم أطول نهر في العالم وفق التصنيف الشائع؟", ["النيل"]]],
  "ف": [["ما اسم السورة التي لا تبدأ بالبسملة؟", ["التوبة"]], ["ما اسم العالم المسلم صاحب كتاب المناظر؟", ["ابن الهيثم"]]],
  "م": [["ما اسم الغار الذي نزل فيه الوحي أول مرة؟", ["غار حراء"]], ["ما اسم الشهر الذي يصوم فيه المسلمون؟", ["رمضان"]], ["ما عاصمة المغرب؟", ["الرباط"]]],
  "ش": [["ما اسم أول معركة كبرى في الإسلام؟", ["بدر"]], ["ما اسم الشهر الهجري الذي يأتي بعد رمضان؟", ["شوال"]]],
  "ص": [["ما اسم الصلاة التي ليس فيها ركوع ولا سجود؟", ["صلاة الجنازة"]], ["ما اسم الصحابي الملقب بسيف الله المسلول؟", ["خالد بن الوليد"]]],
  "ث": [["كم عدد أضلاع المثلث؟", ["ثلاثة", "ثلاث"]], ["ما اسم ثالث أشهر السنة الميلادية؟", ["مارس"]]],
  "خ": [["ما اسم السورة التي تُسمى قلب القرآن؟", ["يس"]], ["ما اسم أول مسجد بُني في الإسلام؟", ["قباء", "مسجد قباء"]]],
  "ظ": [["ما اسم ما يحجب ضوء الشمس عن الأرض فيمتد خلف الجسم؟", ["ظل"]], ["ما الكلمة التي تعني الاعتقاد دون يقين؟", ["ظن"]]],
  "ق": [["ما اسم القبلة التي يتجه إليها المسلمون في الصلاة؟", ["الكعبة"]], ["ما اسم السورة التي تعدل ثلث القرآن؟", ["الإخلاص"]]],
  "ت": [["ما اسم الكتاب الذي أُنزل على عيسى عليه السلام؟", ["الإنجيل", "انجيل"]], ["ما اسم المدينة التي وُلد فيها النبي ﷺ؟", ["مكة"]]],
  "ز": [["ما اسم الركن الذي يخرج فيه المسلم جزءًا من ماله للمستحقين؟", ["زكاة"]], ["ما اسم البحر الواقع غرب المملكة العربية السعودية؟", ["البحر الأحمر"]]],
  "ه": [["ما اسم النبي الذي ابتلعه الحوت؟", ["يونس"]], ["ما اسم الطائر الذي ورد في قصة سليمان عليه السلام؟", ["هدهد"]]],
  "ر": [["ما اسم الشهر الذي يلي شعبان؟", ["رمضان"]], ["ما اسم الركن الذي يؤديه المسلم بالحج حول الكعبة؟", ["طواف"]]],
  "ذ": [["ما اسم الحيوان المعروف بسرعة عدوه وله سنام؟", ["ذئب"]], ["ما اسم المعدن النفيس الأصفر؟", ["ذهب"]]],
  "س": [["ما اسم السورة التي تبدأ بـ الحمد لله رب العالمين؟", ["الفاتحة"]], ["ما اسم النبي الذي صنع السفينة؟", ["نوح"]]],
  "ك": [["ما اسم كتاب المسلمين المقدس؟", ["القرآن", "القران"]], ["ما اسم الغطاء الذي يُوضع على الكعبة؟", ["كسوة الكعبة", "كسوة"]]],
  "ع": [["ما اسم الليلة التي هي خير من ألف شهر؟", ["ليلة القدر"]], ["ما اسم أول شهر في السنة الهجرية؟", ["محرم"]]],
  "ج": [["ما اسم الغزوة التي وقعت في السنة الخامسة للهجرة حول المدينة؟", ["الخندق", "الأحزاب"]], ["ما اسم المكان الذي يطوف فيه الحجاج حول الكعبة؟", ["جوار الكعبة"]]],
  "و": [["ما اسم الصلاة التي تؤدى بعد العشاء في رمضان؟", ["وتر", "قيام الليل", "التراويح"]], ["ما اسم الوادي المقدس الذي نودي فيه موسى؟", ["طوى"]]],
  "غ": [["ما اسم المعركة التي انتصر فيها المسلمون على الروم بقيادة خالد بن الوليد؟", ["اليرموك"]], ["ما اسم الوقت الذي يسبق شروق الشمس؟", ["غسق"]]],
  "د": [["ما اسم اليوم الذي يجتمع فيه المسلمون لصلاة الجمعة؟", ["الجمعة"]], ["ما اسم النبي الذي سخر الله له الريح؟", ["داود"]]],
  "ل": [["ما اسم الليلة التي نزل فيها القرآن؟", ["ليلة القدر"]], ["ما اسم اللغة التي نزل بها القرآن الكريم؟", ["لغة عربية", "العربية"]]],
  "ي": [["ما اسم اليوم الذي يقف فيه الحجاج بعرفة؟", ["يوم عرفة"]], ["ما اسم النبي الذي رفعه الله مكانًا عليًا؟", ["إدريس"]]],
};
const TEAMS = {
  red: { name: "الأحمر", color: "#df343b", icon: "🔴" },
  blue: { name: "الأزرق", color: "#2874d0", icon: "🔵" },
};
const normalize = value => String(value || "").normalize("NFKC").toLowerCase()
  .replace(/[أإآٱ]/g, "ا").replace(/ؤ/g, "و").replace(/ئ/g, "ي")
  .replace(/ة/g, "ه").replace(/ى/g, "ي")
  .replace(/[\u064B-\u065F\u0670\sـ]/g, "");
const displayName = user => String([user?.first_name, user?.last_name].filter(Boolean).join(" ") || user?.username || "لاعب").slice(0, 40);
const shuffle = items => {
  const a = [...items];
  for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; }
  return a;
};
function neighbors(index) {
  const r = Math.floor(index / 5), c = index % 5, odd = r % 2 === 1;
  const candidates = [
    [r, c - 1], [r, c + 1],
    [r - 1, c + (odd ? 0 : -1)], [r - 1, c + (odd ? 1 : 0)],
    [r + 1, c + (odd ? 0 : -1)], [r + 1, c + (odd ? 1 : 0)],
  ];
  return candidates.filter(([y, x]) => y >= 0 && y < 5 && x >= 0 && x < 5).map(([y, x]) => y * 5 + x);
}
function hasConnection(game, team) {
  const starts = team === "red" ? [0, 5, 10, 15, 20] : [0, 1, 2, 3, 4];
  const target = new Set(team === "red" ? [4, 9, 14, 19, 24] : [20, 21, 22, 23, 24]);
  const queue = starts.filter(i => game.claimed[i] === team), seen = new Set();
  while (queue.length) {
    const i = queue.shift();
    if (target.has(i)) return true;
    if (seen.has(i)) continue;
    seen.add(i);
    for (const n of neighbors(i)) if (!seen.has(n) && game.claimed[n] === team) queue.push(n);
  }
  return false;
}
function score(game) {
  return { red: game.claimed.filter(x => x === "red").length, blue: game.claimed.filter(x => x === "blue").length };
}
async function boardPng(game) {
  if (!boardBufferPromise) {
    boardBufferPromise = readFile(new URL("./assets/letter-cells-board.jpg", import.meta.url));
  }
  const base = await boardBufferPromise;
  const centers = [
    [333,228],[443,228],[552,228],[661,228],[771,228],
    [278,323],[388,323],[498,323],[607,323],[717,323],
    [333,418],[443,418],[552,418],[661,418],[771,418],
    [278,513],[388,513],[498,513],[607,513],[717,513],
    [333,608],[443,608],[552,608],[661,608],[771,608],
  ];
  const polygons=[];
  for(let i=0;i<25;i++) {
    const team=game.claimed[i]; if(!team) continue;
    const [cx,cy]=centers[i], rx=50, ry=57;
    const points=Array.from({length:6},(_,k)=>{
      const a=Math.PI/3*k-Math.PI/2;
      return (cx+rx*Math.cos(a)).toFixed(1)+","+(cy+ry*Math.sin(a)).toFixed(1);
    }).join(" ");
    polygons.push('<polygon points="'+points+'" fill="'+TEAMS[team].color+'" fill-opacity="0.94"/>');
  }
  const overlay=Buffer.from('<svg xmlns="http://www.w3.org/2000/svg" width="1100" height="960">'+polygons.join("")+'</svg>');
  return sharp(base).composite([{input:overlay}]).jpeg({quality:88}).toBuffer();
}
function boardCaption(game) {
  const s = score(game);
  return "🔠 <b>خلية الحروف</b>\n🔴 الأحمر: <b>" + s.red + "</b>  |  🔵 الأزرق: <b>" + s.blue + "</b>\nاختر حرفًا غير ملوّن لبدء السؤال التالي.";
}
function letterKeyboard(game) {
  const rows = [];
  for (let r = 0; r < 5; r++) {
    const row = [];
    for (let c = 0; c < 5; c++) {
      const i = r * 5 + c, letter = game.layout[i];
      if (!game.claimed[i]) row.push({ text: letter, callback_data: "hc:" + game.id + ":pick:" + i });
    }
    if (row.length) rows.push(row);
  }
  return { inline_keyboard: rows };
}
function setupKeyboard(game) {
  return { inline_keyboard: [[
    { text: "🔴 انضم للأحمر", callback_data: "hc:" + game.id + ":join:red" },
    { text: "🔵 انضم للأزرق", callback_data: "hc:" + game.id + ":join:blue" },
  ]] };
}
function questionFor(letter) {
  const options = QUESTIONS[letter] || [];
  if (!options.length) return null;
  return options[Math.floor(Math.random() * options.length)];
}
async function sendBoard(ctx, game, withPicker = false) {
  const png = await boardPng(game);
  const message = await ctx.api.sendPhoto(game.chatId, new InputFile(png, "letter-cells.png"), {
    caption: boardCaption(game), parse_mode: "HTML",
    ...(withPicker ? { reply_markup: letterKeyboard(game) } : {}),
  });
  game.boardMessageId = message.message_id;
}
async function askLetter(ctx, game, letter) {
  const pair = await getQuestion(letter);
  if (!pair) { await ctx.reply("ما عندي سؤال جاهز لهذا الحرف حاليًا."); return; }
  game.currentLetter = letter;
  game.currentAnswers = new Set((Array.isArray(pair[1]) ? pair[1] : [pair[1]]).map(normalize));
  game.waiting = true;
  game.pending = null;
  await ctx.api.sendMessage(game.chatId,
    "🔤 الحرف المختار: <b>" + letter + "</b>\n\n❓ " + pair[0] + "\n\nأول إجابة صحيحة تفوز بالحرف لفريقها!",
    { parse_mode: "HTML" });
}
async function endGame(ctx, game, winner) {
  game.finished = true;
  const s = score(game);
  await ctx.api.sendMessage(game.chatId,
    winner ? "🏆 انتهت خلية الحروف!\n" + TEAMS[winner].icon + " فاز الفريق " + TEAMS[winner].name + "!\n🔴 " + s.red + " - 🔵 " + s.blue
      : "🤝 انتهت خلية الحروف بالتعادل!\n🔴 " + s.red + " - 🔵 " + s.blue);
  activeLetterCells.delete(game.chatId);
  unlockBigGame(game.chatId, "letter_cells");
}
export async function handleLetterCellsMessage(ctx) {
  if (!ctx.chat || !ctx.from || typeof ctx.message?.text !== "string" || !["group", "supergroup"].includes(ctx.chat.type)) return false;
  const text = ctx.message.text.trim();
  let game = activeLetterCells.get(ctx.chat.id);
  if (text === "اضف خلية الحروف" || text === "حذف خلية الحروف") {
    if (!await canManageQuestions(ctx)) { await ctx.reply("هذا الأمر للمشرفين والمالك فقط."); return true; }
    questionSessions.set(ctx.from.id,{chatId:ctx.chat.id,action:text.startsWith("اضف")?"add":"delete",stage:"question"});
    await ctx.reply(text.startsWith("اضف") ? "أرسل السؤال الآن." : "أرسل نص السؤال نفسه فقط لحذفه.");
    return true;
  }
  const session=questionSessions.get(ctx.from.id);
  if(session && session.chatId===ctx.chat.id) {
    if (text === "الغاء") { questionSessions.delete(ctx.from.id); await ctx.reply("تم إلغاء العملية."); return true; }
    if (!await canManageQuestions(ctx)) { questionSessions.delete(ctx.from.id); await ctx.reply("انتهت صلاحيتك لإدارة الأسئلة."); return true; }
    await ensureQuestionTable();
    if(session.action==="delete") {
      const removed=await db().query("DELETE FROM letter_cells_questions WHERE question=$1 RETURNING id",[text]);
      questionSessions.delete(ctx.from.id);
      await ctx.reply(removed.rowCount ? "تم حذف السؤال وإجاباته." : "ما لقيت هذا السؤال ضمن الأسئلة المضافة.");
      return true;
    }
    if(session.stage==="question") {
      if(text.length<5 || text.length>500) { await ctx.reply("السؤال لازم يكون بين 5 و500 حرف."); return true; }
      session.question=text; session.stage="answers";
      await ctx.reply("أرسل من إجابة إلى 5 إجابات صحيحة، كل إجابة في سطر مستقل برسالة واحدة.");
      return true;
    }
    if(session.stage==="answers") {
      const answers=[...new Set(text.split(/\\r?\\n/).map(x=>x.trim()).filter(Boolean))];
      if(!answers.length || answers.length>5) { await ctx.reply("أرسل من إجابة إلى 5 إجابات، كل إجابة في سطر مستقل."); return true; }
      const letters=new Set(answers.map(firstLetter));
      if(letters.size!==1 || !LETTERS.includes([...letters][0])) { await ctx.reply("كل الإجابات لازم تبدأ بنفس حرف من حروف اللوحة."); return true; }
      const letter=[...letters][0];
      await db().query("INSERT INTO letter_cells_questions(letter,question,answers,created_by) VALUES($1,$2,$3::jsonb,$4) ON CONFLICT(question) DO UPDATE SET letter=EXCLUDED.letter,answers=EXCLUDED.answers,created_by=EXCLUDED.created_by",
        [letter,session.question,JSON.stringify(answers),String(ctx.from.id)]);
      questionSessions.delete(ctx.from.id);
      await ctx.reply("تمت إضافة السؤال بنجاح.\\nالحرف: "+letter+"\\nعدد الإجابات المقبولة: "+answers.length);
      return true;
    }
  }
  if (text === "خلية الحروف") {
    if (game) { await ctx.reply("⚠️ توجد لعبة خلية الحروف قائمة بالفعل."); return true; }
    if (!lockBigGame(ctx.chat.id, "letter_cells", "خلية الحروف")) { await ctx.reply("⚠️ توجد لعبة أخرى قائمة بالفعل في المجموعة."); return true; }
    game = {
      id: randomBytes(4).toString("hex"), chatId: ctx.chat.id, hostId: ctx.from.id,
      players: new Map(), started: false, finished: false, layout: shuffle(LETTERS),
      claimed: Array(25).fill(null), waiting: false, pending: null, currentLetter: null,
      currentAnswers: null, boardMessageId: null,
    };
    activeLetterCells.set(ctx.chat.id, game);
    const m = await ctx.reply("<b>🔠 خلية الحروف</b>\n\nانضموا للفريق الأحمر أو الأزرق.\nالأحمر يحاول يوصل من اليسار لليمين، والأزرق من الأعلى للأسفل.\n\n" +
      "🔴 الأحمر: 0\n🔵 الأزرق: 0\n\nصاحب اللعبة يبدأ بكتابة .ابدا", { parse_mode: "HTML", reply_markup: setupKeyboard(game) });
    game.setupMessageId = m.message_id;
    return true;
  }
  if (!game) return false;
  if (text === ".انهاء" && ctx.from.id === game.hostId) {
    game.finished = true; activeLetterCells.delete(ctx.chat.id); unlockBigGame(ctx.chat.id, "letter_cells");
    await ctx.reply("تم إنهاء لعبة خلية الحروف.");
    return true;
  }
  if (text === ".ابدا" && !game.started) {
    if (ctx.from.id !== game.hostId) { await ctx.reply("بدء اللعبة لصاحبها فقط."); return true; }
    if (![...game.players.values()].some(p => p.team === "red") || ![...game.players.values()].some(p => p.team === "blue")) {
      await ctx.reply("لازم ينضم لاعب واحد على الأقل لكل فريق قبل البدء."); return true;
    }
    game.started = true;
    try { await ctx.api.editMessageReplyMarkup(game.chatId, game.setupMessageId, { reply_markup: { inline_keyboard: [] } }); } catch {}
    await sendBoard(ctx, game);
    const first = shuffle(LETTERS)[0];
    await askLetter(ctx, game, first);
    return true;
  }
  if (!game.started || !game.waiting || game.pending) return false;
  const answer = normalize(text);
  if (!game.currentAnswers?.has(answer)) return false;
  const player = { id: ctx.from.id, name: displayName(ctx.from), team: game.players.get(ctx.from.id)?.team || null };
  if (!player.team) {
    await ctx.reply("إجابتك صحيحة، لكن لازم تنضم للفريق الأحمر أو الأزرق قبل ما تقدر تحسم الحرف.");
    return true;
  }
  game.waiting = false;
  game.pending = { ...player, answer: text };
  await ctx.reply("🎉 <b>إجابة صحيحة!!</b>\n\n👤 " + player.name + "\n✏️ الإجابة: <b>" + text + "</b>",
    { parse_mode: "HTML", reply_markup: { inline_keyboard: [[{ text: "كمل", callback_data: "hc:" + game.id + ":continue:" + player.id }]] } });
  return true;
}
export async function handleLetterCellsCallback(ctx) {
  const data = ctx.callbackQuery?.data || "";
  if (!data.startsWith("hc:")) return false;
  const [, id, action, value] = data.split(":");
  const game = [...activeLetterCells.values()].find(g => g.id === id);
  if (!game || game.finished) { await ctx.answerCallbackQuery({ text: "انتهت اللعبة." }); return true; }
  const uid = ctx.from.id;
  if (action === "join") {
    if (game.started) { await ctx.answerCallbackQuery({ text: "بدأت اللعبة بالفعل." }); return true; }
    if (value !== "red" && value !== "blue") { await ctx.answerCallbackQuery(); return true; }
    game.players.set(uid, { id: uid, name: displayName(ctx.from), team: value });
    await ctx.answerCallbackQuery({ text: "انضممت للفريق " + TEAMS[value].name });
    try { await ctx.api.editMessageText(game.chatId, game.setupMessageId,
      "<b>🔠 خلية الحروف</b>\n\nاختاروا فرقكم، وبعدها صاحب اللعبة يكتب .ابدا\n\n" +
      "🔴 الأحمر: " + [...game.players.values()].filter(p => p.team === "red").length +
      "\n🔵 الأزرق: " + [...game.players.values()].filter(p => p.team === "blue").length,
      { parse_mode: "HTML", reply_markup: setupKeyboard(game) }); } catch {}
    return true;
  }
  if (action === "continue") {
    if (!game.pending || String(game.pending.id) !== value || uid !== game.pending.id) {
      await ctx.answerCallbackQuery({ text: "زر المتابعة لصاحب الإجابة الصحيحة فقط." }); return true;
    }
    const pending = game.pending, index = game.layout.indexOf(game.currentLetter);
    if (index < 0 || game.claimed[index]) { await ctx.answerCallbackQuery({ text: "الحرف لم يعد متاحًا." }); return true; }
    game.claimed[index] = pending.team;
    game.pending = null;
    game.pendingChooser = pending.id;
    await ctx.answerCallbackQuery({ text: "تم تلوين الحرف لفريقك." });
    try { await ctx.api.editMessageReplyMarkup(ctx.chat.id, ctx.callbackQuery.message.message_id, { reply_markup: { inline_keyboard: [] } }); } catch {}
    const winner = hasConnection(game, pending.team);
    if (winner) { await sendBoard(ctx, game); await endGame(ctx, game, pending.team); return true; }
    if (game.claimed.every(Boolean)) { await sendBoard(ctx, game); const s = score(game); await endGame(ctx, game, s.red === s.blue ? null : s.red > s.blue ? "red" : "blue"); return true; }
    await sendBoard(ctx, game, true);
    return true;
  }
  if (action === "pick") {
    if (game.waiting || game.pending) { await ctx.answerCallbackQuery({ text: "انتظر انتهاء السؤال الحالي." }); return true; }
    if (!game.pendingChooser || game.pendingChooser !== uid) { await ctx.answerCallbackQuery({ text: "اختيار الحرف للشخص الذي أجاب آخر سؤال." }); return true; }
    const index = Number(value);
    if (!Number.isInteger(index) || index < 0 || index >= 25 || game.claimed[index]) { await ctx.answerCallbackQuery({ text: "هذا الحرف غير متاح." }); return true; }
    const letter = game.layout[index];
    game.pendingChooser = null;
    await ctx.answerCallbackQuery({ text: "تم اختيار الحرف " + letter });
    try { await ctx.api.editMessageReplyMarkup(game.chatId, ctx.callbackQuery.message.message_id, { reply_markup: { inline_keyboard: [] } }); } catch {}
    await askLetter(ctx, game, letter);
    return true;
  }
  await ctx.answerCallbackQuery();
  return true;
}
