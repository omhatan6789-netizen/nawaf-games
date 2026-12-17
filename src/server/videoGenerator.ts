import { spawn } from 'node:child_process';
import fs from 'node:fs';
import fsp from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import ffmpegStatic from 'ffmpeg-static';
import { Resvg } from '@resvg/resvg-js';
import { renderPitchSceneSvg } from '../shared/pitchSvgRenderer.ts';
import { PitchVisualState } from '../types/telegramBot.ts';

export const VIDEO_WIDTH = 800;
export const VIDEO_HEIGHT = 450;
export const VICTORY_VIDEO_DURATION_SEC = 4;

const LOOP_FRAMES = 28;
const VIDEO_FPS = 14;
const LOOP_REPEATS = 2; // 28 * 2 / 14fps = 4 seconds seamless MP4

const FONT_FILES = collectAvailableFontFiles();
const videoCache = new Map<string, Buffer>();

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

function resolveFfmpegPath(): string {
  if (typeof ffmpegStatic === 'string' && ffmpegStatic.trim().length > 0) {
    return ffmpegStatic;
  }
  if (process.env.FFMPEG_PATH?.trim()) {
    return process.env.FFMPEG_PATH.trim();
  }
  return 'ffmpeg';
}

function buildVideoCacheKey(visual: PitchVisualState): string {
  return JSON.stringify({
    v: 'vid-v2',
    mode: 'victory',
    variant: visual.variant ?? 'classic',
    winningTeam: visual.winningTeam ?? visual.kickingTeam,
    champions: visual.champions ?? [],
  });
}

function encodeRawFramesToMp4(frames: Buffer[], outputPath: string): Promise<void> {
  return new Promise((resolve, reject) => {
    const ffmpegBin = resolveFfmpegPath();
    const args = [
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
      '-',
      '-an',
      '-c:v',
      'libx264',
      '-pix_fmt',
      'yuv420p',
      '-preset',
      'ultrafast',
      '-crf',
      '23',
      '-movflags',
      '+faststart',
      '-f',
      'mp4',
      outputPath,
    ];

    const proc = spawn(ffmpegBin, args, { stdio: ['pipe', 'ignore', 'pipe'] });
    let stderrText = '';
    proc.stderr?.on('data', (chunk: Buffer) => {
      if (stderrText.length < 4000) {
        stderrText += chunk.toString('utf8');
      }
    });

    proc.on('error', (err) => {
      reject(new Error(`Failed to launch ffmpeg (${ffmpegBin}): ${err.message}`));
    });

    proc.on('close', (code) => {
      if (code === 0) {
        resolve();
      } else {
        reject(new Error(`ffmpeg exited with code ${code}: ${stderrText}`));
      }
    });

    (async () => {
      try {
        for (let loop = 0; loop < LOOP_REPEATS; loop++) {
          for (const frame of frames) {
            if (!proc.stdin.write(frame)) {
              await new Promise<void>((r) => proc.stdin.once('drain', r));
            }
          }
        }
        proc.stdin.end();
      } catch (err) {
        proc.kill('SIGKILL');
        reject(err);
      }
    })();
  });
}

export async function renderVictoryMp4Buffer(
  visual: PitchVisualState,
  options: { useCache?: boolean } = {}
): Promise<Buffer> {
  const useCache = options.useCache !== false;
  const cacheKey = buildVideoCacheKey(visual);

  if (useCache) {
    const cached = videoCache.get(cacheKey);
    if (cached) return cached;
  }

  const normalizedVisual: PitchVisualState = {
    ...visual,
    mode: 'victory',
  };

  const frames: Buffer[] = [];
  for (let i = 0; i < LOOP_FRAMES; i++) {
    const progress = i / LOOP_FRAMES;
    const svg = renderPitchSceneSvg(normalizedVisual, progress);
    const resvg = new Resvg(svg, {
      fitTo: { mode: 'width', value: VIDEO_WIDTH },
      font: {
        fontFiles: FONT_FILES,
        loadSystemFonts: false,
        defaultFontFamily: 'DejaVu Sans',
      },
    });
    const rendered = resvg.render();
    frames.push(Buffer.from(rendered.pixels));
  }

  const tmpDir = await fsp.mkdtemp(path.join(os.tmpdir(), 'penalty-victory-'));
  const outputPath = path.join(tmpDir, 'victory.mp4');

  try {
    await encodeRawFramesToMp4(frames, outputPath);
    const mp4Buffer = await fsp.readFile(outputPath);

    if (useCache) {
      if (videoCache.size > 24) {
        const oldestKey = videoCache.keys().next().value;
        if (oldestKey) videoCache.delete(oldestKey);
      }
      videoCache.set(cacheKey, mp4Buffer);
    }

    return mp4Buffer;
  } finally {
    await fsp.rm(tmpDir, { recursive: true, force: true }).catch(() => {});
  }
}
