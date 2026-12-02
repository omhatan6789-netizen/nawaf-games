export type PlayMode = 'bot' | 'online' | 'local';
export type BotDifficulty = 'سهل' | 'متوسط' | 'صعب';
export type PoolGroup = 'solids' | 'stripes' | null;
export type OnlineRoomFormat = '1v1' | '2v2' | 'ffa3' | 'ffa4';

export interface PoolBall {
  id: number; // 0 = cue ball, 1..7 = solids, 8 = eight ball, 9..15 = stripes
  x: number;
  y: number;
  vx: number;
  vy: number;
  pocketed: boolean;
}

export interface PoolSpin {
  x: number; // -1 (left) to +1 (right)
  y: number; // -1 (backspin/draw) to +1 (topspin/follow)
}

export interface PoolPlayerDto {
  id: string;
  name: string;
  slot: number;
  team?: 0 | 1;
  score?: number;
  group: PoolGroup;
  cueId: string;
  aimHidden?: boolean;
  consecutiveTimeouts?: number;
  isBot?: boolean;
  connected: boolean;
  resigned: boolean;
}

export interface PoolTurnResult {
  nextTurn: 0 | 1;
  ballInHand: boolean;
  foulMessage: string | null;
  pocketedThisTurn: number[];
  winnerSlot: 0 | 1 | null;
  winReason: string | null;
  p1Group: PoolGroup;
  p2Group: PoolGroup;
}

export interface PoolRoomSnapshot {
  id: string;
  hostId: string;
  gameType: 'pool';
  roomFormat?: OnlineRoomFormat;
  maxPlayers?: number;
  status: 'lobby' | 'playing' | 'finished';
  balls: PoolBall[];
  pocketedOrder: number[];
  turn: number;
  ballInHand: boolean;
  isBreakShot: boolean;
  shotMoving: boolean;
  statusMessage: string;
  players: PoolPlayerDto[];
  spectatorsCount: number;
  winnerSlot: number | null;
  winnerTeam?: 0 | 1 | null;
  winReason: string | null;
  remoteAim: {
    angle: number;
    powerNorm: number;
    spin: PoolSpin;
  } | null;
  activeSpin?: PoolSpin;
  shotSeq?: number;
  simTick?: number;
  turnStartedAt?: number | null;
  turnDurationMs?: number;
  serverNow?: number;
  lastEmote: {
    playerId: string;
    text: string;
    seq: number;
  } | null;
}

export const POOL_TURN_DURATION_MS = 50_000;

// Exact 1:2 coordinate space matching IMG_7616_e39a7daa.jpeg (768 x 1376)
export const TABLE_W = 384;
export const TABLE_H = 688;
export const RAIL_SIZE = 40;
export const FELT_LEFT = 40;
export const FELT_TOP = 40;
export const FELT_RIGHT = 344;
export const FELT_BOTTOM = 648;
export const FELT_W = FELT_RIGHT - FELT_LEFT; // 304
export const FELT_H = FELT_BOTTOM - FELT_TOP; // 608

export const BALL_R = 9.0;
export const POCKET_R = 17.5;
export const MAX_SHOT_SPEED = 1540;
export const MAX_BREAK_SHOT_SPEED = 1920;
export const HEAD_STRING_Y = 500;
export const FOOT_SPOT_Y = 192;
export const SIDE_POCKET_Y = 347;

// Pocket mouth spans along cushions matching IMG_7616 cushion cutouts
export const CORNER_GAP = 22;
export const SIDE_GAP = 20;

export const POCKETS: { x: number; y: number }[] = [
  { x: 35, y: 34 }, // Top-Left
  { x: 349, y: 34 }, // Top-Right
  { x: 27, y: SIDE_POCKET_Y }, // Mid-Left
  { x: 357, y: SIDE_POCKET_Y }, // Mid-Right
  { x: 36, y: 652 }, // Bottom-Left
  { x: 349, y: 653 }, // Bottom-Right
];

// Flush-recessed rounded jaw posts (inner face flush with cushion line so rail balls glide straight in)
const JAW_R = 3.0;
const JAW_POSTS: { x: number; y: number }[] = [
  // Top-Left corner jaws
  { x: FELT_LEFT + CORNER_GAP, y: FELT_TOP - JAW_R },
  { x: FELT_LEFT - JAW_R, y: FELT_TOP + CORNER_GAP },
  // Top-Right corner jaws
  { x: FELT_RIGHT - CORNER_GAP, y: FELT_TOP - JAW_R },
  { x: FELT_RIGHT + JAW_R, y: FELT_TOP + CORNER_GAP },
  // Mid-Left side jaws
  { x: FELT_LEFT - JAW_R, y: SIDE_POCKET_Y - SIDE_GAP },
  { x: FELT_LEFT - JAW_R, y: SIDE_POCKET_Y + SIDE_GAP },
  // Mid-Right side jaws
  { x: FELT_RIGHT + JAW_R, y: SIDE_POCKET_Y - SIDE_GAP },
  { x: FELT_RIGHT + JAW_R, y: SIDE_POCKET_Y + SIDE_GAP },
  // Bottom-Left corner jaws
  { x: FELT_LEFT + CORNER_GAP, y: FELT_BOTTOM + JAW_R },
  { x: FELT_LEFT - JAW_R, y: FELT_BOTTOM - CORNER_GAP },
  // Bottom-Right corner jaws
  { x: FELT_RIGHT - CORNER_GAP, y: FELT_BOTTOM + JAW_R },
  { x: FELT_RIGHT + JAW_R, y: FELT_BOTTOM - CORNER_GAP },
];

export const BALL_COLORS: Record<number, { color: string; stripe: boolean }> = {
  0: { color: '#faf8f2', stripe: false },
  1: { color: '#eab308', stripe: false },
  2: { color: '#1d4ed8', stripe: false },
  3: { color: '#dc2626', stripe: false },
  4: { color: '#4338ca', stripe: false },
  5: { color: '#f97316', stripe: false },
  6: { color: '#15803d', stripe: false },
  7: { color: '#7f1d1d', stripe: false },
  8: { color: '#0b0e14', stripe: false },
  9: { color: '#eab308', stripe: true },
  10: { color: '#1d4ed8', stripe: true },
  11: { color: '#dc2626', stripe: true },
  12: { color: '#4338ca', stripe: true },
  13: { color: '#f97316', stripe: true },
  14: { color: '#15803d', stripe: true },
  15: { color: '#7f1d1d', stripe: true },
};

export function createInitialPoolBalls(): PoolBall[] {
  const balls: PoolBall[] = [];
  const centerX = TABLE_W / 2;

  // Cue ball at lower head spot
  balls.push({
    id: 0,
    x: centerX,
    y: HEAD_STRING_Y,
    vx: 0,
    vy: 0,
    pocketed: false,
  });

  // Tight equilateral triangle rack at upper foot spot (apex pointing down toward cue ball)
  const rowStepY = BALL_R * 1.735;
  const colStepX = BALL_R * 2.003;

  const rackIds = [
    1,
    11, 5,
    2, 8, 10,
    9, 7, 14, 4,
    6, 15, 13, 3, 12,
  ];

  let idx = 0;
  for (let row = 0; row < 5; row++) {
    const count = row + 1;
    const y = FOOT_SPOT_Y - row * rowStepY;
    const startX = centerX - ((count - 1) * colStepX) / 2;
    for (let col = 0; col < count; col++) {
      const id = rackIds[idx++];
      const jx = row === 0 ? 0 : (Math.random() - 0.5) * 0.2;
      const jy = row === 0 ? 0 : (Math.random() - 0.5) * 0.2;
      balls.push({
        id,
        x: startX + col * colStepX + jx,
        y: y + jy,
        vx: 0,
        vy: 0,
        pocketed: false,
      });
    }
  }

  return balls;
}

export function isCueBallPositionValid(
  x: number,
  y: number,
  balls: PoolBall[],
  isBreakShot: boolean
): boolean {
  const minX = FELT_LEFT + BALL_R + 2;
  const maxX = FELT_RIGHT - BALL_R - 2;
  const minY = isBreakShot ? HEAD_STRING_Y - 4 : FELT_TOP + BALL_R + 2;
  const maxY = FELT_BOTTOM - BALL_R - 2;

  if (x < minX || x > maxX || y < minY || y > maxY) return false;

  for (const b of balls) {
    if (b.id === 0 || b.pocketed) continue;
    const dx = x - b.x;
    const dy = y - b.y;
    if (dx * dx + dy * dy < (BALL_R * 2 + 1.5) ** 2) return false;
  }
  return true;
}

export function findNearestValidCueSpot(
  balls: PoolBall[],
  prefX = TABLE_W / 2,
  prefY = HEAD_STRING_Y
): { x: number; y: number } {
  if (isCueBallPositionValid(prefX, prefY, balls, false)) {
    return { x: prefX, y: prefY };
  }
  for (let radius = 14; radius < 280; radius += 14) {
    for (let a = 0; a < 16; a++) {
      const ang = (a / 16) * Math.PI * 2;
      const cx = Math.max(
        FELT_LEFT + BALL_R + 3,
        Math.min(FELT_RIGHT - BALL_R - 3, prefX + Math.cos(ang) * radius)
      );
      const cy = Math.max(
        FELT_TOP + BALL_R + 3,
        Math.min(FELT_BOTTOM - BALL_R - 3, prefY + Math.sin(ang) * radius)
      );
      if (isCueBallPositionValid(cx, cy, balls, false)) {
        return { x: cx, y: cy };
      }
    }
  }
  return { x: TABLE_W / 2, y: HEAD_STRING_Y };
}

export interface PhysicsStepOutput {
  moving: boolean;
  pocketedIds: number[];
  firstHitBallId: number | null;
  ballCollisionIntensity: number;
  cushionCollisionIntensity: number;
}

/**
 * Deterministic sub-stepped 2D billiards physics with multi-pass shockwave solver
 * for authentic break scatters and smooth pocket funneling.
 */
export function stepPoolPhysics(
  balls: PoolBall[],
  dtSeconds: number,
  spin: PoolSpin = { x: 0, y: 0 },
  stateTrack?: { firstHitBallId: number | null; spinApplied: boolean },
  isBreakShot = false
): PhysicsStepOutput {
  const subSteps = isBreakShot ? 12 : 10;
  const subDt = Math.min(dtSeconds, 0.035) / subSteps;
  const pocketedIds: number[] = [];
  let firstHitBallId = stateTrack?.firstHitBallId ?? null;
  let maxBallImpact = 0;
  let maxCushionImpact = 0;

  const minDist = BALL_R * 2;
  const minDistSq = minDist * minDist;

  const dragRate = isBreakShot ? -0.72 : -1.12;
  const lowSpeedBrake = isBreakShot ? 44 : 64;
  const highSpeedBrake = isBreakShot ? 16 : 32;
  const lowSpeedThreshold = isBreakShot ? 75 : 90;
  const cushionRestitution = isBreakShot ? 0.90 : 0.86;
  const jawBounce = isBreakShot ? 1.88 : 1.82;
  const collisionPasses = isBreakShot ? 5 : 3;
  const ballRestitution = isBreakShot ? 0.985 : 0.96;

  for (let step = 0; step < subSteps; step++) {
    // 1. Integrate positions & crisp tournament felt rolling friction
    const expDrag = Math.exp(dragRate * subDt);
    for (const b of balls) {
      if (b.pocketed) continue;
      b.x += b.vx * subDt;
      b.y += b.vy * subDt;

      const speed = Math.hypot(b.vx, b.vy);
      if (speed > 0) {
        const linearBrake = speed < lowSpeedThreshold ? lowSpeedBrake : highSpeedBrake;
        const dragged = speed * expDrag - linearBrake * subDt;
        if (dragged < 12) {
          b.vx = 0;
          b.vy = 0;
        } else {
          const ratio = dragged / speed;
          b.vx *= ratio;
          b.vy *= ratio;
        }
      }
    }

    // 2. Check pocket captures (welcoming radius so clean pocket shots sink smoothly)
    for (const b of balls) {
      if (b.pocketed) continue;
      for (const p of POCKETS) {
        const dx = b.x - p.x;
        const dy = b.y - p.y;
        if (dx * dx + dy * dy <= POCKET_R * POCKET_R) {
          b.pocketed = true;
          b.vx = 0;
          b.vy = 0;
          pocketedIds.push(b.id);
          break;
        }
      }
    }

    // 3. Cushion wall collisions (only along solid rail segments outside pocket mouths)
    for (const b of balls) {
      if (b.pocketed) continue;

      const inTopBottomCornerGap =
        b.x < FELT_LEFT + CORNER_GAP || b.x > FELT_RIGHT - CORNER_GAP;
      const inLeftRightCornerGap =
        b.y < FELT_TOP + CORNER_GAP || b.y > FELT_BOTTOM - CORNER_GAP;
      const inSidePocketGap = Math.abs(b.y - SIDE_POCKET_Y) < SIDE_GAP;

      // Left / Right straight rails
      if (!inLeftRightCornerGap && !inSidePocketGap) {
        if (b.x - BALL_R < FELT_LEFT) {
          b.x = FELT_LEFT + BALL_R;
          maxCushionImpact = Math.max(maxCushionImpact, Math.abs(b.vx) / MAX_SHOT_SPEED);
          b.vx = Math.abs(b.vx) * cushionRestitution;
        } else if (b.x + BALL_R > FELT_RIGHT) {
          b.x = FELT_RIGHT - BALL_R;
          maxCushionImpact = Math.max(maxCushionImpact, Math.abs(b.vx) / MAX_SHOT_SPEED);
          b.vx = -Math.abs(b.vx) * cushionRestitution;
        }
      }

      // Top / Bottom straight rails
      if (!inTopBottomCornerGap) {
        if (b.y - BALL_R < FELT_TOP) {
          b.y = FELT_TOP + BALL_R;
          maxCushionImpact = Math.max(maxCushionImpact, Math.abs(b.vy) / MAX_SHOT_SPEED);
          b.vy = Math.abs(b.vy) * cushionRestitution;
        } else if (b.y + BALL_R > FELT_BOTTOM) {
          b.y = FELT_BOTTOM - BALL_R;
          maxCushionImpact = Math.max(maxCushionImpact, Math.abs(b.vy) / MAX_SHOT_SPEED);
          b.vy = -Math.abs(b.vy) * cushionRestitution;
        }
      }

      // Pocket jaw rounded bumper deflections
      const jawMinDist = BALL_R + JAW_R;
      const jawMinDistSq = jawMinDist * jawMinDist;
      for (const post of JAW_POSTS) {
        const dx = b.x - post.x;
        const dy = b.y - post.y;
        const distSq = dx * dx + dy * dy;
        if (distSq >= jawMinDistSq || distSq === 0) continue;
        const dist = Math.sqrt(distSq);
        const nx = dx / dist;
        const ny = dy / dist;
        b.x = post.x + nx * jawMinDist;
        b.y = post.y + ny * jawMinDist;
        const vn = b.vx * nx + b.vy * ny;
        if (vn < 0) {
          maxCushionImpact = Math.max(maxCushionImpact, Math.abs(vn) / MAX_SHOT_SPEED);
          b.vx -= jawBounce * vn * nx;
          b.vy -= jawBounce * vn * ny;
        }
      }

      // Safety pocket capture / rail backstop if ball slipped past cushion lip
      if (
        b.x < FELT_LEFT ||
        b.x > FELT_RIGHT ||
        b.y < FELT_TOP ||
        b.y > FELT_BOTTOM
      ) {
        let captured = false;
        for (const p of POCKETS) {
          const dx = b.x - p.x;
          const dy = b.y - p.y;
          if (dx * dx + dy * dy <= (POCKET_R + 4) * (POCKET_R + 4)) {
            b.pocketed = true;
            b.vx = 0;
            b.vy = 0;
            pocketedIds.push(b.id);
            captured = true;
            break;
          }
        }
        if (!captured) {
          b.x = Math.max(FELT_LEFT + 1, Math.min(FELT_RIGHT - 1, b.x));
          b.y = Math.max(FELT_TOP + 1, Math.min(FELT_BOTTOM - 1, b.y));
        }
      }
    }

    // 4. Multi-pass elastic ball-to-ball collision solver (propagates full break shockwaves!)
    for (let pass = 0; pass < collisionPasses; pass++) {
      for (let i = 0; i < balls.length; i++) {
        const a = balls[i];
        if (a.pocketed) continue;
        for (let j = i + 1; j < balls.length; j++) {
          const b = balls[j];
          if (b.pocketed) continue;

          const dx = b.x - a.x;
          const dy = b.y - a.y;
          const distSq = dx * dx + dy * dy;
          if (distSq >= minDistSq || distSq === 0) continue;

          const dist = Math.sqrt(distSq);
          const nx = dx / dist;
          const ny = dy / dist;

          if (firstHitBallId === null) {
            if (a.id === 0) firstHitBallId = b.id;
            else if (b.id === 0) firstHitBallId = a.id;
          }

          const overlap = (minDist - dist) * 0.505;
          a.x -= nx * overlap;
          a.y -= ny * overlap;
          b.x += nx * overlap;
          b.y += ny * overlap;

          const rvx = b.vx - a.vx;
          const rvy = b.vy - a.vy;
          const velAlongNormal = rvx * nx + rvy * ny;
          if (velAlongNormal > 0) continue;

          const impulse = (-(1 + ballRestitution) * velAlongNormal) / 2;
          maxBallImpact = Math.max(maxBallImpact, Math.abs(velAlongNormal) / MAX_SHOT_SPEED);

          a.vx -= impulse * nx;
          a.vy -= impulse * ny;
          b.vx += impulse * nx;
          b.vy += impulse * ny;

          if (stateTrack && !stateTrack.spinApplied && (a.id === 0 || b.id === 0)) {
            stateTrack.spinApplied = true;
            const cue = a.id === 0 ? a : b;
            const obj = a.id === 0 ? b : a;
            const dirX = (obj.x - cue.x) / dist;
            const dirY = (obj.y - cue.y) / dist;
            const perpX = -dirY;
            const perpY = dirX;
            const impactPower = Math.abs(velAlongNormal);
            cue.vx += dirX * spin.y * impactPower * 0.36 + perpX * spin.x * impactPower * 0.16;
            cue.vy += dirY * spin.y * impactPower * 0.36 + perpY * spin.x * impactPower * 0.16;
          }
        }
      }
    }
  }

  if (stateTrack) {
    stateTrack.firstHitBallId = firstHitBallId;
  }

  const moving = balls.some((b) => !b.pocketed && (b.vx !== 0 || b.vy !== 0));
  return {
    moving,
    pocketedIds,
    firstHitBallId,
    ballCollisionIntensity: maxBallImpact,
    cushionCollisionIntensity: maxCushionImpact,
  };
}

export interface AimGuideResult {
  endX: number;
  endY: number;
  hitBall: PoolBall | null;
  targetPathEndX?: number;
  targetPathEndY?: number;
  cueDeflectEndX?: number;
  cueDeflectEndY?: number;
  isIllegalTarget: boolean;
}

export function computeAimGuide(
  balls: PoolBall[],
  angle: number,
  myGroup: PoolGroup,
  allMyGroupPocketed: boolean,
  isFfa = false
): AimGuideResult {
  const cue = balls.find((b) => b.id === 0);
  if (!cue || cue.pocketed) {
    return { endX: TABLE_W / 2, endY: TABLE_H / 2, hitBall: null, isIllegalTarget: false };
  }

  const dx = Math.cos(angle);
  const dy = Math.sin(angle);

  let minT = Infinity;
  if (dx < -1e-6) minT = Math.min(minT, (FELT_LEFT + BALL_R - cue.x) / dx);
  if (dx > 1e-6) minT = Math.min(minT, (FELT_RIGHT - BALL_R - cue.x) / dx);
  if (dy < -1e-6) minT = Math.min(minT, (FELT_TOP + BALL_R - cue.y) / dy);
  if (dy > 1e-6) minT = Math.min(minT, (FELT_BOTTOM - BALL_R - cue.y) / dy);

  let hitBall: PoolBall | null = null;
  const hitRadius = BALL_R * 2;
  const hitRadiusSq = hitRadius * hitRadius;

  for (const b of balls) {
    if (b.id === 0 || b.pocketed) continue;
    const ocX = b.x - cue.x;
    const ocY = b.y - cue.y;
    const proj = ocX * dx + ocY * dy;
    if (proj <= 0) continue;
    const perpSq = ocX * ocX + ocY * ocY - proj * proj;
    if (perpSq >= hitRadiusSq) continue;
    const thc = Math.sqrt(hitRadiusSq - perpSq);
    const t = proj - thc;
    if (t > 0 && t < minT) {
      minT = t;
      hitBall = b;
    }
  }

  const endX = cue.x + dx * minT;
  const endY = cue.y + dy * minT;

  if (!hitBall) {
    return { endX, endY, hitBall: null, isIllegalTarget: false };
  }

  const nx = hitBall.x - endX;
  const ny = hitBall.y - endY;
  const nLen = Math.hypot(nx, ny) || 1;
  const ux = nx / nLen;
  const uy = ny / nLen;

  const isTargetSolid = hitBall.id >= 1 && hitBall.id <= 7;
  const isTargetStripe = hitBall.id >= 9 && hitBall.id <= 15;
  let isIllegalTarget = false;
  if (!isFfa) {
    if (hitBall.id === 8 && !allMyGroupPocketed) {
      isIllegalTarget = true;
    } else if (myGroup === 'solids' && isTargetStripe) {
      isIllegalTarget = true;
    } else if (myGroup === 'stripes' && isTargetSolid) {
      isIllegalTarget = true;
    }
  }

  // Physically accurate elastic post-impact velocities:
  // Target travels along (ux, uy) scaled by cos(cutAngle); cue ball deflects along d - (d·u)u
  // When hit dead-straight (defMag < 0.12), cue ball stops in place (no deflection line).
  const dot = Math.max(0, Math.min(1, dx * ux + dy * uy));
  const targetLen = Math.max(22, 54 * dot);
  const defX = dx - dot * ux;
  const defY = dy - dot * uy;
  const defMag = Math.hypot(defX, defY);

  let cueDeflectEndX: number | undefined;
  let cueDeflectEndY: number | undefined;
  if (defMag >= 0.12) {
    const defLen = Math.min(46, Math.max(10, defMag * 54));
    cueDeflectEndX = endX + (defX / defMag) * defLen;
    cueDeflectEndY = endY + (defY / defMag) * defLen;
  }

  return {
    endX,
    endY,
    hitBall,
    targetPathEndX: hitBall.x + ux * targetLen,
    targetPathEndY: hitBall.y + uy * targetLen,
    cueDeflectEndX,
    cueDeflectEndY,
    isIllegalTarget,
  };
}

export function isGroupCleared(balls: PoolBall[], group: PoolGroup): boolean {
  if (!group) return false;
  if (group === 'solids') {
    return balls.filter((b) => b.id >= 1 && b.id <= 7).every((b) => b.pocketed);
  }
  return balls.filter((b) => b.id >= 9 && b.id <= 15).every((b) => b.pocketed);
}

export function evaluatePoolTurn(
  balls: PoolBall[],
  currentTurn: 0 | 1,
  p1Group: PoolGroup,
  p2Group: PoolGroup,
  pocketedThisTurn: number[],
  firstHitBallId: number | null,
  isBreakShot: boolean
): PoolTurnResult {
  const otherTurn: 0 | 1 = currentTurn === 0 ? 1 : 0;
  const currentGroup = currentTurn === 0 ? p1Group : p2Group;
  const scratch = pocketedThisTurn.includes(0);
  const eightPocketed = pocketedThisTurn.includes(8);
  const wasClearedBefore = isGroupCleared(
    balls.map((b) => (pocketedThisTurn.includes(b.id) && b.id !== 8 ? { ...b, pocketed: false } : b)),
    currentGroup
  );

  if (eightPocketed) {
    if (isBreakShot || !currentGroup || !wasClearedBefore || scratch) {
      return {
        nextTurn: otherTurn,
        ballInHand: false,
        foulMessage: scratch
          ? 'سقطت الكرة البيضاء مع الكرة 8!'
          : 'سقطت الكرة 8 قبل إنهاء مجموعتك!',
        pocketedThisTurn,
        winnerSlot: otherTurn,
        winReason: scratch
          ? 'خطأ بالكرة البيضاء مع الكرة 8'
          : 'تم إدخال الكرة 8 قبل أوانها',
        p1Group,
        p2Group,
      };
    }
    return {
      nextTurn: currentTurn,
      ballInHand: false,
      foulMessage: null,
      pocketedThisTurn,
      winnerSlot: currentTurn,
      winReason: 'تم إدخال الكرة 8 بنجاح!',
      p1Group,
      p2Group,
    };
  }

  let nextP1Group = p1Group;
  let nextP2Group = p2Group;
  let foulMessage: string | null = null;

  if (scratch) {
    foulMessage = 'سقطت الكرة البيضاء (خطأ)';
  } else if (firstHitBallId === null) {
    foulMessage = 'لم تلمس أي كرة (خطأ)';
  } else if (!isBreakShot && currentGroup) {
    const hitSolid = firstHitBallId >= 1 && firstHitBallId <= 7;
    const hitStripe = firstHitBallId >= 9 && firstHitBallId <= 15;
    if (wasClearedBefore) {
      if (firstHitBallId !== 8) {
        foulMessage = 'يجب ضرب الكرة 8 أولًا!';
      }
    } else if (
      (currentGroup === 'solids' && !hitSolid) ||
      (currentGroup === 'stripes' && !hitStripe)
    ) {
      foulMessage = 'لقد ضربت الكرة الخطأ!';
    }
  }

  const coloredPocketed = pocketedThisTurn.filter((id) => id !== 0 && id !== 8);
  if (!foulMessage && !isBreakShot && !nextP1Group && coloredPocketed.length > 0) {
    const firstId = coloredPocketed[0];
    const assigned: 'solids' | 'stripes' = firstId <= 7 ? 'solids' : 'stripes';
    if (currentTurn === 0) {
      nextP1Group = assigned;
      nextP2Group = assigned === 'solids' ? 'stripes' : 'solids';
    } else {
      nextP2Group = assigned;
      nextP1Group = assigned === 'solids' ? 'stripes' : 'solids';
    }
  }

  if (foulMessage) {
    return {
      nextTurn: otherTurn,
      ballInHand: true,
      foulMessage,
      pocketedThisTurn,
      winnerSlot: null,
      winReason: null,
      p1Group: nextP1Group,
      p2Group: nextP2Group,
    };
  }

  const activeGroupAfter = currentTurn === 0 ? nextP1Group : nextP2Group;
  const pocketedOwn = coloredPocketed.some((id) => {
    if (!activeGroupAfter) return true;
    return activeGroupAfter === 'solids' ? id >= 1 && id <= 7 : id >= 9 && id <= 15;
  });

  return {
    nextTurn: pocketedOwn ? currentTurn : otherTurn,
    ballInHand: false,
    foulMessage: null,
    pocketedThisTurn,
    winnerSlot: null,
    winReason: null,
    p1Group: nextP1Group,
    p2Group: nextP2Group,
  };
}

export interface FfaTurnResult {
  nextTurn: number;
  ballInHand: boolean;
  foulMessage: string | null;
  pointsAwarded: number;
  pocketedThisTurn: number[];
  winnerSlot: number | null;
  winReason: string | null;
}

export function evaluateFfaPoolTurn(
  balls: PoolBall[],
  currentTurn: number,
  activeSlots: number[],
  scoresBySlot: Map<number, number>,
  pocketedThisTurn: number[],
  firstHitBallId: number | null,
  isBreakShot: boolean
): FfaTurnResult {
  const ordered = activeSlots.length > 0 ? activeSlots : [currentTurn];
  const curAlive = ordered.includes(currentTurn);
  const curIdx = ordered.indexOf(currentTurn);
  const nextTurn =
    ordered.length > 1
      ? ordered[(curIdx + 1) % ordered.length]
      : ordered[0];

  const scratch = pocketedThisTurn.includes(0);
  const coloredPocketed = pocketedThisTurn.filter((id) => id >= 1 && id <= 15);
  let foulMessage: string | null = null;

  if (scratch) {
    foulMessage = 'سقطت الكرة البيضاء (خطأ)';
  } else if (firstHitBallId === null) {
    foulMessage = 'لم تلمس أي كرة (خطأ)';
  }

  let pointsAwarded = 0;
  if (!foulMessage && coloredPocketed.length > 0) {
    for (const pid of coloredPocketed) {
      pointsAwarded += pid === 8 ? 3 : 1;
    }
  }

  const allCleared = balls
    .filter((b) => b.id >= 1 && b.id <= 15)
    .every((b) => b.pocketed);

  if (allCleared) {
    let bestSlot = currentTurn;
    let bestScore = -1;
    for (const s of ordered) {
      const sc = (scoresBySlot.get(s) || 0) + (s === currentTurn ? pointsAwarded : 0);
      if (sc > bestScore) {
        bestScore = sc;
        bestSlot = s;
      }
    }
    return {
      nextTurn: bestSlot,
      ballInHand: false,
      foulMessage,
      pointsAwarded,
      pocketedThisTurn,
      winnerSlot: bestSlot,
      winReason: `انتهت جميع الكرات — أعلى نقاط (${bestScore} نقطة)`,
    };
  }

  if (foulMessage) {
    return {
      nextTurn,
      ballInHand: true,
      foulMessage,
      pointsAwarded: 0,
      pocketedThisTurn,
      winnerSlot: null,
      winReason: null,
    };
  }

  return {
    nextTurn: coloredPocketed.length > 0 && curAlive ? currentTurn : nextTurn,
    ballInHand: false,
    foulMessage: null,
    pointsAwarded,
    pocketedThisTurn,
    winnerSlot: null,
    winReason: null,
  };
}

function hasClearBallPath(
  x1: number,
  y1: number,
  x2: number,
  y2: number,
  balls: PoolBall[],
  ignoreIds: number[],
  clearanceRadius = BALL_R * 1.88
): boolean {
  const vx = x2 - x1;
  const vy = y2 - y1;
  const lenSq = vx * vx + vy * vy;
  if (lenSq < 1e-6) return true;
  const clearSq = clearanceRadius * clearanceRadius;

  for (const b of balls) {
    if (b.pocketed || ignoreIds.includes(b.id)) continue;
    const t = Math.max(0, Math.min(1, ((b.x - x1) * vx + (b.y - y1) * vy) / lenSq));
    const px = x1 + t * vx;
    const py = y1 + t * vy;
    const dx = b.x - px;
    const dy = b.y - py;
    if (dx * dx + dy * dy < clearSq) return false;
  }
  return true;
}

function isDeflectionScratchRisk(guide: AimGuideResult): boolean {
  if (guide.cueDeflectEndX === undefined || guide.cueDeflectEndY === undefined) return false;
  const dx = guide.cueDeflectEndX - guide.endX;
  const dy = guide.cueDeflectEndY - guide.endY;
  const len = Math.hypot(dx, dy);
  if (len < 1e-3) return false;
  const ux = dx / len;
  const uy = dy / len;

  for (const p of POCKETS) {
    const px = p.x - guide.endX;
    const py = p.y - guide.endY;
    const pDist = Math.hypot(px, py);
    if (pDist < 1 || pDist > 235) continue;
    const align = (px / pDist) * ux + (py / pDist) * uy;
    if (align > 0.955) return true;
  }
  return false;
}

function getBotCandidates(
  balls: PoolBall[],
  botGroup: PoolGroup,
  isFfa = false
): { candidates: PoolBall[]; cleared: boolean } {
  if (isFfa) {
    const candidates = balls.filter((b) => b.id >= 1 && b.id <= 15 && !b.pocketed);
    return { candidates, cleared: true };
  }
  const cleared = isGroupCleared(balls, botGroup);
  const candidates = balls.filter((b) => {
    if (b.id === 0 || b.pocketed) return false;
    if (cleared) return b.id === 8;
    if (b.id === 8) return false;
    if (!botGroup) return true;
    return botGroup === 'solids' ? b.id <= 7 : b.id >= 9;
  });
  return { candidates, cleared };
}

function scoreRemainingCueLeave(
  cueRestX: number,
  cueRestY: number,
  nextTargets: PoolBall[]
): number {
  if (nextTargets.length === 0) return 0;
  // Prefer resting near table center / within comfortable 75..185px of another legal ball
  const centerBonus = 22 - Math.hypot(cueRestX - TABLE_W / 2, cueRestY - TABLE_H / 2) * 0.08;
  let bestTargetBonus = -40;
  for (const nt of nextTargets) {
    const d = Math.hypot(nt.x - cueRestX, nt.y - cueRestY);
    const idealPenalty = Math.abs(d - 115) * 0.18;
    const cand = 35 - idealPenalty;
    if (cand > bestTargetBonus) bestTargetBonus = cand;
  }
  return centerBonus + bestTargetBonus;
}

export function chooseBotPoolShot(
  balls: PoolBall[],
  botGroup: PoolGroup,
  isBreakShot: boolean,
  difficulty: BotDifficulty = 'متوسط',
  ballInHand = false,
  isFfa = false
): {
  angle: number;
  powerNorm: number;
  spin: PoolSpin;
  cuePlace?: { x: number; y: number };
} {
  const cue = balls.find((b) => b.id === 0);
  if (!cue || (cue.pocketed && !ballInHand)) {
    return { angle: -Math.PI / 2, powerNorm: 0.94, spin: { x: 0, y: 0 } };
  }

  if (isBreakShot) {
    const jitterScale =
      difficulty === 'سهل' ? 0.095 : difficulty === 'متوسط' ? 0.042 : 0.016;
    const basePower =
      difficulty === 'سهل' ? 0.8 : difficulty === 'متوسط' ? 0.94 : 1.0;
    const jitter = (Math.random() - 0.5) * jitterScale;
    return {
      angle: -Math.PI / 2 + jitter,
      powerNorm: basePower,
      spin: difficulty === 'صعب' ? { x: 0, y: 0.2 } : { x: 0, y: 0 },
    };
  }

  const { candidates, cleared } = getBotCandidates(balls, botGroup, isFfa);
  if (candidates.length === 0) {
    return { angle: -Math.PI / 2, powerNorm: 0.55, spin: { x: 0, y: 0 } };
  }

  // 1. Smart Ball-In-Hand Cue Ball Placement (tailored per difficulty)
  let evalCueX = cue.x;
  let evalCueY = cue.y;
  let chosenCuePlace: { x: number; y: number } | undefined;

  if (ballInHand) {
    if (difficulty === 'سهل') {
      // Easy picks a simple playable spot with an unobstructed hit on a legal ball
      const easyAngles = [0, 0.28, -0.28];
      let easyPlace: { x: number; y: number } | undefined;
      for (const target of candidates) {
        if (easyPlace) break;
        for (const pocket of POCKETS) {
          const tpX = pocket.x - target.x;
          const tpY = pocket.y - target.y;
          const tpDist = Math.hypot(tpX, tpY) || 1;
          const ux = tpX / tpDist;
          const uy = tpY / tpDist;
          const ghostX = target.x - ux * (BALL_R * 2);
          const ghostY = target.y - uy * (BALL_R * 2);
          const off = easyAngles[Math.floor(Math.random() * easyAngles.length)];
          const baseA = Math.atan2(-uy, -ux) + off;
          const dist = 95 + Math.random() * 45;
          const cx = ghostX + Math.cos(baseA) * dist;
          const cy = ghostY + Math.sin(baseA) * dist;
          if (
            isCueBallPositionValid(cx, cy, balls, false) &&
            hasClearBallPath(cx, cy, target.x, target.y, balls, [0, target.id], BALL_R * 1.85)
          ) {
            easyPlace = { x: cx, y: cy };
            break;
          }
        }
      }
      chosenCuePlace = easyPlace || findNearestValidCueSpot(balls);
    } else {
      let bestPlaceScore = -Infinity;
      const distCandidates =
        difficulty === 'صعب' ? [52, 72, 95, 122] : [74, 104];
      const angleOffsets = difficulty === 'صعب' ? [0, -0.16, 0.16] : [0];
      const pathClearance = difficulty === 'صعب' ? BALL_R * 2.02 : BALL_R * 1.94;

      for (const target of candidates) {
        const remainingOthers = candidates.filter((c) => c.id !== target.id);
        for (const pocket of POCKETS) {
          const tpX = pocket.x - target.x;
          const tpY = pocket.y - target.y;
          const tpDist = Math.hypot(tpX, tpY) || 1;
          const ux = tpX / tpDist;
          const uy = tpY / tpDist;
          if (
            !hasClearBallPath(
              target.x,
              target.y,
              pocket.x,
              pocket.y,
              balls,
              [0, target.id],
              pathClearance
            )
          ) {
            continue;
          }
          const ghostX = target.x - ux * (BALL_R * 2);
          const ghostY = target.y - uy * (BALL_R * 2);
          const backAngle = Math.atan2(-uy, -ux);

          for (const backDist of distCandidates) {
            for (const angOff of angleOffsets) {
              const a = backAngle + angOff;
              const cx = ghostX + Math.cos(a) * backDist;
              const cy = ghostY + Math.sin(a) * backDist;
              if (!isCueBallPositionValid(cx, cy, balls, false)) continue;
              if (
                !hasClearBallPath(cx, cy, ghostX, ghostY, balls, [0, target.id], pathClearance)
              ) {
                continue;
              }

              const tempBalls = balls.map((b) =>
                b.id === 0 ? { ...b, x: cx, y: cy, pocketed: false } : b
              );
              const shotAng = Math.atan2(ghostY - cy, ghostX - cx);
              const guide = computeAimGuide(tempBalls, shotAng, botGroup, cleared, isFfa);
              if (!guide.hitBall || guide.hitBall.id !== target.id || guide.isIllegalTarget) {
                continue;
              }

              const scratchPenalty = isDeflectionScratchRisk(guide) ? -220 : 0;
              const leaveBonus =
                difficulty === 'صعب'
                  ? scoreRemainingCueLeave(
                      guide.cueDeflectEndX ?? ghostX,
                      guide.cueDeflectEndY ?? ghostY,
                      remainingOthers
                    )
                  : 0;
              const straightBonus = Math.cos(angOff) * 45;
              const placeScore =
                240 +
                straightBonus -
                tpDist * 0.22 -
                Math.abs(backDist - 84) * 0.16 +
                scratchPenalty +
                leaveBonus;

              if (placeScore > bestPlaceScore) {
                bestPlaceScore = placeScore;
                chosenCuePlace = { x: cx, y: cy };
              }
            }
          }
        }
      }

      if (!chosenCuePlace) {
        // Fallback placement with guaranteed clean line to closest legal ball
        for (const target of candidates) {
          for (let a = 0; a < 12; a++) {
            const ang = (a / 12) * Math.PI * 2;
            const cx = target.x + Math.cos(ang) * 78;
            const cy = target.y + Math.sin(ang) * 78;
            if (
              isCueBallPositionValid(cx, cy, balls, false) &&
              hasClearBallPath(cx, cy, target.x, target.y, balls, [0, target.id])
            ) {
              chosenCuePlace = { x: cx, y: cy };
              break;
            }
          }
          if (chosenCuePlace) break;
        }
      }
      if (!chosenCuePlace) {
        chosenCuePlace = findNearestValidCueSpot(balls);
      }
    }
    evalCueX = chosenCuePlace.x;
    evalCueY = chosenCuePlace.y;
  }

  const evalBalls = chosenCuePlace
    ? balls.map((b) =>
        b.id === 0 ? { ...b, x: evalCueX, y: evalCueY, pocketed: false } : b
      )
    : balls;

  const minDot =
    difficulty === 'سهل' ? 0.35 : difficulty === 'متوسط' ? 0.22 : 0.14;

  interface ScoredShot {
    angle: number;
    powerNorm: number;
    spin: PoolSpin;
    score: number;
    dot: number;
    cgDist: number;
    tpDist: number;
  }

  const scoredShots: ScoredShot[] = [];
  const pocketClearance =
    difficulty === 'صعب' ? BALL_R * 2.0 : difficulty === 'متوسط' ? BALL_R * 1.94 : BALL_R * 1.82;

  // 2. Direct Pocket Shot Search across all legal targets x 6 pockets
  for (const target of candidates) {
    const remainingOthers = candidates.filter((c) => c.id !== target.id);
    for (const pocket of POCKETS) {
      const tpX = pocket.x - target.x;
      const tpY = pocket.y - target.y;
      const tpDist = Math.hypot(tpX, tpY) || 1;
      const ghostX = target.x - (tpX / tpDist) * (BALL_R * 2);
      const ghostY = target.y - (tpY / tpDist) * (BALL_R * 2);

      const cgX = ghostX - evalCueX;
      const cgY = ghostY - evalCueY;
      const cgDist = Math.hypot(cgX, cgY) || 1;

      const dot = (cgX / cgDist) * (tpX / tpDist) + (cgY / cgDist) * (tpY / tpDist);
      if (dot < minDot) continue;

      const angle = Math.atan2(cgY, cgX);
      const guide = computeAimGuide(evalBalls, angle, botGroup, cleared, isFfa);
      if (!guide.hitBall || guide.hitBall.id !== target.id || guide.isIllegalTarget) continue;

      const clearPocket = hasClearBallPath(
        target.x,
        target.y,
        pocket.x,
        pocket.y,
        evalBalls,
        [0, target.id],
        pocketClearance
      );
      const scratchRisk = isDeflectionScratchRisk(guide);

      // Select smart spin for Medium/Hard (draw on scratch risk or straight follow for center position)
      let spin: PoolSpin = { x: 0, y: 0 };
      if (difficulty === 'صعب') {
        if (scratchRisk) {
          spin = { x: 0, y: -0.75 };
        } else if (dot > 0.9 && tpDist < 170) {
          spin = { x: 0, y: 0.45 };
        } else if (cgDist > 210 && dot > 0.72) {
          spin = { x: 0, y: -0.35 };
        }
      } else if (difficulty === 'متوسط' && scratchRisk) {
        spin = { x: 0, y: -0.55 };
      }

      const ffaBonus = isFfa && target.id === 8 ? 48 : 0;
      let score = 0;
      if (difficulty === 'صعب') {
        const leaveScore = scoreRemainingCueLeave(
          guide.cueDeflectEndX ?? ghostX,
          guide.cueDeflectEndY ?? ghostY,
          remainingOthers
        );
        score =
          dot * 195 -
          tpDist * 0.095 -
          cgDist * 0.055 +
          (clearPocket ? 250 : -220) +
          (scratchRisk ? -190 : 0) +
          leaveScore * 0.78 +
          ffaBonus;
      } else if (difficulty === 'متوسط') {
        score =
          dot * 165 -
          tpDist * 0.11 -
          cgDist * 0.065 +
          (clearPocket ? 195 : -180) +
          (scratchRisk ? -115 : 0) +
          ffaBonus * 0.7;
      } else {
        // Easy: prefers open close shots with gentle randomness
        score =
          dot * 110 -
          tpDist * 0.14 -
          cgDist * 0.12 +
          (clearPocket ? 120 : -110) +
          (Math.random() - 0.5) * 32;
      }

      const cutComp = dot < 0.5 ? 0.07 : 0;
      const basePow = Math.min(0.86, Math.max(0.38, 0.34 + (cgDist + tpDist) / 980 + cutComp));
      scoredShots.push({ angle, powerNorm: basePow, spin, score, dot, cgDist, tpDist });
    }
  }

  // 3. One-Rail Bank Shots fallback (for Hard & Medium when no clean direct pot exists)
  const hasGoodDirectShot = scoredShots.some((s) => s.score > 140);
  if (!hasGoodDirectShot && (difficulty === 'صعب' || difficulty === 'متوسط')) {
    const mirrorZones: {
      axis: 'x' | 'y';
      wallCoord: number;
      getMirror: (p: { x: number; y: number }) => { x: number; y: number };
    }[] = [
      {
        axis: 'x',
        wallCoord: FELT_LEFT + BALL_R,
        getMirror: (p) => ({ x: 2 * (FELT_LEFT + BALL_R) - p.x, y: p.y }),
      },
      {
        axis: 'x',
        wallCoord: FELT_RIGHT - BALL_R,
        getMirror: (p) => ({ x: 2 * (FELT_RIGHT - BALL_R) - p.x, y: p.y }),
      },
      {
        axis: 'y',
        wallCoord: FELT_TOP + BALL_R,
        getMirror: (p) => ({ x: p.x, y: 2 * (FELT_TOP + BALL_R) - p.y }),
      },
      {
        axis: 'y',
        wallCoord: FELT_BOTTOM - BALL_R,
        getMirror: (p) => ({ x: p.x, y: 2 * (FELT_BOTTOM - BALL_R) - p.y }),
      },
    ];

    for (const target of candidates) {
      for (const pocket of POCKETS) {
        for (const m of mirrorZones) {
          const mp = m.getMirror(pocket);
          const tpX = mp.x - target.x;
          const tpY = mp.y - target.y;
          const tpDist = Math.hypot(tpX, tpY) || 1;

          // Verify exact cushion bounce coordinate lies on a solid rail segment (outside pocket mouths)
          const tWall =
            m.axis === 'x'
              ? Math.abs(tpX) > 1e-4
                ? (m.wallCoord - target.x) / tpX
                : -1
              : Math.abs(tpY) > 1e-4
                ? (m.wallCoord - target.y) / tpY
                : -1;
          if (tWall <= 0.05 || tWall >= 0.95) continue;

          const bx = target.x + tpX * tWall;
          const by = target.y + tpY * tWall;
          if (m.axis === 'x') {
            if (
              by <= FELT_TOP + CORNER_GAP + 4 ||
              by >= FELT_BOTTOM - CORNER_GAP - 4 ||
              Math.abs(by - SIDE_POCKET_Y) <= SIDE_GAP + 4
            ) {
              continue;
            }
          } else {
            if (bx <= FELT_LEFT + CORNER_GAP + 4 || bx >= FELT_RIGHT - CORNER_GAP - 4) {
              continue;
            }
          }

          const ghostX = target.x - (tpX / tpDist) * (BALL_R * 2);
          const ghostY = target.y - (tpY / tpDist) * (BALL_R * 2);

          const cgX = ghostX - evalCueX;
          const cgY = ghostY - evalCueY;
          const cgDist = Math.hypot(cgX, cgY) || 1;
          const dot = (cgX / cgDist) * (tpX / tpDist) + (cgY / cgDist) * (tpY / tpDist);
          if (dot < 0.48) continue;

          const angle = Math.atan2(cgY, cgX);
          const guide = computeAimGuide(evalBalls, angle, botGroup, cleared, isFfa);
          if (!guide.hitBall || guide.hitBall.id !== target.id || guide.isIllegalTarget) continue;

          const leg1Clear = hasClearBallPath(
            target.x,
            target.y,
            bx,
            by,
            evalBalls,
            [0, target.id],
            pocketClearance
          );
          const leg2Clear = hasClearBallPath(
            bx,
            by,
            pocket.x,
            pocket.y,
            evalBalls,
            [0, target.id],
            pocketClearance
          );
          if (!leg1Clear || !leg2Clear) continue;

          const scratchRisk = isDeflectionScratchRisk(guide);
          const bankScore =
            difficulty === 'صعب'
              ? 95 + dot * 90 - tpDist * 0.08 - (scratchRisk ? 140 : 0)
              : 35 + dot * 60 - tpDist * 0.1 - (scratchRisk ? 95 : 0);

          scoredShots.push({
            angle,
            powerNorm: Math.min(0.84, Math.max(0.52, 0.44 + (cgDist + tpDist) / 1100)),
            spin: { x: 0, y: 0 },
            score: bankScore,
            dot,
            cgDist,
            tpDist,
          });
        }
      }
    }
  }

  let baseAngle: number;
  let basePower: number;
  let baseSpin: PoolSpin = { x: 0, y: 0 };
  let chosenDot = 0.75;
  let chosenCgDist = 140;
  let chosenTpDist = 150;

  if (scoredShots.length > 0) {
    scoredShots.sort((a, b) => b.score - a.score);
    let picked = scoredShots[0];
    if (difficulty === 'سهل' && scoredShots.length > 1 && Math.random() < 0.28) {
      const idx = Math.min(scoredShots.length - 1, 1 + Math.floor(Math.random() * 2));
      picked = scoredShots[idx];
    }
    baseAngle = picked.angle;
    basePower = picked.powerNorm;
    baseSpin = picked.spin;
    chosenDot = picked.dot;
    chosenCgDist = picked.cgDist;
    chosenTpDist = picked.tpDist;
  } else {
    // Fallback: hit closest legal target cleanly without fouling
    candidates.sort(
      (a, b) =>
        Math.hypot(a.x - evalCueX, a.y - evalCueY) -
        Math.hypot(b.x - evalCueX, b.y - evalCueY)
    );
    let chosenFallbackAngle = Math.atan2(candidates[0].y - evalCueY, candidates[0].x - evalCueX);
    let chosenFallbackDist = Math.hypot(candidates[0].x - evalCueX, candidates[0].y - evalCueY);
    for (const t of candidates) {
      const directAng = Math.atan2(t.y - evalCueY, t.x - evalCueX);
      const guide = computeAimGuide(evalBalls, directAng, botGroup, cleared);
      if (guide.hitBall && guide.hitBall.id === t.id && !guide.isIllegalTarget) {
        chosenFallbackAngle = directAng;
        chosenFallbackDist = Math.hypot(t.x - evalCueX, t.y - evalCueY);
        break;
      }
    }
    baseAngle = chosenFallbackAngle;
    chosenCgDist = chosenFallbackDist;
    chosenTpDist = 120;
    basePower = difficulty === 'صعب' ? 0.42 : difficulty === 'متوسط' ? 0.5 : 0.56;
  }

  // Geometry-calibrated aiming precision across all 3 difficulty tiers:
  // Ghost-ball impact scales cue-angle deviation by (cgDist * tpDist) / (2 * BALL_R * dot).
  // Deriving angular spread from a pocket-miss budget makes accuracy consistent across close & long shots:
  // - Easy: pots simple close sitters (~45-55%) while missing angled/long cuts so any player can beat it
  // - Medium: reliable on straight & moderate shots (~75-85%), natural misses on thin/long cuts
  // - Hard: crisp pro accuracy (~92-97%), slight realistic variance on extreme long thin cuts
  const totalDist = chosenCgDist + chosenTpDist;
  const geomScale =
    (Math.max(48, chosenCgDist) * Math.max(48, chosenTpDist)) /
    (BALL_R * 2 * Math.max(0.32, chosenDot));

  let missBudgetPx = 10;
  let maxHalfRadClamp = 0.04;
  let minHalfRadClamp = 0.005;
  let maxPowerErr = 0.07;

  if (difficulty === 'سهل') {
    missBudgetPx = 22 + (1 - chosenDot) * 20 + Math.min(12, totalDist / 55);
    minHalfRadClamp = 0.015;
    maxHalfRadClamp = 0.072;
    maxPowerErr = 0.11;
  } else if (difficulty === 'متوسط') {
    missBudgetPx = 7.5 + (1 - chosenDot) * 12.5 + Math.min(7, totalDist / 90);
    minHalfRadClamp = 0.0045;
    maxHalfRadClamp = 0.032;
    maxPowerErr = 0.065;
  } else {
    missBudgetPx = 2.8 + (1 - chosenDot) * 6.5 + Math.min(4.5, totalDist / 130);
    minHalfRadClamp = 0.0018;
    maxHalfRadClamp = 0.015;
    maxPowerErr = 0.038;
  }

  const halfSpreadRad = Math.min(
    maxHalfRadClamp,
    Math.max(minHalfRadClamp, missBudgetPx / Math.max(100, geomScale))
  );
  const finalAngle = baseAngle + (Math.random() * 2 - 1) * halfSpreadRad;
  const finalPower = Math.max(
    0.35,
    Math.min(0.92, basePower + (Math.random() - 0.5) * maxPowerErr)
  );

  return {
    angle: finalAngle,
    powerNorm: finalPower,
    spin: baseSpin,
    cuePlace: chosenCuePlace,
  };
}

