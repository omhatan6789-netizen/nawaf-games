import { pool } from "./db.js";

function db() {
  if (!pool) throw new Error("DATABASE_URL is not configured");
  return pool;
}

export async function ensureGameGemsSchema() {
  const client = await db().connect();
  try {
    await client.query("BEGIN");
    await client.query("SELECT pg_advisory_xact_lock(741923, 1)");
    await client.query(`
      CREATE TABLE IF NOT EXISTS game_gems (
        user_id TEXT PRIMARY KEY,
        gems BIGINT NOT NULL DEFAULT 0 CHECK (gems >= 0),
        updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
      );
      CREATE TABLE IF NOT EXISTS game_gems_migrations (
        migration_key TEXT PRIMARY KEY,
        migrated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
      )
    `);

    const migration = await client.query(
      "SELECT 1 FROM game_gems_migrations WHERE migration_key = $1",
      ["pool_gem_balances_v1"]
    );
    if (!migration.rowCount) {
      const legacyTable = await client.query("SELECT to_regclass('public.pool_gem_balances') AS table_name");
      if (legacyTable.rows[0]?.table_name) {
        await client.query(`
          INSERT INTO game_gems (user_id, gems, updated_at)
          SELECT user_id::text, gems, COALESCE(updated_at, NOW())
          FROM pool_gem_balances
          WHERE gems >= 0
          ON CONFLICT (user_id) DO NOTHING
        `);
      }
      await client.query(
        "INSERT INTO game_gems_migrations (migration_key) VALUES ($1) ON CONFLICT DO NOTHING",
        ["pool_gem_balances_v1"]
      );
    }
    await client.query("COMMIT");
    console.log("[GAME GEMS] Shared balance schema is ready.");
  } catch (error) {
    await client.query("ROLLBACK").catch(() => {});
    throw error;
  } finally {
    client.release();
  }
}

export async function getGameGems(userId) {
  const result = await db().query(
    "SELECT gems FROM game_gems WHERE user_id = $1",
    [String(userId)]
  );
  return Number(result.rows[0]?.gems || 0);
}

export async function changeGameGems(userId, delta) {
  const amount = Number(delta);
  if (!Number.isSafeInteger(amount) || amount === 0 || Math.abs(amount) > 1000000000000) {
    throw new Error("Invalid gem delta");
  }
  const result = await db().query(
    `INSERT INTO game_gems (user_id, gems, updated_at)
     SELECT $1::text, $2::bigint, NOW()
     WHERE $2::bigint >= 0
     ON CONFLICT (user_id) DO UPDATE
       SET gems = game_gems.gems + EXCLUDED.gems, updated_at = NOW()
     WHERE game_gems.gems + EXCLUDED.gems >= 0
     RETURNING gems`,
    [String(userId), amount]
  );
  if (!result.rowCount) return { ok: false, insufficient: true };
  return { ok: true, gems: Number(result.rows[0].gems) };
}

export async function addGameGems(userId, amount) {
  const value = Number(amount);
  if (!Number.isSafeInteger(value) || value <= 0 || value > 1000000000) {
    throw new Error("Invalid gem amount");
  }
  return changeGameGems(userId, value);
}
