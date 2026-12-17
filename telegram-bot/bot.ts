import {
  ADVANCED_DIRS,
  CLASSIC_DIRS,
  DIR_ARABIC,
  Direction,
  GameVariant,
  PitchVisualState,
  PlayerRole,
  TeamId,
  VictoryChampion,
} from '../src/types/telegramBot.ts';

const SHOOTER_TIMEOUT_MS = 20_000;
const KEEPER_TIMEOUT_MS = 35_000;
const SUSPENSE_WAIT_MS = 3_000;

export interface TgUser {
  id: number;
  first_name?: string;
  last_name?: string;
  username?: string;
  is_bot?: boolean;
}

export interface TgMessage {
  message_id: number;
  chat: { id: number; type: string };
  from?: TgUser;
  text?: string;
}

export interface TgCallbackQuery {
  id: string;
  from: TgUser;
  message?: TgMessage;
  data?: string;
}

interface BotPlayer {
  userId: number;
  lobbyIndex: number;
  name: string;
  team: TeamId | null;
  role: PlayerRole | null;
  jerseyNumber: number;
}

interface KickRecord {
  round: number;
  kickingTeam: TeamId;
  isGoal: boolean;
}

type MatchPhase =
  | 'LOBBY'
  | 'DISTRIBUTE_CHOICE'
  | 'MANUAL_ASSIGN'
  | 'READY_TO_START'
  | 'SHOOTOUT_PICK'
  | 'SUSPENSE_WAIT'
  | 'ROUND_RESULT'
  | 'MATCH_OVER';

interface GroupMatchState {
  chatId: number;
  phase: MatchPhase;
  variant: GameVariant;
  adminUserId: number;
  adminName: string;
  players: BotPlayer[];
  totalRounds: 3 | 5;
  roundNumber: number;
  kickingTeam: TeamId;
  redShooterIdx: number;
  blueShooterIdx: number;
  redKeeperIdx: number;
  blueKeeperIdx: number;
  pendingShotDir: Direction | null;
  pendingDiveDir: Direction | null;
  activeCardMsgId: number | null;
  activeCardIsMedia: boolean;
  kicks: KickRecord[];
  fazaaLeft: { red: number; blue: number };
  fazaaByKeeper: Map<number, number>;
  fazaaUsedThisKick: boolean;
  turnTimer: ReturnType<typeof setTimeout> | null;
  suspenseTimer: ReturnType<typeof setTimeout> | null;
}

function allocateTeamFazaaMap(keepers: BotPlayer[]): Map<number, number> {
  const result = new Map<number, number>();
  for (const k of keepers) {
    result.set(k.userId, 0);
  }
  if (keepers.length === 1) {
    result.set(keepers[0].userId, 2);
  } else if (keepers.length === 2) {
    result.set(keepers[0].userId, 1);
    result.set(keepers[1].userId, 1);
  } else if (keepers.length >= 3) {
    const picked = shuffleArray(keepers).slice(0, 2);
    result.set(picked[0].userId, 1);
    result.set(picked[1].userId, 1);
  }
  return result;
}

interface NawafDeps {
  loaded: boolean;
  pool: { query: (sql: string, params?: unknown[]) => Promise<{ rows: any[]; rowCount?: number }> } | null;
  getRankLevel: ((userId: number, chatId?: number | null) => Promise<number>) | null;
  ownerId: number | null;
  addPoints: ((user: TgUser, amount: number) => Promise<unknown>) | null;
  lockBigGame: ((chatId: number, key: string, name: string) => boolean) | null;
  unlockBigGame: ((chatId: number, key: string) => boolean) | null;
  getBigGame: ((chatId: number) => { key: string; name: string } | null) | null;
}

const matches = new Map<number, GroupMatchState>();

interface ImageRendererMod {
  IMAGE_WIDTH: number;
  IMAGE_HEIGHT: number;
  renderPitchPngBuffer: (visual: PitchVisualState, options?: { useCache?: boolean }) => Buffer;
}

interface VideoRendererMod {
  VIDEO_WIDTH: number;
  VIDEO_HEIGHT: number;
  VICTORY_VIDEO_DURATION_SEC: number;
  renderVictoryMp4Buffer: (
    visual: PitchVisualState,
    options?: { useCache?: boolean }
  ) => Promise<Buffer>;
}

let cachedImageRenderer: ImageRendererMod | null | undefined;
async function loadImageRenderer(): Promise<ImageRendererMod | null> {
  if (cachedImageRenderer !== undefined) return cachedImageRenderer;
  const mod = await tryImportFirst([
    '../src/server/imageGenerator.ts',
    './imageGenerator.ts',
    '../../server/imageGenerator.ts',
    '../../../server/imageGenerator.ts',
  ]);
  if (mod && typeof mod.renderPitchPngBuffer === 'function') {
    cachedImageRenderer = mod as ImageRendererMod;
  } else {
    cachedImageRenderer = null;
  }
  return cachedImageRenderer;
}

let cachedVideoRenderer: VideoRendererMod | null | undefined;
async function loadVideoRenderer(): Promise<VideoRendererMod | null> {
  if (cachedVideoRenderer !== undefined) return cachedVideoRenderer;
  const mod = await tryImportFirst([
    '../src/server/videoGenerator.ts',
    './videoGenerator.ts',
    '../../server/videoGenerator.ts',
    '../../../server/videoGenerator.ts',
  ]);
  if (mod && typeof mod.renderVictoryMp4Buffer === 'function') {
    cachedVideoRenderer = mod as VideoRendererMod;
  } else {
    cachedVideoRenderer = null;
  }
  return cachedVideoRenderer;
}

const nawafDeps: NawafDeps = {
  loaded: false,
  pool: null,
  getRankLevel: null,
  ownerId: null,
  addPoints: null,
  lockBigGame: null,
  unlockBigGame: null,
  getBigGame: null,
};

async function tryImportFirst(relPaths: string[]): Promise<any | null> {
  for (const relPath of relPaths) {
    try {
      const url = new URL(relPath, import.meta.url).href;
      return await import(/* @vite-ignore */ url);
    } catch {
      // Try next candidate path
    }
  }
  return null;
}

async function ensureNawafDeps(): Promise<NawafDeps> {
  if (nawafDeps.loaded) return nawafDeps;
  nawafDeps.loaded = true;

  const [dbMod, ranksMod, pointsMod, lockMod] = await Promise.all([
    tryImportFirst(['../src/db.js', '../../db.js', '../../../db.js']),
    tryImportFirst(['../src/ranks.js', '../../ranks.js', '../../../ranks.js']),
    tryImportFirst(['../src/points.js', '../../points.js', '../../../points.js']),
    tryImportFirst([
      '../src/games/big-game-lock.js',
      '../big-game-lock.js',
      '../../big-game-lock.js',
    ]),
  ]);

  if (dbMod?.pool) nawafDeps.pool = dbMod.pool;
  if (typeof ranksMod?.getRankLevel === 'function') nawafDeps.getRankLevel = ranksMod.getRankLevel;
  if (typeof ranksMod?.OWNER_ID === 'number') nawafDeps.ownerId = ranksMod.OWNER_ID;
  if (typeof pointsMod?.addPoints === 'function') nawafDeps.addPoints = pointsMod.addPoints;
  if (typeof lockMod?.lockBigGame === 'function') nawafDeps.lockBigGame = lockMod.lockBigGame;
  if (typeof lockMod?.unlockBigGame === 'function') nawafDeps.unlockBigGame = lockMod.unlockBigGame;
  if (typeof lockMod?.getBigGame === 'function') nawafDeps.getBigGame = lockMod.getBigGame;

  return nawafDeps;
}



function getApiBase(): string {
  const token = process.env.BOT_TOKEN?.trim();
  if (!token) {
    throw new Error('BOT_TOKEN is not configured');
  }
  return `https://api.telegram.org/bot${token}`;
}

function escMd(text: string): string {
  return String(text || '').replace(/([_*`\[])/g, '\\$1');
}

function getDisplayName(user?: TgUser): string {
  if (!user) return 'لاعب';
  const full = [user.first_name, user.last_name].filter(Boolean).join(' ').trim();
  return full || user.username || `لاعب_${user.id}`;
}

function shuffleArray<T>(arr: T[]): T[] {
  const copy = [...arr];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

async function tgCall<T = unknown>(
  method: string,
  payload: Record<string, unknown>
): Promise<T | null> {
  for (let attempt = 0; attempt < 3; attempt++) {
    try {
      const res = await fetch(`${getApiBase()}/${method}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      const data = (await res.json()) as {
        ok: boolean;
        result?: T;
        error_code?: number;
        description?: string;
        parameters?: { retry_after?: number };
      };
      if (data.ok) {
        return data.result ?? null;
      }
      if (data.error_code === 429 && data.parameters?.retry_after) {
        const waitMs = (data.parameters.retry_after + 1) * 1000;
        await new Promise((r) => setTimeout(r, waitMs));
        continue;
      }
      console.error(`[PENALTY] Telegram API error (${method}):`, data.description);
      return null;
    } catch (err) {
      console.error(`[PENALTY] Telegram network error (${method}):`, err);
      return null;
    }
  }
  return null;
}

async function tgSendText(
  chatId: number,
  text: string,
  replyMarkup?: Record<string, unknown>
): Promise<TgMessage | null> {
  const payload: Record<string, unknown> = {
    chat_id: chatId,
    text,
    parse_mode: 'Markdown',
  };
  if (replyMarkup) {
    payload.reply_markup = replyMarkup;
  }
  return tgCall<TgMessage>('sendMessage', payload);
}

async function tgSendRenderedImage(
  chatId: number,
  visual: PitchVisualState,
  filename: string,
  caption: string,
  replyMarkup?: Record<string, unknown>,
  useCache = true
): Promise<{ message: TgMessage | null }> {
  const renderer = await loadImageRenderer();
  if (!renderer) {
    return { message: null };
  }

  const pngBuffer = renderer.renderPitchPngBuffer(visual, { useCache });
  const blob = new Blob([new Uint8Array(pngBuffer)], { type: 'image/png' });
  const pngFilename = filename.endsWith('.png') ? filename : `${filename}.png`;

  for (let attempt = 0; attempt < 3; attempt++) {
    const form = new FormData();
    form.append('chat_id', String(chatId));
    form.append('photo', blob, pngFilename);
    form.append('caption', caption);
    form.append('parse_mode', 'Markdown');
    if (replyMarkup) {
      form.append('reply_markup', JSON.stringify(replyMarkup));
    }

    const res = await fetch(`${getApiBase()}/sendPhoto`, {
      method: 'POST',
      body: form,
    });
    const data = (await res.json()) as {
      ok: boolean;
      result?: TgMessage;
      error_code?: number;
      description?: string;
      parameters?: { retry_after?: number };
    };

    if (data.ok && data.result) {
      return { message: data.result };
    }

    if (data.error_code === 429 && data.parameters?.retry_after) {
      const waitMs = (data.parameters.retry_after + 1) * 1000;
      await new Promise((r) => setTimeout(r, waitMs));
      continue;
    }

    console.error('[PENALTY] sendPhoto PNG error:', data.description);
    break;
  }

  return { message: null };
}

async function tgSendRenderedVideo(
  chatId: number,
  visual: PitchVisualState,
  filename: string,
  caption: string,
  useCache = false
): Promise<{ message: TgMessage | null }> {
  const renderer = await loadVideoRenderer();
  if (!renderer) {
    return { message: null };
  }

  const mp4Buffer = await renderer.renderVictoryMp4Buffer(visual, { useCache });
  const blob = new Blob([new Uint8Array(mp4Buffer)], { type: 'video/mp4' });
  const mp4Filename = filename.endsWith('.mp4') ? filename : `${filename}.mp4`;

  for (let attempt = 0; attempt < 3; attempt++) {
    const form = new FormData();
    form.append('chat_id', String(chatId));
    form.append('video', blob, mp4Filename);
    form.append('caption', caption);
    form.append('parse_mode', 'Markdown');
    form.append('supports_streaming', 'true');
    form.append('width', String(renderer.VIDEO_WIDTH || 800));
    form.append('height', String(renderer.VIDEO_HEIGHT || 450));
    form.append('duration', String(renderer.VICTORY_VIDEO_DURATION_SEC || 4));

    const res = await fetch(`${getApiBase()}/sendVideo`, {
      method: 'POST',
      body: form,
    });
    const data = (await res.json()) as {
      ok: boolean;
      result?: TgMessage;
      error_code?: number;
      description?: string;
      parameters?: { retry_after?: number };
    };

    if (data.ok && data.result) {
      return { message: data.result };
    }

    if (data.error_code === 429 && data.parameters?.retry_after) {
      const waitMs = (data.parameters.retry_after + 1) * 1000;
      await new Promise((r) => setTimeout(r, waitMs));
      continue;
    }

    console.error('[PENALTY] sendVideo MP4 error:', data.description);
    break;
  }

  return { message: null };
}

async function tgSendPitchCard(
  chatId: number,
  visual: PitchVisualState,
  filename: string,
  caption: string,
  replyMarkup?: Record<string, unknown>
): Promise<{ message: TgMessage | null; isMedia: boolean }> {
  const rendered = await tgSendRenderedImage(
    chatId,
    visual,
    filename,
    caption,
    replyMarkup,
    true
  ).catch(() => ({ message: null }));

  if (rendered.message) {
    return { message: rendered.message, isMedia: true };
  }

  const textMsg = await tgSendText(chatId, caption, replyMarkup);
  return { message: textMsg, isMedia: false };
}

function clearTimers(state: GroupMatchState) {
  if (state.turnTimer) {
    clearTimeout(state.turnTimer);
    state.turnTimer = null;
  }
  if (state.suspenseTimer) {
    clearTimeout(state.suspenseTimer);
    state.suspenseTimer = null;
  }
}

function getTeamRoles(state: GroupMatchState) {
  const redShooters = state.players.filter(
    (p) => p.team === 'red' && (p.role === 'shooter' || p.role === 'both')
  );
  const redKeepers = state.players.filter(
    (p) => p.team === 'red' && (p.role === 'goalkeeper' || p.role === 'both')
  );
  const blueShooters = state.players.filter(
    (p) => p.team === 'blue' && (p.role === 'shooter' || p.role === 'both')
  );
  const blueKeepers = state.players.filter(
    (p) => p.team === 'blue' && (p.role === 'goalkeeper' || p.role === 'both')
  );
  return { redShooters, redKeepers, blueShooters, blueKeepers };
}

function getActivePair(state: GroupMatchState): { shooter: BotPlayer; keeper: BotPlayer } | null {
  const { redShooters, redKeepers, blueShooters, blueKeepers } = getTeamRoles(state);
  if (
    redShooters.length === 0 ||
    redKeepers.length === 0 ||
    blueShooters.length === 0 ||
    blueKeepers.length === 0
  ) {
    return null;
  }
  if (state.kickingTeam === 'red') {
    return {
      shooter: redShooters[state.redShooterIdx % redShooters.length],
      keeper: blueKeepers[state.blueKeeperIdx % blueKeepers.length],
    };
  }
  return {
    shooter: blueShooters[state.blueShooterIdx % blueShooters.length],
    keeper: redKeepers[state.redKeeperIdx % redKeepers.length],
  };
}

function computeMatchWinner(
  nextRedScore: number,
  nextBlueScore: number,
  nextRedCount: number,
  nextBlueCount: number,
  round: number,
  kickingTeam: TeamId,
  totalRounds: 3 | 5
): TeamId | null {
  if (round <= totalRounds) {
    const redRemaining = totalRounds - nextRedCount;
    const blueRemaining = totalRounds - nextBlueCount;
    if (nextRedScore > nextBlueScore + blueRemaining) return 'red';
    if (nextBlueScore > nextRedScore + redRemaining) return 'blue';
    if (
      nextRedCount === totalRounds &&
      nextBlueCount === totalRounds &&
      nextRedScore !== nextBlueScore
    ) {
      return nextRedScore > nextBlueScore ? 'red' : 'blue';
    }
    return null;
  }
  if (kickingTeam === 'blue' && nextRedScore !== nextBlueScore) {
    return nextRedScore > nextBlueScore ? 'red' : 'blue';
  }
  return null;
}

function formatRosterSummary(players: BotPlayer[], heading: string): string {
  const labelFor = (p: BotPlayer) =>
    p.role === 'both' ? `${escMd(p.name)} (حارس ومسدد)` : escMd(p.name);
  const redS = players
    .filter((p) => p.team === 'red' && (p.role === 'shooter' || p.role === 'both'))
    .map(labelFor);
  const redK = players
    .filter((p) => p.team === 'red' && (p.role === 'goalkeeper' || p.role === 'both'))
    .map(labelFor);
  const blueS = players
    .filter((p) => p.team === 'blue' && (p.role === 'shooter' || p.role === 'both'))
    .map(labelFor);
  const blueK = players
    .filter((p) => p.team === 'blue' && (p.role === 'goalkeeper' || p.role === 'both'))
    .map(labelFor);

  return [
    heading,
    '',
    '🔴 الفريق الأحمر:',
    `🎯 المسددين: ${redS.join('، ') || 'لا يوجد'}`,
    `🛡️ الحراس: ${redK.join('، ') || 'لا يوجد'}`,
    '',
    '🔵 الفريق الأزرق:',
    `🎯 المسددين: ${blueS.join('، ') || 'لا يوجد'}`,
    `🛡️ الحراس: ${blueK.join('، ') || 'لا يوجد'}`,
    '',
    'الحكم/الأدمن يكتب *.ابدا* لبدء ركلات الترجيح! 🚀',
  ].join('\n');
}

function getLockedInlineButtonsForVariant(variant: GameVariant) {
  const lock = (text: string) => ({ text, callback_data: 'penalty:locked' });
  if (variant === 'advanced') return { inline_keyboard: [[lock('↖️ يسار فوق'), lock('↗️ يمين فوق')], [lock('↙️ يسار تحت'), lock('🎯 وسط'), lock('↘️ يمين تحت')]] };
  return { inline_keyboard: [[lock('👈 يسار'), lock('🎯 وسط'), lock('👉 يمين')]] };
}

function getInlineButtonsForVariant(variant: GameVariant) {
  if (variant === 'advanced') {
    return {
      inline_keyboard: [
        [
          { text: '↖️ يسار فوق', callback_data: 'penalty:pick:top-left' },
          { text: '↗️ يمين فوق', callback_data: 'penalty:pick:top-right' },
        ],
        [
          { text: '↙️ يسار تحت', callback_data: 'penalty:pick:bottom-left' },
          { text: '🎯 وسط', callback_data: 'penalty:pick:center' },
          { text: '↘️ يمين تحت', callback_data: 'penalty:pick:bottom-right' },
        ],
      ],
    };
  }
  return {
    inline_keyboard: [
      [
        { text: '👈 يسار', callback_data: 'penalty:pick:left' },
        { text: '🎯 وسط', callback_data: 'penalty:pick:center' },
        { text: '👉 يمين', callback_data: 'penalty:pick:right' },
      ],
    ],
  };
}

function buildKickCaption(
  state: GroupMatchState,
  shooter: BotPlayer,
  keeper: BotPlayer,
  shooterReady: boolean,
  keeperReady: boolean
): string {
  const team = state.kickingTeam;
  const defendingTeam: TeamId = team === 'red' ? 'blue' : 'red';
  const teamEmoji = team === 'red' ? '🔴' : '🔵';
  const defEmoji = defendingTeam === 'red' ? '🔴' : '🔵';
  const kickingLabel = team === 'red' ? '🔴 الفريق الأحمر' : '🔵 الفريق الأزرق';
  const defendingLabel = defendingTeam === 'red' ? '🔴 الفريق الأحمر' : '🔵 الفريق الأزرق';
  const turnLabel = team === 'red' ? 'الركلة الأولى' : 'الركلة الثانية';
  const modeTag = state.variant === 'advanced' ? ' (البلنتيات المتطورة 🔥)' : '';

  const roundTitle =
    state.roundNumber > state.totalRounds
      ? `🎮 *ركلات الترجيح الإضافية (${state.roundNumber - state.totalRounds}) — ${turnLabel} ${teamEmoji}*${modeTag}`
      : `🎮 *الجولة ${state.roundNumber} — ${turnLabel} ${teamEmoji}*${modeTag}`;

  const rScore = state.kicks.filter((k) => k.kickingTeam === 'red' && k.isGoal).length;
  const bScore = state.kicks.filter((k) => k.kickingTeam === 'blue' && k.isGoal).length;
  const rCount = state.kicks.filter((k) => k.kickingTeam === 'red').length;
  const bCount = state.kicks.filter((k) => k.kickingTeam === 'blue').length;
  const nextRCount = rCount + (team === 'red' ? 1 : 0);
  const nextBCount = bCount + (team === 'blue' ? 1 : 0);

  const goalWinner = computeMatchWinner(
    rScore + (team === 'red' ? 1 : 0),
    bScore + (team === 'blue' ? 1 : 0),
    nextRCount,
    nextBCount,
    state.roundNumber,
    team,
    state.totalRounds
  );
  const saveWinner = computeMatchWinner(
    rScore,
    bScore,
    nextRCount,
    nextBCount,
    state.roundNumber,
    team,
    state.totalRounds
  );

  const decisiveParts: string[] = [];
  if (goalWinner === team) {
    decisiveParts.push(
      `⚠️ *ركلة حاسمة للبطولة!* إذا سجلها "${escMd(shooter.name)}"، يفوز *${kickingLabel}* باللقب! 🏆`
    );
  }
  if (saveWinner === defendingTeam) {
    decisiveParts.push(
      `⚠️ *تصدي حاسم للبطولة!* إذا صدها الحارس "${escMd(keeper.name)}"، يفوز *${defendingLabel}* باللقب! 🏆`
    );
  }

  return [
    roundTitle,
    '',
    `🎯 المسدد: ${escMd(shooter.name)} ${teamEmoji} ${
      shooterReady ? '(✅ جاهز)' : '(⏳ ينتظر الاختيار — 20ث)'
    }`,
    `🛡️ الحارس: ${escMd(keeper.name)} ${defEmoji} ${
      keeperReady
        ? '(✅ جاهز)'
        : shooterReady
        ? '(⏳ ينتظر الاختيار — 35ث)'
        : state.variant === 'advanced'
        ? '(⏳ يقدر يختار الآن أو ينتظر المسدد للفزعة)'
        : '(⏳ يقدر يختار الآن أو بعد المسدد)'
    }`,
    ...(decisiveParts.length > 0 ? ['', ...decisiveParts, ''] : ['']),
    'اختر الزاوية من الأزرار بالأسفل:',
  ].join('\n');
}

async function updateActiveCardMessage(
  state: GroupMatchState,
  messageId: number,
  caption: string,
  replyMarkup: Record<string, unknown>
) {
  if (state.activeCardIsMedia) {
    await tgCall('editMessageCaption', {
      chat_id: state.chatId,
      message_id: messageId,
      caption,
      parse_mode: 'Markdown',
      reply_markup: replyMarkup,
    });
  } else {
    await tgCall('editMessageText', {
      chat_id: state.chatId,
      message_id: messageId,
      text: caption,
      parse_mode: 'Markdown',
      reply_markup: replyMarkup,
    });
  }
}

async function finalizeKickOutcome(
  state: GroupMatchState,
  shotDir: Direction,
  diveDir: Direction,
  shooter: BotPlayer,
  keeper: BotPlayer,
  outcomeType: 'normal' | 'shooter-timeout' | 'keeper-timeout'
) {
  clearTimers(state);
  const team = state.kickingTeam;
  const defendingTeam: TeamId = team === 'red' ? 'blue' : 'red';
  const isGoal =
    outcomeType === 'shooter-timeout'
      ? false
      : outcomeType === 'keeper-timeout'
      ? true
      : shotDir !== diveDir;

  state.kicks.push({ round: state.roundNumber, kickingTeam: team, isGoal });

  const nextRedScore = state.kicks.filter((k) => k.kickingTeam === 'red' && k.isGoal).length;
  const nextBlueScore = state.kicks.filter((k) => k.kickingTeam === 'blue' && k.isGoal).length;
  const nextRedCount = state.kicks.filter((k) => k.kickingTeam === 'red').length;
  const nextBlueCount = state.kicks.filter((k) => k.kickingTeam === 'blue').length;

  const matchWinner = computeMatchWinner(
    nextRedScore,
    nextBlueScore,
    nextRedCount,
    nextBlueCount,
    state.roundNumber,
    team,
    state.totalRounds
  );

  const teamBadge = team === 'red' ? 'فريق الأحمر 🔴' : 'فريق الأزرق 🔵';
  const defBadge = defendingTeam === 'red' ? 'فريق الأحمر 🔴' : 'فريق الأزرق 🔵';

  let pitchMode: 'goal' | 'saved' | 'missed' = isGoal ? 'goal' : 'saved';
  let resultCaption: string;

  if (outcomeType === 'shooter-timeout') {
    pitchMode = 'missed';
    resultCaption = [
      '💨 انتهى وقت المسدد (20 ثانية) بدون اختيار!',
      '',
      `❌ شاتها ${escMd(shooter.name)} (${teamBadge}) فوق العارضة وضاعت خارج المرمى!`,
    ].join('\n');
  } else if (outcomeType === 'keeper-timeout') {
    pitchMode = 'goal';
    resultCaption = [
      `⏱️ انتهى وقت الحارس (35 ثانية) ولم يتحرك ${escMd(keeper.name)}!`,
      '',
      `⚽ قوووول تلقائي لصالح ${escMd(shooter.name)} (${teamBadge}) في ${DIR_ARABIC[shotDir]}! 🔥`,
    ].join('\n');
  } else if (isGoal) {
    resultCaption = [
      `⚽ قوووول!! هدف لصالح ${escMd(shooter.name)} (${teamBadge}) 🔥`,
      '',
      `🎯 المسدد سدد في ${DIR_ARABIC[shotDir]} 👉 والحارس ارتمى إلى ${DIR_ARABIC[diveDir]} 🎯`,
    ].join('\n');
  } else {
    resultCaption = [
      '🧤 ياساتر صدها الحارس! مستحييل! 💥',
      '',
      `🛡️ الحارس ${escMd(keeper.name)} (${defBadge}) تصدى للكرة في ${DIR_ARABIC[diveDir]} 👉!`,
    ].join('\n');
  }

  await tgSendPitchCard(
    state.chatId,
    {
      mode: pitchMode,
      variant: state.variant,
      kickingTeam: team,
      defendingTeam,
      shotDir,
      diveDir,
    },
    `${pitchMode}_${state.variant}_${shotDir}_${diveDir}.png`,
    resultCaption
  );

  await tgSendText(
    state.chatId,
    `📊 النتيجة: 🔴 الأحمر ${nextRedScore} - ${nextBlueScore} الأزرق 🔵`
  );

  if (matchWinner) {
    state.phase = 'MATCH_OVER';
    const winningPlayers = state.players.filter((p) => p.team === matchWinner);
    const champions: VictoryChampion[] = winningPlayers.map((p) => ({
      name: p.name,
      role: p.role ?? (winningPlayers.length === 1 ? 'both' : 'shooter'),
      jerseyNumber: p.jerseyNumber,
    }));

    const deps = await ensureNawafDeps();
    if (deps.addPoints) {
      for (const p of winningPlayers) {
        try {
          await deps.addPoints({ id: p.userId, first_name: p.name, is_bot: false }, 30);
        } catch {
          // Ignore point award errors
        }
      }
    }
    deps.unlockBigGame?.(state.chatId, 'penalty');
    matches.delete(state.chatId);

    const winTitle = matchWinner === 'red' ? '🔴 الفريق الأحمر' : '🔵 الفريق الأزرق';
    const winCaption = [
      `🏆 انتهت المباراة! مبروك فوز *${winTitle}* (${champions.length} ${
        champions.length === 1 ? 'لاعب' : 'لاعبين'
      }) بالبطولة! 🎉`,
      '',
      `👥 أبطال الفريق: ${champions.map((c) => escMd(c.name)).join('، ')}`,
      `📊 النتيجة النهائية: 🔴 ${nextRedScore} - ${nextBlueScore} 🔵`,
      ...(deps.addPoints ? ['💰 +30 نقطة لكل لاعب في الفريق الفائز!'] : []),
    ].join('\n');

    const victoryVisual: PitchVisualState = {
      mode: 'victory',
      variant: state.variant,
      kickingTeam: team,
      defendingTeam,
      winningTeam: matchWinner,
      champions,
    };

    // Generate and send MP4 victory celebration video with the winning players jumping
    const waitingMessage = await tgSendText(state.chatId, 'الفائز بالبطولة هو!! ⏳⏳');

    const renderedVictoryVideo = await tgSendRenderedVideo(
      state.chatId,
      victoryVisual,
      `victory_${matchWinner}.mp4`,
      winCaption,
      true
    ).catch((err) => {
      console.error('[PENALTY] Victory MP4 render error:', err);
      return { message: null };
    });

    if (waitingMessage?.message_id) {
      await tgCall('deleteMessage', { chat_id: state.chatId, message_id: waitingMessage.message_id }).catch(() => {});
    }

    if (!renderedVictoryVideo.message) {
      await tgSendPitchCard(
        state.chatId,
        victoryVisual,
        `victory_${matchWinner}.png`,
        winCaption
      );
    }
  } else {
    state.phase = 'ROUND_RESULT';
    await tgSendText(state.chatId, '⏸️ اكتب *.كمل* للركلة التالية.');
  }
}

function scheduleTurnTimeout(state: GroupMatchState, shooter: BotPlayer, keeper: BotPlayer) {
  if (state.turnTimer) {
    clearTimeout(state.turnTimer);
    state.turnTimer = null;
  }

  const isShooterTurn = state.pendingShotDir === null;
  const timeoutMs = isShooterTurn ? SHOOTER_TIMEOUT_MS : KEEPER_TIMEOUT_MS;

  state.turnTimer = setTimeout(async () => {
    if (state.phase !== 'SHOOTOUT_PICK') return;
    if (state.activeCardMsgId) {
      await tgCall('editMessageReplyMarkup', {
        chat_id: state.chatId,
        message_id: state.activeCardMsgId,
        reply_markup: { inline_keyboard: [] },
      });
    }

    if (state.pendingShotDir === null) {
      await finalizeKickOutcome(state, 'center', 'center', shooter, keeper, 'shooter-timeout');
    } else {
      await finalizeKickOutcome(
        state,
        state.pendingShotDir,
        'center',
        shooter,
        keeper,
        'keeper-timeout'
      );
    }
  }, timeoutMs);
}

async function launchKick(state: GroupMatchState) {
  clearTimers(state);
  const pair = getActivePair(state);
  if (!pair) return;

  state.phase = 'SHOOTOUT_PICK';
  state.pendingShotDir = null;
  state.pendingDiveDir = null;
  state.fazaaUsedThisKick = false;

  const defendingTeam: TeamId = state.kickingTeam === 'red' ? 'blue' : 'red';
  const caption = buildKickCaption(state, pair.shooter, pair.keeper, false, false);
  const { message, isMedia } = await tgSendPitchCard(
    state.chatId,
    {
      mode: 'ready',
      variant: state.variant,
      kickingTeam: state.kickingTeam,
      defendingTeam,
    },
    `ready_${state.variant}_${state.kickingTeam}.png`,
    caption,
    getInlineButtonsForVariant(state.variant)
  );

  state.activeCardMsgId = message?.message_id ?? null;
  state.activeCardIsMedia = isMedia;
  scheduleTurnTimeout(state, pair.shooter, pair.keeper);
}

async function handleTextMessage(msg: TgMessage): Promise<boolean> {
  const text = (msg.text || '').trim().replace(/\s+/g, ' ');
  if (!text || !msg.from) return false;

  const chatId = msg.chat.id;
  const userId = msg.from.id;
  const senderName = getDisplayName(msg.from);
  let state = matches.get(chatId);

  if (text === 'بلنتيات' || text === 'بلنتيات متطورة' || text === 'البلنتيات المتطورة') {
    const deps = await ensureNawafDeps();
    if (deps.getBigGame) {
      const current = deps.getBigGame(chatId);
      if (current && current.key !== 'penalty') {
        await tgSendText(
          chatId,
          `⚠️ توجد لعبة أخرى شغالة حالياً (${escMd(current.name)}). أنهِها أولاً عبر *.انهاء*.`
        );
        return true;
      }
      if (!current && deps.lockBigGame) {
        deps.lockBigGame(chatId, 'penalty', 'البلنتيات');
      }
    }

    if (state) clearTimers(state);
    const variant: GameVariant = text === 'بلنتيات' ? 'classic' : 'advanced';
    state = {
      chatId,
      phase: 'LOBBY',
      variant,
      adminUserId: userId,
      adminName: senderName,
      players: [],
      totalRounds: 5,
      roundNumber: 1,
      kickingTeam: 'red',
      redShooterIdx: 0,
      blueShooterIdx: 0,
      redKeeperIdx: 0,
      blueKeeperIdx: 0,
      pendingShotDir: null,
      pendingDiveDir: null,
      activeCardMsgId: null,
      activeCardIsMedia: false,
      kicks: [],
      fazaaLeft: { red: 2, blue: 2 },
      fazaaByKeeper: new Map<number, number>(),
      fazaaUsedThisKick: false,
      turnTimer: null,
      suspenseTimer: null,
    };
    matches.set(chatId, state);

    const title =
      variant === 'advanced'
        ? '🔥 تم فتح تسجيل طور «البلنتيات المتطورة» (5 خيارات + .فزعة للحارس مرتين)!'
        : '⚽ تم فتح تسجيل مباراة البلنتيات!';

    await tgSendText(
      chatId,
      [
        title,
        `👑 الأدمن المسؤول: ${escMd(senderName)}`,
        '',
        '• للمشاركة اكتب: *دخول*',
        '• للانسحاب قبل البدء اكتب: *.خروج*',
        '• بعد دخول اللاعبين (2 فأكثر) يكتب الأدمن: *.وزع*',
      ].join('\n')
    );
    return true;
  }

  if (!state) return false;

  if (text === 'دخول') {
    if (
      state.phase !== 'LOBBY' &&
      state.phase !== 'DISTRIBUTE_CHOICE' &&
      state.phase !== 'MANUAL_ASSIGN'
    ) {
      await tgSendText(chatId, '⚠️ التسجيل مغلق حالياً لأن المباراة بدأت.');
      return true;
    }
    if (state.players.some((p) => p.userId === userId)) {
      await tgSendText(chatId, `ℹ️ ${escMd(senderName)} مسجل بالفعل!`);
      return true;
    }
    const usedNums = new Set(state.players.map((p) => p.jerseyNumber));
    let num = Math.floor(Math.random() * 98) + 1;
    while (usedNums.has(num)) num = Math.floor(Math.random() * 98) + 1;

    state.players.push({
      userId,
      lobbyIndex: state.players.length + 1,
      name: senderName,
      team: null,
      role: null,
      jerseyNumber: num,
    });

    await tgSendText(
      chatId,
      [
        `✅ تم دخول ${escMd(senderName)} (العدد: ${state.players.length})`,
        state.players.map((p) => `${p.lobbyIndex}. ${escMd(p.name)}`).join('\n'),
      ].join('\n\n')
    );
    return true;
  }

  if (text === '.خروج' || text === 'خروج') {
    if (
      state.phase === 'SHOOTOUT_PICK' ||
      state.phase === 'SUSPENSE_WAIT' ||
      state.phase === 'ROUND_RESULT'
    ) {
      await tgSendText(chatId, '⚠️ لا يمكن الخروج بعد بدء ركلات الترجيح!');
      return true;
    }
    const before = state.players.length;
    state.players = state.players
      .filter((p) => p.userId !== userId)
      .map((p, idx) => ({ ...p, lobbyIndex: idx + 1 }));
    if (state.players.length === before) {
      await tgSendText(chatId, `ℹ️ ${escMd(senderName)} غير موجود في القائمة.`);
      return true;
    }
    if (state.phase === 'READY_TO_START' || state.phase === 'MANUAL_ASSIGN') {
      state.phase = 'LOBBY';
    }
    await tgSendText(chatId, `🚪 خرج ${escMd(senderName)}. المتبقيين: ${state.players.length}`);
    return true;
  }

  if (text === '.وزع') {
    if (state.players.length < 2) {
      await tgSendText(chatId, '⚠️ نحتاج لاعبين (2) على الأقل قبل التوزيع!');
      return true;
    }
    state.phase = 'DISTRIBUTE_CHOICE';
    await tgSendText(chatId, `⚖️ اختر طريقة توزيع الـ ${state.players.length} لاعبين:`, {
      inline_keyboard: [
        [
          { text: '🎲 عشوائي', callback_data: 'penalty:dist:random' },
          { text: '✍️ يدوي', callback_data: 'penalty:dist:manual' },
        ],
      ],
    });
    return true;
  }

  if (/^\.(?:احمر|ازرق)(?:\s+\d+\*?)+$/.test(text)) {
    if (state.phase !== 'MANUAL_ASSIGN' && state.phase !== 'READY_TO_START') return false;
    const team: TeamId = text.startsWith('.احمر') ? 'red' : 'blue';
    const tokens = text.slice(5).trim().split(/\s+/).filter(Boolean);
    const updates = new Map<number, { team: TeamId; role: 'goalkeeper' | 'shooter' }>();
    for (const raw of tokens) {
      const isKeeper = raw.includes('*');
      const num = parseInt(raw.replace(/\*/g, ''), 10);
      if (!Number.isNaN(num)) {
        updates.set(num, { team, role: isKeeper ? 'goalkeeper' : 'shooter' });
      }
    }
    state.players = state.players.map((p) => {
      const u = updates.get(p.lobbyIndex);
      return u ? { ...p, team: u.team, role: u.role } : p;
    });
    const rCount = state.players.filter((p) => p.team === 'red').length;
    const bCount = state.players.filter((p) => p.team === 'blue').length;
    state.players = state.players.map((p) => {
      if (p.team === 'red') {
        if (rCount === 1) return { ...p, role: 'both' };
        if (p.role === 'both') return { ...p, role: 'shooter' };
      }
      if (p.team === 'blue') {
        if (bCount === 1) return { ...p, role: 'both' };
        if (p.role === 'both') return { ...p, role: 'shooter' };
      }
      return p;
    });

    const roles = getTeamRoles(state);
    const ready =
      roles.redKeepers.length >= 1 &&
      roles.redShooters.length >= 1 &&
      roles.blueKeepers.length >= 1 &&
      roles.blueShooters.length >= 1;

    if (ready && state.players.every((p) => p.team !== null)) {
      state.phase = 'READY_TO_START';
      await tgSendText(
        chatId,
        formatRosterSummary(state.players, '📋 اكتمل التوزيع اليدوي لمباراة البلنتيات ⚽🥅')
      );
    } else {
      if (ready) state.phase = 'READY_TO_START';
      await tgSendText(
        chatId,
        `✅ تم تحديث ${team === 'red' ? '🔴 الأحمر' : '🔵 الأزرق'}. ${
          ready ? 'اكتب *.ابدا* للبدء!' : 'أكمل تحديد الحارس (*) والمسددين للطرفين.'
        }`
      );
    }
    return true;
  }

  if (text === '.ابدا' || text === '.ابدأ') {
    const roles = getTeamRoles(state);
    if (
      roles.redShooters.length < 1 ||
      roles.redKeepers.length < 1 ||
      roles.blueShooters.length < 1 ||
      roles.blueKeepers.length < 1
    ) {
      await tgSendText(chatId, '⚠️ تأكد من توزيع الفريقين أولاً عبر *.وزع*!');
      return true;
    }
    clearTimers(state);
    state.roundNumber = 1;
    state.kickingTeam = 'red';
    state.redShooterIdx = 0;
    state.blueShooterIdx = 0;
    state.redKeeperIdx = 0;
    state.blueKeeperIdx = 0;
    state.kicks = [];
    state.fazaaLeft = { red: 2, blue: 2 };
    state.fazaaByKeeper = new Map<number, number>([
      ...allocateTeamFazaaMap(roles.redKeepers).entries(),
      ...allocateTeamFazaaMap(roles.blueKeepers).entries(),
    ]);
    if (state.variant === 'advanced' && (roles.redKeepers.length > 1 || roles.blueKeepers.length > 1)) {
      const redHolders = roles.redKeepers
        .filter((k) => (state.fazaaByKeeper.get(k.userId) ?? 0) > 0)
        .map((k) => `${escMd(k.name)} (${state.fazaaByKeeper.get(k.userId)})`);
      const blueHolders = roles.blueKeepers
        .filter((k) => (state.fazaaByKeeper.get(k.userId) ?? 0) > 0)
        .map((k) => `${escMd(k.name)} (${state.fazaaByKeeper.get(k.userId)})`);
      await tgSendText(
        chatId,
        [
          '🆘 *توزيع فزعة الحراس في هذه المباراة:*',
          `🔴 الأحمر: ${redHolders.join('، ')}`,
          `🔵 الأزرق: ${blueHolders.join('، ')}`,
        ].join('\n')
      );
    }
    await launchKick(state);
    return true;
  }

  if (text === '.فزعة') {
    if (state.variant !== 'advanced') {
      await tgSendText(chatId, '⚠️ أمر *.فزعة* متاح فقط في طور البلنتيات المتطورة!');
      return true;
    }
    if (state.phase !== 'SHOOTOUT_PICK') return false;
    const pair = getActivePair(state);
    if (!pair || userId !== pair.keeper.userId) {
      await tgSendText(chatId, `⚠️ أمر *.فزعة* متاح فقط للحارس (${escMd(pair?.keeper.name ?? '')})!`);
      return true;
    }
    if (state.pendingDiveDir !== null) {
      await tgSendText(
        chatId,
        '⚠️ لقد اخترت زاوية التصدي بالفعل في هذه الركلة! لا يمكن استخدام *.فزعة* بعد اختيار الزاوية.'
      );
      return true;
    }
    if (state.pendingShotDir === null) {
      await tgSendText(chatId, '⏳ انتظر حتى يختار المسدد زاوية التسديدة أولاً، ثم اكتب *.فزعة*!');
      return true;
    }
    if (state.fazaaUsedThisKick) {
      await tgSendText(chatId, '⚠️ تم استخدام *.فزعة* بالفعل في هذه الركلة!');
      return true;
    }
    const defTeam: TeamId = state.kickingTeam === 'red' ? 'blue' : 'red';
    if (state.fazaaLeft[defTeam] <= 0) {
      await tgSendText(chatId, '❌ نفدت محاولات *.فزعة* لفريقك في هذه المباراة!');
      return true;
    }
    const keeperFazaa = state.fazaaByKeeper.get(pair.keeper.userId) ?? 0;
    if (keeperFazaa <= 0) {
      await tgSendText(
        chatId,
        `❌ الحارس (${escMd(pair.keeper.name)}) لا يملك *.فزعة* متبقية (فزعة واحدة فقط للحارس عند وجود أكثر من حارس في الفريق)!`
      );
      return true;
    }
    const wrongPool = shuffleArray(ADVANCED_DIRS.filter((d) => d !== state.pendingShotDir));
    const wrongCount = Math.random() < 0.15 ? 1 : 2;
    const hintDirs = shuffleArray([state.pendingShotDir, ...wrongPool.slice(0, wrongCount)]);
    state.fazaaLeft[defTeam] -= 1;
    state.fazaaByKeeper.set(pair.keeper.userId, keeperFazaa - 1);
    state.fazaaUsedThisKick = true;

    await tgSendText(
      chatId,
      `🆘 فزعة الحارس (${escMd(pair.keeper.name)}) — متبقي للحارس ${keeperFazaa - 1} | للفريق ${state.fazaaLeft[defTeam]}/2:\nالتسديدة بين: *${hintDirs
        .map((d) => DIR_ARABIC[d])
        .join(' - ')}*`
    );
    return true;
  }

  if (text === '.كمل') {
    if (state.phase !== 'ROUND_RESULT') return false;
    if (state.kickingTeam === 'red') {
      state.redShooterIdx += 1;
      state.blueKeeperIdx += 1;
      state.kickingTeam = 'blue';
    } else {
      state.blueShooterIdx += 1;
      state.redKeeperIdx += 1;
      state.kickingTeam = 'red';
      state.roundNumber += 1;
    }
    await launchKick(state);
    return true;
  }

  if (text === '.انهاء' || text === '.إنهاء') {
    const deps = await ensureNawafDeps();
    let isDevController =
      userId === state.adminUserId ||
      (deps.ownerId !== null && Number(userId) === deps.ownerId);
    if (!isDevController && deps.getRankLevel) {
      try {
        if (Number(await deps.getRankLevel(userId, chatId)) >= 6) {
          isDevController = true;
        }
      } catch {
        // Ignore rank lookup errors
      }
    }
    if (!isDevController) {
      await tgSendText(chatId, `⛔ أمر *.انهاء* متاح فقط للأدمن الذي بدأ اللعبة (${escMd(state.adminName)}).`);
      return true;
    }
    clearTimers(state);
    matches.delete(chatId);
    deps.unlockBigGame?.(chatId, 'penalty');
    await tgSendText(
      chatId,
      `🛑 تم إنهاء المباراة يدوياً بواسطة الأدمن (${escMd(senderName)}) بدون فوز أي فريق.`
    );
    return true;
  }

  return false;
}

async function handleCallbackQuery(cb: TgCallbackQuery): Promise<boolean> {
  const msg = cb.message;
  const rawData = cb.data || '';
  if (!msg) return false;

  const data = rawData.startsWith('penalty:') ? rawData.slice('penalty:'.length) : rawData;
  const chatId = msg.chat.id;
  const state = matches.get(chatId);

  if (!state) {
    if (rawData.startsWith('penalty:')) {
      await tgCall('answerCallbackQuery', {
        callback_query_id: cb.id,
        text: 'انتهت هذه المباراة.',
      });
      return true;
    }
    return false;
  }

  if (data === 'locked') {
    await tgCall('answerCallbackQuery', { callback_query_id: cb.id, text: 'تم اختيار الزوايا، انتهت الاختيارات.' });
    return true;
  }

  if (data.startsWith('dist:')) {
    if (state.phase !== 'DISTRIBUTE_CHOICE') {
      await tgCall('answerCallbackQuery', { callback_query_id: cb.id });
      return true;
    }
    const method = data.split(':')[1];
    await tgCall('editMessageReplyMarkup', {
      chat_id: chatId,
      message_id: msg.message_id,
      reply_markup: { inline_keyboard: [] },
    });

    if (method === 'random') {
      const shuffled = shuffleArray(state.players);
      const half = Math.ceil(shuffled.length / 2);
      const redCount = half;
      const blueCount = shuffled.length - half;
      state.players = shuffled.map((p, idx) => {
        const team: TeamId = idx < half ? 'red' : 'blue';
        const indexInTeam = idx < half ? idx : idx - half;
        const teamSize = team === 'red' ? redCount : blueCount;
        return {
          ...p,
          team,
          role: teamSize === 1 ? 'both' : indexInTeam === 0 ? 'goalkeeper' : 'shooter',
        };
      });
      state.phase = 'READY_TO_START';
      await tgCall('answerCallbackQuery', { callback_query_id: cb.id, text: 'تم التوزيع العشوائي!' });
      await tgSendText(
        chatId,
        formatRosterSummary(
          state.players,
          `📋 تم التوزيع العشوائي (${
            state.variant === 'advanced' ? 'البلنتيات المتطورة 🔥' : 'مباراة البلنتيات'
          }) ⚽🥅`
        )
      );
    } else {
      state.phase = 'MANUAL_ASSIGN';
      await tgCall('answerCallbackQuery', { callback_query_id: cb.id, text: 'التوزيع اليدوي' });
      await tgSendText(
        chatId,
        [
          '📋 توزيع اللاعبين يدوياً للبلنتيات:',
          '',
          state.players.map((p) => `${p.lobbyIndex}. ${escMd(p.name)}`).join('\n'),
          '',
          '• `.احمر رقم رقم` لضم اللاعبين للأحمر',
          '• `.ازرق رقم رقم` لضم اللاعبين للأزرق',
          '🛡️ لتحديد الحارس يدوياً: ضع `*` جنب رقمه (مثال: `.احمر 2 1*`)',
        ].join('\n')
      );
    }
    return true;
  }

  if (data.startsWith('pick:')) {
    if (state.phase !== 'SHOOTOUT_PICK' || msg.message_id !== state.activeCardMsgId) {
      await tgCall('answerCallbackQuery', {
        callback_query_id: cb.id,
        text: 'انتهى وقت هذه الركلة!',
        show_alert: true,
      });
      return true;
    }

    const pair = getActivePair(state);
    if (!pair) return true;

    const chosenDir = data.split(':')[1] as Direction;
    const validDirs = state.variant === 'advanced' ? ADVANCED_DIRS : CLASSIC_DIRS;
    if (!validDirs.includes(chosenDir)) return true;

    const isShooterUser = cb.from.id === pair.shooter.userId;
    const isKeeperUser = cb.from.id === pair.keeper.userId;

    if (!isShooterUser && !isKeeperUser) {
      await tgCall('answerCallbackQuery', {
        callback_query_id: cb.id,
        text: `هذه الركلة بين المسدد (${pair.shooter.name}) والحارس (${pair.keeper.name}) فقط!`,
        show_alert: true,
      });
      return true;
    }

    if (isShooterUser) {
      if (state.pendingShotDir !== null) {
        await tgCall('answerCallbackQuery', {
          callback_query_id: cb.id,
          text: 'لقد اخترت زاوية التسديد بالفعل ✅',
          show_alert: true,
        });
        return true;
      }

      state.pendingShotDir = chosenDir;

      if (state.pendingDiveDir === null) {
        await tgCall('answerCallbackQuery', {
          callback_query_id: cb.id,
          text: `تم اختيار زاوية التسديد (${DIR_ARABIC[chosenDir]}) ✅`,
        });
        await updateActiveCardMessage(
          state,
          msg.message_id,
          buildKickCaption(state, pair.shooter, pair.keeper, true, false),
          getInlineButtonsForVariant(state.variant)
        );
        scheduleTurnTimeout(state, pair.shooter, pair.keeper);
        return true;
      }

      // Keeper already chose earlier — resolve immediately
      clearTimers(state);
      const diveDir = state.pendingDiveDir;
      state.phase = 'SUSPENSE_WAIT';

      await tgCall('answerCallbackQuery', {
        callback_query_id: cb.id,
        text: `تم اختيار زاوية التسديد (${DIR_ARABIC[chosenDir]}) ✅`,
      });
      await updateActiveCardMessage(
        state,
        msg.message_id,
        buildKickCaption(state, pair.shooter, pair.keeper, true, true),
        getLockedInlineButtonsForVariant(state.variant)
      );

      await tgSendText(chatId, 'بيصدها الحارس! ولا يسجلها المسدد !! 🔥');
      state.suspenseTimer = setTimeout(() => {
        void finalizeKickOutcome(state, chosenDir, diveDir, pair.shooter, pair.keeper, 'normal');
      }, SUSPENSE_WAIT_MS);
      return true;
    }

    // Keeper chose (allowed before OR after the shooter)
    if (state.pendingDiveDir !== null) {
      await tgCall('answerCallbackQuery', {
        callback_query_id: cb.id,
        text: 'لقد اخترت زاوية التصدي بالفعل ✅',
        show_alert: true,
      });
      return true;
    }

    state.pendingDiveDir = chosenDir;

    if (state.pendingShotDir === null) {
      // Keeper chose before shooter — keep the shooter's 20s timer running uninterrupted
      await tgCall('answerCallbackQuery', {
        callback_query_id: cb.id,
        text: `تم اختيار زاوية التصدي (${DIR_ARABIC[chosenDir]}) ✅ — بانتظار المسدد`,
      });
      await updateActiveCardMessage(
        state,
        msg.message_id,
        buildKickCaption(state, pair.shooter, pair.keeper, false, true),
        getInlineButtonsForVariant(state.variant)
      );
      return true;
    }

    clearTimers(state);
    state.phase = 'SUSPENSE_WAIT';

    await tgCall('answerCallbackQuery', {
      callback_query_id: cb.id,
      text: `تم اختيار زاوية التصدي (${DIR_ARABIC[chosenDir]}) ✅`,
    });
    await updateActiveCardMessage(
      state,
      msg.message_id,
      buildKickCaption(state, pair.shooter, pair.keeper, true, true),
      getLockedInlineButtonsForVariant(state.variant)
    );

    await tgSendText(chatId, 'بيصدها الحارس! ولا يسجلها المسدد !! 🔥');
    const shotDir = state.pendingShotDir;
    state.suspenseTimer = setTimeout(() => {
      void finalizeKickOutcome(state, shotDir, chosenDir, pair.shooter, pair.keeper, 'normal');
    }, SUSPENSE_WAIT_MS);
    return true;
  }

  return false;
}

// ===== Public Adapter API for nawaf-games (grammY + PostgreSQL) =====
export function isPenaltyGameActive(chatId: number): boolean {
  return matches.has(Number(chatId));
}

export async function handlePenaltyTextMessage(msg: TgMessage): Promise<boolean> {
  if (!msg || !msg.from || !msg.chat?.id) return false;
  return handleTextMessage(msg);
}

export async function handlePenaltyCallbackQuery(cb: TgCallbackQuery): Promise<boolean> {
  if (!cb?.data?.startsWith('penalty:')) return false;
  return handleCallbackQuery(cb);
}

export async function handlePenaltyMessage(ctx: { message?: TgMessage }): Promise<boolean> {
  if (!ctx?.message) return false;
  return handlePenaltyTextMessage(ctx.message);
}

export async function handlePenaltyCallback(ctx: {
  callbackQuery?: TgCallbackQuery;
}): Promise<boolean> {
  if (!ctx?.callbackQuery) return false;
  return handlePenaltyCallbackQuery(ctx.callbackQuery);
}
