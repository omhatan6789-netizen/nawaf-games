import { spawn } from 'node:child_process';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { Resvg } from '@resvg/resvg-js';
import { renderPitchSvgDocument } from '../shared/pitchSvgRenderer.ts';
import type { PitchVisualState } from '../types/telegramBot.ts';

const require = createRequire(import.meta.url);
const CURRENT_DIR = path.dirname(fileURLToPath(import.meta.url));

export const VIDEO_WIDTH = 960;
export const VIDEO_HEIGHT = 588;
const VIDEO_FPS = 30;
const MAX_CACHE_SIZE = 96;

const videoCache = new Map<string, Buffer>();

function resolveFfmpegPath(): string {
  try {
    const ffmpegStaticPath = require('ffmpeg-static') as string | null;
    if (ffmpegStaticPath && fs.existsSync(ffmpegStaticPath)) {
      return ffmpegStaticPath;
    }
  } catch {
    // Fallback to system ffmpeg
  }
  return 'ffmpeg';
}

function getBundledFontFiles(): string[] {
  const candidates = [
    path.join(CURRENT_DIR, 'fonts', 'NotoSansArabic-Bold.ttf'),
    path.join(CURRENT_DIR, 'fonts', 'DejaVuSans-Bold.ttf'),
    path.join(process.cwd(), 'src', 'server', 'fonts', 'NotoSansArabic-Bold.ttf'),
    path.join(process.cwd(), 'src', 'server', 'fonts', 'DejaVuSans-Bold.ttf'),
  ];
  return [...new Set(candidates.filter((p) => fs.existsSync(p)))];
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

export function getVideoDurationSec(mode: PitchVisualState['mode']): number {
  if (mode === 'victory') return 2.2;
  if (mode === 'ready') return 3.0;
  return 2.4;
}

export async function renderPitchMp4Buffer(visual: PitchVisualState): Promise<Buffer> {
  const cacheKey = getCacheKey(visual);
  const cached = videoCache.get(cacheKey);
  if (cached) {
    return cached;
  }

  const durationSec = getVideoDurationSec(visual.mode);
  const totalFrames = Math.max(24, Math.round(durationSec * VIDEO_FPS));
  const fontFiles = getBundledFontFiles();
  const ffmpegBin = resolveFfmpegPath();

  const tempOutPath = path.join(
    os.tmpdir(),
    `pitch_${Date.now()}_${Math.random().toString(36).slice(2, 8)}.mp4`
  );

  const ffmpegArgs = [
    '-y',
    '-f',
    'rawvideo',
    '-vcodec',
    'rawvideo',
    '-pix_fmt',
    'rgba',
    '-s',
    `${VIDEO_WIDTH}x${VIDEO_HEIGHT}`,
    '-r',
    String(VIDEO_FPS),
    '-i',
    'pipe:0',
    '-an',
    '-c:v',
    'libx264',
    '-pix_fmt',
    'yuv420p',
    '-preset',
    'fast',
    '-crf',
    '14',
    '-movflags',
    '+faststart',
    tempOutPath,
  ];

  const buffer = await new Promise<Buffer>((resolve, reject) => {
    const proc = spawn(ffmpegBin, ffmpegArgs, { stdio: ['pipe', 'ignore', 'pipe'] });
    let stderr = '';

    proc.stderr?.on('data', (chunk: Buffer) => {
      stderr += chunk.toString();
    });

    proc.on('error', (err) => {
      reject(err);
    });

    proc.on('close', (code) => {
      try {
        if (code !== 0) {
          reject(new Error(`ffmpeg exited with code ${code}: ${stderr.slice(-400)}`));
          return;
        }
        const mp4 = fs.readFileSync(tempOutPath);
        resolve(mp4);
      } catch (err) {
        reject(err);
      } finally {
        if (fs.existsSync(tempOutPath)) {
          fs.unlinkSync(tempOutPath);
        }
      }
    });

    try {
      for (let i = 0; i < totalFrames; i++) {
        const progress = i / totalFrames;
        const svg = renderPitchSvgDocument(visual, progress, VIDEO_WIDTH, VIDEO_HEIGHT);
        const resvg = new Resvg(svg, {
          fitTo: { mode: 'width', value: VIDEO_WIDTH },
          font: {
            ...(fontFiles.length > 0 ? { fontFiles } : {}),
            loadSystemFonts: true,
          },
        });
        const rendered = resvg.render();
        proc.stdin?.write(rendered.pixels);
      }
      proc.stdin?.end();
    } catch (err) {
      proc.kill();
      reject(err);
    }
  });

  if (videoCache.size >= MAX_CACHE_SIZE) {
    const firstKey = videoCache.keys().next().value;
    if (firstKey) {
      videoCache.delete(firstKey);
    }
  }
  videoCache.set(cacheKey, buffer);

  return buffer;
}
