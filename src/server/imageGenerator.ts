import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { Resvg } from '@resvg/resvg-js';
import { PitchVisualState } from '../types/telegramBot.ts';
import { renderPitchSceneSvg } from '../shared/pitchSvgRenderer.ts';

export const IMAGE_WIDTH = 800;
export const IMAGE_HEIGHT = 450;

const FONT_FILES = collectAvailableFontFiles();
const pngCache = new Map<string, Buffer>();

function collectAvailableFontFiles(): string[] {
  const __dirname = path.dirname(fileURLToPath(import.meta.url));
  const candidates = [
    path.resolve(__dirname, 'fonts', 'NotoSansArabic-Bold.ttf'),
    path.resolve(__dirname, 'fonts', 'DejaVuSans-Bold.ttf'),
    path.resolve(process.cwd(), 'src', 'server', 'fonts', 'NotoSansArabic-Bold.ttf'),
    path.resolve(process.cwd(), 'src', 'server', 'fonts', 'DejaVuSans-Bold.ttf'),
  ];
  const unique = new Set<string>();
  for (const p of candidates) {
    if (fs.existsSync(p)) {
      unique.add(p);
    }
  }
  return Array.from(unique);
}

function buildVisualCacheKey(visual: PitchVisualState): string {
  return JSON.stringify({
    v: 'img-v1',
    mode: visual.mode,
    variant: visual.variant ?? 'classic',
    kickingTeam: visual.kickingTeam,
    defendingTeam: visual.defendingTeam,
    shotDir: visual.shotDir ?? 'center',
    diveDir: visual.diveDir ?? 'center',
    winningTeam: visual.winningTeam ?? null,
    champions: visual.mode === 'victory' ? visual.champions ?? [] : null,
  });
}

export function renderPitchPngBuffer(
  visual: PitchVisualState,
  options: { useCache?: boolean } = {}
): Buffer {
  const useCache = options.useCache !== false;
  const cacheKey = buildVisualCacheKey(visual);

  if (useCache) {
    const cached = pngCache.get(cacheKey);
    if (cached) return cached;
  }

  const svg = renderPitchSceneSvg(visual);
  const resvg = new Resvg(svg, {
    fitTo: { mode: 'width', value: IMAGE_WIDTH },
    font: {
      fontFiles: FONT_FILES,
      loadSystemFonts: false,
      defaultFontFamily: 'DejaVu Sans',
    },
  });

  const pngData = resvg.render();
  const buffer = Buffer.from(pngData.asPng());

  if (useCache) {
    if (pngCache.size > 160) {
      const oldestKey = pngCache.keys().next().value;
      if (oldestKey) pngCache.delete(oldestKey);
    }
    pngCache.set(cacheKey, buffer);
  }

  return buffer;
}
