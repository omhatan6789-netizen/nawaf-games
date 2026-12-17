import { createRequire } from 'node:module';
import fs from 'node:fs';
import path from 'node:path';
import { Resvg } from '@resvg/resvg-js';
import { renderPitchSvgDocument } from '../shared/pitchSvgRenderer.ts';
import type { PitchVisualState } from '../types/telegramBot.ts';

const require = createRequire(import.meta.url);
const { GIFEncoder, applyPalette, quantize } = require('gifenc') as typeof import('gifenc');

const GIF_WIDTH = 640;
const GIF_HEIGHT = 392;
const MAX_CACHE_SIZE = 48;

const gifCache = new Map<string, Buffer>();

function getBundledFontFiles(): string[] {
  const candidates = [
    path.join(process.cwd(), 'src', 'games', 'assets', 'telegram-games-bot', 'fonts', 'NotoSansArabic-Bold.ttf'),
    path.join(process.cwd(), 'src', 'games', 'assets', 'telegram-games-bot', 'fonts', 'DejaVuSans-Bold.ttf'),
  ];
  return candidates.filter((p) => fs.existsSync(p));
}

function getCacheKey(visual: PitchVisualState): string {
  const champsKey = (visual.champions ?? [])
    .map((c) => `${c.name}:${c.role}:${c.jerseyNumber}`)
    .join(',');
  return [
    visual.mode,
    visual.variant ?? 'classic',
    visual.kickingTeam,
    visual.defendingTeam,
    visual.shotDir ?? '',
    visual.diveDir ?? '',
    visual.winningTeam ?? '',
    champsKey,
  ].join('|');
}

export async function renderPitchGifBuffer(visual: PitchVisualState): Promise<Buffer> {
  const cacheKey = getCacheKey(visual);
  const cached = gifCache.get(cacheKey);
  if (cached) {
    return cached;
  }

  const frameCount = visual.mode === 'victory' ? 16 : 18;
  const delayMs = visual.mode === 'ready' ? 130 : 110;
  const encoder = GIFEncoder();
  const fontFiles = getBundledFontFiles();

  for (let i = 0; i < frameCount; i++) {
    const progress = i / frameCount;
    const svg = renderPitchSvgDocument(visual, progress, GIF_WIDTH, GIF_HEIGHT);
    const resvg = new Resvg(svg, {
      fitTo: { mode: 'width', value: GIF_WIDTH },
      font: {
        ...(fontFiles.length > 0 ? { fontFiles } : {}),
        loadSystemFonts: true,
      },
    });
    const rendered = resvg.render();
    const rgba = rendered.pixels;

    const palette = quantize(rgba, 256);
    const indexed = applyPalette(rgba, palette);

    encoder.writeFrame(indexed, rendered.width, rendered.height, {
      palette,
      delay: delayMs,
      repeat: 0,
    });
    // Keep fallback GIF generation from blocking unrelated bot messages.
    await new Promise<void>((resolveFrame) => setImmediate(resolveFrame));
  }

  encoder.finish();
  const buffer = Buffer.from(encoder.bytes());

  if (gifCache.size >= MAX_CACHE_SIZE) {
    const firstKey = gifCache.keys().next().value;
    if (firstKey) {
      gifCache.delete(firstKey);
    }
  }
  gifCache.set(cacheKey, buffer);

  return buffer;
}
