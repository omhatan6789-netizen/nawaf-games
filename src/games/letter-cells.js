import { randomBytes } from "node:crypto";
import { lockBigGame, unlockBigGame } from "./big-game-lock.js";

export const activeLetterCells = new Map();
const alphabet = [..."أبتثجحخدذرزسشصضطظعغفقكلمنهوي"];
const bank = [
  ["ما الشيء الذي نراه في السماء نهارًا ويمنحنا الضوء؟", "الشمس"],
  ["ما عاصمة المملكة العربية السعودية؟", "الرياض"],
  ["ما الحيوان المعروف بسفينة الصحراء؟", "الجمل"],
  ["ما الكوكب الذي نعيش عليه؟", "الارض"],
  ["ما العضو الذي نستخدمه للرؤية؟", "العين"],
  ["ما الشيء الذي نشربه ولا لون له؟", "الماء"],
  ["ما الفصل الذي تتساقط فيه أوراق بعض الأشجار؟", "الخريف"],
  ["ما الطائر الذي لا يستطيع الطيران ويعيش في المناطق الباردة؟", "بطريق"],
  ["ما اسم صغير الأسد؟", "شبل"],
  ["ما الشيء الذي يكتب به الطالب؟", "قلم"],
  ["ما عكس كلمة طويل؟", "قصير"],
  ["ما الشهر الذي يأتي بعد رمضان؟", "شوال"],
  ["ما الحيوان الذي يعطي الحليب؟", "بقرة"],
  ["ما اسم بيت النحل؟", "خلية"],
  ["ما الشيء الذي نفتح به الباب؟", "مفتاح"],
  ["ما أكبر محيط على الأرض؟", "الهادي"],
  ["ما العضو الذي يضخ الدم؟", "قلب"],
  ["ما المدينة التي توجد فيها الكعبة؟", "مكة"],
  ["ما المعدن الثمين الأصفر؟", "ذهب"],
  ["ما اسم صوت القط؟", "مواء"],
  ["ما الشيء الذي نقرأه وفيه صفحات؟", "كتاب"],
  ["ما اسم صغير الحصان؟", "مهر"],
  ["ما لون الموز غالبًا عندما ينضج؟", "اصفر"],
  ["ما اسم المكان الذي يتعلم فيه الطلاب؟", "مدرسة"],
];

const teams = {
  red: { label: "الفريق الأحمر", icon: "🔴", mark: "🟥" },
  blue: { label: "الفريق الأزرق", icon: "🔵", mark: "🟦" },
};
const norm = value => String(value || "").normalize("NFKC")
  .replace(/[اإآأءؤئ]/g, "أ").replace(/ة/g, "ه").replace(/ى/g, "ي")
  .replace(/[\u064B-\u065F\u0670\sـ]/g, "");
const nameOf = user => String([user?.first_name, user?.last_name].filter(Boolean).join(" ") || user?.username || "لاعب").slice(0, 32);
const shuffle = values => {
  const result = [...values];
  for (let i = result.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [result[i], result[j]] = [result[j], result[i]];
  }
  return result;
};
function findFreePath(owned, length) {
  for (const start of shuffle(Array.from({ length: 36 }, (_, i) => i)).filter(i => !owned[i])) {
    const path = [start], used = new Set(path);
    const walk = current => {
      if (path.length === length) return true;
      const row = Math.floor(current / 6), col = current % 6;
      const neighbors = shuffle([row > 0 ? current - 6 : -1, row < 5 ? current + 6 : -1, col > 0 ? current - 1 : -1, col < 5 ? current + 1 : -1].filter(i => i >= 0 && !owned[i] && !used.has(i)));
      for (const next of neighbors) {
        used.add(next); path.push(next);
        if (walk(next)) return true;
        path.pop(); used.delete(next);
      }
      return false;
    };
    if (walk(start)) return path;
  }
  return null;
}
function makeBoard(answer, owned) {
  const letters = [...alphabet];
  while (letters.length < 36) letters.push(alphabet[Math.floor(Math.random() * alphabet.length)]);
  const board = shuffle(letters);
  const path = findFreePath(owned, answer.length);
  if (!path) return null;
  path.forEach((index, i) => { board[index] = answer[i]; });
  const present = new Set(board);
  const missing = alphabet.filter(letter => !present.has(letter));
  const pathSet = new Set(path);
  const replaceable = shuffle(Array.from({ length: 36 }, (_, i) => i).filter(i => !pathSet.has(i)));
  missing.forEach((letter, i) => { board[replaceable[i]] = letter; });
  return board;
}
function connected(board, owned, side) {
  const starts = side === "red"
    ? Array.from({ length: 6 }, (_, row) => row * 6)
    : Array.from({ length: 6 }, (_, col) => col);
  const targets = new Set(side === "red"
    ? Array.from({ length: 6 }, (_, row) => row * 6 + 5)
    : Array.from({ length: 6 }, (_, col) => 30 + col));
  const seen = new Set(), queue = starts.filter(i => owned[i] === side);
  while (queue.length) {
    const i = queue.shift();
    if (targets.has(i)) return true;
    if (seen.has(i)) continue;
    seen.add(i);
    const r = Math.floor(i / 6), c = i % 6;
    for (const n of [r > 0 ? i - 6 : -1, r < 5 ? i + 6 : -1, c > 0 ? i - 1 : -1, c < 5 ? i + 1 : -1]) {
      if (n >= 0 && !seen.has(n) && owned[n] === side) queue.push(n);
    }
  }
  return false;
}
function roster(game) {
  return ["red", "blue"].map(team => {
    const names = [...game.players.values()].filter(p => p.team === team).map(p => p.name);
    return teams[team].icon + " " + teams[team].label + " (" + names.length + ")\n" + (names.length ? names.join("، ") : "بانتظار اللاعبين");
  }).join("\n\n");
}
function setupKeyboard(game) {
  return { inline_keyboard: [[
    { text: "🔴 انضم للأحمر", callback_data: "hc:" + game.id + ":join:red" },
    { text: "🔵 انضم للأزرق", callback_data: "hc:" + game.id + ":join:blue" },
  ]] };
}
function boardKeyboard(game) {
  const rows = [];
  for (let r = 0; r < 6; r++) {
    const row = [];
    for (let c = 0; c < 6; c++) {
      const i = r * 6 + c, owner = game.owned[i];
      const selected = game.selected.includes(i);
      const text = owner ? teams[owner].mark : (selected ? "▫️" + game.board[i] : game.board[i]);
      row.push({ text, callback_data: "hc:" + game.id + ":cell:" + i });
    }
    rows.push(row);
  }
  rows.push([
    { text: "✅ اعتماد الإجابة", callback_data: "hc:" + game.id + ":submit" },
    { text: "↩️ مسح الاختيار", callback_data: "hc:" + game.id + ":clear" },
  ]);
  return { inline_keyboard: rows };
}
function gameText(game) {
  const turn = teams[game.turn];
  const selected = game.selected.map(i => game.board[i]).join("");
  return "<b>🔠 خلية الحروف</b>\n" +
    "🔴 الأحمر: " + [...game.players.values()].filter(p => p.team === "red").length +
    " | 🔵 الأزرق: " + [...game.players.values()].filter(p => p.team === "blue").length + "\n\n" +
    "<b>السؤال:</b> " + game.question + "\n\n" +
    "الدور: " + turn.icon + " <b>" + turn.label + "</b>\n" +
    "اختاروا الحروف المتجاورة أفقيًا أو عموديًا لتكوين الإجابة.\n" +
    "الحروف المختارة: <code>" + (selected || "—") + "</code>\n\n" +
    "الأحمر يوصل من اليسار لليمين، والأزرق من الأعلى للأسفل.";
}
async function render(ctx, game) {
  await ctx.api.editMessageText(game.chatId, game.messageId, gameText(game), {
    parse_mode: "HTML", reply_markup: boardKeyboard(game),
  });
}
function nextQuestion(game) {
  game.turn = game.turn === "red" ? "blue" : "red";
  const available = bank.filter((_, i) => !game.used.has(i));
  if (!available.length) game.used.clear();
  const pool = bank.map((q, i) => ({ q, i })).filter(x => !game.used.has(x.i));
  const chosen = pool[Math.floor(Math.random() * pool.length)];
  game.used.add(chosen.i);
  game.question = chosen.q[0];
  game.answer = [...norm(chosen.q[1])];
  if (!game.owned.length) game.owned = Array(36).fill(null);
  game.board = makeBoard(game.answer, game.owned);
  game.selected = [];
  return Boolean(game.board);
}
async function finish(ctx, game, winner) {
  game.finished = true;
  const winners = winner ? [...game.players.values()].filter(p => p.team === winner) : [];
  const result = winner
    ? teams[winner].icon + " <b>" + teams[winner].label + " فاز!</b>\\nالفائزون: " + winners.map(p => p.name).join("، ")
    : "🤝 انتهت اللعبة بالتعادل!";
  await ctx.api.editMessageText(game.chatId, game.messageId,
    "<b>🏆 انتهت خلية الحروف!</b>\\n\\n" + result,
    { parse_mode: "HTML", reply_markup: { inline_keyboard: [] } });
  activeLetterCells.delete(game.chatId);
  unlockBigGame(game.chatId, "letter_cells");
}
export async function handleLetterCellsMessage(ctx) {
  if (!ctx.chat || !ctx.from || !ctx.message?.text || !["group", "supergroup"].includes(ctx.chat.type)) return false;
  const text = ctx.message.text.trim().replace(/\s+/g, " ");
  let game = activeLetterCells.get(ctx.chat.id);
  if (text === "خلية الحروف") {
    if (game) { await ctx.reply("⚠️ توجد لعبة خلية الحروف قائمة بالفعل في المجموعة."); return true; }
    if (!lockBigGame(ctx.chat.id, "letter_cells", "خلية الحروف")) {
      await ctx.reply("⚠️ توجد لعبة أخرى قائمة بالفعل في المجموعة."); return true;
    }
    game = { id: randomBytes(4).toString("hex"), chatId: ctx.chat.id, hostId: ctx.from.id,
      players: new Map(), started: false, finished: false, used: new Set(), turn: "blue",
      board: [], owned: [], selected: [], question: "", answer: [], messageId: null };
    activeLetterCells.set(ctx.chat.id, game);
    const message = await ctx.reply("<b>🔠 بدأت لعبة خلية الحروف!</b>\n\nكل لاعب يختار فريقًا بالضغط على أحد الزرين.\n\n" + roster(game),
      { parse_mode: "HTML", reply_markup: setupKeyboard(game) });
    game.messageId = message.message_id;
    return true;
  }
  if (!game) return false;
  if (text === ".ابدا" && !game.started) {
    if (ctx.from.id !== game.hostId) { await ctx.reply("بدء اللعبة لصاحب اللعبة فقط."); return true; }
    if (![...game.players.values()].some(p => p.team === "red") || ![...game.players.values()].some(p => p.team === "blue")) {
      await ctx.reply("لازم ينضم لاعب واحد على الأقل لكل فريق قبل البدء."); return true;
    }
    game.started = true;
    if (!nextQuestion(game)) {
      const red = game.owned.filter(x => x === "red").length;
      const blue = game.owned.filter(x => x === "blue").length;
      await finish(ctx, game, red === blue ? null : red > blue ? "red" : "blue");
      return true;
    }
    await render(ctx, game);
    return true;
  }
  if (text === ".انهاء" && ctx.from.id === game.hostId) {
    activeLetterCells.delete(ctx.chat.id); unlockBigGame(ctx.chat.id, "letter_cells");
    await ctx.reply("تم إنهاء لعبة خلية الحروف.");
    return true;
  }
  return false;
}
export async function handleLetterCellsCallback(ctx) {
  const data = ctx.callbackQuery?.data || "";
  if (!data.startsWith("hc:")) return false;
  const [, id, action, value] = data.split(":");
  const game = [...activeLetterCells.values()].find(g => g.id === id);
  if (!game || game.finished) { await ctx.answerCallbackQuery({ text: "انتهت اللعبة." }); return true; }
  const userId = ctx.from.id;
  const player = game.players.get(userId);
  if (action === "join") {
    if (game.started) { await ctx.answerCallbackQuery({ text: "بدأت اللعبة بالفعل." }); return true; }
    if (value !== "red" && value !== "blue") { await ctx.answerCallbackQuery(); return true; }
    game.players.set(userId, { userId, name: nameOf(ctx.from), team: value });
    await ctx.answerCallbackQuery({ text: "انضممت إلى " + teams[value].label });
    await ctx.api.editMessageText(game.chatId, game.messageId,
      "<b>🔠 خلية الحروف</b>\n\nاختاروا فرقكم، وبعدها صاحب اللعبة يكتب .ابدا\n\n" + roster(game),
      { parse_mode: "HTML", reply_markup: setupKeyboard(game) });
    return true;
  }
  if (!game.started || !player || player.team !== game.turn) {
    await ctx.answerCallbackQuery({ text: "هذا الدور للفريق الآخر." }); return true;
  }
  if (action === "clear") {
    game.selected = [];
    await ctx.answerCallbackQuery({ text: "تم مسح الحروف." });
    await render(ctx, game);
    return true;
  }
  if (action === "cell") {
    const index = Number(value);
    if (!Number.isInteger(index) || index < 0 || index >= 36 || game.owned[index]) {
      await ctx.answerCallbackQuery({ text: "هذه الخلية غير متاحة." }); return true;
    }
    const last = game.selected.at(-1);
    if (game.selected.includes(index)) {
      if (game.selected.at(-1) === index) game.selected.pop();
      else { await ctx.answerCallbackQuery({ text: "ارجع الخلايا بالترتيب." }); return true; }
    } else {
      if (last !== undefined) {
        const adjacent = Math.abs(Math.floor(last / 6) - Math.floor(index / 6)) + Math.abs((last % 6) - (index % 6)) === 1;
        if (!adjacent) { await ctx.answerCallbackQuery({ text: "اختر خلية بجانب السابقة." }); return true; }
      }
      game.selected.push(index);
    }
    await ctx.answerCallbackQuery();
    await render(ctx, game);
    return true;
  }
  if (action === "submit") {
    const word = game.selected.map(i => game.board[i]).join("");
    if (norm(word) !== game.answer.join("")) {
      game.selected = [];
      const hasNext = nextQuestion(game);
      await ctx.answerCallbackQuery({ text: "إجابة غير صحيحة، انتقل الدور." });
      if (!hasNext) {
        const red = game.owned.filter(x => x === "red").length;
        const blue = game.owned.filter(x => x === "blue").length;
        await finish(ctx, game, red === blue ? null : red > blue ? "red" : "blue");
      } else await render(ctx, game);
      return true;
    }
    for (const index of game.selected) game.owned[index] = game.turn;
    const winningTeam = game.turn;
    game.selected = [];
    if (connected(game.board, game.owned, winningTeam)) {
      await ctx.answerCallbackQuery({ text: "إجابة صحيحة! تم التوصيل." });
      await finish(ctx, game, winningTeam);
      return true;
    }
    await ctx.answerCallbackQuery({ text: "إجابة صحيحة! تم احتساب الخلايا." });
    if (!nextQuestion(game)) {
      const red = game.owned.filter(x => x === "red").length;
      const blue = game.owned.filter(x => x === "blue").length;
      await finish(ctx, game, red === blue ? null : red > blue ? "red" : "blue");
      return true;
    }
    await render(ctx, game);
    return true;
  }
  await ctx.answerCallbackQuery();
  return true;
}
