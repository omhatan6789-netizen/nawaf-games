import abyssalAnglerImgUrl from '../assets/cues/abyssal_angler.png';
import airlinerJetImgUrl from '../assets/cues/airliner_jet.png';
import auroraBorealisImgUrl from '../assets/cues/aurora_borealis.png';
import azureRunebladeImgUrl from '../assets/cues/azure_runeblade.png';
import bloodDemonBladeImgUrl from '../assets/cues/blood_demon_blade.png';
import boneSpineImgUrl from '../assets/cues/bone_spine.png';
import cashBundlesImgUrl from '../assets/cues/cash_bundles.png';
import coralReefImgUrl from '../assets/cues/coral_reef.png';
import crimsonSpearImgUrl from '../assets/cues/crimson_spear.png';
import cyberKatanaImgUrl from '../assets/cues/cyber_katana.png';
import demonicHalberdImgUrl from '../assets/cues/demonic_halberd.png';
import donutRainbowImgUrl from '../assets/cues/donut_rainbow.png';
import ebonyGoldCoilImgUrl from '../assets/cues/ebony_gold_coil.png';
import fairyWandImgUrl from '../assets/cues/fairy_wand.png';
import flamingRoseImgUrl from '../assets/cues/flaming_rose.png';
import floatingShardsImgUrl from '../assets/cues/floating_shards.png';
import frostFireLanceImgUrl from '../assets/cues/frost_fire_lance.png';
import goldenRoseScepterImgUrl from '../assets/cues/golden_rose_scepter.png';
import greatSharkImgUrl from '../assets/cues/great_shark.png';
import hellfireBranchImgUrl from '../assets/cues/hellfire_branch.png';
import horrorGirlImgUrl from '../assets/cues/horror_girl.png';
import iceQueenWaveImgUrl from '../assets/cues/ice_queen_wave.png';
import imperialGoldDragonImgUrl from '../assets/cues/imperial_gold_dragon.png';
import inkDragonImgUrl from '../assets/cues/ink_dragon.png';
import ironSpearImgUrl from '../assets/cues/iron_spear.png';
import mechaCentipedeImgUrl from '../assets/cues/mecha_centipede.png';
import obsidianEngravedImgUrl from '../assets/cues/obsidian_engraved.png';
import oceanWaveStickImgUrl from '../assets/cues/ocean_wave_stick.png';
import pastelStickerCueImgUrl from '../assets/cues/pastel_sticker_cue.png';
import pinkSerpentImgUrl from '../assets/cues/pink_serpent.png';
import policeCuffsImgUrl from '../assets/cues/police_cuffs.png';
import rockGuitarImgUrl from '../assets/cues/rock_guitar.png';
import royalJadeMaceImgUrl from '../assets/cues/royal_jade_mace.png';
import shadowScytheImgUrl from '../assets/cues/shadow_scythe.png';
import silverRoseWandImgUrl from '../assets/cues/silver_rose_wand.png';
import skullCaseCueImgUrl from '../assets/cues/skull_case_cue.png';
import snowBlossomImgUrl from '../assets/cues/snow_blossom.png';
import snowflakeScepterImgUrl from '../assets/cues/snowflake_scepter.png';
import spiritMistHandImgUrl from '../assets/cues/spirit_mist_hand.png';
import starMoonWandImgUrl from '../assets/cues/star_moon_wand.png';
import starryIceBranchImgUrl from '../assets/cues/starry_ice_branch.png';
import swordfishImgUrl from '../assets/cues/swordfish.png';
import threadOfFateImgUrl from '../assets/cues/thread_of_fate.png';
import violetTridentImgUrl from '../assets/cues/violet_trident.png';
import winterBirdsBranchImgUrl from '../assets/cues/winter_birds_branch.png';
import { getPoolCueById, type PoolPocketFxType } from './poolCues';

export const POOL_CUE_SPRITE_URLS: Record<string, string> = {
  ink_dragon: inkDragonImgUrl,
  thread_of_fate: threadOfFateImgUrl,
  fairy_wand: fairyWandImgUrl,
  cyber_katana: cyberKatanaImgUrl,
  flaming_rose: flamingRoseImgUrl,
  rock_guitar: rockGuitarImgUrl,
  horror_girl: horrorGirlImgUrl,
  iron_spear: ironSpearImgUrl,
  floating_shards: floatingShardsImgUrl,
  mecha_centipede: mechaCentipedeImgUrl,
  cash_bundles: cashBundlesImgUrl,
  police_cuffs: policeCuffsImgUrl,
  pink_serpent: pinkSerpentImgUrl,
  obsidian_engraved: obsidianEngravedImgUrl,
  golden_rose_scepter: goldenRoseScepterImgUrl,
  ebony_gold_coil: ebonyGoldCoilImgUrl,
  airliner_jet: airlinerJetImgUrl,
  swordfish: swordfishImgUrl,
  abyssal_angler: abyssalAnglerImgUrl,
  ocean_wave_stick: oceanWaveStickImgUrl,
  coral_reef: coralReefImgUrl,
  skull_case_cue: skullCaseCueImgUrl,
  pastel_sticker_cue: pastelStickerCueImgUrl,
  violet_trident: violetTridentImgUrl,
  crimson_spear: crimsonSpearImgUrl,
  starry_ice_branch: starryIceBranchImgUrl,
  snowflake_scepter: snowflakeScepterImgUrl,
  aurora_borealis: auroraBorealisImgUrl,
  hellfire_branch: hellfireBranchImgUrl,
  ice_queen_wave: iceQueenWaveImgUrl,
  winter_birds_branch: winterBirdsBranchImgUrl,
  royal_jade_mace: royalJadeMaceImgUrl,
  snow_blossom: snowBlossomImgUrl,
  blood_demon_blade: bloodDemonBladeImgUrl,
  demonic_halberd: demonicHalberdImgUrl,
  shadow_scythe: shadowScytheImgUrl,
  bone_spine: boneSpineImgUrl,
  great_shark: greatSharkImgUrl,
  donut_rainbow: donutRainbowImgUrl,
  star_moon_wand: starMoonWandImgUrl,
  frost_fire_lance: frostFireLanceImgUrl,
  azure_runeblade: azureRunebladeImgUrl,
  spirit_mist_hand: spiritMistHandImgUrl,
  silver_rose_wand: silverRoseWandImgUrl,
  imperial_gold_dragon: imperialGoldDragonImgUrl,
};

const SPRITE_HEIGHT_SCALE: Record<string, number> = {
  ink_dragon: 1.25,
  thread_of_fate: 1.25,
  fairy_wand: 1.1,
  cyber_katana: 1.08,
  flaming_rose: 1.0,
  rock_guitar: 1.05,
  horror_girl: 1.05,
  iron_spear: 1.12,
  floating_shards: 1.15,
  mecha_centipede: 1.08,
  cash_bundles: 1.02,
  police_cuffs: 1.05,
  pink_serpent: 1.15,
  obsidian_engraved: 1.22,
  golden_rose_scepter: 1.08,
  ebony_gold_coil: 1.12,
  airliner_jet: 1.18,
  swordfish: 1.0,
  abyssal_angler: 1.05,
  ocean_wave_stick: 1.22,
  coral_reef: 1.08,
  skull_case_cue: 1.04,
  pastel_sticker_cue: 1.04,
  violet_trident: 1.1,
  crimson_spear: 1.1,
  starry_ice_branch: 1.12,
  snowflake_scepter: 1.08,
  aurora_borealis: 1.22,
  hellfire_branch: 1.18,
  ice_queen_wave: 1.1,
  winter_birds_branch: 1.06,
  royal_jade_mace: 1.1,
  snow_blossom: 1.22,
  blood_demon_blade: 1.04,
  demonic_halberd: 1.04,
  shadow_scythe: 1.04,
  bone_spine: 1.12,
  great_shark: 0.96,
  donut_rainbow: 1.0,
  star_moon_wand: 1.02,
  frost_fire_lance: 1.05,
  azure_runeblade: 1.08,
  spirit_mist_hand: 1.02,
  silver_rose_wand: 1.12,
  imperial_gold_dragon: 1.16,
};

const loadedSprites = new Map<string, HTMLImageElement>();
let preloadStarted = false;

export function preloadPoolCueSprites(onImageReady?: () => void) {
  if (typeof Image === 'undefined') return;
  if (!preloadStarted) {
    preloadStarted = true;
    for (const [id, url] of Object.entries(POOL_CUE_SPRITE_URLS)) {
      const img = new Image();
      img.onload = () => {
        onImageReady?.();
      };
      img.src = url;
      loadedSprites.set(id, img);
    }
  } else if (onImageReady) {
    for (const img of loadedSprites.values()) {
      if (!img.complete) {
        img.addEventListener('load', onImageReady, { once: true });
      }
    }
  }
}

/**
 * Draws a custom artwork cue along +X where x=startX is the front tip nearest
 * the cue ball and x=startX+length is the rear butt. Since the source PNGs have
 * the rear/butt on the left and the tip on the right, we mirror X cleanly.
 */
export function drawCustomCueSpriteCanvas(
  ctx: CanvasRenderingContext2D,
  cueId: string,
  startX: number,
  length: number
): boolean {
  const url = POOL_CUE_SPRITE_URLS[cueId];
  if (!url) return false;

  let img = loadedSprites.get(cueId);
  if (!img && typeof Image !== 'undefined') {
    img = new Image();
    img.src = url;
    loadedSprites.set(cueId, img);
  }
  if (!img || !img.complete || img.naturalWidth === 0 || img.naturalHeight === 0) {
    return false;
  }

  const drawLen = length + 14;
  const aspect = img.naturalWidth / img.naturalHeight;
  const heightBoost = SPRITE_HEIGHT_SCALE[cueId] ?? 1.1;
  const drawH = (drawLen / aspect) * heightBoost;

  ctx.save();
  ctx.shadowColor = 'rgba(0, 0, 0, 0.58)';
  ctx.shadowBlur = 7;
  ctx.shadowOffsetY = 3;
  // Flip horizontally so the RIGHT side of the sprite (head/tip/flame/blade) points toward the cue ball at startX
  ctx.scale(-1, 1);
  ctx.drawImage(img, -(startX + drawLen), -drawH / 2, drawLen, drawH);
  ctx.restore();
  return true;
}

export interface PocketSpectacleEffect {
  id: number;
  x: number;
  y: number;
  dirAngle: number;
  fxType: PoolPocketFxType;
  accentColor: string;
  startTime: number;
  durationMs: number;
  seed: number;
}

function clamp01(v: number): number {
  return v < 0 ? 0 : v > 1 ? 1 : v;
}

function hash01(seed: number, i: number): number {
  const x = Math.sin(seed * 12.9898 + i * 78.233) * 43758.5453;
  return x - Math.floor(x);
}

/**
 * Renders 2-second animated cue-themed spectacles anchored at a pocket.
 * Expects ctx already translated so `(0, 0)` is the top-left of the table coordinate space.
 */
export function drawPocketSpectacleEffect(
  ctx: CanvasRenderingContext2D,
  fx: PocketSpectacleEffect,
  nowPerf: number
): boolean {
  const rawT = (nowPerf - fx.startTime) / fx.durationMs;
  if (rawT >= 1) return false;
  const t = clamp01(rawT);

  const fadeIn = clamp01(t / 0.14);
  const fadeOut = clamp01((1 - t) / 0.18);
  const masterAlpha = Math.min(fadeIn, fadeOut);

  ctx.save();
  ctx.translate(fx.x, fx.y);
  ctx.globalAlpha = masterAlpha;

  switch (fx.fxType) {
    case 'dragon_fire':
      drawDragonFireEffect(ctx, fx, t);
      break;
    case 'fate_threads':
      drawFateThreadsEffect(ctx, fx, t);
      break;
    case 'fairy_magic':
      drawFairyMagicEffect(ctx, fx, t);
      break;
    case 'katana_slash':
      drawKatanaSlashEffect(ctx, fx, t);
      break;
    case 'rose_inferno':
      drawRoseInfernoEffect(ctx, fx, t);
      break;
    case 'rock_shockwave':
      drawRockShockwaveEffect(ctx, fx, t);
      break;
    case 'horror_haunt':
      drawHorrorHauntEffect(ctx, fx, t);
      break;
    case 'dark_blade':
      drawDarkBladeEffect(ctx, fx, t);
      break;
    case 'earth_shatter':
      drawEarthShatterEffect(ctx, fx, t);
      break;
    case 'cash_rain':
      drawCashRainEffect(ctx, fx, t);
      break;
    case 'police_siren':
      drawPoliceSirenEffect(ctx, fx, t);
      break;
    case 'pink_ribbon':
      drawPinkRibbonEffect(ctx, fx, t);
      break;
    case 'royal_gold':
      drawRoyalGoldEffect(ctx, fx, t);
      break;
    case 'jet_sonic':
      drawJetSonicEffect(ctx, fx, t);
      break;
    case 'ocean_splash':
      drawOceanSplashEffect(ctx, fx, t);
      break;
    case 'icy_blizzard':
      drawIcyBlizzardEffect(ctx, fx, t);
      break;
    case 'frost_fire':
      drawFrostFireEffect(ctx, fx, t);
      break;
    case 'hellfire_blaze':
      drawHellfireBlazeEffect(ctx, fx, t);
      break;
    case 'spirit_hand':
      drawSpiritHandEffect(ctx, fx, t);
      break;
    case 'cosmic_aurora':
      drawCosmicAuroraEffect(ctx, fx, t);
      break;
    case 'winter_birds':
      drawWinterBirdsEffect(ctx, fx, t);
      break;
    case 'skull_graffiti':
      drawSkullGraffitiEffect(ctx, fx, t);
      break;
    default:
      drawGenericBurstEffect(ctx, fx, t);
      break;
  }

  ctx.restore();
  return true;
}

function drawDragonFireEffect(
  ctx: CanvasRenderingContext2D,
  fx: PocketSpectacleEffect,
  t: number
) {
  ctx.rotate(fx.dirAngle);
  const lunge = Math.sin(clamp01(t / 0.24) * (Math.PI / 2));
  const sway = Math.sin(t * Math.PI * 5.5) * 5;
  const dragonHeadX = 18 + lunge * 22;
  const dragonHeadY = sway * 0.45;

  // Crimson-gold aura ring around pocket
  ctx.save();
  const aura = ctx.createRadialGradient(0, 0, 4, 0, 0, 46);
  aura.addColorStop(0, 'rgba(239, 68, 68, 0.62)');
  aura.addColorStop(0.55, 'rgba(249, 115, 22, 0.26)');
  aura.addColorStop(1, 'rgba(0, 0, 0, 0)');
  ctx.fillStyle = aura;
  ctx.beginPath();
  ctx.arc(0, 0, 46, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  // 1. Continuous Fire Stream breathed forward from dragon mouth (t: 0.10 -> 0.88)
  const firePresence = clamp01((t - 0.08) / 0.14) * clamp01((0.92 - t) / 0.16);
  if (firePresence > 0.02) {
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    const mouthX = dragonHeadX + 18;
    const mouthY = dragonHeadY;
    const reach = (82 + Math.sin(t * 24) * 14) * firePresence;

    // Outer crimson & orange flame cone
    for (let layer = 0; layer < 26; layer++) {
      const phase = ((t * 3.4 + layer / 26) % 1);
      const spread = (hash01(fx.seed, layer * 3 + 1) - 0.5) * (10 + phase * 38);
      const px = mouthX + phase * reach;
      const py = mouthY + spread + Math.sin(phase * 8 + t * 22) * 3.5;
      const radius = (4.5 + phase * 11.5) * (1 - phase * 0.35) * firePresence;

      const grad = ctx.createRadialGradient(px, py, 0, px, py, Math.max(1, radius));
      if (phase < 0.32) {
        grad.addColorStop(0, 'rgba(255, 251, 214, 0.92)');
        grad.addColorStop(0.5, 'rgba(251, 191, 36, 0.72)');
        grad.addColorStop(1, 'rgba(239, 68, 68, 0)');
      } else if (phase < 0.68) {
        grad.addColorStop(0, 'rgba(251, 146, 60, 0.82)');
        grad.addColorStop(0.6, 'rgba(220, 38, 38, 0.45)');
        grad.addColorStop(1, 'rgba(127, 29, 29, 0)');
      } else {
        grad.addColorStop(0, 'rgba(239, 68, 68, 0.55)');
        grad.addColorStop(1, 'rgba(69, 10, 10, 0)');
      }
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.arc(px, py, Math.max(1, radius), 0, Math.PI * 2);
      ctx.fill();
    }

    // Flying glowing fire sparks
    for (let s = 0; s < 18; s++) {
      const sp = (t * 2.5 + hash01(fx.seed, 90 + s)) % 1;
      const sx = mouthX + sp * (reach + 28);
      const sy =
        mouthY +
        (hash01(fx.seed, 130 + s) - 0.5) * (14 + sp * 46) +
        Math.sin(sp * 11 + s) * 4;
      ctx.fillStyle = sp < 0.45 ? 'rgba(254, 240, 138, 0.95)' : 'rgba(249, 115, 22, 0.85)';
      ctx.beginPath();
      ctx.arc(sx, sy, (1.4 + hash01(fx.seed, 170 + s) * 1.8) * (1 - sp * 0.5), 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  // 2. Stylized Crimson-Black Eastern Dragon Body + Head
  ctx.save();
  ctx.shadowColor = 'rgba(220, 38, 38, 0.7)';
  ctx.shadowBlur = 10;

  // Serpentine coiled neck emerging out of pocket
  ctx.lineCap = 'round';
  ctx.strokeStyle = '#991b1b';
  ctx.lineWidth = 14;
  ctx.beginPath();
  ctx.moveTo(-6, 0);
  ctx.bezierCurveTo(4, -15 - sway * 0.5, 16, 15 + sway * 0.5, dragonHeadX - 2, dragonHeadY);
  ctx.stroke();

  ctx.strokeStyle = '#dc2626';
  ctx.lineWidth = 10;
  ctx.beginPath();
  ctx.moveTo(-4, 0);
  ctx.bezierCurveTo(4, -14 - sway * 0.5, 16, 14 + sway * 0.5, dragonHeadX - 2, dragonHeadY);
  ctx.stroke();

  // Crimson dorsal spines along neck
  ctx.fillStyle = '#ef4444';
  for (let i = 0; i < 5; i++) {
    const u = 0.2 + i * 0.16;
    const sx = -4 + u * (dragonHeadX + 2);
    const sy = Math.sin(u * Math.PI * 2) * (-10 - sway * 0.3);
    ctx.beginPath();
    ctx.moveTo(sx - 3, sy - 3);
    ctx.lineTo(sx + 1, sy - 11);
    ctx.lineTo(sx + 5, sy - 2);
    ctx.closePath();
    ctx.fill();
  }

  // Dragon Head centered at (dragonHeadX, dragonHeadY)
  ctx.translate(dragonHeadX, dragonHeadY);

  // Flowing whiskers
  ctx.strokeStyle = '#fca5a5';
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  ctx.moveTo(8, -5);
  ctx.quadraticCurveTo(18, -14, 24, -11 + Math.sin(t * 16) * 2.5);
  ctx.moveTo(8, 5);
  ctx.quadraticCurveTo(18, 14, 24, 11 + Math.cos(t * 16) * 2.5);
  ctx.stroke();

  // Back horns
  ctx.fillStyle = '#fca5a5';
  ctx.beginPath();
  ctx.moveTo(-5, -5);
  ctx.lineTo(-17, -15);
  ctx.lineTo(-9, -2);
  ctx.closePath();
  ctx.fill();
  ctx.beginPath();
  ctx.moveTo(-5, 5);
  ctx.lineTo(-17, 15);
  ctx.lineTo(-9, 2);
  ctx.closePath();
  ctx.fill();

  // Upper jaw / snout
  const jawOpen = 0.32 + Math.sin(t * 20) * 0.08;
  ctx.save();
  ctx.rotate(-jawOpen * 0.7);
  ctx.fillStyle = '#dc2626';
  ctx.strokeStyle = '#450a0a';
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  ctx.moveTo(-6, -8);
  ctx.lineTo(15, -6);
  ctx.lineTo(20, -1);
  ctx.lineTo(4, 1);
  ctx.lineTo(-6, -1);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  // Fang
  ctx.fillStyle = '#fef3c7';
  ctx.beginPath();
  ctx.moveTo(12, -1);
  ctx.lineTo(14, 4);
  ctx.lineTo(16, -1);
  ctx.fill();
  // Glowing eye
  ctx.fillStyle = '#fde047';
  ctx.beginPath();
  ctx.ellipse(2, -4.5, 2.8, 1.5, -0.25, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  // Lower jaw
  ctx.save();
  ctx.rotate(jawOpen);
  ctx.fillStyle = '#991b1b';
  ctx.strokeStyle = '#450a0a';
  ctx.lineWidth = 1.1;
  ctx.beginPath();
  ctx.moveTo(-5, 1);
  ctx.lineTo(17, 2);
  ctx.lineTo(14, 7);
  ctx.lineTo(-6, 7);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = '#fef3c7';
  ctx.beginPath();
  ctx.moveTo(10, 2);
  ctx.lineTo(12, -2.5);
  ctx.lineTo(14, 2);
  ctx.fill();
  ctx.restore();

  ctx.restore();
}

function drawFateThreadsEffect(
  ctx: CanvasRenderingContext2D,
  fx: PocketSpectacleEffect,
  t: number
) {
  ctx.save();
  ctx.rotate(fx.dirAngle);

  // Spiraling golden fate threads
  ctx.save();
  ctx.shadowColor = 'rgba(253, 224, 71, 0.85)';
  ctx.shadowBlur = 10;
  for (let i = 0; i < 4; i++) {
    const baseY = (i - 1.5) * 11;
    const len = 32 + Math.sin(clamp01(t / 0.5) * (Math.PI / 2)) * 78;
    const cutGap = t > 0.44 ? (t - 0.44) * 34 : 0;

    ctx.strokeStyle = i % 2 === 0 ? '#fde047' : '#f59e0b';
    ctx.lineWidth = 1.9;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    for (let px = 4; px <= len; px += 6) {
      const wave = Math.sin(px * 0.14 - t * 14 + i * 1.4) * (6 + px * 0.08);
      if (px > 34 - cutGap && px < 34 + cutGap) {
        ctx.moveTo(px, baseY + wave);
      } else {
        ctx.lineTo(px, baseY + wave);
      }
    }
    ctx.stroke();
  }

  // Luminous golden dust orbs
  for (let s = 0; s < 16; s++) {
    const p = (t * 1.8 + hash01(fx.seed, s)) % 1;
    const px = 8 + p * 98;
    const py = (hash01(fx.seed, 40 + s) - 0.5) * 44 * (0.4 + p);
    const r = (1.8 + hash01(fx.seed, 80 + s) * 2.6) * (1 - p * 0.4);
    ctx.fillStyle = 'rgba(254, 240, 138, 0.9)';
    ctx.beginPath();
    ctx.arc(px, py, r, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();

  // Ornate golden/silver scissors snapping cleanly at t ~ 0.42
  const snipCycle = Math.abs(Math.sin(t * Math.PI * 3.2));
  const bladeOpen = 0.04 + snipCycle * 0.45;
  ctx.save();
  ctx.translate(32, 0);
  ctx.shadowColor = 'rgba(253, 224, 71, 0.7)';
  ctx.shadowBlur = 8;

  for (const dir of [-1, 1]) {
    ctx.save();
    ctx.rotate(dir * bladeOpen);
    // Silver blade
    ctx.fillStyle = '#e2e8f0';
    ctx.strokeStyle = '#94a3b8';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(-3, 0);
    ctx.lineTo(24, dir * 2.2);
    ctx.lineTo(-2, dir * 4.2);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    // Ornate golden handle ring
    ctx.strokeStyle = '#fbbf24';
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.arc(-11, dir * 7.5, 5.2, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }
  // Golden center pivot gem
  ctx.fillStyle = '#fef08a';
  ctx.beginPath();
  ctx.arc(0, 0, 2.6, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  ctx.restore();
}

function drawFairyMagicEffect(
  ctx: CanvasRenderingContext2D,
  fx: PocketSpectacleEffect,
  t: number
) {
  ctx.save();

  // Expanding pastel magic halo rings
  for (let rIdx = 0; rIdx < 2; rIdx++) {
    const rt = clamp01(t * 1.25 - rIdx * 0.16);
    if (rt <= 0) continue;
    const rad = 10 + rt * 58;
    ctx.strokeStyle = rIdx === 0 ? 'rgba(244, 114, 182, 0.72)' : 'rgba(110, 231, 183, 0.65)';
    ctx.lineWidth = 2.6 * (1 - rt);
    ctx.beginPath();
    ctx.arc(0, 0, rad, 0, Math.PI * 2);
    ctx.stroke();
  }

  // Fluttering enchanted butterflies spiraling toward table center
  const colors = ['#f9a8d4', '#a7f3d0', '#ddd6fe', '#fde68a', '#bae6fd'];
  for (let i = 0; i < 6; i++) {
    const progress = clamp01((t - i * 0.05) / 0.85);
    const angle = fx.dirAngle + (hash01(fx.seed, i) - 0.5) * 1.15;
    const dist = 14 + progress * (68 + hash01(fx.seed, 20 + i) * 32);
    const bx = Math.cos(angle) * dist + Math.sin(progress * 10 + i) * 7;
    const by = Math.sin(angle) * dist + Math.cos(progress * 9 + i) * 7;
    const flap = Math.abs(Math.cos(t * 28 + i * 1.7));

    ctx.save();
    ctx.translate(bx, by);
    ctx.rotate(angle + Math.PI / 2);
    ctx.shadowColor = colors[i % colors.length];
    ctx.shadowBlur = 8;
    ctx.fillStyle = colors[i % colors.length];
    for (const side of [-1, 1]) {
      ctx.beginPath();
      ctx.ellipse(side * 4.5 * flap, -2, 5.2 * flap + 1.2, 3.8, side * 0.35, 0, Math.PI * 2);
      ctx.ellipse(side * 3.5 * flap, 3.5, 3.8 * flap + 1, 2.8, -side * 0.3, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  // Twinkling 4-point fairy stars
  for (let s = 0; s < 12; s++) {
    const p = clamp01(t * 1.2 - s * 0.03);
    const ang = fx.dirAngle + (hash01(fx.seed, 50 + s) - 0.5) * 1.5;
    const d = 10 + p * 82;
    const sx = Math.cos(ang) * d;
    const sy = Math.sin(ang) * d;
    const size = (4 + hash01(fx.seed, 70 + s) * 4) * Math.sin(p * Math.PI);
    if (size <= 0.4) continue;
    ctx.save();
    ctx.translate(sx, sy);
    ctx.rotate(t * 4 + s);
    ctx.fillStyle = s % 2 === 0 ? '#ffffff' : '#f9a8d4';
    ctx.beginPath();
    ctx.moveTo(0, -size);
    ctx.lineTo(size * 0.28, -size * 0.28);
    ctx.lineTo(size, 0);
    ctx.lineTo(size * 0.28, size * 0.28);
    ctx.lineTo(0, size);
    ctx.lineTo(-size * 0.28, size * 0.28);
    ctx.lineTo(-size, 0);
    ctx.lineTo(-size * 0.28, -size * 0.28);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }

  ctx.restore();
}

function drawKatanaSlashEffect(
  ctx: CanvasRenderingContext2D,
  fx: PocketSpectacleEffect,
  t: number
) {
  ctx.save();
  ctx.rotate(fx.dirAngle);
  ctx.translate(22, 0);

  // Two rapid razor-sharp metallic slashes + glowing blade crescents
  const slashes = [
    { start: 0.0, rot: -0.62, len: 76, color: '#f8fafc', glow: '#38bdf8' },
    { start: 0.14, rot: 0.62, len: 82, color: '#ffffff', glow: '#ef4444' },
    { start: 0.34, rot: 0.04, len: 94, color: '#f8fafc', glow: '#cbd5e1' },
  ];

  for (const sl of slashes) {
    const localT = clamp01((t - sl.start) / 0.55);
    if (localT <= 0) continue;
    const alpha = clamp01((1 - localT) * 1.4);
    const sweep = Math.sin(clamp01(localT / 0.3) * (Math.PI / 2));

    ctx.save();
    ctx.rotate(sl.rot);
    ctx.globalAlpha *= alpha;
    ctx.shadowColor = sl.glow;
    ctx.shadowBlur = 14;

    const half = sl.len * 0.5 * sweep;
    ctx.fillStyle = sl.color;
    ctx.beginPath();
    ctx.moveTo(-half, 0);
    ctx.quadraticCurveTo(0, -6.5 * (1 - localT * 0.5), half, 0);
    ctx.quadraticCurveTo(0, 2.2, -half, 0);
    ctx.closePath();
    ctx.fill();

    // Inner steel glint
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(-half * 0.85, -0.5);
    ctx.lineTo(half * 0.85, -0.5);
    ctx.stroke();
    ctx.restore();
  }

  // Sharp metallic steel sparks
  for (let i = 0; i < 16; i++) {
    const sp = clamp01((t - 0.08) / 0.8);
    const ang = (hash01(fx.seed, i) - 0.5) * Math.PI * 1.4;
    const dist = sp * (36 + hash01(fx.seed, 25 + i) * 52);
    const sx = Math.cos(ang) * dist;
    const sy = Math.sin(ang) * dist;
    ctx.strokeStyle = i % 3 === 0 ? '#f87171' : '#e2e8f0';
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.moveTo(sx, sy);
    ctx.lineTo(sx - Math.cos(ang) * 7, sy - Math.sin(ang) * 7);
    ctx.stroke();
  }

  ctx.restore();
}

function drawRoseInfernoEffect(
  ctx: CanvasRenderingContext2D,
  fx: PocketSpectacleEffect,
  t: number
) {
  ctx.save();
  ctx.rotate(fx.dirAngle);

  // Fiery vortex aura
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  const bloom = Math.sin(clamp01(t / 0.25) * (Math.PI / 2));
  const aura = ctx.createRadialGradient(14, 0, 2, 14, 0, 52 * bloom + 10);
  aura.addColorStop(0, 'rgba(254, 240, 138, 0.8)');
  aura.addColorStop(0.45, 'rgba(249, 115, 22, 0.52)');
  aura.addColorStop(1, 'rgba(185, 28, 28, 0)');
  ctx.fillStyle = aura;
  ctx.beginPath();
  ctx.arc(14, 0, 52 * bloom + 10, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  // Blooming flaming rose over the pocket
  const roseScale = (0.4 + bloom * 0.72) * clamp01((1 - t) / 0.22);
  ctx.save();
  ctx.translate(16, 0);
  ctx.scale(roseScale, roseScale);
  ctx.rotate(t * 1.2);
  const petalColors = ['#991b1b', '#dc2626', '#f97316', '#fbbf24'];
  for (let ring = 0; ring < 3; ring++) {
    const count = 6 - ring;
    const rad = 16 - ring * 4.5;
    for (let p = 0; p < count; p++) {
      const a = (p / count) * Math.PI * 2 + ring * 0.45;
      ctx.save();
      ctx.rotate(a);
      ctx.fillStyle = petalColors[ring];
      ctx.beginPath();
      ctx.ellipse(rad * 0.55, 0, rad * 0.65, rad * 0.42, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
  }
  ctx.fillStyle = '#fef08a';
  ctx.beginPath();
  ctx.arc(0, 0, 4.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  // Swirling burning rose petals & fire wisps shooting forward
  for (let i = 0; i < 18; i++) {
    const pt = (t * 1.45 + hash01(fx.seed, i) * 0.4) % 1;
    const px = 12 + pt * 96;
    const swirl = Math.sin(pt * 8 + i) * (10 + pt * 26);
    ctx.save();
    ctx.translate(px, swirl);
    ctx.rotate(pt * 9 + i);
    ctx.fillStyle = i % 3 === 0 ? '#fbbf24' : i % 2 === 0 ? '#f97316' : '#dc2626';
    ctx.beginPath();
    ctx.ellipse(0, 0, 4.5, 2.4, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  ctx.restore();
}

function drawRockShockwaveEffect(
  ctx: CanvasRenderingContext2D,
  fx: PocketSpectacleEffect,
  t: number
) {
  ctx.save();

  // Pulsing amplifier soundwave rings
  for (let w = 0; w < 3; w++) {
    const wt = (t * 2.1 + w * 0.33) % 1;
    const rad = 10 + wt * 68;
    ctx.strokeStyle = w % 2 === 0 ? '#facc15' : '#e2e8f0';
    ctx.lineWidth = 2.8 * (1 - wt);
    ctx.beginPath();
    ctx.arc(0, 0, rad, 0, Math.PI * 2);
    ctx.stroke();
  }

  // Jagged electric lightning bolts radiating toward table center
  for (let b = 0; b < 5; b++) {
    const bt = (t * 3 + b * 0.2) % 1;
    const ang = fx.dirAngle + (b - 2) * 0.38;
    const reach = 24 + bt * 58;
    ctx.save();
    ctx.rotate(ang);
    ctx.strokeStyle = b % 2 === 0 ? '#fde047' : '#ffffff';
    ctx.shadowColor = '#facc15';
    ctx.shadowBlur = 8;
    ctx.lineWidth = 2.2 * (1 - bt * 0.5);
    ctx.beginPath();
    ctx.moveTo(6, 0);
    ctx.lineTo(reach * 0.4, (b % 2 === 0 ? 1 : -1) * 7);
    ctx.lineTo(reach * 0.65, (b % 2 === 0 ? -1 : 1) * 5);
    ctx.lineTo(reach, 0);
    ctx.stroke();
    ctx.restore();
  }

  // Bold rock music notes flying outward
  const symbols = ['♪', '♫', '⚡', '♬', '♪', '♫'];
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  for (let i = 0; i < 8; i++) {
    const nt = clamp01((t - i * 0.05) / 0.85);
    const ang = fx.dirAngle + (hash01(fx.seed, 10 + i) - 0.5) * 1.35;
    const dist = 16 + nt * (56 + hash01(fx.seed, 30 + i) * 34);
    const nx = Math.cos(ang) * dist;
    const ny = Math.sin(ang) * dist + Math.sin(nt * 12 + i) * 5;
    ctx.save();
    ctx.translate(nx, ny);
    ctx.rotate(Math.sin(t * 10 + i) * 0.28);
    ctx.font = '900 15px Cairo, sans-serif';
    ctx.strokeStyle = '#090d14';
    ctx.lineWidth = 3.2;
    ctx.strokeText(symbols[i % symbols.length], 0, 0);
    ctx.fillStyle = i % 2 === 0 ? '#fde047' : '#ffffff';
    ctx.fillText(symbols[i % symbols.length], 0, 0);
    ctx.restore();
  }

  ctx.restore();
}

function drawHorrorHauntEffect(
  ctx: CanvasRenderingContext2D,
  fx: PocketSpectacleEffect,
  t: number
) {
  ctx.save();

  const surge = Math.sin(clamp01(t / 0.25) * (Math.PI / 2));
  const dist = 10 + surge * 26;
  const cx = Math.cos(fx.dirAngle) * dist;
  const cy = Math.sin(fx.dirAngle) * dist;

  // 1. Eerie pitch-black shadow fog around pocket
  ctx.save();
  ctx.rotate(fx.dirAngle);
  const fog = ctx.createRadialGradient(18, 0, 4, 18, 0, 62 * surge + 12);
  fog.addColorStop(0, 'rgba(5, 5, 8, 0.94)');
  fog.addColorStop(0.55, 'rgba(15, 15, 22, 0.78)');
  fog.addColorStop(1, 'rgba(0, 0, 0, 0)');
  ctx.fillStyle = fog;
  ctx.beginPath();
  ctx.arc(18, 0, 62 * surge + 12, 0, Math.PI * 2);
  ctx.fill();

  // 2. Billowing black hair tendrils surging out from pocket
  for (let i = 0; i < 9; i++) {
    const baseY = (i - 4) * 5.6;
    const len = (48 + hash01(fx.seed, i) * 52) * surge;
    ctx.strokeStyle = i % 2 === 0 ? '#07070a' : '#18181b';
    ctx.lineWidth = 3.4 - Math.abs(i - 4) * 0.35;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(0, baseY * 0.4);
    for (let px = 6; px <= len; px += 7) {
      const wave = Math.sin(px * 0.16 - t * 12 + i * 1.1) * (3.5 + px * 0.08);
      ctx.lineTo(px, baseY + wave);
    }
    ctx.stroke();
  }
  ctx.restore();

  // 3. Actual Horror Girl head from horror_girl.png zoomed & trembling upright toward the player
  let img = loadedSprites.get('horror_girl');
  if (!img && typeof Image !== 'undefined' && POOL_CUE_SPRITE_URLS.horror_girl) {
    img = new Image();
    img.src = POOL_CUE_SPRITE_URLS.horror_girl;
    loadedSprites.set('horror_girl', img);
  }

  const shakeX = Math.sin(t * 78) * 2.2;
  const shakeY = Math.cos(t * 64) * 1.8;
  const lungeScale = 0.75 + surge * 0.48 + Math.sin(t * 28) * 0.04;

  ctx.save();
  ctx.translate(cx + shakeX, cy + shakeY);
  ctx.scale(lungeScale, lungeScale);
  ctx.shadowColor = 'rgba(0, 0, 0, 0.9)';
  ctx.shadowBlur = 14;

  if (img && img.complete && img.naturalWidth > 0 && img.naturalHeight > 0) {
    // Crop the head + hair from the left end of horror_girl.png (0 -> 11.4% width)
    const sx = 0;
    const sy = 0;
    const sw = Math.max(20, Math.round(img.naturalWidth * 0.114));
    const sh = img.naturalHeight;
    const drawW = 62;
    const drawH = (sh / sw) * drawW;

    // Soft black hair halo underneath so the neck/chin blends seamlessly into shadow
    const halo = ctx.createRadialGradient(0, 4, drawW * 0.18, 0, 4, drawW * 0.66);
    halo.addColorStop(0, 'rgba(5, 5, 8, 0.92)');
    halo.addColorStop(0.65, 'rgba(9, 9, 14, 0.65)');
    halo.addColorStop(1, 'rgba(0, 0, 0, 0)');
    ctx.fillStyle = halo;
    ctx.beginPath();
    ctx.arc(0, 4, drawW * 0.66, 0, Math.PI * 2);
    ctx.fill();

    // Clip smoothly around her hair & chin and rotate +90deg clockwise so head is upright
    ctx.save();
    ctx.beginPath();
    ctx.ellipse(0, -1, drawH * 0.48, drawW * 0.48, 0, 0, Math.PI * 2);
    ctx.clip();
    ctx.rotate(Math.PI / 2);
    ctx.drawImage(img, sx, sy, sw, sh, -drawW / 2, -drawH / 2, drawW, drawH);
    ctx.restore();
  }
  ctx.restore();

  ctx.restore();
}

function drawDarkBladeEffect(
  ctx: CanvasRenderingContext2D,
  fx: PocketSpectacleEffect,
  t: number
) {
  ctx.save();
  ctx.rotate(fx.dirAngle);
  ctx.translate(22, 0);

  const slashes = [
    { start: 0.0, rot: -0.58, len: 76 },
    { start: 0.16, rot: 0.58, len: 84 },
    { start: 0.36, rot: 0.0, len: 94 },
  ];

  for (const sl of slashes) {
    const lt = clamp01((t - sl.start) / 0.55);
    if (lt <= 0) continue;
    ctx.save();
    ctx.rotate(sl.rot);
    ctx.globalAlpha *= clamp01((1 - lt) * 1.4);
    ctx.shadowColor = fx.accentColor;
    ctx.shadowBlur = 12;
    const half = sl.len * 0.5 * Math.sin(clamp01(lt / 0.32) * (Math.PI / 2));
    ctx.fillStyle = '#09090b';
    ctx.strokeStyle = fx.accentColor;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(-half, 0);
    ctx.quadraticCurveTo(0, -8 * (1 - lt * 0.4), half, 0);
    ctx.quadraticCurveTo(0, 3, -half, 0);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  }

  for (let i = 0; i < 14; i++) {
    const sp = clamp01((t - 0.06) / 0.85);
    const ang = (hash01(fx.seed, i) - 0.5) * 1.7;
    const d = sp * (32 + hash01(fx.seed, 20 + i) * 54);
    ctx.fillStyle = i % 2 === 0 ? fx.accentColor : '#e2e8f0';
    ctx.beginPath();
    ctx.arc(Math.cos(ang) * d, Math.sin(ang) * d, 2.2 * (1 - sp * 0.6), 0, Math.PI * 2);
    ctx.fill();
  }

  ctx.restore();
}

function drawEarthShatterEffect(
  ctx: CanvasRenderingContext2D,
  fx: PocketSpectacleEffect,
  t: number
) {
  ctx.save();
  for (let r = 0; r < 2; r++) {
    const rt = clamp01(t * 1.4 - r * 0.2);
    ctx.strokeStyle = 'rgba(148, 163, 184, 0.7)';
    ctx.lineWidth = 2.6 * (1 - rt);
    ctx.beginPath();
    ctx.arc(0, 0, 8 + rt * 52, 0, Math.PI * 2);
    ctx.stroke();
  }

  // Orbiting rocky / metallic shards
  for (let i = 0; i < 14; i++) {
    const pt = clamp01(t * 1.15 - i * 0.02);
    const ang = fx.dirAngle + (hash01(fx.seed, i) - 0.5) * 1.75;
    const dist = 12 + pt * (42 + hash01(fx.seed, 30 + i) * 48);
    const sx = Math.cos(ang) * dist;
    const sy = Math.sin(ang) * dist;
    const sz = (3.5 + hash01(fx.seed, 60 + i) * 4.5) * (1 - pt * 0.45);
    ctx.save();
    ctx.translate(sx, sy);
    ctx.rotate(pt * 7 + i);
    ctx.fillStyle = i % 2 === 0 ? '#52525b' : '#94a3b8';
    ctx.strokeStyle = '#18181b';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(-sz, -sz * 0.6);
    ctx.lineTo(sz * 0.8, -sz * 0.8);
    ctx.lineTo(sz, sz * 0.7);
    ctx.lineTo(-sz * 0.5, sz);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  }
  ctx.restore();
}

function drawCashRainEffect(
  ctx: CanvasRenderingContext2D,
  fx: PocketSpectacleEffect,
  t: number
) {
  ctx.save();
  // Flying green dollar bills
  for (let i = 0; i < 12; i++) {
    const pt = (t * 1.35 + hash01(fx.seed, i) * 0.45) % 1;
    const ang = fx.dirAngle + (hash01(fx.seed, 20 + i) - 0.5) * 1.45;
    const dist = 12 + pt * (62 + hash01(fx.seed, 40 + i) * 40);
    const bx = Math.cos(ang) * dist;
    const by = Math.sin(ang) * dist + Math.sin(pt * 10 + i) * 6;
    ctx.save();
    ctx.translate(bx, by);
    ctx.rotate(Math.sin(t * 8 + i) * 0.7 + i);
    ctx.fillStyle = '#22c55e';
    ctx.strokeStyle = '#14532d';
    ctx.lineWidth = 1;
    ctx.fillRect(-7, -4, 14, 8);
    ctx.strokeRect(-7, -4, 14, 8);
    ctx.fillStyle = '#dcfce7';
    ctx.font = 'bold 7px sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('$', 0, 0.5);
    ctx.restore();
  }
  // Golden gleams
  for (let g = 0; g < 10; g++) {
    const gt = clamp01(t * 1.2 - g * 0.04);
    const ang = fx.dirAngle + (hash01(fx.seed, 80 + g) - 0.5) * 1.6;
    const d = 10 + gt * 78;
    ctx.fillStyle = '#fde047';
    ctx.beginPath();
    ctx.arc(Math.cos(ang) * d, Math.sin(ang) * d, 2.2 * (1 - gt * 0.6), 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

function drawPoliceSirenEffect(
  ctx: CanvasRenderingContext2D,
  fx: PocketSpectacleEffect,
  t: number
) {
  ctx.save();
  // Alternating red & blue police strobe cones
  const redSide = Math.sin(t * Math.PI * 10) > 0;
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  const beamRot = fx.dirAngle + Math.sin(t * Math.PI * 6) * 0.45;
  ctx.rotate(beamRot);

  const redGrad = ctx.createRadialGradient(0, 0, 4, 0, 0, 74);
  redGrad.addColorStop(0, redSide ? 'rgba(239, 68, 68, 0.82)' : 'rgba(239, 68, 68, 0.25)');
  redGrad.addColorStop(1, 'rgba(239, 68, 68, 0)');
  ctx.fillStyle = redGrad;
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.arc(0, 0, 74, -0.55, 0.55);
  ctx.closePath();
  ctx.fill();

  const blueGrad = ctx.createRadialGradient(0, 0, 4, 0, 0, 74);
  blueGrad.addColorStop(0, !redSide ? 'rgba(59, 130, 246, 0.85)' : 'rgba(59, 130, 246, 0.25)');
  blueGrad.addColorStop(1, 'rgba(59, 130, 246, 0)');
  ctx.fillStyle = blueGrad;
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.arc(0, 0, 74, Math.PI - 0.55, Math.PI + 0.55);
  ctx.closePath();
  ctx.fill();
  ctx.restore();

  // Spinning silver handcuffs out from pocket
  const cx = Math.cos(fx.dirAngle) * (20 + Math.sin(clamp01(t / 0.3) * (Math.PI / 2)) * 22);
  const cy = Math.sin(fx.dirAngle) * (20 + Math.sin(clamp01(t / 0.3) * (Math.PI / 2)) * 22);
  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(t * 5);
  ctx.strokeStyle = '#cbd5e1';
  ctx.lineWidth = 2.6;
  ctx.beginPath();
  ctx.arc(-9, 0, 6.5, 0, Math.PI * 2);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(9, 0, 6.5, 0, Math.PI * 2);
  ctx.stroke();
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.moveTo(-2.5, 0);
  ctx.lineTo(2.5, 0);
  ctx.stroke();
  ctx.restore();

  ctx.restore();
}

function drawPinkRibbonEffect(
  ctx: CanvasRenderingContext2D,
  fx: PocketSpectacleEffect,
  t: number
) {
  ctx.save();
  ctx.rotate(fx.dirAngle);
  const reach = 26 + Math.sin(clamp01(t / 0.45) * (Math.PI / 2)) * 74;
  for (let r = 0; r < 2; r++) {
    ctx.strokeStyle = r === 0 ? '#ec4899' : '#2dd4bf';
    ctx.shadowColor = r === 0 ? '#f472b6' : '#5eead4';
    ctx.shadowBlur = 9;
    ctx.lineWidth = 2.8;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    for (let px = 6; px <= reach; px += 6) {
      const py = Math.sin(px * 0.14 - t * 14 + r * Math.PI) * (8 + px * 0.12);
      ctx.lineTo(px, py);
    }
    ctx.stroke();
  }
  const confettiColors = ['#f472b6', '#fde047', '#38bdf8', '#c084fc', '#2dd4bf'];
  for (let i = 0; i < 14; i++) {
    const pt = clamp01(t * 1.25 - i * 0.03);
    const ang = (hash01(fx.seed, i) - 0.5) * 1.5;
    const d = 10 + pt * (45 + hash01(fx.seed, 20 + i) * 42);
    ctx.fillStyle = confettiColors[i % confettiColors.length];
    ctx.beginPath();
    ctx.arc(Math.cos(ang) * d, Math.sin(ang) * d, 2.6 * (1 - pt * 0.5), 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

function drawRoyalGoldEffect(
  ctx: CanvasRenderingContext2D,
  fx: PocketSpectacleEffect,
  t: number
) {
  ctx.save();
  const bloom = Math.sin(clamp01(t / 0.28) * (Math.PI / 2));
  ctx.shadowColor = fx.accentColor;
  ctx.shadowBlur = 12;

  // Spinning golden/silver filigree crest rings
  for (let r = 0; r < 2; r++) {
    const rad = (14 + r * 14) * bloom;
    ctx.strokeStyle = r === 0 ? '#fde047' : fx.accentColor;
    ctx.lineWidth = 2.2 * (1 - t * 0.4);
    ctx.beginPath();
    ctx.arc(0, 0, rad, t * 4 + r, t * 4 + r + Math.PI * 1.55);
    ctx.stroke();
  }

  // Radiating royal sparkles
  for (let i = 0; i < 14; i++) {
    const pt = (t * 1.3 + hash01(fx.seed, i) * 0.35) % 1;
    const ang = fx.dirAngle + (hash01(fx.seed, 30 + i) - 0.5) * 1.75;
    const d = 10 + pt * 82;
    ctx.fillStyle = i % 2 === 0 ? '#fef08a' : fx.accentColor;
    ctx.beginPath();
    ctx.arc(Math.cos(ang) * d, Math.sin(ang) * d, 2.5 * (1 - pt * 0.5), 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

function drawJetSonicEffect(
  ctx: CanvasRenderingContext2D,
  fx: PocketSpectacleEffect,
  t: number
) {
  ctx.save();
  ctx.rotate(fx.dirAngle);

  // Supersonic Mach shockwave rings
  for (let w = 0; w < 3; w++) {
    const wt = clamp01((t - w * 0.14) / 0.65);
    if (wt <= 0) continue;
    const x = 16 + w * 24;
    ctx.strokeStyle = `rgba(224, 242, 254, ${0.85 * (1 - wt)})`;
    ctx.lineWidth = 2.4 * (1 - wt * 0.5);
    ctx.beginPath();
    ctx.ellipse(x, 0, 7 + wt * 8, 14 + wt * 28, 0, 0, Math.PI * 2);
    ctx.stroke();
  }

  // Contrail + miniature sleek jet dart shooting out
  const jetX = 12 + t * 108;
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.72)';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(4, -5);
  ctx.lineTo(jetX - 8, -3);
  ctx.moveTo(4, 5);
  ctx.lineTo(jetX - 8, 3);
  ctx.stroke();

  ctx.fillStyle = '#e2e8f0';
  ctx.strokeStyle = '#0284c7';
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  ctx.moveTo(jetX + 12, 0);
  ctx.lineTo(jetX - 6, -9);
  ctx.lineTo(jetX - 2, 0);
  ctx.lineTo(jetX - 6, 9);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  ctx.restore();
}

function drawOceanSplashEffect(
  ctx: CanvasRenderingContext2D,
  fx: PocketSpectacleEffect,
  t: number
) {
  ctx.save();
  // Expanding water wave rings
  for (let w = 0; w < 3; w++) {
    const wt = (t * 1.8 + w * 0.3) % 1;
    ctx.strokeStyle = w % 2 === 0 ? '#38bdf8' : '#2dd4bf';
    ctx.lineWidth = 2.6 * (1 - wt);
    ctx.beginPath();
    ctx.arc(0, 0, 10 + wt * 56, 0, Math.PI * 2);
    ctx.stroke();
  }

  // Splashing droplets & rising bubbles
  for (let i = 0; i < 16; i++) {
    const pt = clamp01(t * 1.25 - i * 0.025);
    const ang = fx.dirAngle + (hash01(fx.seed, i) - 0.5) * 1.55;
    const d = 12 + pt * (52 + hash01(fx.seed, 25 + i) * 44);
    const bx = Math.cos(ang) * d;
    const by = Math.sin(ang) * d;
    const r = (2.4 + hash01(fx.seed, 50 + i) * 3) * (1 - pt * 0.45);
    ctx.strokeStyle = '#bae6fd';
    ctx.fillStyle = i % 2 === 0 ? 'rgba(56, 189, 248, 0.7)' : 'rgba(186, 230, 253, 0.5)';
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.arc(bx, by, r, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  }
  ctx.restore();
}

function drawIcyBlizzardEffect(
  ctx: CanvasRenderingContext2D,
  fx: PocketSpectacleEffect,
  t: number
) {
  ctx.save();
  ctx.shadowColor = '#7dd3fc';
  ctx.shadowBlur = 10;

  // Expanding frost ring
  const rt = clamp01(t * 1.2);
  ctx.strokeStyle = 'rgba(186, 230, 253, 0.75)';
  ctx.lineWidth = 2.4 * (1 - rt);
  ctx.beginPath();
  ctx.arc(0, 0, 12 + rt * 54, 0, Math.PI * 2);
  ctx.stroke();

  // 6-point crystal snowflakes
  for (let i = 0; i < 9; i++) {
    const pt = clamp01(t * 1.15 - i * 0.04);
    const ang = fx.dirAngle + (hash01(fx.seed, i) - 0.5) * 1.55;
    const dist = 12 + pt * (48 + hash01(fx.seed, 20 + i) * 44);
    const sx = Math.cos(ang) * dist;
    const sy = Math.sin(ang) * dist;
    const sz = (5 + hash01(fx.seed, 40 + i) * 4) * Math.sin(clamp01(pt) * Math.PI);
    if (sz <= 0.4) continue;
    ctx.save();
    ctx.translate(sx, sy);
    ctx.rotate(t * 3 + i);
    ctx.strokeStyle = i % 2 === 0 ? '#ffffff' : '#7dd3fc';
    ctx.lineWidth = 1.4;
    for (let k = 0; k < 3; k++) {
      const ka = (k * Math.PI) / 3;
      ctx.beginPath();
      ctx.moveTo(-Math.cos(ka) * sz, -Math.sin(ka) * sz);
      ctx.lineTo(Math.cos(ka) * sz, Math.sin(ka) * sz);
      ctx.stroke();
    }
    ctx.restore();
  }
  ctx.restore();
}

function drawFrostFireEffect(
  ctx: CanvasRenderingContext2D,
  fx: PocketSpectacleEffect,
  t: number
) {
  ctx.save();
  ctx.rotate(fx.dirAngle);
  const reach = 28 + Math.sin(clamp01(t / 0.35) * (Math.PI / 2)) * 78;

  // Dual intertwining cyan ice & orange fire streams
  for (let side of [-1, 1]) {
    ctx.strokeStyle = side < 0 ? '#38bdf8' : '#f97316';
    ctx.shadowColor = side < 0 ? '#7dd3fc' : '#fbbf24';
    ctx.shadowBlur = 11;
    ctx.lineWidth = 3.2;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    for (let px = 6; px <= reach; px += 6) {
      const py = Math.sin(px * 0.16 - t * 16) * (7 + px * 0.12) * side;
      ctx.lineTo(px, py);
    }
    ctx.stroke();
  }

  for (let i = 0; i < 14; i++) {
    const pt = (t * 1.9 + hash01(fx.seed, i)) % 1;
    const px = 12 + pt * reach;
    const py = (hash01(fx.seed, 30 + i) - 0.5) * (16 + pt * 36);
    ctx.fillStyle = i % 2 === 0 ? '#bae6fd' : '#fde047';
    ctx.beginPath();
    ctx.arc(px, py, 2.4 * (1 - pt * 0.5), 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

function drawHellfireBlazeEffect(
  ctx: CanvasRenderingContext2D,
  fx: PocketSpectacleEffect,
  t: number
) {
  ctx.save();
  ctx.rotate(fx.dirAngle);
  const firePresence = clamp01(t / 0.16) * clamp01((0.96 - t) / 0.2);

  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  for (let i = 0; i < 20; i++) {
    const ph = (t * 2.6 + i / 20) % 1;
    const spread = (hash01(fx.seed, i) - 0.5) * (14 + ph * 42);
    const px = 8 + ph * 86 * firePresence;
    const py = spread + Math.sin(ph * 10 + t * 20) * 4;
    const r = (5 + ph * 10) * (1 - ph * 0.35) * firePresence;
    const g = ctx.createRadialGradient(px, py, 0, px, py, Math.max(1, r));
    g.addColorStop(0, ph < 0.3 ? 'rgba(254, 240, 138, 0.9)' : 'rgba(239, 68, 68, 0.85)');
    g.addColorStop(1, 'rgba(127, 29, 29, 0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(px, py, Math.max(1, r), 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();

  ctx.restore();
}

function drawSpiritHandEffect(
  ctx: CanvasRenderingContext2D,
  fx: PocketSpectacleEffect,
  t: number
) {
  ctx.save();
  ctx.rotate(fx.dirAngle);
  const reach = 20 + Math.sin(clamp01(t / 0.35) * (Math.PI / 2)) * 36;

  // Spectral cyan-white mist aura
  const mist = ctx.createRadialGradient(reach, 0, 2, reach, 0, 44);
  mist.addColorStop(0, 'rgba(186, 230, 253, 0.72)');
  mist.addColorStop(0.6, 'rgba(56, 189, 248, 0.25)');
  mist.addColorStop(1, 'rgba(0, 0, 0, 0)');
  ctx.fillStyle = mist;
  ctx.beginPath();
  ctx.arc(reach, 0, 44, 0, Math.PI * 2);
  ctx.fill();

  // Spectral reaching palm + 5 wisp fingers
  ctx.strokeStyle = '#e0f2fe';
  ctx.shadowColor = '#38bdf8';
  ctx.shadowBlur = 10;
  ctx.lineWidth = 2.6;
  ctx.lineCap = 'round';
  for (let f = -2; f <= 2; f++) {
    const tipX = reach + 24 - Math.abs(f) * 3.5;
    const tipY = f * 7 + Math.sin(t * 10 + f) * 2.5;
    ctx.beginPath();
    ctx.moveTo(reach - 8, f * 2.2);
    ctx.quadraticCurveTo(reach + 8, tipY * 0.65, tipX, tipY);
    ctx.stroke();
  }

  for (let s = 0; s < 10; s++) {
    const pt = (t * 1.5 + hash01(fx.seed, s)) % 1;
    const ox = 8 + pt * 82;
    const oy = (hash01(fx.seed, 20 + s) - 0.5) * 44;
    ctx.fillStyle = 'rgba(224, 242, 254, 0.85)';
    ctx.beginPath();
    ctx.arc(ox, oy, 2.2 * (1 - pt * 0.6), 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

function drawCosmicAuroraEffect(
  ctx: CanvasRenderingContext2D,
  fx: PocketSpectacleEffect,
  t: number
) {
  ctx.save();
  ctx.rotate(fx.dirAngle);
  const reach = 26 + Math.sin(clamp01(t / 0.4) * (Math.PI / 2)) * 78;

  // Flowing emerald & cyan aurora ribbons
  const bands = ['#34d399', '#38bdf8', fx.accentColor];
  bands.forEach((col, bIdx) => {
    ctx.strokeStyle = col;
    ctx.shadowColor = col;
    ctx.shadowBlur = 12;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(0, (bIdx - 1) * 5);
    for (let px = 6; px <= reach; px += 6) {
      const py = (bIdx - 1) * 8 + Math.sin(px * 0.12 - t * 11 + bIdx) * 10;
      ctx.lineTo(px, py);
    }
    ctx.stroke();
  });

  // Twinkling stars
  for (let s = 0; s < 12; s++) {
    const pt = clamp01(t * 1.2 - s * 0.03);
    const ang = (hash01(fx.seed, s) - 0.5) * 1.4;
    const d = 14 + pt * 82;
    const sz = (3.5 + hash01(fx.seed, 30 + s) * 3.5) * Math.sin(pt * Math.PI);
    if (sz <= 0.4) continue;
    ctx.fillStyle = s % 2 === 0 ? '#fef08a' : '#e0f2fe';
    ctx.beginPath();
    ctx.arc(Math.cos(ang) * d, Math.sin(ang) * d, sz * 0.45, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

function drawWinterBirdsEffect(
  ctx: CanvasRenderingContext2D,
  fx: PocketSpectacleEffect,
  t: number
) {
  ctx.save();
  // Cute white winter birds fluttering outward
  for (let i = 0; i < 5; i++) {
    const pt = clamp01((t - i * 0.06) / 0.88);
    const ang = fx.dirAngle + (i - 2) * 0.34;
    const dist = 14 + pt * (62 + hash01(fx.seed, i) * 26);
    const bx = Math.cos(ang) * dist;
    const by = Math.sin(ang) * dist - Math.sin(pt * Math.PI) * 12;
    const flap = Math.sin(t * 26 + i * 2) * 4;

    ctx.save();
    ctx.translate(bx, by);
    // Fluffy white body
    ctx.fillStyle = '#f8fafc';
    ctx.beginPath();
    ctx.ellipse(0, 0, 5.5, 4.2, 0, 0, Math.PI * 2);
    ctx.fill();
    // Little brown cap & beak
    ctx.fillStyle = '#78350f';
    ctx.beginPath();
    ctx.arc(3, -1.8, 2.2, 0, Math.PI * 2);
    ctx.fill();
    // Flapping wings
    ctx.strokeStyle = '#cbd5e1';
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.moveTo(-2, -1);
    ctx.lineTo(-6, -4 + flap);
    ctx.moveTo(1, -1);
    ctx.lineTo(5, -4 + flap);
    ctx.stroke();
    ctx.restore();
  }

  // Drifting snow specks
  for (let s = 0; s < 12; s++) {
    const pt = (t * 1.2 + hash01(fx.seed, 20 + s)) % 1;
    const ang = fx.dirAngle + (hash01(fx.seed, 40 + s) - 0.5) * 1.6;
    const d = 10 + pt * 76;
    ctx.fillStyle = 'rgba(248, 250, 252, 0.88)';
    ctx.beginPath();
    ctx.arc(Math.cos(ang) * d, Math.sin(ang) * d, 2, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

function drawSkullGraffitiEffect(
  ctx: CanvasRenderingContext2D,
  fx: PocketSpectacleEffect,
  t: number
) {
  ctx.save();
  // Dark monochrome smoke puffs
  for (let i = 0; i < 8; i++) {
    const pt = clamp01(t * 1.15 - i * 0.04);
    const ang = fx.dirAngle + (hash01(fx.seed, i) - 0.5) * 1.55;
    const d = 12 + pt * (46 + hash01(fx.seed, 20 + i) * 34);
    ctx.fillStyle = i % 2 === 0 ? 'rgba(24, 24, 27, 0.72)' : 'rgba(226, 232, 240, 0.45)';
    ctx.beginPath();
    ctx.arc(Math.cos(ang) * d, Math.sin(ang) * d, 6 + pt * 8, 0, Math.PI * 2);
    ctx.fill();
  }

  // Stylized floating skull icon
  const sx = Math.cos(fx.dirAngle) * (18 + Math.sin(clamp01(t / 0.3) * (Math.PI / 2)) * 22);
  const sy = Math.sin(fx.dirAngle) * (18 + Math.sin(clamp01(t / 0.3) * (Math.PI / 2)) * 22);
  ctx.save();
  ctx.translate(sx, sy);
  ctx.fillStyle = '#f8fafc';
  ctx.strokeStyle = '#09090b';
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.arc(0, -1, 9, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  ctx.fillRect(-4.5, 4, 9, 5);
  ctx.strokeRect(-4.5, 4, 9, 5);
  ctx.fillStyle = '#09090b';
  ctx.beginPath();
  ctx.arc(-3.2, -1.5, 2.2, 0, Math.PI * 2);
  ctx.arc(3.2, -1.5, 2.2, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  ctx.restore();
}

function drawGenericBurstEffect(
  ctx: CanvasRenderingContext2D,
  fx: PocketSpectacleEffect,
  t: number
) {
  ctx.save();
  ctx.shadowColor = fx.accentColor;
  ctx.shadowBlur = 10;
  for (let r = 0; r < 2; r++) {
    const rt = clamp01(t * 1.35 - r * 0.18);
    ctx.strokeStyle = fx.accentColor;
    ctx.lineWidth = 2.4 * (1 - rt);
    ctx.beginPath();
    ctx.arc(0, 0, 8 + rt * 44, 0, Math.PI * 2);
    ctx.stroke();
  }
  for (let i = 0; i < 12; i++) {
    const ang = fx.dirAngle + (hash01(fx.seed, i) - 0.5) * 1.8;
    const dist = 10 + t * (48 + hash01(fx.seed, 20 + i) * 32);
    ctx.fillStyle = fx.accentColor;
    ctx.beginPath();
    ctx.arc(Math.cos(ang) * dist, Math.sin(ang) * dist, 2.8 * (1 - t * 0.7), 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

export function getPocketEffectMetaForCue(cueId: string): {
  fxType: PoolPocketFxType;
  accentColor: string;
} | null {
  const spec = getPoolCueById(cueId);
  if (!spec.pocketFx) return null;
  return { fxType: spec.pocketFx, accentColor: spec.accentColor };
}
