import crypto from "node:crypto";
import { pool } from "./db.js";
import { createInlineCasualRoom } from "./casual-games-api.js";
import { createInlineNumberSortRoom } from "./number-sort-api.js";

let inlineLobbySchemaReady = null;
async function ensureInlineLobbyGameTypes() {
  if (!inlineLobbySchemaReady) {
    inlineLobbySchemaReady = (async () => {
      const existing = await pool.query(
        `SELECT conname
         FROM pg_constraint
         WHERE conrelid = 'online_game_lobbies'::regclass
           AND contype = 'c'
           AND pg_get_constraintdef(oid) ILIKE '%game_type%'`
      );
      for (const row of existing.rows) {
        const safeName = String(row.conname).replace(/"/g, '""');
        await pool.query(`ALTER TABLE online_game_lobbies DROP CONSTRAINT "${safeName}"`);
      }
      await pool.query(`
        ALTER TABLE online_game_lobbies
        ADD CONSTRAINT online_game_lobbies_game_type_check
        CHECK (game_type IN ('connect','dots','memory','word','match','find','number','sort','gravity','snowball','darts','chips','pool'))
        NOT VALID
      `);
    })().catch(error => {
      inlineLobbySchemaReady = null;
      throw error;
    });
  }
  return inlineLobbySchemaReady;
}

const GAME_INFO = {
  connect: ["كونكت 4 🔴", "لعبة توصيل أربعة أقراص"],
  dots: ["المربعات 🟦", "ارسم الخطوط واجمع أكبر عدد من المربعات"],
  memory: ["اختبر ذاكرتك 🧠", "احفظ التسلسل وكرر الألوان"],
  word: ["خمن الكلمة 🔤", "تحدَّ حتى 10 لاعبين واكتشفوا الكلمة"],
  match: ["تطابق البطاقات 🃏", "طابق البطاقات واجمع أكبر عدد"],
  find: ["Find Match 🔎", "اعثر على الغرض المشترك قبل خصمك"],
  number: ["خمن الرقم 🎯", "اكتشف الرقم مع تلميحات أعلى أو أقل"],
  sort: ["ترتيب الأرقام 🔢", "رتّب اللوحة قبل انتهاء الوقت"],
  gravity: ["جري الجاذبية 🏃", "بدّل الجاذبية وتجاوز العقبات مع لاعب آخر"],
  snowball: ["كرة الثلج ❄️", "صوّب كرات الثلج وتحدَّ لاعبًا آخر"],
  darts: ["السهام 🎯", "صوّب بدقة لتصل إلى الصفر قبل خصمك"],
  chips: ["الشبس 🥔", "خبّئ القنابل تحت رقائق الشيبس وتجنب قنابل خصمك"],
  pool: ["البلياردو 🎱", "صوّب الكرات والعب البلياردو مع لاعب آخر"],
  quran: ["تفسير القرآن 📖", "تحدَّ أصحابك: أول من يصل إلى 10 نقاط يفوز"],
};

const WORDS = ["سيارة", "مدرسة", "مكتبة", "طائرة", "حاسوب", "نافذة", "حديقة", "مفتاح", "مصباح", "وسادة", "حقيبة", "ثلاجة", "غسالة", "مروحة", "تلفاز", "سفينة", "دراجة", "طاولة", "ملعقة", "تفاحة"];

function selectGames(query = "") {
  const value = String(query).trim().toLowerCase();
  if (!value) return Object.keys(GAME_INFO);
  if (/(كونكت|connect|4)/i.test(value)) return ["connect"];
  if (/(مربع|المربعات|dots|dot)/i.test(value)) return ["dots"];
  if (/(ذاكرة|ذاكرت|memory)/i.test(value)) return ["memory"];
  if (/(خمن الرقم|رقم|number)/i.test(value)) return ["number"];
  if (/(ترتيب الأرقام|ترتيب|sort)/i.test(value)) return ["sort"];
  if (/(find match|فايند ماتش|اعثر|العثور)/i.test(value)) return ["find"];
  if (/(تطابق البطاقات|مطابقة|match)/i.test(value)) return ["match"];
  if (/(خمن|كلمة|word)/i.test(value)) return ["word"];
  if (/(كرة الثلج|ثلج|snowball)/i.test(value)) return ["snowball"];
  if (/(جري الجاذبية|الجاذبية|gravity)/i.test(value)) return ["gravity"];
  if (/(السهام|سهام|darts?|dart)/i.test(value)) return ["darts"];
  if (/(الشبس|الشيبس|البطاطس|chips?|potato)/i.test(value)) return ["chips"];
  if (/(بلياردو|بليارد|pool)/i.test(value)) return ["pool"];
  if (/(تفسير|القرآن|القران|quran)/i.test(value)) return ["quran"];
  return Object.keys(GAME_INFO);
}

function playerName(user) {
  return [user.first_name, user.last_name].filter(Boolean).join(" ")
    || user.username || "مستخدم";
}

async function createLobby(gameType, user) {
  const name = playerName(user);
  if (["match", "find", "number"].includes(gameType)) {
    const id = await createInlineCasualRoom(pool, gameType, user);
    return { id, startapp: `casual_${gameType}_${id}` };
  }
  if (gameType === "sort") {
    const id = await createInlineNumberSortRoom(pool, user);
    return { id, startapp: `sort_${id}` };
  }
  if (gameType === "gravity" || gameType === "snowball" || gameType === "chips" || gameType === "pool") {
    const port = gameType === "gravity" ? 10002 : gameType === "snowball" ? 10003 : gameType === "chips" ? 10004 : 10005;
    const response = await fetch(`http://127.0.0.1:${port}/api/internal/inline-room`, {
      method: "POST",
      headers: { "content-type": "application/json", "x-bot-token": process.env.BOT_TOKEN },
      body: JSON.stringify({ userId: user.id, name }),
      signal: AbortSignal.timeout(4000),
    });
    const data = await response.json().catch(() => ({}));
    if (!response.ok || !data.ok || !data.roomId) throw new Error(data.error || "تعذر إنشاء غرفة اللعبة");
    const prefix = gameType === "gravity" ? "gravity_" : gameType === "snowball" ? "snowball_" : gameType === "chips" ? "potato_" : "pool_";
    return { id: data.roomId, startapp: `${prefix}${data.roomId}` };
  }
  if (gameType === "word") {
    const id = crypto.randomUUID();
    const words = [...WORDS].sort(() => Math.random() - 0.5).slice(0, 5);
    const players = [{ id: Number(user.id), name, score: 0 }];
    await pool.query(
      `INSERT INTO word_games
        (id, owner_id, mode, status, max_players, word_limit, win_target,
         words, players, attempts_limit, word_length, round_seconds)
       VALUES ($1,$2,'online','waiting',10,5,5,$3::jsonb,$4::jsonb,6,5,180)`,
      [id, user.id, JSON.stringify(words), JSON.stringify(players)]
    );
    return { id: id.replace(/-/g, ""), startapp: `word_${id.replace(/-/g, "")}` };
  }

  const id = crypto.randomUUID();
  await pool.query(
    `INSERT INTO online_game_lobbies (id, game_type, creator_id, creator_name)
     VALUES ($1,$2,$3,$4)`,
    [id, gameType, user.id, name]
  );
  return { id: id.replace(/-/g, ""), startapp: `online_lobby_${id.replace(/-/g, "")}` };
}

export async function handleInlineGamesQuery(ctx, quranGame = null) {
  if (!pool || !ctx.inlineQuery) return;
  try {
    const botInfo = await ctx.api.getMe();
    const username = botInfo.username;
    if (!username) throw new Error("Bot username is unavailable");

    await pool.query(
      "DELETE FROM online_game_lobbies WHERE created_at < NOW() - INTERVAL '2 days' AND status <> 'playing'"
    ).catch(() => {});

    await ensureInlineLobbyGameTypes();
    const results = [];
    for (const gameType of selectGames(ctx.inlineQuery.query)) {
      try {
      const [title, description] = GAME_INFO[gameType];
      const inviteTitle = title.replace(/\s*🃏\s*$/, "");
      const inlineUser = ctx.inlineQuery.from || ctx.from;
      if (gameType === "quran") {
        if (!quranGame) continue;
        results.push(await quranGame.createInlineResult());
        continue;
      }
      const room = await createLobby(gameType, inlineUser);
      const roomUrl = `https://t.me/${username}?startapp=${room.startapp}`;
      const messageText = gameType === "word"
        ? `🔤 تحدي جماعي — ${title}\n\nبدأ ${playerName(inlineUser)} تحديًا في خمن الكلمة. افتحوا اللعبة من الزر بالأسفل وابدؤوا التحدي!`
      : `🎮 @${username} — ${inviteTitle}\n\nاضغطوا الزر بالأسفل لفتح اللعبة والانضمام إلى التحدي داخل الميني آب.`;

      const image = await pool.query(
        "SELECT photo_file_id FROM online_game_images WHERE game_type=$1",
        [gameType]
      ).catch(() => ({ rows: [] }));
      const fileId = image.rows[0]?.photo_file_id;
      // Use this service's public URL, not a possibly stale URL copied from the old Python service.
      const baseUrl = "https://nawaf-bot-node-xsna.onrender.com";
      const replyMarkup = {
        inline_keyboard: [[{ text: "ابدأ اللعب", url: roomUrl }]]
      };

      // Article results display the game title beside the thumbnail in
      // Telegram's inline list. After selection, chosenInlineResult replaces
      // the article with the cached Telegram photo and invitation caption.
      const result = {
        type: "article",
        id: `${gameType}:${room.id}`,
        title,
        description,
        input_message_content: { message_text: messageText },
        reply_markup: replyMarkup,
        ...(fileId ? {
          thumbnail_url: `${baseUrl}/tg-file/${encodeURIComponent(fileId)}`,
          thumbnail_width: 320,
          thumbnail_height: 320,
        } : {}),
      };
      results.push(result);
      } catch (gameError) {
        console.error(`Inline game result failed for ${gameType}:`, gameError?.message || gameError);
      }
    }

    await ctx.answerInlineQuery(results, { cache_time: 0, is_personal: true });
  } catch (error) {
    console.error("Inline games query failed:", error);
    try {
      await ctx.answerInlineQuery([], { cache_time: 0, is_personal: true });
    } catch {}
  }
}


export async function handleInlineGameChosen(ctx, quranGame = null) {
  const chosen = ctx.chosenInlineResult;
  if (!chosen?.inline_message_id || !chosen.result_id) return;

  const separator = chosen.result_id.indexOf(":");
  if (separator < 1) return;
  const gameType = chosen.result_id.slice(0, separator);
  const roomId = chosen.result_id.slice(separator + 1);
  if (!GAME_INFO[gameType] || !roomId) return;
  if (gameType === "quran") { if (quranGame) await quranGame.handleInlineChosen(ctx, roomId); return; }

  try {
    const photo = await pool.query(
      "SELECT photo_file_id FROM online_game_images WHERE game_type=$1",
      [gameType]
    );
    const photoFileId = photo.rows[0]?.photo_file_id;
    if (!photoFileId) return;

    const botInfo = await ctx.api.getMe();
    const username = botInfo.username;
    if (!username) return;

    const [title] = GAME_INFO[gameType];
    const inviteTitle = title.replace(/\s*🃏\s*$/, "");
    const messageText = gameType === "word"
      ? `🔤 تحدي جماعي — ${title}\n\nبدأ ${playerName(chosen.from)} تحديًا في خمن الكلمة. افتحوا اللعبة من الزر بالأسفل وابدؤوا التحدي!`
      : `🎮 @${username} — ${inviteTitle}\n\nاضغطوا الزر بالأسفل لفتح اللعبة والانضمام إلى التحدي داخل الميني آب.`;

    const prefix = ["match", "find", "number"].includes(gameType) ? `casual_${gameType}_`
      : gameType === "sort" ? "sort_"
      : gameType === "word" ? "word_"
      : gameType === "gravity" ? "gravity_"
      : gameType === "snowball" ? "snowball_"
      : gameType === "chips" ? "potato_"
      : gameType === "pool" ? "pool_"
      : "online_lobby_";
    // Potato's room must open the game app directly with its room ID.
    // The bot startapp link can fall back to the bot's default Mini App
    // and lose the potato room context.
    const roomUrl = `https://t.me/${username}?startapp=${prefix}${roomId}`;

    await ctx.api.editMessageMediaInline(
      chosen.inline_message_id,
      { type: "photo", media: photoFileId, caption: messageText },
      { reply_markup: { inline_keyboard: [[{ text: "ابدأ اللعب", url: roomUrl }]] } }
    );
  } catch (error) {
    console.error("Inline game image replacement failed:", error?.description || error?.message || error);
  }
}
