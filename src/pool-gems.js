import { pool } from "./db.js";
import { OWNER_ID } from "./ranks.js";
import { getMusicAccountClient } from "./account-clock.js";
import { saveTargetUser, getUserByUsername } from "./moderation-store.js";

function db() {
  if (!pool) throw new Error("DATABASE_URL is not configured");
  return pool;
}

export async function ensurePoolGemsSchema() {
  await db().query(`
    CREATE TABLE IF NOT EXISTS pool_gem_balances (
      user_id TEXT PRIMARY KEY,
      gems BIGINT NOT NULL DEFAULT 0 CHECK (gems >= 0),
      updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    );
    CREATE TABLE IF NOT EXISTS pool_gem_first_player (
      slot SMALLINT PRIMARY KEY CHECK (slot = 1),
      user_id TEXT NOT NULL,
      claimed_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    )
  `);
}

// The first non-owner Telegram account to open Pool receives permanent unlimited gems.
// The singleton row is claimed atomically, so simultaneous first visits cannot both win.
export async function isFirstPoolGemPlayer(userId) {
  const client = db();
  await client.query(
    `INSERT INTO pool_gem_first_player (slot, user_id)
     VALUES (1, $1)
     ON CONFLICT (slot) DO NOTHING`,
    [String(userId)]
  );
  const result = await client.query(
    "SELECT user_id FROM pool_gem_first_player WHERE slot = 1"
  );
  return String(result.rows[0]?.user_id || "") === String(userId);
}


async function resolveTarget(ctx, token) {
  const reply = ctx.message?.reply_to_message?.from;
  if (reply?.id) {
    // The replied-to Telegram message already gives us the authoritative ID.
    // Enrich it with the music account when possible, but don't fail the grant
    // just because that account has never opened a chat with this user.
    let resolved = null;
    try {
      const assistant = await getMusicAccountClient();
      resolved = await assistant.getUser(String(reply.id));
    } catch (error) {
      console.warn("[POOL GEMS] Music-account lookup for replied user failed:", error?.message || error);
    }
    const target = {
      id: Number(resolved?.id || reply.id),
      username: resolved?.username || reply.username || null,
      first_name: resolved?.firstName || reply.first_name || "",
    };
    await saveTargetUser(target);
    return target;
  }

  if (!token) return null;
  // A numeric Telegram ID is already an exact identifier; avoid MTProto
  // getUser(), which can fail for IDs not present in the music account's peers.
  if (/^\d+$/.test(token)) {
    const target = { id: Number(token), username: null, first_name: "" };
    if (!Number.isSafeInteger(target.id) || target.id <= 0) return null;
    await saveTargetUser(target);
    return target;
  }

  const username = token.replace(/^@/, "");
  try {
    const assistant = await getMusicAccountClient();
    const user = await assistant.getUser(username);
    if (user?.id) {
      const target = {
        id: Number(user.id),
        username: user.username || username,
        first_name: user.firstName || user.first_name || user.title || "",
      };
      await saveTargetUser(target);
      return target;
    }
  } catch (error) {
    console.warn("[POOL GEMS] Music-account username lookup failed:", error?.message || error);
  }

  // Fall back to users previously seen and indexed by moderation features.
  const stored = await getUserByUsername(username);
  if (!stored?.user_id) return null;
  const target = {
    id: Number(stored.user_id),
    username: stored.username || username,
    first_name: stored.first_name || "",
  };
  await saveTargetUser(target);
  return target;
}

export async function handlePoolGemsCommand(ctx) {
  const text = ctx.message?.text?.trim() || "";
  if (!/^اضف جواهر(?:\s|$)/.test(text)) return false;
  if (ctx.chat?.type !== "private") return false;
  if (Number(ctx.from?.id) !== OWNER_ID) {
    await ctx.reply("❌ هذا الأمر متاح للمالك فقط.");
    return true;
  }

  const match = text.match(/^اضف جواهر\s+(\d+)\s*(.*)$/s);
  if (!match) {
    await ctx.reply("الصيغة الصحيحة: اضف جواهر 5000 @username\nأو رد على رسالة الشخص واكتب: اضف جواهر 5000");
    return true;
  }
  const amount = Number(match[1]);
  const token = match[2].trim().split(/\s+/)[0] || null;
  if (!Number.isSafeInteger(amount) || amount < 1 || amount > 1000000000) {
    await ctx.reply("❌ اكتب عددًا صحيحًا من 1 إلى 1,000,000,000.");
    return true;
  }
  try {
    const target = await resolveTarget(ctx, token);
    if (!target?.id) {
      await ctx.reply("❌ ما قدرت أتعرف على المستخدم من حساب الموسيقى. تأكد من اليوزر أو الآيدي، أو رد على رسالته.");
      return true;
    }
    const result = await db().query(
      `INSERT INTO pool_gem_balances (user_id, gems, updated_at)
       VALUES ($1, $2, NOW())
       ON CONFLICT (user_id) DO UPDATE
         SET gems = pool_gem_balances.gems + EXCLUDED.gems,
             updated_at = NOW()
       RETURNING gems`,
      [String(target.id), amount]
    );
    const username = target.username ? "@" + target.username : "بدون يوزر";
    await ctx.reply(`💎 تمت إضافة الجواهر بنجاح!\n\n👤 المستخدم: ${username}\n🆔 الآيدي: ${target.id}\n➕ المضاف: ${amount.toLocaleString("en-US")} جوهرة\n💰 الرصيد الجديد: ${Number(result.rows[0].gems).toLocaleString("en-US")} جوهرة`);
  } catch (error) {
    console.error("[POOL GEMS] Grant failed:", error?.message || error);
    await ctx.reply("❌ تعذر إضافة الجواهر. تحقق من اليوزر أو حاول مرة أخرى.");
  }
  return true;
}
