import { pool } from "./db.js";
import { addGameGems, changeGameGems } from "./game-gems.js";
import { OWNER_ID } from "./ranks.js";
import { getMusicAccountClient } from "./account-clock.js";
import { getUserByUsername } from "./moderation-store.js";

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
    DROP TABLE IF EXISTS pool_gem_first_player
  `);
}

async function resolveTarget(ctx, token) {
  const reply = ctx.message?.reply_to_message?.from;
  if (reply?.id) {
    // A replied-to Telegram user already has an authoritative Telegram ID.
    // Do not send the numeric ID to MTProto getUser(), which expects a username here.
    const target = {
      id: Number(reply.id),
      username: reply.username || null,
      first_name: reply.first_name || "",
    };
    return target;
  }

  if (!token) {
    const sender = ctx.from;
    if (!sender?.id) return null;
    return {
      id: Number(sender.id),
      username: sender.username || null,
      first_name: sender.first_name || "",
    };
  }
  // A numeric Telegram ID is already an exact identifier; avoid MTProto
  // getUser(), which can fail for IDs not present in the music account's peers.
  if (/^\d+$/.test(token)) {
    const target = { id: Number(token), username: null, first_name: "" };
    if (!Number.isSafeInteger(target.id) || target.id <= 0) return null;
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
  return target;
}

export async function handlePoolGemsCommand(ctx) {
  const text = ctx.message?.text?.trim() || "";
  const isAdd = /^اضف جواهر(?:\s|$)/.test(text);
  const isDeduct = /^خصم جواهر(?:\s|$)/.test(text);
  if (!isAdd && !isDeduct) return false;
  if (ctx.chat?.type !== "private") return false;
  if (Number(ctx.from?.id) !== OWNER_ID) {
    await ctx.reply("❌ هذا الأمر متاح للمالك فقط.");
    return true;
  }

  const command = isAdd ? "اضف" : "خصم";
  const match = text.match(new RegExp(`^${command} جواهر\\s+(\\d+)\\s*(.*)import { pool } from "./db.js";
import { addGameGems, changeGameGems } from "./game-gems.js";
import { OWNER_ID } from "./ranks.js";
import { getMusicAccountClient } from "./account-clock.js";
import { getUserByUsername } from "./moderation-store.js";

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
    DROP TABLE IF EXISTS pool_gem_first_player
  `);
}

async function resolveTarget(ctx, token) {
  const reply = ctx.message?.reply_to_message?.from;
  if (reply?.id) {
    // A replied-to Telegram user already has an authoritative Telegram ID.
    // Do not send the numeric ID to MTProto getUser(), which expects a username here.
    const target = {
      id: Number(reply.id),
      username: reply.username || null,
      first_name: reply.first_name || "",
    };
    return target;
  }

  if (!token) {
    const sender = ctx.from;
    if (!sender?.id) return null;
    return {
      id: Number(sender.id),
      username: sender.username || null,
      first_name: sender.first_name || "",
    };
  }
  // A numeric Telegram ID is already an exact identifier; avoid MTProto
  // getUser(), which can fail for IDs not present in the music account's peers.
  if (/^\d+$/.test(token)) {
    const target = { id: Number(token), username: null, first_name: "" };
    if (!Number.isSafeInteger(target.id) || target.id <= 0) return null;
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
  return target;
}

export async function handlePoolGemsCommand(ctx) {
  const text = ctx.message?.text?.trim() || "";
  const isAdd = /^اضف جواهر(?:\s|$)/.test(text);
  const isDeduct = /^خصم جواهر(?:\s|$)/.test(text);
  if (!isAdd && !isDeduct) return false;
  if (ctx.chat?.type !== "private") return false;
  if (Number(ctx.from?.id) !== OWNER_ID) {
    await ctx.reply("❌ هذا الأمر متاح للمالك فقط.");
    return true;
  }

, "s"));
  if (!match) {
    await ctx.reply(isAdd
      ? "الصيغة: اضف جواهر 5000 لإضافة الجواهر لحسابك، أو اضف جواهر 5000 @username، أو رد على رسالة اللاعب واكتب: اضف جواهر 5000."
      : "الصيغة: خصم جواهر 500 لإزالة الجواهر من حسابك، أو خصم جواهر 500 @username، أو رد على رسالة اللاعب واكتب: خصم جواهر 500.");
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
    if (isDeduct && Number(target.id) === OWNER_ID) {
      await ctx.reply("♾️ رصيد المالك لا نهائي، لذلك لا يمكن خصم الجواهر منه.");
      return true;
    }
    const result = isAdd
      ? await addGameGems(target.id, amount)
      : await changeGameGems(target.id, -amount);
    if (!result.ok) {
      await ctx.reply("❌ رصيد اللاعب غير كافٍ للخصم. لم يتم تغيير رصيده.");
      return true;
    }
    const username = target.username ? "@" + target.username : "بدون يوزر";
    const action = isAdd ? "إضافة" : "خصم";
    const symbol = isAdd ? "➕" : "➖";
    await ctx.reply(`💎 تمت ${action} الجواهر بنجاح!\n\n👤 المستخدم: ${username}\n🆔 الآيدي: ${target.id}\n${symbol} ${isAdd ? "المضاف" : "المخصوم"}: ${amount.toLocaleString("en-US")} جوهرة\n💰 الرصيد الجديد: ${Number(result.gems).toLocaleString("en-US")} جوهرة`);
  } catch (error) {
    console.error("[POOL GEMS] Grant failed:", error?.message || error);
    await ctx.reply("❌ تعذر إضافة الجواهر. تحقق من اليوزر أو حاول مرة أخرى.");
  }
  return true;
}
