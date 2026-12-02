import express from 'express';
import fs from 'node:fs';
import http from 'node:http';
import JSZip from 'jszip';
import path from 'node:path';
import { performance } from 'node:perf_hooks';
import { fileURLToPath } from 'node:url';
import { WebSocketServer, WebSocket } from 'ws';
import { POOL_CUES } from './src/game/poolCues.ts';
import {
  MAX_BREAK_SHOT_SPEED,
  MAX_SHOT_SPEED,
  POOL_TURN_DURATION_MS,
  type BotDifficulty,
  type OnlineRoomFormat,
  type PoolBall,
  type PoolGroup,
  type PoolRoomSnapshot,
  type PoolSpin,
  chooseBotPoolShot,
  createInitialPoolBalls,
  evaluateFfaPoolTurn,
  evaluatePoolTurn,
  findNearestValidCueSpot,
  isCueBallPositionValid,
  stepPoolPhysics,
} from './src/game/poolPhysics.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

interface RoomSpectator {
  id: string;
  name: string;
  ws: WebSocket;
}

interface PoolRoomPlayer {
  id: string;
  name: string;
  slot: number;
  team: 0 | 1;
  score: number;
  group: PoolGroup;
  cueId: string;
  aimHidden: boolean;
  consecutiveTimeouts: number;
  isBot?: boolean;
  botDifficulty?: BotDifficulty;
  connected: boolean;
  resigned: boolean;
  ws: WebSocket | null;
}

interface PoolRoom {
  gameType: 'pool';
  id: string;
  hostId: string;
  roomFormat: OnlineRoomFormat;
  maxPlayers: number;
  teamCursor: [number, number];
  isPersistentBotRoom?: boolean;
  status: 'lobby' | 'playing' | 'finished';
  balls: PoolBall[];
  pocketedOrder: number[];
  turn: number;
  ballInHand: boolean;
  isBreakShot: boolean;
  shotMoving: boolean;
  statusMessage: string;
  players: PoolRoomPlayer[];
  spectators: Map<string, RoomSpectator>;
  winnerSlot: number | null;
  winnerTeam: 0 | 1 | null;
  winReason: string | null;
  remoteAim: {
    angle: number;
    powerNorm: number;
    spin: PoolSpin;
  } | null;
  activeSpin: PoolSpin;
  shotSeq: number;
  simTick: number;
  pocketedThisTurn: number[];
  firstHitBallId: number | null;
  spinApplied: boolean;
  physicsTimer: ReturnType<typeof setInterval> | null;
  turnStartedAt: number | null;
  turnTimer: ReturnType<typeof setInterval> | null;
  botTimer: ReturnType<typeof setTimeout> | null;
  botAnimTimer: ReturnType<typeof setInterval> | null;
  lastEmote: {
    playerId: string;
    text: string;
    seq: number;
  } | null;
  emoteSeq: number;
  createdAt: number;
}

interface SocketSession {
  roomId: string | null;
  playerId: string | null;
  isSpectator: boolean;
  isAlive: boolean;
}

const rooms = new Map<string, PoolRoom>();
const sessions = new WeakMap<WebSocket, SocketSession>();

function makeRoomId(): string {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let out = '';
  for (let i = 0; i < 6; i++) {
    out += chars[Math.floor(Math.random() * chars.length)];
  }
  return rooms.has(out) ? makeRoomId() : out;
}

function sendJson(ws: WebSocket | null, payload: unknown) {
  if (!ws || ws.readyState !== WebSocket.OPEN) return;
  ws.send(JSON.stringify(payload));
}

function sanitizeName(raw: unknown, fallback: string): string {
  const clean = String(raw ?? '').trim().slice(0, 28);
  return clean || fallback;
}

function sanitizeCueId(raw: unknown): string {
  const candidate = String(raw ?? '').trim();
  return POOL_CUES.some((c) => c.id === candidate) ? candidate : 'basic';
}

function sanitizeRoomFormat(raw: unknown): OnlineRoomFormat {
  if (raw === '2v2' || raw === 'ffa3' || raw === 'ffa4') return raw;
  return '1v1';
}

function getMaxPlayersForFormat(fmt: OnlineRoomFormat): number {
  if (fmt === '1v1') return 2;
  if (fmt === 'ffa3') return 3;
  return 4;
}

function isFfaFormat(fmt: OnlineRoomFormat): boolean {
  return fmt === 'ffa3' || fmt === 'ffa4';
}

function serializePoolRoom(room: PoolRoom): PoolRoomSnapshot {
  return {
    id: room.id,
    hostId: room.hostId,
    gameType: 'pool',
    roomFormat: room.roomFormat,
    maxPlayers: room.maxPlayers,
    status: room.status,
    balls: room.balls,
    pocketedOrder: room.pocketedOrder,
    turn: room.turn,
    ballInHand: room.ballInHand,
    isBreakShot: room.isBreakShot,
    shotMoving: room.shotMoving,
    statusMessage: room.statusMessage,
    players: room.players.map((p) => ({
      id: p.id,
      name: p.name,
      slot: p.slot,
      team: p.team,
      score: p.score,
      group: p.group,
      cueId: p.cueId,
      aimHidden: p.aimHidden,
      consecutiveTimeouts: p.consecutiveTimeouts,
      isBot: Boolean(p.isBot),
      connected: p.connected,
      resigned: p.resigned,
    })),
    spectatorsCount: room.spectators.size,
    winnerSlot: room.winnerSlot,
    winnerTeam: room.winnerTeam,
    winReason: room.winReason,
    remoteAim: room.remoteAim,
    activeSpin: room.activeSpin,
    shotSeq: room.shotSeq,
    simTick: room.simTick,
    turnStartedAt: room.turnStartedAt,
    turnDurationMs: POOL_TURN_DURATION_MS,
    serverNow: Date.now(),
    lastEmote: room.lastEmote,
  };
}

function broadcastRoom(room: PoolRoom, payload: unknown, excludePlayerId?: string) {
  const encoded = JSON.stringify(payload);
  for (const p of room.players) {
    if (excludePlayerId && p.id === excludePlayerId) continue;
    if (p.ws && p.ws.readyState === WebSocket.OPEN) {
      p.ws.send(encoded);
    }
  }
  for (const s of room.spectators.values()) {
    if (excludePlayerId && s.id === excludePlayerId) continue;
    if (s.ws.readyState === WebSocket.OPEN) {
      s.ws.send(encoded);
    }
  }
}

function broadcastSnapshot(room: PoolRoom, excludePlayerId?: string) {
  broadcastRoom(
    room,
    {
      type: 'room_state',
      gameType: 'pool',
      room: serializePoolRoom(room),
    },
    excludePlayerId
  );
}

function stopBotTimers(room: PoolRoom) {
  if (room.botTimer) {
    clearTimeout(room.botTimer);
    room.botTimer = null;
  }
  if (room.botAnimTimer) {
    clearInterval(room.botAnimTimer);
    room.botAnimTimer = null;
  }
}

function stopRoomTimers(room: PoolRoom) {
  if (room.physicsTimer) {
    clearInterval(room.physicsTimer);
    room.physicsTimer = null;
  }
  if (room.turnTimer) {
    clearInterval(room.turnTimer);
    room.turnTimer = null;
  }
  stopBotTimers(room);
}

function sanitizeBotDifficulty(raw: unknown): BotDifficulty {
  if (raw === 'سهل' || raw === 'متوسط' || raw === 'صعب') return raw;
  return 'متوسط';
}

function createOnlineBotPlayer(
  slot: number,
  difficulty: BotDifficulty = 'متوسط',
  team: 0 | 1 = 1
): PoolRoomPlayer {
  const cueId =
    difficulty === 'صعب'
      ? 'gold_imperial'
      : difficulty === 'متوسط'
        ? 'blue_flash'
        : 'red_sparks';
  return {
    id: `online_bot_${makeRoomId()}`,
    name: `🤖 بوت نواف (${difficulty})`,
    slot,
    team,
    score: 0,
    group: null,
    cueId,
    aimHidden: false,
    consecutiveTimeouts: 0,
    isBot: true,
    botDifficulty: difficulty,
    connected: true,
    resigned: false,
    ws: null,
  };
}

function getNextUnusedSlot(room: PoolRoom): number {
  for (let s = 0; s < room.maxPlayers; s++) {
    if (!room.players.some((p) => p.slot === s)) return s;
  }
  return room.players.length;
}

function pickBalancedTeam(room: PoolRoom): 0 | 1 {
  const t0 = room.players.filter((p) => p.team === 0).length;
  const t1 = room.players.filter((p) => p.team === 1).length;
  return t0 <= t1 ? 0 : 1;
}

function advance2v2TeamTurn(room: PoolRoom, targetTeam: 0 | 1): number {
  const candidates = room.players
    .filter((p) => p.team === targetTeam && !p.resigned)
    .sort((a, b) => a.slot - b.slot);
  if (candidates.length === 0) return room.turn;
  const idx = room.teamCursor[targetTeam] % candidates.length;
  room.teamCursor[targetTeam] = (idx + 1) % candidates.length;
  return candidates[idx].slot;
}

function advanceFfaTurn(room: PoolRoom, currentSlot: number): number {
  const ordered = room.players
    .filter((p) => !p.resigned)
    .sort((a, b) => a.slot - b.slot)
    .map((p) => p.slot);
  if (ordered.length === 0) return currentSlot;
  const idx = ordered.indexOf(currentSlot);
  return ordered[(idx + 1) % ordered.length];
}

function handlePlayerEliminatedOrLeftInMatch(room: PoolRoom, player: PoolRoomPlayer, reasonVerb: string) {
  player.resigned = true;
  if (room.roomFormat === '1v1') {
    room.status = 'finished';
    room.shotMoving = false;
    room.turnStartedAt = null;
    stopRoomTimers(room);
    const winnerSlot = player.slot === 0 ? 1 : 0;
    const winnerName = room.players.find((p) => p.slot === winnerSlot)?.name || '';
    room.winnerSlot = winnerSlot;
    room.winnerTeam = winnerSlot === 0 ? 0 : 1;
    room.winReason = `${reasonVerb} ${player.name} — فاز ${winnerName}`;
    room.statusMessage = room.winReason;
    return;
  }

  if (room.roomFormat === '2v2') {
    const myTeam = player.team;
    const otherTeam: 0 | 1 = myTeam === 0 ? 1 : 0;
    room.status = 'finished';
    room.shotMoving = false;
    room.turnStartedAt = null;
    stopRoomTimers(room);
    const winPlayer = room.players.find((p) => p.team === otherTeam && !p.resigned);
    room.winnerTeam = otherTeam;
    room.winnerSlot = winPlayer?.slot ?? (otherTeam === 0 ? 0 : 1);
    const teamLabel = otherTeam === 0 ? 'الفريق الأزرق (1)' : 'الفريق الأحمر (2)';
    room.winReason = `${reasonVerb} ${player.name} — خسر فريقه بالكامل وفاز ${teamLabel}`;
    room.statusMessage = room.winReason;
    return;
  }

  // FFA (3-4 players)
  if (room.hostId === player.id) {
    const nextHost =
      room.players.find((p) => !p.resigned && !p.isBot) ||
      room.players.find((p) => !p.resigned);
    if (nextHost) room.hostId = nextHost.id;
  }
  const activeLeft = room.players.filter((p) => !p.resigned).sort((a, b) => a.slot - b.slot);
  if (activeLeft.length <= 1) {
    room.status = 'finished';
    room.shotMoving = false;
    room.turnStartedAt = null;
    stopRoomTimers(room);
    const champ = activeLeft[0];
    room.winnerSlot = champ ? champ.slot : 0;
    room.winnerTeam = null;
    room.winReason = `${reasonVerb} ${player.name} — فاز ${champ?.name || 'الناجي الأخير'}`;
    room.statusMessage = room.winReason;
    return;
  }
  if (room.turn === player.slot) {
    room.turn = advanceFfaTurn(room, player.slot);
    room.remoteAim = null;
    room.turnStartedAt = Date.now();
    const nextName = room.players.find((p) => p.slot === room.turn)?.name || 'اللاعب';
    room.statusMessage = `${reasonVerb} ${player.name} · دور ${nextName}`;
    scheduleBotTurnIfNeeded(room);
  } else {
    const curTurnName = room.players.find((p) => p.slot === room.turn)?.name || 'اللاعب';
    room.statusMessage = `${reasonVerb} ${player.name} · دور ${curTurnName}`;
  }
}

function createPersistentBotRoom(roomId = 'POOL88', difficulty: BotDifficulty = 'متوسط'): PoolRoom {
  const bot = createOnlineBotPlayer(1, difficulty, 1);
  const room = createPoolRoomObject(bot.id, bot.name, bot.cueId, roomId, '1v1');
  room.isPersistentBotRoom = true;
  room.players = [bot];
  room.statusMessage = 'غرفة البوت جاهزة — ادخل واضغط ابدأ المباراة';
  return room;
}

function resetPersistentBotRoom(room: PoolRoom) {
  stopRoomTimers(room);
  const existingBot = room.players.find((p) => p.isBot) || createOnlineBotPlayer(1, 'متوسط', 1);
  existingBot.slot = 1;
  existingBot.team = 1;
  existingBot.score = 0;
  existingBot.group = null;
  existingBot.consecutiveTimeouts = 0;
  existingBot.resigned = false;
  existingBot.connected = true;
  room.hostId = existingBot.id;
  room.roomFormat = '1v1';
  room.maxPlayers = 2;
  room.teamCursor = [0, 0];
  room.status = 'lobby';
  room.balls = createInitialPoolBalls();
  room.pocketedOrder = [];
  room.turn = 0;
  room.ballInHand = false;
  room.isBreakShot = true;
  room.shotMoving = false;
  room.winnerSlot = null;
  room.winnerTeam = null;
  room.winReason = null;
  room.remoteAim = null;
  room.activeSpin = { x: 0, y: 0 };
  room.shotSeq = 0;
  room.simTick = 0;
  room.pocketedThisTurn = [];
  room.firstHitBallId = null;
  room.spinApplied = false;
  room.turnStartedAt = null;
  room.players = [existingBot];
  room.statusMessage = 'غرفة البوت جاهزة — ادخل واضغط ابدأ المباراة';
}

function executePoolRoomShot(
  room: PoolRoom,
  player: PoolRoomPlayer,
  angle: number,
  powerNorm: number,
  spin: PoolSpin,
  cuePos?: { x: number; y: number }
): boolean {
  if (room.status !== 'playing' || room.shotMoving) return false;
  if (player.slot !== room.turn) return false;
  if (!Number.isFinite(angle)) return false;

  const clampedPow = Math.max(0.06, Math.min(1, Number(powerNorm) || 0));
  const sx = Math.max(-1, Math.min(1, Number(spin.x) || 0));
  const sy = Math.max(-1, Math.min(1, Number(spin.y) || 0));

  const cue = room.balls.find((b) => b.id === 0);
  if (!cue) return false;

  if (room.ballInHand && cuePos) {
    const cx = Number(cuePos.x);
    const cy = Number(cuePos.y);
    if (
      Number.isFinite(cx) &&
      Number.isFinite(cy) &&
      isCueBallPositionValid(cx, cy, room.balls, room.isBreakShot)
    ) {
      cue.x = cx;
      cue.y = cy;
      cue.pocketed = false;
    }
  }
  if (cue.pocketed) return false;

  const maxSpd = room.isBreakShot ? MAX_BREAK_SHOT_SPEED : MAX_SHOT_SPEED;
  const speed = Math.max(140, clampedPow * maxSpd);
  cue.vx = Math.cos(angle) * speed;
  cue.vy = Math.sin(angle) * speed;

  player.consecutiveTimeouts = 0;
  room.activeSpin = { x: sx, y: sy };
  room.remoteAim = null;
  room.ballInHand = false;
  room.shotMoving = true;
  room.shotSeq += 1;
  room.simTick = 0;
  room.turnStartedAt = null;
  room.pocketedThisTurn = [];
  room.firstHitBallId = null;
  room.spinApplied = false;
  room.statusMessage = `ضرب ${player.name} الكرة...`;
  broadcastSnapshot(room);
  runPoolPhysicsLoop(room);
  return true;
}

function scheduleBotTurnIfNeeded(room: PoolRoom) {
  stopBotTimers(room);
  if (room.status !== 'playing' || room.shotMoving) return;
  const botPlayer = room.players.find((p) => p.slot === room.turn && p.isBot && !p.resigned);
  if (!botPlayer) return;

  const ffaMode = isFfaFormat(room.roomFormat);
  const chosen = chooseBotPoolShot(
    room.balls,
    ffaMode ? null : botPlayer.group,
    room.isBreakShot,
    botPlayer.botDifficulty || 'متوسط',
    room.ballInHand,
    ffaMode
  );

  const startAimStream = (placedCueSpot?: { x: number; y: number }) => {
    if (room.status !== 'playing' || room.shotMoving || room.turn !== botPlayer.slot) return;
    let aimStep = 0;
    const aimSteps = 14;
    const pullSteps = 11;
    const startAngle = chosen.angle - 0.36;

    room.botAnimTimer = setInterval(() => {
      if (room.status !== 'playing' || room.shotMoving || room.turn !== botPlayer.slot) {
        stopBotTimers(room);
        return;
      }

      if (aimStep <= aimSteps) {
        const t = aimStep / aimSteps;
        const ease = 1 - Math.pow(1 - t, 3);
        const curAngle = startAngle + (chosen.angle - startAngle) * ease;
        room.remoteAim = { angle: curAngle, powerNorm: 0, spin: chosen.spin };
        broadcastRoom(room, { type: 'pool_aim', remoteAim: room.remoteAim });
        aimStep += 1;
        return;
      }

      const pullStep = aimStep - aimSteps;
      if (pullStep <= pullSteps) {
        const t = pullStep / pullSteps;
        const curPow = chosen.powerNorm * t;
        room.remoteAim = { angle: chosen.angle, powerNorm: curPow, spin: chosen.spin };
        broadcastRoom(room, { type: 'pool_aim', remoteAim: room.remoteAim });
        aimStep += 1;
        return;
      }

      stopBotTimers(room);
      executePoolRoomShot(
        room,
        botPlayer,
        chosen.angle,
        chosen.powerNorm,
        chosen.spin,
        placedCueSpot
      );
    }, 28);
  };

  room.botTimer = setTimeout(() => {
    if (room.status !== 'playing' || room.shotMoving || room.turn !== botPlayer.slot) return;

    if (room.ballInHand) {
      const cue = room.balls.find((b) => b.id === 0);
      const spot =
        chosen.cuePlace &&
        isCueBallPositionValid(chosen.cuePlace.x, chosen.cuePlace.y, room.balls, room.isBreakShot)
          ? chosen.cuePlace
          : findNearestValidCueSpot(room.balls);

      if (cue) {
        const startX = cue.x;
        const startY = cue.y;
        const dragSteps = 16;
        let dragStep = 1;
        cue.pocketed = false;
        room.statusMessage = `${botPlayer.name} يسحب الكرة البيضاء للمكان المناسب...`;
        broadcastSnapshot(room);

        room.botAnimTimer = setInterval(() => {
          if (room.status !== 'playing' || room.shotMoving || room.turn !== botPlayer.slot) {
            stopBotTimers(room);
            return;
          }
          const t = Math.min(1, dragStep / dragSteps);
          const ease = 1 - Math.pow(1 - t, 3);
          cue.x = startX + (spot.x - startX) * ease;
          cue.y = startY + (spot.y - startY) * ease;
          broadcastRoom(room, { type: 'pool_cue_pos', x: cue.x, y: cue.y });
          dragStep += 1;
          if (t >= 1) {
            if (room.botAnimTimer) {
              clearInterval(room.botAnimTimer);
              room.botAnimTimer = null;
            }
            cue.x = spot.x;
            cue.y = spot.y;
            room.botTimer = setTimeout(() => startAimStream(spot), 140);
          }
        }, 28);
        return;
      }
    }

    startAimStream();
  }, 360);
}

function startPoolTurnMonitor(room: PoolRoom) {
  if (room.turnTimer) clearInterval(room.turnTimer);
  room.turnTimer = setInterval(() => {
    if (room.status !== 'playing' || room.shotMoving || room.turnStartedAt === null) return;
    if (Date.now() - room.turnStartedAt < POOL_TURN_DURATION_MS) return;

    const activePlayer = room.players.find((p) => p.slot === room.turn);
    if (!activePlayer) return;

    activePlayer.consecutiveTimeouts += 1;
    if (activePlayer.consecutiveTimeouts >= 2) {
      handlePlayerEliminatedOrLeftInMatch(room, activePlayer, 'طُرد لعدم اللعب (انتهى وقته مرتين)');
      if (isFfaFormat(room.roomFormat)) {
        const kickedWs = activePlayer.ws;
        if (kickedWs) {
          const kickedSess = sessions.get(kickedWs);
          if (kickedSess) {
            kickedSess.roomId = null;
            kickedSess.playerId = null;
          }
          sendJson(kickedWs, {
            type: 'kicked_to_menu',
            reason: 'تم إخراجك من المباراة لانتهاء وقتك مرتين',
          });
        }
        activePlayer.connected = false;
        activePlayer.ws = null;
        if (
          !room.isPersistentBotRoom &&
          !room.players.some((p) => !p.isBot && p.connected) &&
          room.spectators.size === 0
        ) {
          stopRoomTimers(room);
          rooms.delete(room.id);
          return;
        }
      }
      broadcastSnapshot(room);
      return;
    }

    let nextSlot: number;
    if (room.roomFormat === '2v2') {
      const otherTeam: 0 | 1 = activePlayer.team === 0 ? 1 : 0;
      nextSlot = advance2v2TeamTurn(room, otherTeam);
    } else if (isFfaFormat(room.roomFormat)) {
      nextSlot = advanceFfaTurn(room, activePlayer.slot);
    } else {
      nextSlot = room.turn === 0 ? 1 : 0;
    }

    room.turn = nextSlot;
    room.remoteAim = null;
    room.turnStartedAt = Date.now();
    const nextName = room.players.find((p) => p.slot === nextSlot)?.name || 'اللاعب';
    room.statusMessage = `انتهى وقت ${activePlayer.name} · دور ${nextName}`;
    broadcastSnapshot(room);
    scheduleBotTurnIfNeeded(room);
  }, 250);
}

function startPoolMatch(room: PoolRoom) {
  stopRoomTimers(room);
  room.balls = createInitialPoolBalls();
  room.pocketedOrder = [];
  room.ballInHand = false;
  room.isBreakShot = true;
  room.shotMoving = false;
  room.winnerSlot = null;
  room.winnerTeam = null;
  room.winReason = null;
  room.remoteAim = null;
  room.activeSpin = { x: 0, y: 0 };
  room.shotSeq = 0;
  room.simTick = 0;
  room.pocketedThisTurn = [];
  room.firstHitBallId = null;
  room.spinApplied = false;
  room.teamCursor = [0, 0];

  const ordered = [...room.players].sort((a, b) => (a.id === room.hostId ? -1 : b.id === room.hostId ? 1 : a.slot - b.slot));
  ordered.forEach((p, idx) => {
    p.slot = idx;
    p.score = 0;
    p.group = null;
    p.consecutiveTimeouts = 0;
    p.resigned = false;
    if (room.roomFormat === '1v1') {
      p.team = idx === 0 ? 0 : 1;
    }
  });
  room.players = ordered;

  if (room.roomFormat === '2v2') {
    room.turn = advance2v2TeamTurn(room, 0);
  } else {
    room.turn = room.players[0]?.slot ?? 0;
  }

  room.status = 'playing';
  room.turnStartedAt = Date.now();
  const starterName = room.players.find((p) => p.slot === room.turn)?.name || 'اللاعب 1';
  room.statusMessage = `دور ${starterName} · ضربة البداية`;
  broadcastSnapshot(room);
  startPoolTurnMonitor(room);
  scheduleBotTurnIfNeeded(room);
}

function runPoolPhysicsLoop(room: PoolRoom) {
  if (room.physicsTimer) clearInterval(room.physicsTimer);
  const FIXED_DT = 1 / 60;
  let tickCount = 0;
  let lastNow = performance.now();
  let accumulator = 0;

  room.physicsTimer = setInterval(() => {
    if (room.status !== 'playing' || !room.shotMoving) {
      if (room.physicsTimer) {
        clearInterval(room.physicsTimer);
        room.physicsTimer = null;
      }
      return;
    }

    const now = performance.now();
    accumulator += Math.min(0.1, Math.max(0, (now - lastNow) / 1000));
    lastNow = now;

    if (accumulator < FIXED_DT) return;

    let moving = true;
    let pocketedThisBatch = false;
    while (accumulator >= FIXED_DT && moving) {
      accumulator -= FIXED_DT;
      const stateTrack = {
        firstHitBallId: room.firstHitBallId,
        spinApplied: room.spinApplied,
      };
      const res = stepPoolPhysics(
        room.balls,
        FIXED_DT,
        room.activeSpin,
        stateTrack,
        room.isBreakShot
      );
      room.firstHitBallId = stateTrack.firstHitBallId;
      room.spinApplied = stateTrack.spinApplied;

      if (res.pocketedIds.length > 0) {
        pocketedThisBatch = true;
        room.pocketedThisTurn.push(...res.pocketedIds);
        for (const pid of res.pocketedIds) {
          if (pid !== 0 && !room.pocketedOrder.includes(pid)) {
            room.pocketedOrder.push(pid);
          }
        }
      }
      moving = res.moving;
      room.simTick += 1;
      tickCount += 1;
      if (room.simTick >= 900) {
        for (const b of room.balls) {
          b.vx = 0;
          b.vy = 0;
        }
        moving = false;
      }
    }

    if (!moving) {
      if (room.physicsTimer) {
        clearInterval(room.physicsTimer);
        room.physicsTimer = null;
      }
      room.shotMoving = false;

      if (isFfaFormat(room.roomFormat)) {
        const activeSlots = room.players
          .filter((p) => !p.resigned)
          .sort((a, b) => a.slot - b.slot)
          .map((p) => p.slot);
        const scoresMap = new Map<number, number>();
        for (const p of room.players) scoresMap.set(p.slot, p.score);

        const ffaRes = evaluateFfaPoolTurn(
          room.balls,
          room.turn,
          activeSlots,
          scoresMap,
          room.pocketedThisTurn,
          room.firstHitBallId,
          room.isBreakShot
        );

        const shooter = room.players.find((p) => p.slot === room.turn);
        if (shooter && ffaRes.pointsAwarded > 0) {
          shooter.score += ffaRes.pointsAwarded;
        }

        const cueBall = room.balls.find((b) => b.id === 0);
        if (cueBall && cueBall.pocketed && ffaRes.winnerSlot === null) {
          const spot = findNearestValidCueSpot(room.balls);
          cueBall.x = spot.x;
          cueBall.y = spot.y;
          cueBall.vx = 0;
          cueBall.vy = 0;
          cueBall.pocketed = false;
        }

        room.isBreakShot = false;

        if (ffaRes.winnerSlot !== null) {
          room.status = 'finished';
          room.turnStartedAt = null;
          stopRoomTimers(room);
          room.winnerSlot = ffaRes.winnerSlot;
          room.winnerTeam = null;
          const winnerName =
            room.players.find((p) => p.slot === ffaRes.winnerSlot)?.name || 'الفائز';
          room.winReason = `${ffaRes.winReason || 'نهاية المباراة'} — فاز ${winnerName}`;
          room.statusMessage = room.winReason;
          broadcastSnapshot(room);
          return;
        }

        room.turn = ffaRes.nextTurn;
        room.ballInHand = ffaRes.ballInHand;
        room.turnStartedAt = Date.now();
        const nextName =
          room.players.find((p) => p.slot === ffaRes.nextTurn)?.name || 'اللاعب';

        if (ffaRes.foulMessage) {
          room.statusMessage = `${ffaRes.foulMessage} · الكرة بيد ${nextName}`;
        } else if (ffaRes.pointsAwarded > 0) {
          room.statusMessage = `+${ffaRes.pointsAwarded} نقطة لـ ${shooter?.name || 'اللاعب'}! دور ${nextName}`;
        } else {
          room.statusMessage = `دور ${nextName}`;
        }
        broadcastSnapshot(room);
        scheduleBotTurnIfNeeded(room);
        return;
      }

      const shooter = room.players.find((p) => p.slot === room.turn);
      const shooterTeam: 0 | 1 = room.roomFormat === '2v2' ? (shooter?.team ?? 0) : room.turn === 0 ? 0 : 1;
      const team0Rep = room.players.find((p) => p.team === 0);
      const team1Rep = room.players.find((p) => p.team === 1);

      const result = evaluatePoolTurn(
        room.balls,
        shooterTeam,
        team0Rep?.group ?? null,
        team1Rep?.group ?? null,
        room.pocketedThisTurn,
        room.firstHitBallId,
        room.isBreakShot
      );

      // Respawn cue ball if scratched
      const cueBall = room.balls.find((b) => b.id === 0);
      if (cueBall && cueBall.pocketed && result.winnerSlot === null) {
        const spot = findNearestValidCueSpot(room.balls);
        cueBall.x = spot.x;
        cueBall.y = spot.y;
        cueBall.vx = 0;
        cueBall.vy = 0;
        cueBall.pocketed = false;
      }

      for (const p of room.players) {
        p.group = p.team === 0 ? result.p1Group : result.p2Group;
      }
      room.isBreakShot = false;

      if (result.winnerSlot !== null) {
        room.status = 'finished';
        room.turnStartedAt = null;
        stopRoomTimers(room);
        if (room.roomFormat === '2v2') {
          const winTeam = result.winnerSlot;
          room.winnerTeam = winTeam;
          const rep = room.players.find((p) => p.team === winTeam && !p.resigned) || room.players.find((p) => p.team === winTeam);
          room.winnerSlot = rep?.slot ?? winTeam;
          const teamLabel = winTeam === 0 ? 'الفريق الأزرق (1)' : 'الفريق الأحمر (2)';
          room.winReason = `${result.winReason || 'نهاية المباراة'} — فاز ${teamLabel}`;
        } else {
          room.winnerSlot = result.winnerSlot;
          room.winnerTeam = result.winnerSlot === 0 ? 0 : 1;
          const winnerName =
            room.players.find((p) => p.slot === result.winnerSlot)?.name || 'الفائز';
          room.winReason = `${result.winReason || 'نهاية المباراة'} — فاز ${winnerName}`;
        }
        room.statusMessage = room.winReason;
        broadcastSnapshot(room);
        return;
      }

      let nextSlot: number;
      if (room.roomFormat === '2v2') {
        if (result.nextTurn === shooterTeam && shooter && !shooter.resigned) {
          nextSlot = shooter.slot;
        } else {
          nextSlot = advance2v2TeamTurn(room, result.nextTurn);
        }
      } else {
        nextSlot = result.nextTurn;
      }

      room.turn = nextSlot;
      room.ballInHand = result.ballInHand;
      room.turnStartedAt = Date.now();
      const nextName =
        room.players.find((p) => p.slot === nextSlot)?.name || 'اللاعب';

      if (result.foulMessage) {
        room.statusMessage = `${result.foulMessage} · الكرة بيد ${nextName}`;
      } else {
        const colored = result.pocketedThisTurn.filter((id) => id !== 0);
        if (colored.length > 0) {
          room.statusMessage = `تم إدخال الكرة ${colored[colored.length - 1]} في الجيب! دور ${nextName}`;
        } else {
          room.statusMessage = `دور ${nextName}`;
        }
      }
      broadcastSnapshot(room);
      scheduleBotTurnIfNeeded(room);
      return;
    }

    // Stream pocket updates immediately and low-rate drift safety checks (client runs deterministic 60fps physics)
    if (tickCount % 6 === 0 || pocketedThisBatch) {
      broadcastRoom(room, {
        type: 'pool_balls',
        shotSeq: room.shotSeq,
        simTick: room.simTick,
        balls: room.balls,
        pocketedOrder: room.pocketedOrder,
      });
    }
  }, 10);
}

function createPoolRoomObject(
  hostId: string,
  hostName: string,
  cueId: string,
  customId?: string,
  roomFormat: OnlineRoomFormat = '1v1'
): PoolRoom {
  const id = customId || makeRoomId();
  const maxPlayers = getMaxPlayersForFormat(roomFormat);
  return {
    gameType: 'pool',
    id,
    hostId,
    roomFormat,
    maxPlayers,
    teamCursor: [0, 0],
    status: 'lobby',
    balls: createInitialPoolBalls(),
    pocketedOrder: [],
    turn: 0,
    ballInHand: false,
    isBreakShot: true,
    shotMoving: false,
    statusMessage: `دور ${hostName} · ضربة البداية`,
    players: [
      {
        id: hostId,
        name: hostName,
        slot: 0,
        team: 0,
        score: 0,
        group: null,
        cueId: sanitizeCueId(cueId),
        aimHidden: false,
        consecutiveTimeouts: 0,
        connected: false,
        resigned: false,
        ws: null,
      },
    ],
    spectators: new Map(),
    winnerSlot: null,
    winnerTeam: null,
    winReason: null,
    remoteAim: null,
    activeSpin: { x: 0, y: 0 },
    shotSeq: 0,
    simTick: 0,
    pocketedThisTurn: [],
    firstHitBallId: null,
    spinApplied: false,
    physicsTimer: null,
    turnStartedAt: null,
    turnTimer: null,
    botTimer: null,
    botAnimTimer: null,
    lastEmote: null,
    emoteSeq: 0,
    createdAt: Date.now(),
  };
}

function handleSocketLeave(ws: WebSocket, permanent: boolean) {
  const sess = sessions.get(ws);
  if (!sess || !sess.roomId || !sess.playerId) return;

  const room = rooms.get(sess.roomId);
  if (!room) {
    sess.roomId = null;
    sess.playerId = null;
    return;
  }

  if (sess.isSpectator) {
    room.spectators.delete(sess.playerId);
    broadcastSnapshot(room);
  } else {
    const player = room.players.find((p) => p.id === sess.playerId);
    if (player && player.ws === ws) {
      player.connected = false;
      player.ws = null;
      if (permanent && room.isPersistentBotRoom) {
        resetPersistentBotRoom(room);
      } else if (permanent && room.status === 'lobby') {
        room.players = room.players.filter((p) => p.id !== player.id);
        const anyHumanLeft = room.players.some((p) => !p.isBot);
        if (room.players.length === 0 || !anyHumanLeft) {
          stopRoomTimers(room);
          rooms.delete(room.id);
          sess.roomId = null;
          sess.playerId = null;
          return;
        }
        const firstHuman = room.players.find((p) => !p.isBot) || room.players[0];
        room.hostId = firstHuman.id;
      } else if (permanent && room.status === 'playing' && !player.resigned) {
        handlePlayerEliminatedOrLeftInMatch(room, player, 'انسحب');
      } else if (permanent && room.hostId === player.id) {
        const nextHost =
          room.players.find((p) => p.id !== player.id && !p.isBot && !p.resigned) ||
          room.players.find((p) => p.id !== player.id && !p.isBot) ||
          room.players[0];
        if (nextHost) room.hostId = nextHost.id;
      }
      if (
        permanent &&
        !room.isPersistentBotRoom &&
        !room.players.some((p) => !p.isBot && p.connected) &&
        room.spectators.size === 0
      ) {
        stopRoomTimers(room);
        rooms.delete(room.id);
        sess.roomId = null;
        sess.playerId = null;
        return;
      }
      broadcastSnapshot(room);
    }
  }

  if (permanent) {
    sess.roomId = null;
    sess.playerId = null;
  }
}

async function startServer() {
  const app = express();
  app.use(express.json());

  app.get('/api/health', (_req, res) => {
    res.json({ ok: true, activeRooms: rooms.size });
  });

  // Compatible with nawaf-games/src/inline-games.js
  app.post('/api/internal/inline-room', (req, res) => {
    if (process.env.BOT_TOKEN && req.headers['x-bot-token'] !== process.env.BOT_TOKEN) {
      res.status(403).json({ ok: false, error: 'Forbidden' });
      return;
    }
    const hostId = req.body?.userId ? `tg_${req.body.userId}` : `bot_${makeRoomId()}`;
    const hostName = sanitizeName(req.body?.name, 'مؤسس الغرفة');

    const room = createPoolRoomObject(hostId, hostName, sanitizeCueId(req.body?.cueId));
    rooms.set(room.id, room);
    res.json({ ok: true, gameType: 'pool', roomId: room.id });
  });

  app.get('/api/pool/room/:id', (req, res) => {
    const code = String(req.params.id || '').trim().toUpperCase();
    const room = rooms.get(code);
    if (!room) {
      res.status(404).json({ ok: false, error: 'غرفة البلياردو غير موجودة أو انتهت' });
      return;
    }
    res.json({ ok: true, gameType: 'pool', room: serializePoolRoom(room) });
  });

  // Export ONLY Billiards (Pool) project files + table image
  app.get('/api/export/project.zip', async (_req, res) => {
    try {
      const zip = new JSZip();
      const skipDirs = new Set(['node_modules', 'dist', '.git', '.aistudio', 'public']);
      const skipFiles = new Set(['.DS_Store', 'bun.lock', '.env', '.env.local']);

      const walk = (dir: string, relBase: string) => {
        const entries = fs.readdirSync(dir, { withFileTypes: true });
        for (const entry of entries) {
          if (skipDirs.has(entry.name) || skipFiles.has(entry.name)) continue;
          const full = path.join(dir, entry.name);
          const rel = relBase ? `${relBase}/${entry.name}` : entry.name;
          if (entry.isDirectory()) {
            walk(full, rel);
          } else if (entry.isFile()) {
            zip.file(rel, fs.readFileSync(full));
          }
        }
      };

      walk(__dirname, '');
      const buf = await zip.generateAsync({ type: 'nodebuffer', compression: 'DEFLATE' });
      res.setHeader('Content-Type', 'application/zip');
      res.setHeader('Content-Disposition', 'attachment; filename="nawaf-games-pool.zip"');
      res.send(buf);
    } catch (err) {
      console.error('Failed to build pool project zip:', err);
      res.status(500).json({ ok: false, error: 'تعذر تجهيز ملفات البلياردو المضغوطة' });
    }
  });

  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.join(__dirname, 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  const server = http.createServer(app);

  // Accept /ws/pool and /ws
  const wss = new WebSocketServer({ noServer: true });
  server.on('upgrade', (req, socket, head) => {
    const pathname = new URL(req.url || '/', 'http://localhost').pathname;
    if (pathname === '/ws/pool' || pathname === '/ws') {
      if ('setNoDelay' in socket && typeof (socket as { setNoDelay?: (v: boolean) => void }).setNoDelay === 'function') {
        (socket as { setNoDelay: (v: boolean) => void }).setNoDelay(true);
      }
      wss.handleUpgrade(req, socket, head, (ws) => {
        wss.emit('connection', ws, req);
      });
      return;
    }
    socket.destroy();
  });

  // WebSocket heartbeat to keep mobile Telegram connections alive
  const heartbeat = setInterval(() => {
    for (const ws of wss.clients) {
      const sess = sessions.get(ws);
      if (!sess) continue;
      if (!sess.isAlive) {
        ws.terminate();
        continue;
      }
      sess.isAlive = false;
      ws.ping();
    }
  }, 25000);

  wss.on('close', () => {
    clearInterval(heartbeat);
  });

  wss.on('connection', (ws) => {
    sessions.set(ws, { roomId: null, playerId: null, isSpectator: false, isAlive: true });

    ws.on('pong', () => {
      const sess = sessions.get(ws);
      if (sess) sess.isAlive = true;
    });

    ws.on('message', (raw) => {
      const sess = sessions.get(ws);
      if (!sess) return;
      sess.isAlive = true;

      let msg: Record<string, unknown>;
      try {
        msg = JSON.parse(String(raw));
      } catch {
        return;
      }

      const type = String(msg.type || '');

      if (type === 'ping') {
        sendJson(ws, { type: 'pong', serverNow: Date.now() });
        return;
      }

      if (type === 'create_room') {
        handleSocketLeave(ws, true);
        const playerId = String(msg.playerId || `web_${makeRoomId()}`);
        const playerName = sanitizeName(msg.playerName, 'مؤسس الغرفة');
        const roomFormat = sanitizeRoomFormat(msg.roomFormat);

        const room = createPoolRoomObject(
          playerId,
          playerName,
          sanitizeCueId(msg.cueId),
          undefined,
          roomFormat
        );
        room.players[0].connected = true;
        room.players[0].ws = ws;
        rooms.set(room.id, room);

        sess.roomId = room.id;
        sess.playerId = playerId;
        sess.isSpectator = false;
        sendJson(ws, {
          type: 'joined',
          gameType: 'pool',
          playerId,
          isSpectator: false,
          room: serializePoolRoom(room),
        });
        return;
      }

      if (type === 'join_room') {
        handleSocketLeave(ws, true);
        const code = String(msg.roomId || '').trim().toUpperCase();
        const room = rooms.get(code);
        if (!room) {
          sendJson(ws, { type: 'error', error: 'رمز الغرفة غير صحيح أو انتهت صلاحيته' });
          return;
        }

        const playerId = String(msg.playerId || `web_${makeRoomId()}`);
        const playerName = sanitizeName(msg.playerName, 'ضيف');

        const existing = room.players.find((p) => p.id === playerId);
        if (existing) {
          if (msg.playerName) existing.name = sanitizeName(msg.playerName, existing.name);
          if (msg.cueId) existing.cueId = sanitizeCueId(msg.cueId);
          existing.connected = true;
          existing.ws = ws;
          sess.roomId = room.id;
          sess.playerId = playerId;
          sess.isSpectator = false;
          sendJson(ws, {
            type: 'joined',
            gameType: 'pool',
            playerId,
            isSpectator: false,
            room: serializePoolRoom(room),
          });
          broadcastSnapshot(room);
          return;
        }

        // For the persistent Bot test room (POOL88), reset if previous human finished or left
        if (room.isPersistentBotRoom) {
          const activeHuman = room.players.find((p) => !p.isBot);
          if (room.status === 'finished' || (activeHuman && !activeHuman.connected)) {
            resetPersistentBotRoom(room);
          }
          if (room.players.length === 1 && room.players[0].isBot && room.status === 'lobby') {
            const bot = room.players[0];
            bot.slot = 1;
            bot.team = 1;
            const humanPlayer: PoolRoomPlayer = {
              id: playerId,
              name: playerName,
              slot: 0,
              team: 0,
              score: 0,
              group: null,
              cueId: sanitizeCueId(msg.cueId),
              aimHidden: Boolean(msg.aimHidden),
              consecutiveTimeouts: 0,
              connected: true,
              resigned: false,
              ws,
            };
            room.hostId = playerId;
            room.players = [humanPlayer, bot];
            room.statusMessage = 'البوت جاهز في الغرفة — اضغط ابدأ المباراة';
            sess.roomId = room.id;
            sess.playerId = playerId;
            sess.isSpectator = false;
            sendJson(ws, {
              type: 'joined',
              gameType: 'pool',
              playerId,
              isSpectator: false,
              room: serializePoolRoom(room),
            });
            broadcastSnapshot(room);
            return;
          }
        }

        if (room.players.length < room.maxPlayers && room.status === 'lobby') {
          const newSlot = getNextUnusedSlot(room);
          const assignedTeam: 0 | 1 =
            room.roomFormat === '2v2' ? pickBalancedTeam(room) : newSlot === 0 ? 0 : 1;
          room.players.push({
            id: playerId,
            name: playerName,
            slot: newSlot,
            team: assignedTeam,
            score: 0,
            group: null,
            cueId: sanitizeCueId(msg.cueId),
            aimHidden: Boolean(msg.aimHidden),
            consecutiveTimeouts: 0,
            connected: true,
            resigned: false,
            ws,
          });
          sess.roomId = room.id;
          sess.playerId = playerId;
          sess.isSpectator = false;
          sendJson(ws, {
            type: 'joined',
            gameType: 'pool',
            playerId,
            isSpectator: false,
            room: serializePoolRoom(room),
          });
          broadcastSnapshot(room);
          return;
        }

        room.spectators.set(playerId, { id: playerId, name: playerName, ws });
        sess.roomId = room.id;
        sess.playerId = playerId;
        sess.isSpectator = true;
        sendJson(ws, {
          type: 'joined',
          gameType: 'pool',
          playerId,
          isSpectator: true,
          room: serializePoolRoom(room),
        });
        broadcastSnapshot(room);
        return;
      }

      if (!sess.roomId) return;
      const room = rooms.get(sess.roomId);
      if (!room) return;

      if (type === 'leave_room') {
        handleSocketLeave(ws, true);
        return;
      }

      if (type === 'update_name' && !sess.isSpectator) {
        const player = room.players.find((p) => p.id === sess.playerId);
        if (!player) return;
        const nextName = sanitizeName(msg.playerName, player.name);
        if (nextName !== player.name) {
          player.name = nextName;
          broadcastSnapshot(room);
        }
        return;
      }

      if (type === 'switch_team' && !sess.isSpectator) {
        if (room.roomFormat !== '2v2' || room.status !== 'lobby') return;
        const player = room.players.find((p) => p.id === sess.playerId);
        if (!player) return;
        const targetTeam: 0 | 1 = player.team === 0 ? 1 : 0;
        if (room.players.filter((p) => p.team === targetTeam).length >= 2) {
          sendJson(ws, { type: 'error', error: 'هذا الفريق ممتلئ بالفعل' });
          return;
        }
        player.team = targetTeam;
        broadcastSnapshot(room);
        return;
      }

      if (type === 'add_bot' && !sess.isSpectator) {
        if (room.hostId !== sess.playerId) return;
        if (room.status !== 'lobby' || room.players.length >= room.maxPlayers) return;
        const botDiff = sanitizeBotDifficulty(msg.difficulty);
        const botSlot = getNextUnusedSlot(room);
        const botTeam: 0 | 1 =
          room.roomFormat === '2v2' ? pickBalancedTeam(room) : botSlot === 0 ? 0 : 1;
        room.players.push(createOnlineBotPlayer(botSlot, botDiff, botTeam));
        broadcastSnapshot(room);
        return;
      }

      if (type === 'start_game' && !sess.isSpectator) {
        if (room.hostId !== sess.playerId) return;
        if (room.roomFormat === '2v2') {
          const hasT0 = room.players.some((p) => p.team === 0);
          const hasT1 = room.players.some((p) => p.team === 1);
          if (!hasT0 || !hasT1 || room.players.length < 2) {
            sendJson(ws, { type: 'error', error: 'يجب وجود لاعب واحد على الأقل في كل فريق' });
            return;
          }
        } else if (room.players.length < 2) {
          sendJson(ws, { type: 'error', error: 'انتظر دخول الخصم أولًا قبل بدء المباراة' });
          return;
        }
        const hostPlayer = room.players.find((p) => p.id === sess.playerId);
        if (hostPlayer && msg.cueId) {
          hostPlayer.cueId = sanitizeCueId(msg.cueId);
        }
        startPoolMatch(room);
        return;
      }

      if (type === 'rematch' && !sess.isSpectator) {
        if (room.status !== 'finished') return;
        if (isFfaFormat(room.roomFormat)) {
          room.players = room.players.filter((p) => p.isBot || !p.resigned || p.connected);
        }
        if (room.players.length < 2) {
          sendJson(ws, { type: 'error', error: 'لا يوجد عدد كافٍ من اللاعبين لإعادة المباراة' });
          return;
        }
        const caller = room.players.find((p) => p.id === sess.playerId);
        if (caller && msg.cueId) {
          caller.cueId = sanitizeCueId(msg.cueId);
        }
        startPoolMatch(room);
        return;
      }

      if (type === 'select_cue' && !sess.isSpectator) {
        const player = room.players.find((p) => p.id === sess.playerId);
        if (!player) return;
        const nextCue = sanitizeCueId(msg.cueId);
        if (player.cueId !== nextCue) {
          player.cueId = nextCue;
          broadcastSnapshot(room);
        }
        return;
      }

      if (type === 'toggle_aim_hidden' && !sess.isSpectator) {
        const player = room.players.find((p) => p.id === sess.playerId);
        if (!player) return;
        const nextHidden = Boolean(msg.aimHidden);
        if (player.aimHidden !== nextHidden) {
          player.aimHidden = nextHidden;
          broadcastSnapshot(room);
        }
        return;
      }

      if (type === 'emote' && !sess.isSpectator) {
        const text = String(msg.text ?? '').trim().slice(0, 32);
        if (!text || !sess.playerId) return;
        room.emoteSeq += 1;
        room.lastEmote = { playerId: sess.playerId, text, seq: room.emoteSeq };
        broadcastSnapshot(room);
        return;
      }

      if (type === 'resign' && !sess.isSpectator) {
        if (room.status !== 'playing') return;
        const player = room.players.find((p) => p.id === sess.playerId);
        if (!player || player.resigned) return;
        handlePlayerEliminatedOrLeftInMatch(room, player, 'انسحب');
        if (isFfaFormat(room.roomFormat)) {
          player.connected = false;
          player.ws = null;
          sess.roomId = null;
          sess.playerId = null;
          sendJson(ws, { type: 'kicked_to_menu', reason: '' });
          if (
            !room.isPersistentBotRoom &&
            !room.players.some((p) => !p.isBot && p.connected) &&
            room.spectators.size === 0
          ) {
            stopRoomTimers(room);
            rooms.delete(room.id);
            return;
          }
        }
        broadcastSnapshot(room);
        return;
      }

      if (type === 'aim_update' && !sess.isSpectator) {
        if (room.status !== 'playing' || room.shotMoving) return;
        const player = room.players.find((p) => p.id === sess.playerId);
        if (!player || player.slot !== room.turn) return;
        const angle = Number(msg.angle);
        const powerNorm = Math.max(0, Math.min(1, Number(msg.powerNorm) || 0));
        const rawSpin = (msg.spin ?? {}) as { x?: unknown; y?: unknown };
        const sx = Math.max(-1, Math.min(1, Number(rawSpin.x) || 0));
        const sy = Math.max(-1, Math.min(1, Number(rawSpin.y) || 0));
        if (!Number.isFinite(angle)) return;
        room.remoteAim = { angle, powerNorm, spin: { x: sx, y: sy } };
        broadcastRoom(
          room,
          { type: 'pool_aim', remoteAim: room.remoteAim },
          sess.playerId || undefined
        );
        return;
      }

      if (type === 'place_cue_ball' && !sess.isSpectator) {
        if (room.status !== 'playing' || room.shotMoving || !room.ballInHand) return;
        const player = room.players.find((p) => p.id === sess.playerId);
        if (!player || player.slot !== room.turn) return;
        const x = Number(msg.x);
        const y = Number(msg.y);
        if (!Number.isFinite(x) || !Number.isFinite(y)) return;
        if (!isCueBallPositionValid(x, y, room.balls, room.isBreakShot)) return;
        const cue = room.balls.find((b) => b.id === 0);
        if (cue) {
          cue.x = x;
          cue.y = y;
          cue.pocketed = false;
          broadcastRoom(
            room,
            { type: 'pool_cue_pos', x: cue.x, y: cue.y },
            sess.playerId || undefined
          );
        }
        return;
      }

      if (type === 'shoot' && !sess.isSpectator) {
        if (room.status !== 'playing' || room.shotMoving) return;
        const player = room.players.find((p) => p.id === sess.playerId);
        if (!player || player.slot !== room.turn) return;
        const angle = Number(msg.angle);
        const powerNorm = Math.max(0.06, Math.min(1, Number(msg.powerNorm) || 0));
        const rawSpin = (msg.spin ?? {}) as { x?: unknown; y?: unknown };
        const cuePos =
          msg.cuePos && typeof msg.cuePos === 'object'
            ? (msg.cuePos as { x: number; y: number })
            : undefined;
        executePoolRoomShot(
          room,
          player,
          angle,
          powerNorm,
          { x: Number(rawSpin.x) || 0, y: Number(rawSpin.y) || 0 },
          cuePos
        );
      }
    });

    ws.on('close', () => {
      handleSocketLeave(ws, false);
    });
  });

  // Pre-create a persistent private Online Bot room so the user can test Online responsiveness immediately
  if (!rooms.has('POOL88')) {
    rooms.set('POOL88', createPersistentBotRoom('POOL88', 'متوسط'));
  }

  // Periodic cleanup for inactive rooms older than 2 hours
  setInterval(() => {
    const cutoff = Date.now() - 2 * 60 * 60 * 1000;
    for (const [id, room] of rooms.entries()) {
      if (room.isPersistentBotRoom) continue;
      const anyConnected =
        room.players.some((p) => !p.isBot && p.connected) || room.spectators.size > 0;
      if (!anyConnected && room.createdAt < cutoff) {
        stopRoomTimers(room);
        rooms.delete(id);
      }
    }
  }, 5 * 60 * 1000);

  const port = Number(process.env.PORT) || 3000;
  server.listen(port, '0.0.0.0', () => {
    console.log(`Nawaf Games (Pool) server running at http://0.0.0.0:${port}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
