import { pool } from "./db.js";
import { OWNER_ID } from "./ranks.js";
import { getMusicAccountClient } from "./account-clock.js";
import { saveTargetUser } from "./moderation-store.js";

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
    )
  `);
}

async function resolveTarget(ctx, token) {
  const reply = ctx.message?.reply_to_message?.from;
  if (reply) {
    const assistant = await getMusicAccountClient();
    const resolved = await assistant.getUser(String(reply.id));
    const target = resolved?.id
      ? { id: Number(resolved.id), username: resolved.username || reply.username || null, first_name: resolved.firstName || reply.first_name || "" }
      : { id: Number(reply.id), username: reply.username || null, first_name: reply.first_name || "" };
    await saveTargetUser(target);
    return target;
  }
  if (!token) return null;
  const assistant = await getMusicAccountClient();
  const user = await assistant.getUser(token.startsWith("@") ? token.slice(1) : token);
  if (!user?.id) return null;
  const target = {
    id: Number(user.id),
    username: user.username || null,
    first_name: user.firstName || user.first_name || user.title || "",
  };
  await saveTargetUser(target);
  return target;
}

export async function handlePoolGemsCommand(ctx) {
  const text = ctx.message?.text?.trim() || "";
  if (!/^اضف جواهر(?:\\s|$)/.test(text)) return false;
  if (ctx.chat?.type !== "private") return false;
  if (Number(ctx.from?.id) !== OWNER_ID) {
    await ctx.reply("❌ هذا الأمر متاح للمالك فقط.");
    return true;
  }

  const match = text.match(/^اضف جواهر\\s+(\\d+)\\s*(.*)$/s);
  if (!match) {
    await ctx.reply("الصيغة الصحيحة: اضف جواهر 5000 @username\nأو رد على رسالة الشخص واكتب: اضف جواهر 5000");
    return true;
  }
  const amount = Number(match[1]);
  const token = match[2].trim().split(/\\s+/)[0] || null;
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
    await ctx.reply(`💎 تمت إضافة الجواهر بنجاح!\\n\\n👤 المستخدم: ${username}\\n🆔 الآيدي: ${target.id}\\n➕ المضاف: ${amount.toLocaleString("en-US")} جوهرة\\n💰 الرصيد الجديد: ${Number(result.rows[0].gems).toLocaleString("en-US")} جوهرة`);
  } catch (error) {
    console.error("[POOL GEMS] Grant failed:", error?.message || error);
    await ctx.reply("❌ تعذر إضافة الجواهر. تحقق من اليوزر أو حاول مرة أخرى.");
  }
  return true;
}
