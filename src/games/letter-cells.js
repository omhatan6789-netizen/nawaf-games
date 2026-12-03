import { randomBytes } from "node:crypto";
import { InputFile } from "grammy";
import sharp from "sharp";
import { lockBigGame, unlockBigGame } from "./big-game-lock.js";

export const activeLetterCells = new Map();

// هذه هي الحروف الـ25 نفسها الظاهرة في صورة اللعبة، مع تغيير ترتيبها في كل مباراة.
const LETTERS = [..."ضطفمشاصثخظقتزهرذسكعجوغدلي"];
const QUESTIONS = {
  "ا": [["ما الحيوان الذي يعيش في الغابة ويُعرف بملكها؟", "اسد"], ["ما الأداة الرفيعة التي نخيط بها؟", "ابرة"], ["ما اسم الدولة العربية الواقعة شمال السعودية؟", "الاردن"]],
  "ض": [["ما عكس كلمة نفع؟", "ضرر"], ["ما الشيء الأبيض الذي يتساقط في الشتاء؟", "ضباب"]],
  "ط": [["ما الشيء الذي نأكل عليه الطعام؟", "طاولة"], ["ما الطائر الذي يطرق الأشجار بمنقاره؟", "طائر نقار الخشب"]],
  "ف": [["ما الفاكهة الصغيرة التي تنمو في عناقيد؟", "فراولة"], ["ما الحيوان الذي له خرطوم طويل؟", "فيل"]],
  "م": [["ما الشيء الذي نشربه ولا لون له؟", "ماء"], ["ما اسم الدولة التي عاصمتها القاهرة؟", "مصر"]],
  "ش": [["ما الشيء الذي يضيء لنا في النهار؟", "شمس"], ["ما النبات الذي له جذع وأغصان وأوراق؟", "شجرة"]],
  "ص": [["ما الحيوان المعروف بأنه ملك الغابة؟", "صقر"], ["ما عكس كلمة كبير؟", "صغير"]],
  "ث": [["ما الشيء الذي نلبسه في القدم؟", "ثوب"], ["ما الرقم الذي يأتي بعد سبعة؟", "ثمانية"]],
  "خ": [["ما الفصل الذي يأتي بعد الصيف؟", "خريف"], ["ما الحيوان الذي يعطي الحليب ويعيش في المزرعة؟", "خروف"]],
  "ظ": [["ما عكس كلمة نور؟", "ظلام"], ["ما الشيء الذي يظهر من الشمس خلف الأجسام؟", "ظل"]],
  "ق": [["ما الشيء الذي نكتب به؟", "قلم"], ["ما العضو الذي يضخ الدم؟", "قلب"]],
  "ت": [["ما الفاكهة التي نأكلها وغالبًا تكون حمراء أو خضراء؟", "تفاحة"], ["ما الفاكهة الحمراء الصغيرة؟", "توت"]],
  "ز": [["ما الشيء الذي نضعه على الطعام ويُستخرج من الزيتون؟", "زيت"], ["ما اسم الوقت بعد العصر وقبل الليل؟", "زوال"]],
  "ه": [["ما الطائر الذي ذُكر في قصة سليمان؟", "هدهد"], ["ما الشيء الذي نشم به الروائح؟", "هواء"]],
  "ر": [["ما عاصمة المملكة العربية السعودية؟", "رياض"], ["ما الفاكهة التي لونها أحمر أو أخضر؟", "رمان"]],
  "ذ": [["ما اسم الحيوان الذي له أذنان طويلتان ويقفز؟", "ذئب"], ["ما المعدن الأصفر الثمين؟", "ذهب"]],
  "س": [["ما الشيء الذي نستخدمه لمعرفة الوقت؟", "ساعة"], ["ما الحيوان الذي يعيش في البحر وله زعانف؟", "سمك"]],
  "ك": [["ما الشيء الذي نقرأه وفيه صفحات؟", "كتاب"], ["ما الحيوان الأليف الذي يحرس المنزل؟", "كلب"]],
  "ع": [["ما العضو الذي نرى به؟", "عين"], ["ما الشيء الذي نعيش عليه ويدور حول الشمس؟", "عالم"]],
  "ج": [["ما الحيوان المعروف بسفينة الصحراء؟", "جمل"], ["ما الطعام المصنوع من الحليب؟", "جبن"]],
  "و": [["ما الشيء الذي نكتب به على الورق؟", "ورقة"], ["ما الزهرة التي تُهدى في المناسبات؟", "وردة"]],
  "غ": [["ما عكس كلمة حضور؟", "غياب"], ["ما الشيء الذي يغطي السماء أحيانًا ويحمل المطر؟", "غيم"]],
  "د": [["ما الشيء الذي نفتح به الباب؟", "دبوس"], ["ما الحيوان الضخم الذي له خرطوم؟", "دب"]],
  "ل": [["ما الشيء الذي يضيء الغرفة؟", "لمبة"], ["ما عكس كلمة نهار؟", "ليل"]],
  "ي": [["ما العضو الذي نستخدمه للمشي؟", "يد"], ["ما النبات المتسلق ذو الرائحة الجميلة؟", "ياسمين"]],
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
function boardSvg(game) {
  const W = 900, H = 720, R = 49, cells = [];
  const hex = (x, y, fill, label = "", stroke = "#25243a", labelColor = "#17152b") => {
    const pts = Array.from({ length: 6 }, (_, i) => {
      const a = (Math.PI / 3) * i - Math.PI / 6;
      return (x + R * Math.cos(a)).toFixed(1) + "," + (y + R * Math.sin(a)).toFixed(1);
    }).join(" ");
    return '<polygon points="' + pts + '" fill="' + fill + '" stroke="' + stroke + '" stroke-width="5"/>' +
      (label ? '<text x="' + x + '" y="' + (y + 12) + '" text-anchor="middle" font-size="47" font-weight="700" fill="' + labelColor + '" font-family="Arial,sans-serif">' + label + '</text>' : "");
  };
  // خلايا الحروف الداخلية: 5 × 5، بنفس الحروف الموجودة في المرجع.
  for (let r = 0; r < 5; r++) for (let c = 0; c < 5; c++) {
    const i = r * 5 + c, x = 235 + c * 108 + (r % 2) * 54, y = 170 + r * 96;
    const owner = game.claimed[i], fill = owner ? TEAMS[owner].color : "#fff";
    cells.push(hex(x, y, fill, game.layout[i], "#242238", owner ? "#fff" : "#211d37"));
  }
  // حافة الهدف الحمراء أعلى وأسفل، والزرقاء على الجانبين.
  for (let c = 0; c < 7; c++) {
    cells.push(hex(181 + c * 108, 67, TEAMS.red.color, "", "#26243b"));
    cells.push(hex(181 + c * 108, 650, TEAMS.red.color, "", "#26243b"));
  }
  for (let r = 0; r < 5; r++) {
    const y = 170 + r * 96;
    cells.push(hex(127 + (r % 2) * 54, y, TEAMS.blue.color, "", "#26243b"));
    cells.push(hex(775 + (r % 2) * 54, y, TEAMS.blue.color, "", "#26243b"));
  }
  const s = score(game);
  return '<svg xmlns="http://www.w3.org/2000/svg" width="' + W + '" height="' + H + '" viewBox="0 0 ' + W + ' ' + H + '">' +
    '<defs><pattern id="bg" width="90" height="78" patternUnits="userSpaceOnUse"><path d="M22 1 L66 1 L88 39 L66 77 L22 77 L0 39 Z" fill="none" stroke="#171d2b" stroke-width="2"/></pattern></defs>' +
    '<rect width="100%" height="100%" fill="#0b0f1b"/><rect width="100%" height="100%" fill="url(#bg)"/>' +
    cells.join("") +
    '<text x="450" y="704" text-anchor="middle" font-size="25" fill="#fff" font-family="Arial,sans-serif">🔴 ' + s.red + '     🔵 ' + s.blue + '</text></svg>';
}
async function boardPng(game) {
  return sharp(Buffer.from(boardSvg(game))).png().toBuffer();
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
  const pair = questionFor(letter);
  if (!pair) { await ctx.reply("ما عندي سؤال جاهز لهذا الحرف حاليًا."); return; }
  game.currentLetter = letter;
  game.currentAnswer = normalize(pair[1]);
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
  if (text === "خلية الحروف") {
    if (game) { await ctx.reply("⚠️ توجد لعبة خلية الحروف قائمة بالفعل."); return true; }
    if (!lockBigGame(ctx.chat.id, "letter_cells", "خلية الحروف")) { await ctx.reply("⚠️ توجد لعبة أخرى قائمة بالفعل في المجموعة."); return true; }
    game = {
      id: randomBytes(4).toString("hex"), chatId: ctx.chat.id, hostId: ctx.from.id,
      players: new Map(), started: false, finished: false, layout: shuffle(LETTERS),
      claimed: Array(25).fill(null), waiting: false, pending: null, currentLetter: null,
      currentAnswer: null, boardMessageId: null,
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
  if (answer !== game.currentAnswer) return false;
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
