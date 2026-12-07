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
  "ا": [["ما اسم أكبر قارة في العالم؟", ["آسيا"]], ["ما الجهاز المستخدم لقياس شدة التيار الكهربائي؟", ["أميتر"]], ["من هو أول الخلفاء الراشدين؟", ["أبو بكر الصديق"]], ["ما اسم الكتاب الذي أُنزل على موسى عليه السلام؟", ["التوراة"]], ["ما عاصمة دولة الإمارات؟", ["أبوظبي", "ابوظبي"]]],
  "ض": [["ما الذي ينتشر من المصباح فينير المكان؟", ["ضوء"]], ["ما عكس كلمة النفع؟", ["ضرر"]]],
  "ط": [["ما اسم مجموعة الألوان التي تنتج عند تحليل الضوء الأبيض؟", ["طيف"]], ["ما اسم الركن الذي يؤديه الحاج بالدوران حول الكعبة؟", ["طواف"]], ["ما اسم النجم الذي أقسم الله به في سورة الطارق؟", ["طارق"]] ],
  "ف": [["ما اسم العلم الذي يدرس النجوم والكواكب؟", ["فلك"]], ["ما اسم الصلاة التي تكون قبل شروق الشمس؟", ["فجر"]], ["ما اسم السورة التي تُسمى الفرقان؟", ["فرقان"]]],
  "م": [["ما الكوكب المعروف بالكوكب الأحمر؟", ["مريخ"]], ["من النبي الذي كلمه الله؟", ["موسى"]], ["ما اسم المدينة التي فيها المسجد الحرام؟", ["مكة"]], ["ما اسم والدة النبي عيسى عليه السلام؟", ["مريم"]]],
  "ش": [["ما اسم الضوء الأحمر الذي قد يظهر في السماء بعد غروب الشمس؟", ["شفق"]], ["ما اسم الشهر الهجري الذي يأتي بعد رمضان؟", ["شوال"]], ["ما اسم الشهر الهجري الذي يسبق رمضان؟", ["شعبان"]]],
  "ص": [["ما اسم العنصر الكيميائي الذي رمزه Na؟", ["صوديوم"]], ["ما اسم الركن الذي يمتنع فيه المسلم عن الطعام والشراب نهارًا في رمضان؟", ["صيام"]], ["ما اسم الجبل الذي يبدأ منه السعي؟", ["صفا"]]],
  "ث": [["ما الحالة الصلبة للماء؟", ["ثلج"]], ["كم عدد أضلاع المثلث؟", ["ثلاثة", "ثلاث"]], ["ما الكسر الذي يساوي ٢/٣؟", ["ثلثان"]]],
  "خ": [["ما أصغر وحدة بنائية ووظيفية في الكائن الحي؟", ["خلية"]], ["من أول امرأة آمنت بالنبي ﷺ؟", ["خديجة"]], ["ما اسم الصحابي الذي قاد المسلمين في معركة مؤتة؟", ["خالد"]]],
  "ظ": [["ما اسم ما يحجب ضوء الشمس عن الأرض فيمتد خلف الجسم؟", ["ظل"]], ["ما الكلمة التي تعني الاعتقاد دون يقين؟", ["ظن"]]],
  "ق": [["ما التابع الطبيعي لكوكب الأرض؟", ["قمر"]], ["ما اسم الكتاب الذي أنزل على النبي محمد ﷺ؟", ["قرآن"]], ["ما اسم القبلة التي يتجه إليها المسلمون في الصلاة؟", ["قبلة"]]],
  "ت": [["ما اسم تحول الماء من الحالة السائلة إلى الغازية؟", ["تبخر"]], ["ما اسم الكتاب الذي أُنزل على موسى عليه السلام؟", ["توراة"]], ["ما اسم الطهارة البديلة عند فقد الماء؟", ["تيمم"]]],
  "ز": [["ما اسم الاهتزاز المفاجئ لسطح الأرض؟", ["زلزال"]], ["ما اسم الركن الذي يخرج فيه المسلم جزءًا من ماله للمستحقين؟", ["زكاة"]], ["ما اسم البئر المباركة في المسجد الحرام؟", ["زمزم"]]],
  "ه": [["ما أخف عنصر كيميائي؟", ["هيدروجين"]], ["ما اسم الطائر الذي ورد في قصة سليمان عليه السلام؟", ["هدهد"]], ["من النبي الذي كان أخًا لموسى عليه السلام؟", ["هارون"]]],
  "ر": [["ما العضو المسؤول عن تبادل الغازات في جسم الإنسان؟", ["رئة"]], ["ما اسم الشهر الذي يلي شعبان؟", ["رمضان"]], ["ما الحركة التي ينحني فيها المصلي قبل السجود؟", ["ركوع"]]],
  "ذ": [["ما أصغر وحدة من العنصر تحتفظ بخصائصه الكيميائية؟", ["ذرة"]], ["ما اسم المعدن النفيس الأصفر؟", ["ذهب"]], ["ما الاسم الذي اشتهر به النبي يونس عليه السلام؟", ["ذو النون"]]],
  "س": [["ما الكمية التي تقيس المسافة المقطوعة خلال وحدة زمن؟", ["سرعة"]], ["ما اسم السورة التي تبدأ بـ الحمد لله رب العالمين؟", ["سورة الفاتحة"]], ["ما اسم الركن الذي يضع فيه المصلي جبهته على الأرض؟", ["سجود"]]],
  "ك": [["ما مقدار ما يحتويه الجسم من مادة؟", ["كتلة"]], ["ما اسم البناء الذي يتجه إليه المسلمون في الصلاة؟", ["كعبة"]], ["ما اسم الغطاء الذي يُوضع على الكعبة؟", ["كسوة الكعبة", "كسوة"]]],
  "ع": [["ما أقرب كوكب إلى الشمس؟", ["عطارد"]], ["في أي أيام من رمضان يتحرى المسلمون ليلة القدر؟", ["عشر الأواخر"]], ["ما اسم الجبل الذي يقف عنده الحجاج في اليوم التاسع من ذي الحجة؟", ["عرفة"]], ["من الخليفة الثالث من الخلفاء الراشدين؟", ["عثمان"]]],
  "ج": [["ما وحدة قياس الطاقة في النظام الدولي؟", ["جول"]], ["ما اسم الجبل الذي يقع شمال غرب المسجد النبوي؟", ["جبل سلع"]], ["من المَلَك الذي نزل بالوحي على الأنبياء؟", ["جبريل"]], ["ما اسم المكان الذي أعده الله للعذاب؟", ["جهنم"]]],
  "و": [["ما العلم الذي يدرس انتقال الصفات من الآباء إلى الأبناء؟", ["وراثة"]], ["ما الطهارة التي تسبق الصلاة بغسل أعضاء مخصوصة؟", ["وضوء"]], ["ما اسم صلاة النافلة التي تكون آخر الليل؟", ["وتر"]]],
  "غ": [["ما اسم طبقة الغازات التي تحيط بالأرض؟", ["غلاف جوي"]], ["ما اسم المكان الذي اختبأ فيه النبي ﷺ وأبو بكر أثناء الهجرة؟", ["غار ثور"]], ["ما عكس كلمة الحضور؟", ["غياب"]]],
  "د": [["ما وحدة قياس درجة الحرارة الشائعة؟", ["درجة مئوية"]], ["من النبي الذي ألان الله له الحديد؟", ["داود"]], ["ما اسم ما يقدمه المسلم لربه من طلب ومناجاة؟", ["دعاء"]]],
  "ل": [["ما وحدة قياس الاستضاءة؟", ["لوكس"]], ["ما اسم الليلة التي هي خير من ألف شهر؟", ["ليلة القدر"]], ["ما عكس النهار؟", ["ليل"]]],
  "ي": [["ما اسم العنصر الكيميائي الذي رمزه I؟", ["يود"]], ["ما اسم النبي الذي أُلقي في الجب صغيرًا؟", ["يوسف"]], ["ما اسم اليوم الذي يقف فيه الحجاج بعرفة؟", ["يوم عرفة"]]],
};
const BOARD_TEMPLATES = [
  { file: "IMG_7733.jpeg", letters: "ج ر س ع ف ط ك م ز ض ص ي ا خ ت ذ ق ه د ش ل ظ غ و ث" },
  { file: "IMG_7732.jpeg", letters: "ر غ ا ث ك ذ ض ي ج ه ط م ت س ف خ ز ص ش ل ع ظ ق و د" },
  { file: "IMG_7731.jpeg", letters: "ك ه ذ ف ج ش و غ ي د ت س ل ط ص ق ر ع م ا ز ض ظ خ ث" },
  { file: "IMG_7730.jpeg", letters: "ث ظ و ش د ا ص ث ج ص م خ ز ر ع غ ف ك ه ي ق ل ض ط ذ" },
  { file: "IMG_7729.jpeg", letters: "ج ر س ع ف ط ك ز ض م ص ي ا خ ت ش د ه ق ذ و غ ل ظ ث" },
  { file: "IMG_7727.jpeg", letters: "ه ض ر ط ف ش ث م خ ظ ا ز ق ض ع ت د س ك ع ج ي ذ و خ غ" },
  { file: "IMG_7723.jpeg", letters: "ض ط ف م ش ا ص ث خ ظ ق ت ز ه ر ذ س ك ع ج و غ د ل ي" },
].map(template => ({ ...template, letters: template.letters.split(" ") }));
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
  // يفوز أي فريق إذا أكمل صفًا أفقيًا أو عمودًا رأسيًا كاملًا.
  for (let row = 0; row < 5; row++) {
    if (Array.from({ length: 5 }, (_, col) => game.claimed[row * 5 + col]).every(owner => owner === team)) return true;
  }
  for (let col = 0; col < 5; col++) {
    if (Array.from({ length: 5 }, (_, row) => game.claimed[row * 5 + col]).every(owner => owner === team)) return true;
  }
  return false;
}
function score(game) {
  return { red: game.claimed.filter(x => x === "red").length, blue: game.claimed.filter(x => x === "blue").length };
}
async function boardPng(game) {
  const base = await readFile(new URL("./assets/letter-cells/" + game.templateFile, import.meta.url));
  const { data, info } = await sharp(base, { failOn: "none" })
    .removeAlpha().raw().toBuffer({ resolveWithObject: true });
  // مواقع الخلايا البيضاء في الصور الأصلية (كل الصور بنفس المقاس والتخطيط).
  const centers = [
    [333,220],[444,220],[550,220],[660,220],[770,220],
    [277,330],[388,330],[498,330],[608,330],[718,330],
    [333,430],[444,430],[550,430],[660,430],[770,430],
    [277,530],[388,530],[498,530],[608,530],[718,530],
    [333,620],[444,620],[550,620],[660,620],[770,620],
  ];
  const insidePolygon = (x, y, points) => {
    let inside = false;
    for (let i = 0, j = points.length - 1; i < points.length; j = i++) {
      const [xi, yi] = points[i], [xj, yj] = points[j];
      const crosses = ((yi > y) !== (yj > y)) && (x < (xj - xi) * (y - yi) / ((yj - yi) || 1e-9) + xi);
      if (crosses) inside = !inside;
    }
    return inside;
  };
  for (let i = 0; i < 25; i++) {
    const team = game.claimed[i];
    if (!team) continue;
    const [cx, cy] = centers[i];
    const [tr, tg, tb] = team === "red" ? [223, 52, 59] : [40, 116, 208];
    // نملأ كامل أرضية السداسي بلون الفريق، ونحوّل رسم الحرف إلى أبيض ليظل مقروءًا.
    // نترك حد السداسي الداكن الأصلي دون تغيير.
    const polygon = [
      [cx, cy - 45], [cx + 48, cy - 23], [cx + 48, cy + 23],
      [cx, cy + 45], [cx - 48, cy + 23], [cx - 48, cy - 23],
    ];
    const minX = Math.max(0, Math.floor(cx - 49)), maxX = Math.min(info.width - 1, Math.ceil(cx + 49));
    const minY = Math.max(0, Math.floor(cy - 46)), maxY = Math.min(info.height - 1, Math.ceil(cy + 46));
    for (let py = minY; py <= maxY; py++) {
      for (let px = minX; px <= maxX; px++) {
        if (!insidePolygon(px + 0.5, py + 0.5, polygon)) continue;
        const p = (py * info.width + px) * info.channels;
        const oldR = data[p], oldG = data[p + 1], oldB = data[p + 2];
        const luminance = 0.299 * oldR + 0.587 * oldG + 0.114 * oldB;
        if (luminance < 105) {
          data[p] = 255; data[p + 1] = 255; data[p + 2] = 255;
        } else {
          data[p] = tr; data[p + 1] = tg; data[p + 2] = tb;
        }
      }
    }
  }
  return sharp(data, { raw: { width: info.width, height: info.height, channels: info.channels } }).jpeg({ quality: 94 }).toBuffer();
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
async function askLetter(ctx, game, letter, cellIndex = null) {
  const pair = await getQuestion(letter);
  if (!pair) { await ctx.reply("ما عندي سؤال جاهز لهذا الحرف حاليًا."); return; }
  game.currentLetter = letter;
  game.currentCellIndex = Number.isInteger(cellIndex) ? cellIndex : game.layout.findIndex((value, i) => value === letter && !game.claimed[i]);
  game.currentAnswers = new Set((Array.isArray(pair[1]) ? pair[1] : [pair[1]]).map(normalize));
  game.waiting = true;
  game.pending = null;
  await ctx.api.sendMessage(game.chatId,
    "🔤 الحرف المختار: <b>" + escapeHtml(letter) + "</b>\n\n❓ " + escapeHtml(pair[0]) + "\n\nأول إجابة صحيحة تفوز بالحرف لفريقها!",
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
      players: new Map(), started: false, finished: false,
      ...(() => { const template = BOARD_TEMPLATES[Math.floor(Math.random() * BOARD_TEMPLATES.length)]; return { templateFile: template.file, layout: [...template.letters] }; })(),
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
    const availableLetters = [...new Set(game.layout)].filter(letter => (QUESTIONS[letter] || []).length);
    const first = shuffle(availableLetters)[0];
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
  await ctx.reply("🎉 <b>إجابة صحيحة!!</b>\n\n👤 " + escapeHtml(player.name) + "\n✏️ الإجابة: <b>" + escapeHtml(text) + "</b>",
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
    const pending = game.pending, index = game.currentCellIndex;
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
    await askLetter(ctx, game, letter, index);
    return true;
  }
  await ctx.answerCallbackQuery();
  return true;
}
