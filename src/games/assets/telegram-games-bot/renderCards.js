import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { Resvg } from '@resvg/resvg-js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const BUNDLED_FONTS = [
  path.join(__dirname, 'fonts', 'NotoSansArabic-Bold.ttf'),
  path.join(__dirname, 'fonts', 'NotoSansArabic-Regular.ttf'),
  path.join(__dirname, 'fonts', 'DejaVuSans-Bold.ttf'),
].filter((p) => fs.existsSync(p));

const SYSTEM_FONTS = [
  '/usr/share/fonts/truetype/noto/NotoSansArabic-Bold.ttf',
  '/usr/share/fonts/truetype/noto/NotoSansArabic-Regular.ttf',
  '/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf',
].filter((p) => fs.existsSync(p));

const FONT_FILES = BUNDLED_FONTS.length > 0 ? BUNDLED_FONTS : SYSTEM_FONTS;

function escapeXml(str) {
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

function buildCornerStar(cx, cy, accent) {
  return `
    <g transform="translate(${cx}, ${cy})">
      <circle cx="0" cy="0" r="10" fill="none" stroke="${accent}" stroke-opacity="0.34" stroke-width="1"/>
      <rect x="-5.5" y="-5.5" width="11" height="11" fill="none" stroke="${accent}" stroke-opacity="0.72" stroke-width="1.2"/>
      <rect x="-5.5" y="-5.5" width="11" height="11" transform="rotate(45)" fill="none" stroke="${accent}" stroke-opacity="0.72" stroke-width="1.2"/>
      <circle cx="0" cy="0" r="2.2" fill="${accent}" fill-opacity="0.95"/>
    </g>`;
}

function buildSideMandala(cx, cy, accent) {
  return `
    <g transform="translate(${cx}, ${cy})" opacity="0.10">
      <circle cx="0" cy="0" r="96" fill="none" stroke="${accent}" stroke-width="1.4"/>
      <circle cx="0" cy="0" r="70" fill="none" stroke="${accent}" stroke-width="1"/>
      <rect x="-52" y="-52" width="104" height="104" fill="none" stroke="${accent}" stroke-width="1.2"/>
      <rect x="-52" y="-52" width="104" height="104" transform="rotate(45)" fill="none" stroke="${accent}" stroke-width="1.2"/>
      <rect x="-30" y="-30" width="60" height="60" fill="none" stroke="#ffffff" stroke-width="1"/>
    </g>`;
}

const THEMES = {
  flags: {
    bg1: '#141024',
    bg2: '#23193f',
    bg3: '#0c0918',
    glow: '#fb7185',
    accent: '#fda4af',
    stage1: '#1d1834',
    stage2: '#130f24',
    crest: '#2a1f49',
  },
  plural: {
    bg1: '#071d14',
    bg2: '#0f3625',
    bg3: '#04120c',
    glow: '#34d399',
    accent: '#a7f3d0',
    stage1: '#0c2c1f',
    stage2: '#061a12',
    crest: '#13422e',
  },
  singular: {
    bg1: '#1f1506',
    bg2: '#36240a',
    bg3: '#140d03',
    glow: '#fbbf24',
    accent: '#fde68a',
    stage1: '#2e1f0a',
    stage2: '#1b1205',
    crest: '#452e0e',
  },
  opposite: {
    bg1: '#220b18',
    bg2: '#381227',
    bg3: '#14060f',
    glow: '#f472b6',
    accent: '#fbcfe8',
    stage1: '#301122',
    stage2: '#1d0a15',
    crest: '#461630',
  },
  scramble: {
    bg1: '#061c1d',
    bg2: '#0c2f31',
    bg3: '#041213',
    glow: '#2dd4bf',
    accent: '#99f6e4',
    stage1: '#0c292b',
    stage2: '#071b1c',
    crest: '#113a3d',
  },
};

function buildShellSvg({ themeKey, headerTitle, leftStat, rightStat, centerFooter, centerContentMarkup }) {
  const t = THEMES[themeKey] || THEMES.flags;
  return `<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" width="900" height="500" viewBox="0 0 900 500">
  <defs>
    <linearGradient id="bgG" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0%" stop-color="${t.bg1}"/>
      <stop offset="50%" stop-color="${t.bg2}"/>
      <stop offset="100%" stop-color="${t.bg3}"/>
    </linearGradient>
    <radialGradient id="topG" cx="50%" cy="15%" r="55%">
      <stop offset="0%" stop-color="${t.glow}" stop-opacity="0.22"/>
      <stop offset="100%" stop-color="${t.bg3}" stop-opacity="0"/>
    </radialGradient>
    <radialGradient id="stageGlow" cx="50%" cy="50%" r="48%">
      <stop offset="0%" stop-color="${t.glow}" stop-opacity="0.24"/>
      <stop offset="100%" stop-color="${t.stage2}" stop-opacity="0"/>
    </radialGradient>
    <linearGradient id="stageBg" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0%" stop-color="${t.stage1}" stop-opacity="0.92"/>
      <stop offset="100%" stop-color="${t.stage2}" stop-opacity="0.98"/>
    </linearGradient>
    <linearGradient id="goldFrame" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0%" stop-color="${t.accent}" stop-opacity="0.72"/>
      <stop offset="50%" stop-color="${t.glow}" stop-opacity="0.32"/>
      <stop offset="100%" stop-color="${t.accent}" stop-opacity="0.68"/>
    </linearGradient>
    <linearGradient id="lineL" x1="0" y1="0" x2="1" y2="0">
      <stop offset="0%" stop-color="${t.accent}" stop-opacity="0"/>
      <stop offset="100%" stop-color="${t.accent}" stop-opacity="0.88"/>
    </linearGradient>
    <linearGradient id="lineR" x1="0" y1="0" x2="1" y2="0">
      <stop offset="0%" stop-color="${t.accent}" stop-opacity="0.88"/>
      <stop offset="100%" stop-color="${t.accent}" stop-opacity="0"/>
    </linearGradient>
  </defs>

  <rect width="900" height="500" fill="url(#bgG)"/>
  <rect width="900" height="500" fill="url(#topG)"/>

  ${buildSideMandala(72, 250, t.accent)}
  ${buildSideMandala(828, 250, t.accent)}

  <rect x="20" y="20" width="860" height="460" rx="28" fill="none" stroke="url(#goldFrame)" stroke-width="2"/>
  <rect x="32" y="32" width="836" height="436" rx="20" fill="none" stroke="#ffffff" stroke-opacity="0.08" stroke-width="1"/>

  ${buildCornerStar(54, 54, t.accent)}
  ${buildCornerStar(846, 54, t.accent)}
  ${buildCornerStar(54, 446, t.accent)}
  ${buildCornerStar(846, 446, t.accent)}

  <!-- Top Crest -->
  <rect x="120" y="75" width="175" height="2" rx="1" fill="url(#lineL)"/>
  <rect x="605" y="75" width="175" height="2" rx="1" fill="url(#lineR)"/>
  <rect x="312" y="48" width="276" height="54" rx="16" fill="${t.crest}" stroke="url(#goldFrame)" stroke-width="1.8"/>
  <text x="450" y="85" text-anchor="middle" fill="${t.accent}" font-family="Noto Sans Arabic" font-size="28" font-weight="700">${escapeXml(headerTitle)}</text>

  <!-- Central Stage Plaque -->
  <rect x="82" y="126" width="736" height="248" rx="24" fill="url(#stageBg)" stroke="url(#goldFrame)" stroke-width="1.6"/>
  <rect x="82" y="126" width="736" height="248" rx="24" fill="url(#stageGlow)"/>
  <rect x="90" y="134" width="720" height="232" rx="18" fill="none" stroke="#ffffff" stroke-opacity="0.06" stroke-width="1"/>

  ${centerContentMarkup}

  <!-- Symmetrical Footer -->
  <rect x="82" y="396" width="186" height="44" rx="12" fill="#000000" fill-opacity="0.34" stroke="${t.accent}" stroke-opacity="0.35" stroke-width="1.2"/>
  <text x="175" y="425" text-anchor="middle" fill="${t.accent}" font-family="Noto Sans Arabic" font-size="19" font-weight="700">${escapeXml(leftStat)}</text>

  <rect x="632" y="396" width="186" height="44" rx="12" fill="#000000" fill-opacity="0.34" stroke="${t.accent}" stroke-opacity="0.35" stroke-width="1.2"/>
  <text x="725" y="425" text-anchor="middle" fill="${t.accent}" font-family="Noto Sans Arabic" font-size="19" font-weight="700">${escapeXml(rightStat)}</text>

  <text x="450" y="425" text-anchor="middle" fill="#e2e8f0" font-family="Noto Sans Arabic" font-size="20" font-weight="400">${escapeXml(centerFooter)}</text>
</svg>`;
}

export function renderGameCardPng(payload) {
  let svg = '';
  const { gameId } = payload;

  if (gameId === 'flags') {
    const flagMarkup = `
  <g transform="translate(306, 142)">
    <rect x="-5" y="-5" width="298" height="226" rx="16" fill="#000000" fill-opacity="0.48"/>
    <svg x="0" y="0" width="288" height="216" viewBox="0 0 640 480">
      <defs>
        <clipPath id="flagFrameClip">
          <rect width="640" height="480" rx="26"/>
        </clipPath>
      </defs>
      <g clip-path="url(#flagFrameClip)">
        ${payload.svgBody || ''}
      </g>
    </svg>
    <rect x="0" y="0" width="288" height="216" rx="12" fill="none" stroke="#ffffff" stroke-opacity="0.35" stroke-width="2"/>
  </g>`;
    svg = buildShellSvg({
      themeKey: 'flags',
      headerTitle: 'تحدي الأعلام',
      leftStat: 'علم دولة',
      rightStat: payload.region || 'أعلام العالم',
      centerFooter: 'اكتب اسم الدولة في الدردشة',
      centerContentMarkup: flagMarkup,
    });
  } else if (gameId === 'plural' || gameId === 'singular' || gameId === 'opposite') {
    const meta =
      gameId === 'plural'
        ? { header: 'تحدي الجمع', sub: 'ما جمع كلمة', left: 'المطلوب: الجمع', accent: '#6ee7b7' }
        : gameId === 'singular'
          ? { header: 'تحدي المفرد', sub: 'ما مفرد كلمة', left: 'المطلوب: المفرد', accent: '#fcd34d' }
          : { header: 'تحدي الضد', sub: 'ما ضد كلمة', left: 'المطلوب: الضد', accent: '#f9a8d4' };
    const promptStr = String(payload.prompt || '').trim();
    const promptLen = [...promptStr].length;
    const promptSize = promptLen <= 6 ? 88 : promptLen <= 10 ? 72 : 56;
    svg = buildShellSvg({
      themeKey: gameId,
      headerTitle: meta.header,
      leftStat: meta.left,
      rightStat: 'تحدي اللغة',
      centerFooter: 'اكتب الإجابة الصحيحة في الدردشة',
      centerContentMarkup: `
  <text x="450" y="204" text-anchor="middle" fill="${meta.accent}" font-family="Noto Sans Arabic" font-size="26" font-weight="700">${escapeXml(meta.sub)}</text>
  <text x="450" y="302" text-anchor="middle" fill="#000000" fill-opacity="0.7" font-family="Noto Sans Arabic" font-size="${promptSize}" font-weight="700">${escapeXml(promptStr)}</text>
  <text x="450" y="296" text-anchor="middle" fill="#ffffff" font-family="Noto Sans Arabic" font-size="${promptSize}" font-weight="700">${escapeXml(promptStr)}</text>`,
    });
  } else if (gameId === 'scramble') {
    const letters = Array.isArray(payload.letters) ? payload.letters : [];
    const n = letters.length || 1;
    const tileSize = n <= 5 ? 86 : n <= 6 ? 78 : n <= 7 ? 70 : n <= 9 ? 58 : 48;
    const gap = n <= 5 ? 16 : n <= 7 ? 12 : 8;
    const totalW = n * tileSize + (n - 1) * gap;
    const startX = 450 - totalW / 2;
    const tileY = 250 - tileSize / 2;
    const tilesMarkup = letters
      .map((ch, idx) => {
        const x = Math.round(startX + idx * (tileSize + gap));
        const textY = Math.round(tileY + tileSize * 0.68);
        const fSize = Math.round(tileSize * 0.56);
        return `
    <rect x="${x}" y="${tileY}" width="${tileSize}" height="${tileSize}" rx="14" fill="#0f3b3d" stroke="#5eead4" stroke-opacity="0.72" stroke-width="2"/>
    <text x="${x + tileSize / 2}" y="${textY}" text-anchor="middle" fill="#ffffff" font-family="Noto Sans Arabic" font-size="${fSize}" font-weight="700">${escapeXml(ch)}</text>`;
      })
      .join('');

    svg = buildShellSvg({
      themeKey: 'scramble',
      headerTitle: 'ترتيب الحروف',
      leftStat: `الحروف: ${n}`,
      rightStat: payload.category || 'كلمات',
      centerFooter: 'رتب الحروف واكتب الكلمة الصحيحة',
      centerContentMarkup: tilesMarkup,
    });
  } else {
    throw new Error(`Unsupported gameId for card rendering: ${gameId}`);
  }

  const resvg = new Resvg(svg, {
    font: {
      fontFiles: FONT_FILES,
      loadSystemFonts: FONT_FILES.length === 0,
      defaultFontFamily: 'Noto Sans Arabic',
    },
    fitTo: { mode: 'width', value: 900 },
  });

  return resvg.render().asPng();
}
