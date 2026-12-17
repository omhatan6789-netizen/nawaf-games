import { getBigGame, lockBigGame, unlockBigGame } from '../../big-game-lock.js';
import { renderPitchGifBuffer } from '../src/server/gifGenerator.ts';
import {
  VIDEO_HEIGHT,
  VIDEO_WIDTH,
  getVideoDurationSec,
  renderPitchMp4Buffer,
} from '../src/server/videoGenerator.ts';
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

const getApiBase = () => {
  const token = process.env.BOT_TOKEN?.trim();
  if (!token) throw new Error('BOT_TOKEN is not configured');
  return `https://api.telegram.org/bot${token}`;
};
const SHOOTER_TIMEOUT_MS = 20_000;
const KEEPER_TIMEOUT_MS = 35_000;
const SUSPENSE_WAIT_MS = 3_000;

interface TgUser {
  id: number;
  first_name?: string;
  last_name?: string;
  username?: string;
}

interface TgMessage {
  message_id: number;
  chat: { id: number; type: string };
  from?: TgUser;
  text?: string;
}

interface TgCallbackQuery {
  id: string;
  from: TgUser;
  message?: TgMessage;
  data?: string;
}

interface TgUpdate {
  update_id: number;
  message?: TgMessage;
  callback_query?: TgCallbackQuery;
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
  kicks: KickRecord[];
  fazaaLeft: { red: number; blue: number };
  fazaaUsedThisKick: boolean;
  turnTimer: ReturnType<typeof setTimeout> | null;
  suspenseTimer: ReturnType<typeof setTimeout> | null;
}

const matches = new Map<number, GroupMatchState>();

function escMd(text: string): string {
  return text.replace(/([_*`\[])/g, '\\$1');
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

async function tgCall<T = unknown>(method: string, payload: Record<string, unknown>): Promise<T | null> {
  try {
    const res = await fetch(`${getApiBase()}/${method}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });
    const data = (await res.json()) as { ok: boolean; result?: T; description?: string };
    if (!data.ok) {
      console.error(`Telegram API error (${method}):`, data.description);
      return null;
    }
    return data.result ?? null;
  } catch (err) {
    console.error(`Telegram network error (${method}):`, err);
    return null;
  }
}

async function tgSendText(
  chatId: number,
  text: string,
  replyMarkup?: Record<string, unknown>
): Promise<TgMessage | null> {
  return tgCall<TgMessage>('sendMessage', {
    chat_id: chatId,
    text,
    parse_mode: 'Markdown',
    ...(replyMarkup ? { reply_markup: replyMarkup } : {}),
  });
}

async function tgSendAnimation(
  chatId: number,
  visual: PitchVisualState,
  filename: string,
  caption: string,
  replyMarkup?: Record<string, unknown>
): Promise<TgMessage | null> {
  try {
    let mediaBlob: Blob;
    let mediaFilename: string;
    let isMp4 = false;

    try {
      const mp4Buffer = await renderPitchMp4Buffer(visual);
      mediaBlob = new Blob([new Uint8Array(mp4Buffer)], { type: 'video/mp4' });
      mediaFilename = filename.replace(/\.gif$/i, '.mp4');
      isMp4 = true;
    } catch (mp4Err) {
      console.warn('MP4 render failed, falling back to GIF:', mp4Err);
      const gifBuffer = await renderPitchGifBuffer(visual);
      mediaBlob = new Blob([new Uint8Array(gifBuffer)], { type: 'image/gif' });
      mediaFilename = filename;
    }

    const form = new FormData();
    form.append('chat_id', String(chatId));
    form.append('animation', mediaBlob, mediaFilename);
    form.append('caption', caption);
    form.append('parse_mode', 'Markdown');
    if (isMp4) {
      form.append('width', String(VIDEO_WIDTH));
      form.append('height', String(VIDEO_HEIGHT));
      form.append('duration', String(Math.round(getVideoDurationSec(visual.mode))));
    }
    if (replyMarkup) {
      form.append('reply_markup', JSON.stringify(replyMarkup));
    }

    const res = await fetch(`${getApiBase()}/sendAnimation`, {
      method: 'POST',
      body: form,
    });
    const data = (await res.json()) as { ok: boolean; result?: TgMessage; description?: string };
    if (!data.ok) {
      console.error('Telegram sendAnimation error:', data.description);
      return null;
    }
    return data.result ?? null;
  } catch (err) {
    console.error('Failed to send animation:', err);
    return null;
  }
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

function getInlineButtonsForVariant(variant: GameVariant) {
  if (variant === 'advanced') {
    return {
      inline_keyboard: [
        [
          { text: '↗️ يمين فوق', callback_data: 'penalty:pick:top-right' },
          { text: '↖️ يسار فوق', callback_data: 'penalty:pick:top-left' },
        ],
        [
          { text: '↘️ يمين تحت', callback_data: 'penalty:pick:bottom-right' },
          { text: '🎯 وسط', callback_data: 'penalty:pick:center' },
          { text: '↙️ يسار تحت', callback_data: 'penalty:pick:bottom-left' },
        ],
      ],
    };
  }
  return {
    inline_keyboard: [
      [
        { text: '👉 يمين', callback_data: 'penalty:pick:right' },
        { text: '🎯 وسط', callback_data: 'penalty:pick:center' },
        { text: '👉 يسار', callback_data: 'penalty:pick:left' },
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
      keeperReady ? '(✅ جاهز)' : '(⏳ ينتظر الاختيار — 35ث)'
    }`,
    ...(decisiveParts.length > 0 ? ['', ...decisiveParts, ''] : ['']),
    'اختر الزاوية من الأزرار بالأسفل:',
  ].join('\n');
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

  await tgSendAnimation(
    state.chatId,
    {
      mode: pitchMode,
      variant: state.variant,
      kickingTeam: team,
      defendingTeam,
      shotDir,
      diveDir,
    },
    `${pitchMode}.gif`,
    resultCaption
  );

  await tgSendText(
    state.chatId,
    `📊 النتيجة: 🔴 الأحمر ${nextRedScore} - ${nextBlueScore} الأزرق 🔵`
  );

  if (matchWinner) {
    state.phase = 'MATCH_OVER';
    matches.delete(state.chatId);
    unlockBigGame(state.chatId, 'penalty');
    const winningPlayers = state.players.filter((p) => p.team === matchWinner);
    const champions: VictoryChampion[] = winningPlayers.map((p) => ({
      name: p.name,
      role: p.role ?? (winningPlayers.length === 1 ? 'both' : 'shooter'),
      jerseyNumber: p.jerseyNumber,
    }));

    const winTitle = matchWinner === 'red' ? '🔴 الفريق الأحمر' : '🔵 الفريق الأزرق';
    const winCaption = [
      `🏆 انتهت المباراة! مبروك فوز *${winTitle}* (${champions.length} ${
        champions.length === 1 ? 'لاعب' : 'لاعبين'
      }) بالبطولة! 🎉`,
      '',
      `👥 أبطال الفريق: ${champions.map((c) => escMd(c.name)).join('، ')}`,
      `📊 النتيجة النهائية: 🔴 ${nextRedScore} - ${nextBlueScore} 🔵`,
      '',
      'اكتب *بلنتيات* أو *بلنتيات متطورة* لبدء مباراة جديدة.',
    ].join('\n');

    await tgSendAnimation(
      state.chatId,
      {
        mode: 'victory',
        variant: state.variant,
        kickingTeam: team,
        defendingTeam,
        winningTeam: matchWinner,
        champions,
      },
      'victory.gif',
      winCaption
    );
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
  const sent = await tgSendAnimation(
    state.chatId,
    {
      mode: 'ready',
      variant: state.variant,
      kickingTeam: state.kickingTeam,
      defendingTeam,
    },
    'ready.gif',
    caption,
    getInlineButtonsForVariant(state.variant)
  );

  state.activeCardMsgId = sent?.message_id ?? null;
  scheduleTurnTimeout(state, pair.shooter, pair.keeper);
}

async function handleTextMessage(msg: TgMessage) {
  const text = (msg.text || '').trim();
  if (!text || !msg.from) return;

  const chatId = msg.chat.id;
  const userId = msg.from.id;
  const senderName = getDisplayName(msg.from);
  let state = matches.get(chatId);

  if (text === 'بلنتيات' || text === 'بلنتيات متطورة' || text === 'البلنتيات المتطورة') {
    const activeLock = getBigGame(chatId);
    if (activeLock && activeLock.key !== 'penalty') {
      await tgSendText(chatId, `⚠️ توجد لعبة جماعية أخرى نشطة (${activeLock.name || activeLock.key}). أنهِها أولاً قبل بدء البلنتيات.`);
      return;
    }
    if (state) clearTimers(state);
    if (!state && !lockBigGame(chatId, 'penalty', 'البلنتيات')) {
      await tgSendText(chatId, '⚠️ توجد لعبة جماعية نشطة في هذه المجموعة.');
      return;
    }
    if (state) unlockBigGame(chatId, 'penalty');
    if (state && !lockBigGame(chatId, 'penalty', 'البلنتيات')) return;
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
      kicks: [],
      fazaaLeft: { red: 2, blue: 2 },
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
    return;
  }

  if (!state) return;

  if (text === 'دخول') {
    if (state.phase !== 'LOBBY' && state.phase !== 'DISTRIBUTE_CHOICE' && state.phase !== 'MANUAL_ASSIGN') {
      await tgSendText(chatId, '⚠️ التسجيل مغلق حالياً لأن المباراة بدأت.');
      return;
    }
    if (state.players.some((p) => p.userId === userId)) {
      await tgSendText(chatId, `ℹ️ ${escMd(senderName)} مسجل بالفعل!`);
      return;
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
    return;
  }

  if (text === '.خروج' || text === 'خروج') {
    if (state.phase === 'SHOOTOUT_PICK' || state.phase === 'SUSPENSE_WAIT' || state.phase === 'ROUND_RESULT') {
      await tgSendText(chatId, '⚠️ لا يمكن الخروج بعد بدء ركلات الترجيح!');
      return;
    }
    const before = state.players.length;
    state.players = state.players
      .filter((p) => p.userId !== userId)
      .map((p, idx) => ({ ...p, lobbyIndex: idx + 1 }));
    if (state.players.length === before) {
      await tgSendText(chatId, `ℹ️ ${escMd(senderName)} غير موجود في القائمة.`);
      return;
    }
    if (state.phase === 'READY_TO_START' || state.phase === 'MANUAL_ASSIGN') {
      state.phase = 'LOBBY';
    }
    await tgSendText(chatId, `🚪 خرج ${escMd(senderName)}. المتبقيين: ${state.players.length}`);
    return;
  }

  if (text === '.وزع') {
    if (state.players.length < 2) {
      await tgSendText(chatId, '⚠️ نحتاج لاعبين (2) على الأقل قبل التوزيع!');
      return;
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
    return;
  }

  if (text.startsWith('.احمر') || text.startsWith('.ازرق')) {
    if (state.phase !== 'MANUAL_ASSIGN' && state.phase !== 'READY_TO_START') return;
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
    return;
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
      return;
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
    await tgSendText(chatId, '🎬 جاري تجهيز فيديو بداية الركلة...');
    // Do not hold grammY's update handler open while frames are rendered/uploaded.
    void launchKick(state).catch(async (err) => {
      console.error('Penalty kickoff failed:', err);
      await tgSendText(chatId, '❌ تعذر تجهيز فيديو الركلة، حاول مرة ثانية.');
    });
    return;
  }

  if (text === '.فزعة') {
    if (state.variant !== 'advanced') {
      await tgSendText(chatId, '⚠️ أمر *.فزعة* متاح فقط في طور البلنتيات المتطورة!');
      return;
    }
    if (state.phase !== 'SHOOTOUT_PICK') return;
    if (state.pendingShotDir === null) {
      await tgSendText(chatId, '⏳ انتظر حتى يختار المسدد زاوية التسديدة أولاً، ثم اكتب *.فزعة*!');
      return;
    }
    const pair = getActivePair(state);
    if (!pair || userId !== pair.keeper.userId) {
      await tgSendText(chatId, `⚠️ أمر *.فزعة* متاح فقط للحارس (${escMd(pair?.keeper.name ?? '')})!`);
      return;
    }
    if (state.fazaaUsedThisKick) {
      await tgSendText(chatId, '⚠️ تم استخدام *.فزعة* بالفعل في هذه الركلة!');
      return;
    }
    const defTeam: TeamId = state.kickingTeam === 'red' ? 'blue' : 'red';
    if (state.fazaaLeft[defTeam] <= 0) {
      await tgSendText(chatId, '❌ نفدت محاولات *.فزعة* لفريقك في هذه المباراة!');
      return;
    }
    const wrongPool = shuffleArray(ADVANCED_DIRS.filter((d) => d !== state.pendingShotDir));
    const wrongCount = Math.random() < 0.15 ? 1 : 2;
    const hintDirs = shuffleArray([state.pendingShotDir, ...wrongPool.slice(0, wrongCount)]);
    state.fazaaLeft[defTeam] -= 1;
    state.fazaaUsedThisKick = true;

    await tgSendText(
      chatId,
      `🆘 فزعة الحارس (${escMd(pair.keeper.name)}) — المتبقي ${state.fazaaLeft[defTeam]}/2:\nالتسديدة بين: *${hintDirs
        .map((d) => DIR_ARABIC[d])
        .join(' - ')}*`
    );
    return;
  }

  if (text === '.كمل') {
    if (state.phase !== 'ROUND_RESULT') return;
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
    return;
  }

  if (text === '.انهاء' || text === '.إنهاء') {
    if (userId !== state.adminUserId) {
      await tgSendText(chatId, `⛔ أمر *.انهاء* متاح فقط للأدمن الذي بدأ اللعبة (${escMd(state.adminName)}).`);
      return;
    }
    clearTimers(state);
    matches.delete(chatId);
    unlockBigGame(chatId, 'penalty');
    await tgSendText(
      chatId,
      `🛑 تم إنهاء المباراة يدوياً بواسطة الأدمن (${escMd(state.adminName)}) بدون فوز أي فريق.`
    );
  }
}

async function handleCallbackQuery(cb: TgCallbackQuery) {
  const msg = cb.message;
  const data = (cb.data || '').replace(/^penalty:/, '');
  if (!msg) return;

  const chatId = msg.chat.id;
  const state = matches.get(chatId);
  if (!state) {
    await tgCall('answerCallbackQuery', { callback_query_id: cb.id });
    return;
  }

  if (data.startsWith('dist:')) {
    if (state.phase !== 'DISTRIBUTE_CHOICE') {
      await tgCall('answerCallbackQuery', { callback_query_id: cb.id });
      return;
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
    return;
  }

  if (data.startsWith('pick:')) {
    if (state.phase !== 'SHOOTOUT_PICK' || msg.message_id !== state.activeCardMsgId) {
      await tgCall('answerCallbackQuery', {
        callback_query_id: cb.id,
        text: 'انتهى وقت هذه الركلة!',
        show_alert: true,
      });
      return;
    }

    const pair = getActivePair(state);
    if (!pair) return;

    const chosenDir = data.split(':')[1] as Direction;
    const validDirs = state.variant === 'advanced' ? ADVANCED_DIRS : CLASSIC_DIRS;
    if (!validDirs.includes(chosenDir)) return;

    if (state.pendingShotDir === null) {
      if (cb.from.id !== pair.shooter.userId) {
        await tgCall('answerCallbackQuery', {
          callback_query_id: cb.id,
          text: `الآن دور المسدد (${pair.shooter.name}) فقط!`,
          show_alert: true,
        });
        return;
      }
      state.pendingShotDir = chosenDir;
      await tgCall('answerCallbackQuery', {
        callback_query_id: cb.id,
        text: `تم اختيار زاوية التسديد (${DIR_ARABIC[chosenDir]}) ✅`,
      });
      await tgCall('editMessageCaption', {
        chat_id: chatId,
        message_id: msg.message_id,
        caption: buildKickCaption(state, pair.shooter, pair.keeper, true, false),
        parse_mode: 'Markdown',
        reply_markup: getInlineButtonsForVariant(state.variant),
      });
      scheduleTurnTimeout(state, pair.shooter, pair.keeper);
      return;
    }

    if (state.pendingDiveDir === null) {
      if (cb.from.id !== pair.keeper.userId) {
        await tgCall('answerCallbackQuery', {
          callback_query_id: cb.id,
          text: `الآن دور الحارس (${pair.keeper.name}) فقط!`,
          show_alert: true,
        });
        return;
      }
      clearTimers(state);
      state.pendingDiveDir = chosenDir;
      state.phase = 'SUSPENSE_WAIT';

      await tgCall('answerCallbackQuery', {
        callback_query_id: cb.id,
        text: `تم اختيار زاوية التصدي (${DIR_ARABIC[chosenDir]}) ✅`,
      });
      await tgCall('editMessageCaption', {
        chat_id: chatId,
        message_id: msg.message_id,
        caption: buildKickCaption(state, pair.shooter, pair.keeper, true, true),
        parse_mode: 'Markdown',
        reply_markup: { inline_keyboard: [] },
      });

      await tgSendText(chatId, 'بيصدها الحارس! ولا يسجلها المسدد !! 🔥');
      const shotDir = state.pendingShotDir;
      state.suspenseTimer = setTimeout(() => {
        void finalizeKickOutcome(state, shotDir, chosenDir, pair.shooter, pair.keeper, 'normal');
      }, SUSPENSE_WAIT_MS);
    }
  }
}



// Adapter for the existing grammY bot: this module never polls getUpdates itself.
export function isPenaltyGameActive(chatId: number): boolean {
  return matches.has(Number(chatId));
}

export async function handlePenaltyTextMessage(msg: TgMessage): Promise<boolean> {
  const text = (msg.text || '').trim().replace(/\s+/g, ' ');
  if (!text || !msg.from || !msg.chat?.id) return false;
  const isOpen = text === 'بلنتيات' || text === 'بلنتيات متطورة' || text === 'البلنتيات المتطورة';
  const state = matches.get(Number(msg.chat.id));
  const isGameCommand = new Set(['دخول', '.خروج', 'خروج', '.وزع', '.ابدا', '.ابدأ', '.فزعة', '.كمل', '.انهاء', '.إنهاء']).has(text)
    || /^\.(?:احمر|ازرق)(?:\s+\d+\*?)+$/.test(text);
  if (!isOpen && (!state || !isGameCommand)) return false;
  await handleTextMessage(msg);
  return true;
}

export async function handlePenaltyCallbackQuery(cb: TgCallbackQuery): Promise<boolean> {
  if (!cb.data?.startsWith('penalty:')) return false;
  await handleCallbackQuery(cb);
  return true;
}
