import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { UNO_STICKER_PACK, getUnoStickerFilePath } from './stickers.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

function loadEnvFallback() {
  for (const envPath of [path.join(__dirname, '.env'), path.join(__dirname, '..', '.env')]) {
    if (!fs.existsSync(envPath)) continue;
    const lines = fs.readFileSync(envPath, 'utf8').split(/\r?\n/);
    for (const raw of lines) {
      const line = raw.trim();
      if (!line || line.startsWith('#')) continue;
      const eq = line.indexOf('=');
      if (eq === -1) continue;
      const key = line.slice(0, eq).trim();
      let val = line.slice(eq + 1).trim();
      if ((val.startsWith('"') && val.endsWith('"')) || (val.startsWith("'") && val.endsWith("'"))) {
        val = val.slice(1, -1);
      }
      if (key && !(key in process.env)) {
        process.env[key] = val;
      }
    }
  }
}

loadEnvFallback();

const BOT_TOKEN = (process.env.BOT_TOKEN || '').trim();
const OWNER_ID = (process.env.OWNER_ID || '8453977662').trim();
const CUSTOM_TITLE = (process.env.PACK_TITLE || 'Nawaf Uno').trim();
const CUSTOM_SHORT = (process.env.PACK_SHORT_NAME || 'Nawaf_Uno').trim();

if (!BOT_TOKEN) {
  console.error(
    'BOT_TOKEN is missing. Set BOT_TOKEN in your environment (e.g. Render / .env / ../.env) and run: npm run setup-stickers'
  );
  process.exit(1);
}

const API = `https://api.telegram.org/bot${BOT_TOKEN}`;

function buildPackName(rawShort, botUsername) {
  const suffix = `_by_${botUsername}`;
  let base = (rawShort || 'uno_stickers')
    .toLowerCase()
    .replace(/[^a-z0-9_]/g, '_')
    .replace(/_+/g, '_')
    .replace(/^_+|_+$/g, '');
  if (base.toLowerCase().endsWith(suffix.toLowerCase())) {
    base = base.slice(0, -suffix.length).replace(/_+$/g, '');
  }
  if (!base || !/^[a-z]/.test(base)) {
    base = `uno_${base}`.replace(/_+$/g, '');
  }
  const maxBaseLen = Math.max(1, 64 - suffix.length);
  return `${base.slice(0, maxBaseLen)}${suffix}`;
}

async function callApi(method, formOrJson, isForm = false) {
  const res = await fetch(`${API}/${method}`, {
    method: 'POST',
    headers: isForm ? undefined : { 'Content-Type': 'application/json' },
    body: isForm ? formOrJson : JSON.stringify(formOrJson),
  });
  const data = await res.json();
  if (!data.ok) {
    throw new Error(`${method} failed: ${data.description || JSON.stringify(data)}`);
  }
  return data.result;
}

async function main() {
  const me = await callApi('getMe', {});
  const packName = buildPackName(CUSTOM_SHORT, me.username);
  const packTitle = CUSTOM_TITLE || 'Nawaf Uno';
  const outMap = {};

  let existingCount = 0;
  try {
    const existing = await callApi('getStickerSet', { name: packName });
    existingCount = existing?.stickers?.length || 0;
    if (existingCount >= UNO_STICKER_PACK.length) {
      UNO_STICKER_PACK.forEach((spec, idx) => {
        if (existing.stickers[idx]?.file_id) outMap[spec.id] = existing.stickers[idx].file_id;
      });
      fs.writeFileSync(
        path.join(__dirname, 'stickerIds.json'),
        JSON.stringify({ packName, link: `https://t.me/addstickers/${packName}`, ids: outMap }, null, 2)
      );
      console.log(`Pack already complete (${existingCount}). Saved stickerIds.json -> https://t.me/addstickers/${packName}`);
      return;
    }
    console.log(`Resuming ${packName} from sticker ${existingCount + 1}/${UNO_STICKER_PACK.length}...`);
  } catch {
    console.log(`Uploading ${UNO_STICKER_PACK.length} PNG images from ./images/ to "${packTitle}" (${packName})...`);
  }

  for (let i = existingCount; i < UNO_STICKER_PACK.length; i++) {
    const spec = UNO_STICKER_PACK[i];
    const filePath = getUnoStickerFilePath(spec);
    if (!filePath) throw new Error(`Missing image file for ${spec.id}`);
    const png = fs.readFileSync(filePath);
    const blob = new Blob([png], { type: 'image/png' });

    if (i === 0 && existingCount === 0) {
      const formCreate = new FormData();
      formCreate.append('user_id', String(OWNER_ID));
      formCreate.append('name', packName);
      formCreate.append('title', packTitle);
      formCreate.append('file0', blob, `${spec.id}.png`);
      formCreate.append(
        'stickers',
        JSON.stringify([{ sticker: 'attach://file0', format: 'static', emoji_list: [spec.emoji || '🃏'] }])
      );
      await callApi('createNewStickerSet', formCreate, true);
    } else {
      const formAdd = new FormData();
      formAdd.append('user_id', String(OWNER_ID));
      formAdd.append('name', packName);
      formAdd.append('file0', blob, `${spec.id}.png`);
      formAdd.append(
        'sticker',
        JSON.stringify({ sticker: 'attach://file0', format: 'static', emoji_list: [spec.emoji || '🃏'] })
      );
      await callApi('addStickerToSet', formAdd, true);
    }

    if ((i + 1) % 10 === 0 || i === UNO_STICKER_PACK.length - 1) {
      console.log(`Uploaded ${i + 1}/${UNO_STICKER_PACK.length}`);
    }
  }

  const set = await callApi('getStickerSet', { name: packName });
  UNO_STICKER_PACK.forEach((spec, idx) => {
    if (set.stickers[idx]?.file_id) {
      outMap[spec.id] = set.stickers[idx].file_id;
    }
  });

  const targetPath = path.join(__dirname, 'stickerIds.json');
  fs.writeFileSync(
    targetPath,
    JSON.stringify({ packName, link: `https://t.me/addstickers/${packName}`, ids: outMap }, null, 2)
  );
  console.log(`Done! Saved stickerIds.json -> https://t.me/addstickers/${packName}`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
