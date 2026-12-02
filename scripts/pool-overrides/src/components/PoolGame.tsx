import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import {
  ChevronDown,
  ChevronUp,
  Eye,
  EyeOff,
  Flag,
  Gem,
  Info,
  MoreHorizontal,
  RotateCcw,
  Settings,
  Sparkles,
  Star,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import {
  drawCueStickCanvas,
  getPoolCueById,
  getPoolEffectById,
  getPoolThemeById,
} from '../game/poolCues';
import {
  type PocketSpectacleEffect,
  drawCustomCueSpriteCanvas,
  drawPocketSpectacleEffect,
  getPocketEffectMetaForCue,
  preloadPoolCueSprites,
} from '../game/poolCueSprites';
import type { OnlineStreamPacket } from '../App';
import type {
  BotDifficulty,
  PlayMode,
  PoolBall,
  PoolGroup,
  PoolRoomSnapshot,
  PoolSpin,
} from '../game/poolPhysics';
import {
  BALL_COLORS,
  BALL_R,
  FELT_BOTTOM,
  FELT_H,
  FELT_LEFT,
  FELT_RIGHT,
  FELT_TOP,
  FELT_W,
  HEAD_STRING_Y,
  MAX_BREAK_SHOT_SPEED,
  MAX_SHOT_SPEED,
  POCKETS,
  POOL_TURN_DURATION_MS,
  TABLE_H,
  TABLE_W,
  chooseBotPoolShot,
  computeAimGuide,
  createInitialPoolBalls,
  evaluatePoolTurn,
  findNearestValidCueSpot,
  isCueBallPositionValid,
  isGroupCleared,
  stepPoolPhysics,
} from '../game/poolPhysics';
import { poolSound } from '../game/poolSound';
import poolTableImgUrl from '../assets/IMG_7616_e39a7daa.webp';
import poolBgImgUrl from '../assets/IMG_7619_934d4546.webp';
import { PoolItemsModal } from './PoolItemsModal';

interface PoolGameProps {
  playMode: PlayMode;
  difficulty: BotDifficulty;
  playerName: string;
  localP2Name: string;
  clientId: string;
  onlineRoom: PoolRoomSnapshot | null;
  amISpectator: boolean;
  muted: boolean;
  onToggleMute: () => void;
  myCueId: string;
  myThemeId: string;
  myEffectId: string;
  gems: number;
  unlockedCueIds: string[];
  onPurchaseCue: (cueId: string, price: number) => boolean;
  onEarnGems: (amount: number) => void;
  onChangeItems: (next: { cueId: string; themeId: string; effectId: string }) => void;
  onSendWs: (payload: Record<string, unknown>) => void;
  onRegisterStream?: (handler: ((pkt: OnlineStreamPacket) => void) | null) => void;
  onExitToSetup: () => void;
  onLeaveOnlineRoom: () => void;
}

interface SparkParticle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  maxLife: number;
  color: string;
  size: number;
}

const SPIN_PRESETS: { id: string; label: string; spin: PoolSpin }[] = [
  { id: 'top', label: 'أعلى (متابعة)', spin: { x: 0, y: 0.85 } },
  { id: 'left', label: 'يسار', spin: { x: -0.85, y: 0 } },
  { id: 'center', label: 'وسط (عادي)', spin: { x: 0, y: 0 } },
  { id: 'right', label: 'يمين', spin: { x: 0.85, y: 0 } },
  { id: 'back', label: 'أسفل (رجوع)', spin: { x: 0, y: -0.85 } },
];

const QUICK_EMOJIS = ['👍🏻', '😂', '🔥', '😡', '😈', '👎🏻', '🏳️', '😎'];

const QUICK_EMOTES = [
  'اخلص علينا!!',
  'يا فناااان!',
  'يامجنوننن🔥!',
  'قرييبة!',
  'يا احول 😂',
  'بالتوفيق!',
  'ابلش😅',
  'حييييك!',
  'اسف😔!',
];

const CUE_PAD = 260;
const CUE_LENGTH = 280;

function ReactionBubble({
  text,
  align = 'center',
}: {
  text: string;
  align?: 'left' | 'right' | 'center';
}) {
  const isEmojiOnly = QUICK_EMOJIS.includes(text);
  const posClass =
    align === 'right'
      ? 'right-0'
      : align === 'left'
        ? 'left-0'
        : 'left-1/2 -translate-x-1/2';

  if (isEmojiOnly) {
    return (
      <div
        className={`pointer-events-none absolute -bottom-9 ${posClass} z-40 flex items-center justify-center`}
      >
        <span className="select-none text-3xl leading-none drop-shadow-[0_2px_6px_rgba(0,0,0,0.75)]">
          {text}
        </span>
      </div>
    );
  }

  return (
    <div
      className={`animate-banner-pop pointer-events-none absolute -bottom-7 ${posClass} z-40 whitespace-nowrap rounded-xl bg-white px-2.5 py-1 text-[11px] font-black text-[#111827] shadow-lg`}
    >
      {text}
    </div>
  );
}

function PlayerAvatarBox({
  label,
  isActiveTurn,
  showCountdown,
  timeFraction,
  gradientClass,
  compact = false,
}: {
  label: string;
  isActiveTurn: boolean;
  showCountdown: boolean;
  timeFraction: number;
  gradientClass: string;
  compact?: boolean;
}) {
  const clamped = Math.max(0, Math.min(1, timeFraction));
  const timerColor =
    clamped > 0.5 ? '#34d399' : clamped > 0.22 ? '#fbbf24' : '#f43f5e';

  return (
    <div
      className={`relative shrink-0 ${
        compact ? 'h-7 w-7 sm:h-8 sm:w-8' : 'h-9 w-9 sm:h-10 sm:w-10'
      }`}
    >
      <div
        className={`flex h-full w-full items-center justify-center rounded-xl bg-gradient-to-br font-black shadow-md ${
          compact ? 'text-[10px] sm:text-xs' : 'text-xs'
        } ${gradientClass} ${
          isActiveTurn && !showCountdown
            ? 'border-2 border-emerald-400 ring-2 ring-emerald-400/40'
            : !isActiveTurn
              ? 'border-2 border-white/25'
              : 'border border-white/15'
        }`}
      >
        {label}
      </div>

      {isActiveTurn && showCountdown && (
        <svg
          viewBox="0 0 40 40"
          className="pointer-events-none absolute -inset-[2px] h-[calc(100%+4px)] w-[calc(100%+4px)]"
          aria-hidden="true"
        >
          <rect
            x="2"
            y="2"
            width="36"
            height="36"
            rx="10"
            fill="none"
            stroke="rgba(255,255,255,0.16)"
            strokeWidth="3"
          />
          <rect
            x="2"
            y="2"
            width="36"
            height="36"
            rx="10"
            fill="none"
            stroke={timerColor}
            strokeWidth="3"
            strokeLinecap="round"
            pathLength={100}
            strokeDasharray="100"
            strokeDashoffset={100 * (1 - clamped)}
            style={{
              transition: 'stroke-dashoffset 100ms linear, stroke 250ms ease',
            }}
          />
        </svg>
      )}
    </div>
  );
}

function GlossyBallMini({ id, size = 17 }: { id: number; size?: number }) {
  const info = BALL_COLORS[id] || { color: '#faf7ef', stripe: false };
  return (
    <div
      className="relative flex shrink-0 items-center justify-center overflow-hidden rounded-full border border-black/60 shadow-[0_2px_4px_rgba(0,0,0,0.65)]"
      style={{
        width: size,
        height: size,
        background: info.stripe ? '#faf7ef' : info.color,
      }}
    >
      {info.stripe && (
        <span
          className="absolute inset-x-0 top-1/2 -translate-y-1/2"
          style={{ height: Math.round(size * 0.54), backgroundColor: info.color }}
        />
      )}
      <span
        className="pointer-events-none absolute inset-0 rounded-full"
        style={{
          background:
            'radial-gradient(circle at 30% 26%, rgba(255,255,255,0.62) 0%, rgba(255,255,255,0) 44%, rgba(0,0,0,0.42) 100%)',
        }}
      />
      <span
        className="relative z-10 flex items-center justify-center rounded-full bg-white/95 font-black text-[#111827]"
        style={{
          width: Math.round(size * 0.46),
          height: Math.round(size * 0.46),
          fontSize: Math.max(6, Math.round(size * 0.34)),
          lineHeight: 1,
        }}
      >
        {id}
      </span>
    </div>
  );
}

function PlayerGroupSlots({
  group,
  balls,
  align,
}: {
  group: PoolGroup;
  balls: PoolBall[];
  align: 'left' | 'right';
}) {
  const remainingIds = useMemo(() => {
    if (!group) return [];
    const range = group === 'solids' ? [1, 2, 3, 4, 5, 6, 7] : [9, 10, 11, 12, 13, 14, 15];
    return range.filter((id) => {
      const b = balls.find((item) => item.id === id);
      return b && !b.pocketed;
    });
  }, [group, balls]);

  const eightRemaining = useMemo(() => {
    const b8 = balls.find((item) => item.id === 8);
    return b8 && !b8.pocketed;
  }, [balls]);

  const slots = Array.from({ length: 7 }, (_, i) => {
    if (!group) return null;
    if (remainingIds.length === 0 && eightRemaining && i === 0) {
      return 8;
    }
    return remainingIds[i] ?? null;
  });

  const groupLabel =
    group === 'solids'
      ? `السادة (باقي ${remainingIds.length})`
      : group === 'stripes'
        ? `المخططة (باقي ${remainingIds.length})`
        : 'مفتوح';

  return (
    <div
      className={`flex flex-col gap-0.5 ${
        align === 'left' ? 'items-start' : 'items-end'
      }`}
    >
      <div className="flex items-center gap-0.5 rounded-full border border-white/10 bg-[#0c1220]/90 px-1 py-0.5 shadow-inner sm:gap-1 sm:px-1.5">
        {slots.map((ballId, idx) => (
          <div
            key={idx}
            className="flex h-[15px] w-[15px] items-center justify-center rounded-full border border-white/10 bg-[#050811] shadow-inner sm:h-[18px] sm:w-[18px]"
          >
            {ballId !== null && <GlossyBallMini id={ballId} size={15} />}
          </div>
        ))}
      </div>
      <span
        className={`text-[9px] font-black ${
          group ? 'text-amber-300' : 'text-white/55'
        }`}
      >
        {groupLabel}
      </span>
    </div>
  );
}

export function PoolGame({
  playMode,
  difficulty,
  playerName,
  localP2Name,
  clientId,
  onlineRoom,
  amISpectator,
  muted,
  onToggleMute,
  myCueId,
  myThemeId,
  myEffectId,
  gems,
  unlockedCueIds,
  onPurchaseCue,
  onEarnGems,
  onChangeItems,
  onSendWs,
  onRegisterStream,
  onExitToSetup,
  onLeaveOnlineRoom,
}: PoolGameProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const cueCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const powerTrackRef = useRef<HTMLDivElement | null>(null);
  const tableContainerRef = useRef<HTMLDivElement | null>(null);
  const tableImgRef = useRef<HTMLImageElement | null>(null);
  const cachedBgCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const cachedBgKeyRef = useRef<string>('');
  const dirtyRef = useRef<boolean>(true);
  const requestRenderRef = useRef<() => void>(() => {});
  const [tableDisplaySize, setTableDisplaySize] = useState<{ w: number; h: number }>({
    w: 270,
    h: 484,
  });

  useEffect(() => {
    const img = new Image();
    img.src = poolTableImgUrl;
    img.onload = () => {
      cachedBgKeyRef.current = '';
      requestRenderRef.current();
    };
    tableImgRef.current = img;
  }, []);

  useEffect(() => {
    preloadPoolCueSprites(() => requestRenderRef.current());
  }, []);

  useEffect(() => {
    const webApp = (
      window as Window & {
        Telegram?: {
          WebApp?: {
            disableVerticalSwipes?: () => void;
            enableVerticalSwipes?: () => void;
          };
        };
      }
    ).Telegram?.WebApp;
    webApp?.disableVerticalSwipes?.();
    return () => {
      webApp?.enableVerticalSwipes?.();
    };
  }, []);

  useLayoutEffect(() => {
    const el = tableContainerRef.current;
    if (!el) return;

    const updateSize = () => {
      const availW = el.clientWidth;
      const availH = el.clientHeight;
      if (availW <= 0 || availH <= 0) return;

      const railReserve = 24;
      const maxW = Math.max(120, availW - railReserve);
      const maxH = Math.max(200, availH - 4);
      const scale = Math.min(maxW / TABLE_W, maxH / TABLE_H, 1);
      const nextW = Math.floor(TABLE_W * scale);
      const nextH = Math.floor(TABLE_H * scale);

      setTableDisplaySize((prev) =>
        prev.w === nextW && prev.h === nextH ? prev : { w: nextW, h: nextH }
      );
    };

    updateSize();
    const ro = new ResizeObserver(updateSize);
    ro.observe(el);
    window.addEventListener('resize', updateSize);
    return () => {
      ro.disconnect();
      window.removeEventListener('resize', updateSize);
    };
  }, []);

  // Offline / local simulation state
  const [balls, setBalls] = useState<PoolBall[]>(() => createInitialPoolBalls());
  const ballsRef = useRef<PoolBall[]>(balls);
  const [pocketedOrder, setPocketedOrder] = useState<number[]>([]);
  const [turn, setTurn] = useState<0 | 1>(0);
  const [p1Group, setP1Group] = useState<PoolGroup>(null);
  const [p2Group, setP2Group] = useState<PoolGroup>(null);
  const [ballInHand, setBallInHand] = useState<boolean>(false);
  const [isBreakShot, setIsBreakShot] = useState<boolean>(true);
  const [shotMoving, setShotMoving] = useState<boolean>(false);
  const [statusMessage, setStatusMessage] = useState<string>('دورك - اسحب للتصويب ثم أطلق من شريط القوة');
  const [winnerSlot, setWinnerSlot] = useState<0 | 1 | null>(null);
  const [winReason, setWinReason] = useState<string | null>(null);
  const [showEndModal, setShowEndModal] = useState(false);
  const [matchReward, setMatchReward] = useState<number | null>(null);
  const rewardedMatchRef = useRef<string | null>(null);

  // Local 2P P2 cue tracking
  const [p2LocalCueId, setP2LocalCueId] = useState<string>('black_rose');

  // Interactive aiming & HUD controls (-Math.PI / 2 = pointing upward toward rack!)
  const aimAngleRef = useRef<number>(-Math.PI / 2);
  const [powerNorm, setPowerNorm] = useState<number>(0);
  const powerNormRef = useRef<number>(0);
  const [spin, setSpin] = useState<PoolSpin>({ x: 0, y: 0 });
  const spinRef = useRef<PoolSpin>({ x: 0, y: 0 });
  const [tapToAim, setTapToAim] = useState<boolean>(true);
  const [showAimGuide, setShowAimGuide] = useState<boolean>(true);

  // Modals & menus
  const [itemsModalOpen, setItemsModalOpen] = useState(false);
  const [spinModalOpen, setSpinModalOpen] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const [infoModalOpen, setInfoModalOpen] = useState(false);
  const [settingsModalOpen, setSettingsModalOpen] = useState(false);
  const [resignConfirmOpen, setResignConfirmOpen] = useState(false);
  const [emotePickerOpen, setEmotePickerOpen] = useState(false);

  // Emotes & cue-change toast
  const [p1Bubble, setP1Bubble] = useState<string | null>(null);
  const [p2Bubble, setP2Bubble] = useState<string | null>(null);
  const [slotBubbles, setSlotBubbles] = useState<Record<number, string>>({});
  const [cueToast, setCueToast] = useState<string | null>(null);

  // Refs for physics & animation loops
  const particlesRef = useRef<SparkParticle[]>([]);
  const sinkingBallsRef = useRef<
    {
      id: number;
      startX: number;
      startY: number;
      targetX: number;
      targetY: number;
      startTime: number;
    }[]
  >([]);
  const prevNonPocketedPosRef = useRef<Map<number, { x: number; y: number }>>(new Map());
  const pocketEffectsRef = useRef<PocketSpectacleEffect[]>([]);
  const nextFxIdRef = useRef<number>(1);
  const lastShooterCueIdRef = useRef<string>(myCueId);
  const lastPocketFxAtRef = useRef<number>(0);
  const wasMovingForCueSoundRef = useRef<boolean>(false);
  const prevCueForReadySoundRef = useRef<string | null>(null);
  const pocketedThisTurnRef = useRef<number[]>([]);
  const firstHitBallIdRef = useRef<number | null>(null);
  const spinAppliedRef = useRef<boolean>(false);
  const lastFrameRef = useRef<number>(performance.now());
  const dragAimStateRef = useRef<{
    active: boolean;
    pointerId: number | null;
    startPos: { x: number; y: number };
    lastPos: { x: number; y: number };
    moved: boolean;
    downAt: number;
  }>({
    active: false,
    pointerId: null,
    startPos: { x: 0, y: 0 },
    lastPos: { x: 0, y: 0 },
    moved: false,
    downAt: 0,
  });
  const isDraggingCueBallRef = useRef<boolean>(false);
  const isDraggingPowerRef = useRef<boolean>(false);
  const powerPointerIdRef = useRef<number | null>(null);
  const powerStartYRef = useRef<number>(0);
  const lastAimSentAtRef = useRef<number>(0);
  const endModalTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const fineAimIntervalRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const prevOpponentCueRef = useRef<string | null>(null);
  const prevOnlineSeqRef = useRef<number>(0);
  const prevOnlineFinishedRef = useRef<boolean>(false);
  const prevOnlinePocketedCountRef = useRef<number>(0);

  // Online 60fps prediction & zero-lag optimistic shot tracking
  const [localOnlineMoving, setLocalOnlineMoving] = useState(false);
  const localOnlineMovingRef = useRef<boolean>(false);
  const wasOnlineRoomMovingRef = useRef<boolean>(false);
  const onlineShotPendingUntilRef = useRef<number>(0);
  const onlineSimSpinRef = useRef<PoolSpin>({ x: 0, y: 0 });
  const onlineFirstHitRef = useRef<number | null>(null);
  const onlineSpinAppliedRef = useRef<boolean>(false);
  const onlineIsBreakShotRef = useRef<boolean>(false);
  const onlineSimTickRef = useRef<number>(0);
  const lastStartedShotSeqRef = useRef<number>(-1);
  const remoteAimRef = useRef<{ angle: number; powerNorm: number; spin: PoolSpin } | null>(null);
  const smoothRemoteAimRef = useRef<{ angle: number; powerNorm: number } | null>(null);
  const smoothRemoteCuePosRef = useRef<{ targetX: number; targetY: number } | null>(null);
  const onlineSettleTargetsRef = useRef<{ targets: PoolBall[]; startedAt: number } | null>(null);
  const prevOnlineTurnRef = useRef<number | null>(null);
  const lastRenderFrameAtRef = useRef<number>(performance.now());

  // Online 50s turn timer tracking (with server clock offset correction)
  const serverClockOffsetRef = useRef<number>(0);
  const [turnTimeFraction, setTurnTimeFraction] = useState<number>(1);

  useEffect(() => {
    poolSound.setMuted(muted);
  }, [muted]);

  const scheduleEndModal = useCallback(() => {
    if (endModalTimerRef.current) clearTimeout(endModalTimerRef.current);
    endModalTimerRef.current = setTimeout(() => {
      setShowEndModal(true);
      endModalTimerRef.current = null;
    }, 2000);
  }, []);

  const clearScheduledEndModal = useCallback(() => {
    if (endModalTimerRef.current) {
      clearTimeout(endModalTimerRef.current);
      endModalTimerRef.current = null;
    }
  }, []);

  useEffect(() => {
    return () => {
      clearScheduledEndModal();
      if (fineAimIntervalRef.current) clearInterval(fineAimIntervalRef.current);
    };
  }, [clearScheduledEndModal]);

  const myOnlinePlayer = useMemo(() => {
    if (playMode !== 'online' || !onlineRoom) return null;
    return onlineRoom.players.find((p) => p.id === clientId) || null;
  }, [playMode, onlineRoom, clientId]);

  const roomFormat = onlineRoom?.roomFormat || '1v1';
  const isFfaOnline =
    playMode === 'online' && (roomFormat === 'ffa3' || roomFormat === 'ffa4');
  const is2v2Online = playMode === 'online' && roomFormat === '2v2';

  const mySlot: number = myOnlinePlayer ? myOnlinePlayer.slot : 0;
  const oppSlot: number = mySlot === 0 ? 1 : 0;
  const myTeam: 0 | 1 = myOnlinePlayer?.team ?? 0;

  const activeTurn: number = playMode === 'online' && onlineRoom ? onlineRoom.turn : turn;
  const activeShotMoving =
    playMode === 'online'
      ? Boolean(onlineRoom?.shotMoving || localOnlineMoving)
      : shotMoving;
  const activeBallInHand =
    playMode === 'online' && onlineRoom ? onlineRoom.ballInHand : ballInHand;
  const activeIsBreakShot =
    playMode === 'online' && onlineRoom ? onlineRoom.isBreakShot : isBreakShot;
  const activeStatusMessage =
    playMode === 'online' && onlineRoom ? onlineRoom.statusMessage : statusMessage;
  const activeWinnerSlot =
    playMode === 'online' && onlineRoom ? onlineRoom.winnerSlot : winnerSlot;
  const activeWinReason =
    playMode === 'online' && onlineRoom ? onlineRoom.winReason : winReason;
  const activeBalls =
    playMode === 'online' && onlineRoom ? onlineRoom.balls : balls;
  const activePocketedOrder =
    playMode === 'online' && onlineRoom
      ? onlineRoom.pocketedOrder || []
      : pocketedOrder;

  useEffect(() => {
    if (!onRegisterStream) return;
    if (playMode !== 'online') {
      onRegisterStream(null);
      return;
    }

    onRegisterStream((pkt) => {
      if (pkt.type === 'pool_aim') {
        remoteAimRef.current = pkt.remoteAim;
        if (!pkt.remoteAim) {
          smoothRemoteAimRef.current = null;
        }
        requestRenderRef.current();
        return;
      }
      if (pkt.type === 'pool_cue_pos') {
        const cue = ballsRef.current.find((b) => b.id === 0);
        if (cue) {
          cue.pocketed = false;
          smoothRemoteCuePosRef.current = { targetX: pkt.x, targetY: pkt.y };
          requestRenderRef.current();
        }
        return;
      }
      if (pkt.type === 'pool_balls') {
        if (!localOnlineMovingRef.current || onlineSettleTargetsRef.current) return;
        if (
          typeof pkt.shotSeq === 'number' &&
          lastStartedShotSeqRef.current !== -1 &&
          pkt.shotSeq !== lastStartedShotSeqRef.current
        ) {
          return;
        }
        const serverMap = new Map(pkt.balls.map((b) => [b.id, b]));
        for (const b of ballsRef.current) {
          const sb = serverMap.get(b.id);
          if (!sb) continue;
          if (sb.pocketed && !b.pocketed) {
            b.pocketed = true;
            b.x = sb.x;
            b.y = sb.y;
            b.vx = 0;
            b.vy = 0;
          }
        }
        const serverTick = typeof pkt.simTick === 'number' ? pkt.simTick : -1;
        // Deterministic 1/60 physics matches the server identically; only fast-sync if client stalled >400ms behind
        if (serverTick === -1 || serverTick > onlineSimTickRef.current + 24) {
          ballsRef.current = pkt.balls.map((b) => ({ ...b }));
          if (serverTick >= 0) {
            onlineSimTickRef.current = serverTick;
          }
        }
        requestRenderRef.current();
      }
    });

    return () => onRegisterStream(null);
  }, [playMode, onRegisterStream]);

  useLayoutEffect(() => {
    if (playMode !== 'online' || !onlineRoom) return;

    if (typeof onlineRoom.serverNow === 'number') {
      serverClockOffsetRef.current = Date.now() - onlineRoom.serverNow;
    }

    if (prevOnlineTurnRef.current !== onlineRoom.turn) {
      prevOnlineTurnRef.current = onlineRoom.turn;
      smoothRemoteAimRef.current = null;
      smoothRemoteCuePosRef.current = null;
    }

    if (onlineRoom.shotMoving) {
      onlineShotPendingUntilRef.current = 0;
      onlineSettleTargetsRef.current = null;
      if (!wasOnlineRoomMovingRef.current) {
        wasOnlineRoomMovingRef.current = true;
        const shooterPlayer = onlineRoom.players.find((p) => p.slot === onlineRoom.turn);
        lastShooterCueIdRef.current = shooterPlayer?.cueId || 'basic';
        remoteAimRef.current = null;
        smoothRemoteAimRef.current = null;
        smoothRemoteCuePosRef.current = null;
        onlineSimSpinRef.current = onlineRoom.activeSpin
          ? { ...onlineRoom.activeSpin }
          : { x: 0, y: 0 };
        if (typeof onlineRoom.shotSeq === 'number') {
          lastStartedShotSeqRef.current = onlineRoom.shotSeq;
        }
        if (!localOnlineMovingRef.current) {
          // Opponent or spectator: start deterministic 60fps simulation smoothly right from shot start
          poolSound.playCueStrike(0.75);
          ballsRef.current = onlineRoom.balls.map((b) => ({ ...b }));
          onlineFirstHitRef.current = null;
          onlineSpinAppliedRef.current = false;
          onlineIsBreakShotRef.current = Boolean(onlineRoom.isBreakShot);
          onlineSimTickRef.current =
            typeof onlineRoom.simTick === 'number' ? onlineRoom.simTick : 0;
          localOnlineMovingRef.current = true;
          setLocalOnlineMoving(true);
        }
      }
      return;
    }

    // Server reports shotMoving === false
    wasOnlineRoomMovingRef.current = false;
    if (
      localOnlineMovingRef.current &&
      performance.now() < onlineShotPendingUntilRef.current &&
      onlineRoom.turn === mySlot
    ) {
      // Ignore stale pre-shoot snapshot while waiting for our own shoot ack
      return;
    }

    remoteAimRef.current = onlineRoom.remoteAim ?? null;
    if (!remoteAimRef.current) {
      smoothRemoteAimRef.current = null;
    }

    const cloned = onlineRoom.balls.map((b) => ({ ...b }));
    if (isDraggingCueBallRef.current) {
      const localCue = ballsRef.current.find((b) => b.id === 0);
      const nextCue = cloned.find((b) => b.id === 0);
      if (localCue && nextCue) {
        nextCue.x = localCue.x;
        nextCue.y = localCue.y;
      }
      onlineSettleTargetsRef.current = null;
      if (localOnlineMovingRef.current) {
        localOnlineMovingRef.current = false;
        setLocalOnlineMoving(false);
      }
      ballsRef.current = cloned;
      return;
    }

    // Smoothly settle remaining gliding balls on passive viewer instead of abruptly freezing at shot end
    if (localOnlineMovingRef.current && onlineRoom.status === 'playing') {
      const serverMap = new Map(cloned.map((b) => [b.id, b]));
      let maxDist = 0;
      for (const b of ballsRef.current) {
        const sb = serverMap.get(b.id);
        if (!sb) continue;
        if (Boolean(b.pocketed) !== Boolean(sb.pocketed)) {
          b.pocketed = sb.pocketed;
          b.x = sb.x;
          b.y = sb.y;
          b.vx = 0;
          b.vy = 0;
        } else if (!sb.pocketed) {
          const d = Math.hypot(sb.x - b.x, sb.y - b.y);
          if (d > maxDist) maxDist = d;
        }
      }
      if (maxDist > 0.35 && maxDist < 45) {
        onlineSettleTargetsRef.current = { targets: cloned, startedAt: performance.now() };
        requestRenderRef.current();
        return;
      }
    }

    onlineSettleTargetsRef.current = null;
    if (localOnlineMovingRef.current) {
      localOnlineMovingRef.current = false;
      setLocalOnlineMoving(false);
    }
    ballsRef.current = cloned;
  }, [playMode, onlineRoom, mySlot]);

  const p1Info = useMemo(() => {
    if (playMode === 'online' && onlineRoom) {
      const me = onlineRoom.players.find((p) => p.slot === mySlot);
      return {
        name: me?.name || playerName.trim() || 'انت',
        group: me?.group || null,
        cueId: me?.cueId || myCueId,
        aimHidden: Boolean(me?.aimHidden ?? !showAimGuide),
      };
    }
    return {
      name: playerName.trim() || 'انت',
      group: p1Group,
      cueId: myCueId,
      aimHidden: !showAimGuide,
    };
  }, [playMode, onlineRoom, mySlot, playerName, p1Group, myCueId, showAimGuide]);

  const p2Info = useMemo(() => {
    if (playMode === 'online' && onlineRoom) {
      const opp = onlineRoom.players.find((p) => p.slot === oppSlot);
      return {
        name: opp?.name || 'بانتظار الخصم...',
        group: opp?.group || null,
        cueId: opp?.cueId || 'basic',
        aimHidden: Boolean(opp?.aimHidden),
      };
    }
    if (playMode === 'bot') {
      const botCue =
        difficulty === 'صعب'
          ? 'gold_imperial'
          : difficulty === 'متوسط'
            ? 'blue_flash'
            : 'red_sparks';
      return {
        name: 'البوت',
        group: p2Group,
        cueId: botCue,
        aimHidden: false,
      };
    }
    return {
      name: localP2Name.trim() || 'اللاعب الثاني',
      group: p2Group,
      cueId: p2LocalCueId,
      aimHidden: !showAimGuide,
    };
  }, [playMode, onlineRoom, oppSlot, difficulty, p2Group, localP2Name, p2LocalCueId, showAimGuide]);

  const activeShooterCueId = useMemo(() => {
    if (playMode === 'online' && onlineRoom) {
      const shooter = onlineRoom.players.find((p) => p.slot === activeTurn);
      return shooter?.cueId || 'basic';
    }
    return activeTurn === 0 ? p1Info.cueId : p2Info.cueId;
  }, [playMode, onlineRoom, activeTurn, p1Info.cueId, p2Info.cueId]);

  const activeShooterAimHidden = useMemo(() => {
    if (playMode === 'online' && onlineRoom) {
      const shooter = onlineRoom.players.find((p) => p.slot === activeTurn);
      if (shooter?.slot === mySlot && !amISpectator) {
        return !showAimGuide;
      }
      return Boolean(shooter?.aimHidden);
    }
    return !showAimGuide;
  }, [playMode, onlineRoom, activeTurn, mySlot, amISpectator, showAimGuide]);

  // Play cue sound when getting ready ONLY for horror_girl and police_cuffs; all other cues play only on pocketing a ball
  useEffect(() => {
    const wasMoving = wasMovingForCueSoundRef.current;
    wasMovingForCueSoundRef.current = activeShotMoving;

    if (activeShotMoving || activeWinnerSlot !== null) return;

    const cueToPlay = activeShooterCueId;
    const prevReadyCue = prevCueForReadySoundRef.current;
    prevCueForReadySoundRef.current = cueToPlay;

    const isReadySoundCue = cueToPlay === 'horror_girl' || cueToPlay === 'police_cuffs';
    if (!isReadySoundCue) return;

    const shotJustFinished = wasMoving;
    const becameReadyWithCue = prevReadyCue !== cueToPlay;
    if (!shotJustFinished && !becameReadyWithCue) return;

    const sincePocketMs = performance.now() - lastPocketFxAtRef.current;
    const delayMs = shotJustFinished && sincePocketMs < 1900 ? Math.max(120, 1950 - sincePocketMs) : 110;

    const timer = setTimeout(() => {
      poolSound.playPocketFx(cueToPlay, true);
    }, delayMs);

    return () => clearTimeout(timer);
  }, [activeShotMoving, activeShooterCueId, activeWinnerSlot]);

  // Opponent cue switch toast (without cue names)
  useEffect(() => {
    if (playMode !== 'online' || !onlineRoom) {
      prevOpponentCueRef.current = null;
      return;
    }
    const opp = onlineRoom.players.find((p) => p.slot === oppSlot);
    if (!opp) return;
    if (prevOpponentCueRef.current && prevOpponentCueRef.current !== opp.cueId) {
      setCueToast(`قام ${opp.name} بتغيير شكل العصا`);
      const t = setTimeout(() => setCueToast(null), 3200);
      prevOpponentCueRef.current = opp.cueId;
      return () => clearTimeout(t);
    }
    prevOpponentCueRef.current = opp.cueId;
  }, [playMode, onlineRoom, oppSlot]);

  // Online audio & end modal
  useEffect(() => {
    if (playMode !== 'online' || !onlineRoom) return;

    const pocketedNow = onlineRoom.balls.filter((b) => b.pocketed).length;
    if (pocketedNow > prevOnlinePocketedCountRef.current && !localOnlineMovingRef.current) {
      poolSound.playPocket();
    }
    prevOnlinePocketedCountRef.current = pocketedNow;

    if (onlineRoom.lastEmote && onlineRoom.lastEmote.seq !== prevOnlineSeqRef.current) {
      prevOnlineSeqRef.current = onlineRoom.lastEmote.seq;
      const emoteText = onlineRoom.lastEmote.text;
      const sender = onlineRoom.players.find((p) => p.id === onlineRoom.lastEmote?.playerId);
      if (sender) {
        const sSlot = sender.slot;
        setSlotBubbles((prev) => ({ ...prev, [sSlot]: emoteText }));
        setTimeout(() => {
          setSlotBubbles((prev) => {
            if (prev[sSlot] !== emoteText) return prev;
            const copy = { ...prev };
            delete copy[sSlot];
            return copy;
          });
        }, 2800);
      }
      const isMySide =
        is2v2Online && sender
          ? sender.team === myTeam
          : onlineRoom.lastEmote.playerId === clientId;
      if (isMySide) {
        setP1Bubble(emoteText);
        setTimeout(() => setP1Bubble(null), 2800);
      } else {
        setP2Bubble(emoteText);
        setTimeout(() => setP2Bubble(null), 2800);
      }
    }

    const finished = onlineRoom.status === 'finished' && onlineRoom.winnerSlot !== null;
    if (finished && !prevOnlineFinishedRef.current) {
      const iWon = is2v2Online
        ? onlineRoom.winnerTeam === myTeam
        : onlineRoom.winnerSlot === mySlot;
      if (iWon) {
        poolSound.playWin();
        const matchKey = `${onlineRoom.id}:${onlineRoom.shotSeq}:${onlineRoom.turnStartedAt ?? 0}`;
        if (!amISpectator && rewardedMatchRef.current !== matchKey) {
          rewardedMatchRef.current = matchKey;
          onEarnGems(25);
          setMatchReward(25);
        }
      } else {
        poolSound.playLose();
        setMatchReward(null);
      }
      scheduleEndModal();
    } else if (!finished) {
      setShowEndModal(false);
      setMatchReward(null);
      rewardedMatchRef.current = null;
    }
    prevOnlineFinishedRef.current = finished;
  }, [playMode, onlineRoom, clientId, mySlot, myTeam, is2v2Online, amISpectator, onEarnGems, scheduleEndModal]);

  const canShoot = useMemo(() => {
    if (activeWinnerSlot !== null || activeShotMoving) return false;
    if (playMode === 'bot') return activeTurn === 0;
    if (playMode === 'local') return true;
    if (playMode === 'online') {
      if (!onlineRoom || onlineRoom.status !== 'playing' || amISpectator) return false;
      return activeTurn === mySlot;
    }
    return false;
  }, [activeWinnerSlot, activeShotMoving, playMode, activeTurn, onlineRoom, amISpectator, mySlot]);

  const spawnShotParticles = useCallback((x: number, y: number, effectId: string) => {
    if (effectId === 'none') return;
    const eff = getPoolEffectById(effectId);
    for (let i = 0; i < 16; i++) {
      const ang = Math.random() * Math.PI * 2;
      const spd = 55 + Math.random() * 160;
      particlesRef.current.push({
        x,
        y,
        vx: Math.cos(ang) * spd,
        vy: Math.sin(ang) * spd,
        life: 0.45 + Math.random() * 0.25,
        maxLife: 0.7,
        color: eff.color,
        size: 2 + Math.random() * 2.5,
      });
    }
  }, []);

  const executeShot = useCallback(
    (shotAngle: number, shotPowerNorm: number, shotSpin: PoolSpin) => {
      if (shotPowerNorm < 0.06 || activeShotMoving || activeWinnerSlot !== null) return;
      lastShooterCueIdRef.current = activeShooterCueId;
      poolSound.unlock();
      poolSound.playCueStrike(shotPowerNorm);

      const cue = ballsRef.current.find((b) => b.id === 0);
      if (cue && !cue.pocketed) {
        spawnShotParticles(cue.x, cue.y, myEffectId);
      }

      if (playMode === 'online') {
        if (!cue || cue.pocketed) return;
        const placedCuePos = activeBallInHand ? { x: cue.x, y: cue.y } : undefined;
        const maxSpd = activeIsBreakShot ? MAX_BREAK_SHOT_SPEED : MAX_SHOT_SPEED;
        const speed = Math.max(140, Math.min(1, shotPowerNorm) * maxSpd);
        cue.vx = Math.cos(shotAngle) * speed;
        cue.vy = Math.sin(shotAngle) * speed;
        onlineSimSpinRef.current = { ...shotSpin };
        onlineFirstHitRef.current = null;
        onlineSpinAppliedRef.current = false;
        onlineIsBreakShotRef.current = activeIsBreakShot;
        onlineSimTickRef.current = 0;
        lastStartedShotSeqRef.current = (onlineRoom?.shotSeq ?? 0) + 1;
        onlineShotPendingUntilRef.current = performance.now() + 1500;
        localOnlineMovingRef.current = true;
        setLocalOnlineMoving(true);

        onSendWs({
          type: 'shoot',
          angle: shotAngle,
          powerNorm: shotPowerNorm,
          spin: shotSpin,
          ...(placedCuePos ? { cuePos: placedCuePos } : {}),
        });
        setPowerNorm(0);
        powerNormRef.current = 0;
        return;
      }

      if (!cue || cue.pocketed) return;
      const maxSpd = isBreakShot ? MAX_BREAK_SHOT_SPEED : MAX_SHOT_SPEED;
      const speed = Math.max(140, Math.min(1, shotPowerNorm) * maxSpd);
      cue.vx = Math.cos(shotAngle) * speed;
      cue.vy = Math.sin(shotAngle) * speed;
      pocketedThisTurnRef.current = [];
      firstHitBallIdRef.current = null;
      spinAppliedRef.current = false;
      setBallInHand(false);
      setShotMoving(true);
      setPowerNorm(0);
      powerNormRef.current = 0;
      lastFrameRef.current = performance.now();
    },
    [
      activeShotMoving,
      activeWinnerSlot,
      activeBallInHand,
      activeIsBreakShot,
      activeShooterCueId,
      isBreakShot,
      myEffectId,
      playMode,
      onlineRoom?.shotSeq,
      onSendWs,
      spawnShotParticles,
    ]
  );

  // Online 60fps fixed-timestep local physics prediction loop (matches server FIXED_DT=1/60 identically!)
  useEffect(() => {
    if (playMode !== 'online' || !localOnlineMoving) return;

    const FIXED_DT = 1 / 60;
    let rafId = 0;
    let lastNow = performance.now();
    let accumulator = FIXED_DT;

    const tick = (now: number) => {
      if (!localOnlineMovingRef.current) return;

      const settle = onlineSettleTargetsRef.current;
      if (settle) {
        const dtSettle = Math.min(0.05, Math.max(0.001, (now - lastNow) / 1000));
        lastNow = now;
        const alpha = 1 - Math.exp(-32 * dtSettle);
        const targetMap = new Map(settle.targets.map((b) => [b.id, b]));
        let maxRem = 0;
        for (const b of ballsRef.current) {
          const sb = targetMap.get(b.id);
          if (!sb || b.pocketed || sb.pocketed) continue;
          const dx = sb.x - b.x;
          const dy = sb.y - b.y;
          b.x += dx * alpha;
          b.y += dy * alpha;
          b.vx = 0;
          b.vy = 0;
          const rem = Math.hypot(sb.x - b.x, sb.y - b.y);
          if (rem > maxRem) maxRem = rem;
        }
        requestRenderRef.current();
        if (maxRem < 0.25 || now - settle.startedAt >= 150) {
          ballsRef.current = settle.targets.map((b) => ({ ...b }));
          onlineSettleTargetsRef.current = null;
          localOnlineMovingRef.current = false;
          setLocalOnlineMoving(false);
          requestRenderRef.current();
          return;
        }
        rafId = requestAnimationFrame(tick);
        return;
      }

      accumulator += Math.min(0.08, Math.max(0, (now - lastNow) / 1000));
      lastNow = now;

      let moving = true;
      let maxBallClack = 0;
      let maxCushionHit = 0;
      let anyPocketed = false;

      while (accumulator >= FIXED_DT && moving) {
        accumulator -= FIXED_DT;
        const stateTrack = {
          firstHitBallId: onlineFirstHitRef.current,
          spinApplied: onlineSpinAppliedRef.current,
        };
        const stepRes = stepPoolPhysics(
          ballsRef.current,
          FIXED_DT,
          onlineSimSpinRef.current,
          stateTrack,
          onlineIsBreakShotRef.current
        );
        onlineFirstHitRef.current = stateTrack.firstHitBallId;
        onlineSpinAppliedRef.current = stateTrack.spinApplied;
        onlineSimTickRef.current += 1;

        if (stepRes.ballCollisionIntensity > maxBallClack) {
          maxBallClack = stepRes.ballCollisionIntensity;
        }
        if (stepRes.cushionCollisionIntensity > maxCushionHit) {
          maxCushionHit = stepRes.cushionCollisionIntensity;
        }
        if (stepRes.pocketedIds.length > 0) {
          anyPocketed = true;
        }
        moving = stepRes.moving;
      }

      if (maxBallClack > 0.03) {
        poolSound.playBallClack(maxBallClack);
      }
      if (maxCushionHit > 0.04) {
        poolSound.playCushion(maxCushionHit);
      }
      if (anyPocketed) {
        poolSound.playPocket();
      }
      requestRenderRef.current();

      if (moving && localOnlineMovingRef.current) {
        rafId = requestAnimationFrame(tick);
      }
    };

    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, [playMode, localOnlineMoving]);

  // Offline 60fps Physics Loop
  useEffect(() => {
    if (playMode === 'online' || !shotMoving) return;

    let rafId = 0;
    const tick = (now: number) => {
      const dt = Math.min(0.032, Math.max(0.004, (now - lastFrameRef.current) / 1000));
      lastFrameRef.current = now;

      const stateTrack = {
        firstHitBallId: firstHitBallIdRef.current,
        spinApplied: spinAppliedRef.current,
      };
      const stepRes = stepPoolPhysics(
        ballsRef.current,
        dt,
        spinRef.current,
        stateTrack,
        isBreakShot
      );
      firstHitBallIdRef.current = stateTrack.firstHitBallId;
      spinAppliedRef.current = stateTrack.spinApplied;

      if (stepRes.ballCollisionIntensity > 0.03) {
        poolSound.playBallClack(stepRes.ballCollisionIntensity);
      }
      if (stepRes.cushionCollisionIntensity > 0.04) {
        poolSound.playCushion(stepRes.cushionCollisionIntensity);
      }
      if (stepRes.pocketedIds.length > 0) {
        poolSound.playPocket();
        pocketedThisTurnRef.current.push(...stepRes.pocketedIds);
        const colored = stepRes.pocketedIds.filter((id) => id !== 0);
        if (colored.length > 0) {
          setPocketedOrder((prev) => {
            const next = [...prev];
            for (const pid of colored) {
              if (!next.includes(pid)) next.push(pid);
            }
            return next;
          });
        }
        setBalls([...ballsRef.current]);
        requestRenderRef.current();
      }

      requestRenderRef.current();

      if (stepRes.moving) {
        rafId = requestAnimationFrame(tick);
      } else {
        setBalls([...ballsRef.current]);
        setShotMoving(false);
        const result = evaluatePoolTurn(
          ballsRef.current,
          turn,
          p1Group,
          p2Group,
          pocketedThisTurnRef.current,
          firstHitBallIdRef.current,
          isBreakShot
        );

        const cueBall = ballsRef.current.find((b) => b.id === 0);
        if (cueBall && cueBall.pocketed && result.winnerSlot === null) {
          const spot = findNearestValidCueSpot(ballsRef.current);
          cueBall.x = spot.x;
          cueBall.y = spot.y;
          cueBall.vx = 0;
          cueBall.vy = 0;
          cueBall.pocketed = false;
          setBalls([...ballsRef.current]);
        }

        setP1Group(result.p1Group);
        setP2Group(result.p2Group);
        setIsBreakShot(false);

        if (result.winnerSlot !== null) {
          const winnerName = result.winnerSlot === 0 ? p1Info.name : p2Info.name;
          const fullWinReason = `${result.winReason || 'نهاية المباراة'} — فاز ${winnerName}`;
          setWinnerSlot(result.winnerSlot);
          setWinReason(fullWinReason);
          setStatusMessage(`🏆 فاز ${winnerName}!`);
          if (playMode === 'bot') {
            if (result.winnerSlot === 0) {
              poolSound.playWin();
              onEarnGems(20);
              setMatchReward(20);
            } else {
              poolSound.playLose();
              setMatchReward(null);
            }
          } else {
            poolSound.playWin();
            setMatchReward(null);
          }
          scheduleEndModal();
          return;
        }

        setTurn(result.nextTurn);
        setBallInHand(result.ballInHand);

        const nextName = result.nextTurn === 0 ? p1Info.name : p2Info.name;
        if (result.foulMessage) {
          setStatusMessage(`${result.foulMessage} · الكرة بيد ${nextName}`);
        } else {
          const colored = result.pocketedThisTurn.filter((id) => id !== 0);
          if (colored.length > 0) {
            setStatusMessage(
              `تم إدخال الكرة ${colored[colored.length - 1]} في الجيب! دور ${nextName}`
            );
          } else if (playMode === 'bot' && result.nextTurn === 1) {
            setStatusMessage('دور البوت · انتظر لين يلعب !');
          } else {
            setStatusMessage(
              result.nextTurn === 0 && playMode === 'bot'
                ? 'دورك - اسحب للتصويب'
                : `دور ${nextName}`
            );
          }
        }
      }
    };

    lastFrameRef.current = performance.now();
    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, [
    playMode,
    shotMoving,
    turn,
    p1Group,
    p2Group,
    isBreakShot,
    p1Info.name,
    p2Info.name,
    onEarnGems,
    scheduleEndModal,
  ]);

  // Bot Turn Automation (with smooth visual cue-ball drag when ballInHand is active)
  useEffect(() => {
    if (playMode !== 'bot' || turn !== 1 || shotMoving || winnerSlot !== null) return;

    const chosen = chooseBotPoolShot(
      ballsRef.current,
      p2Group,
      isBreakShot,
      difficulty,
      ballInHand
    );

    let cancelled = false;
    let dragRafId = 0;
    let pullTimer: ReturnType<typeof setTimeout> | null = null;
    let shootTimer: ReturnType<typeof setTimeout> | null = null;

    const startAimAndShoot = () => {
      if (cancelled) return;
      isDraggingCueBallRef.current = false;
      aimAngleRef.current = chosen.angle;
      spinRef.current = chosen.spin;
      setSpin(chosen.spin);
      requestRenderRef.current();

      pullTimer = setTimeout(() => {
        if (cancelled) return;
        powerNormRef.current = chosen.powerNorm;
        setPowerNorm(chosen.powerNorm);
        requestRenderRef.current();
      }, 540);

      shootTimer = setTimeout(() => {
        if (cancelled) return;
        executeShot(chosen.angle, chosen.powerNorm, chosen.spin);
      }, 1220);
    };

    if (ballInHand) {
      const spot =
        chosen.cuePlace &&
        isCueBallPositionValid(chosen.cuePlace.x, chosen.cuePlace.y, ballsRef.current, isBreakShot)
          ? chosen.cuePlace
          : findNearestValidCueSpot(ballsRef.current);
      const cue = ballsRef.current.find((b) => b.id === 0);
      if (cue) {
        const startX = cue.x;
        const startY = cue.y;
        const dragDuration = 580;
        const dragStart = performance.now();
        isDraggingCueBallRef.current = true;
        cue.pocketed = false;
        setStatusMessage('البوت يسحب الكرة البيضاء للمكان المناسب...');
        requestRenderRef.current();

        const stepDrag = (now: number) => {
          if (cancelled) return;
          const rawT = Math.min(1, (now - dragStart) / dragDuration);
          const ease = 1 - Math.pow(1 - rawT, 3);
          cue.x = startX + (spot.x - startX) * ease;
          cue.y = startY + (spot.y - startY) * ease;
          requestRenderRef.current();
          if (rawT < 1) {
            dragRafId = requestAnimationFrame(stepDrag);
          } else {
            cue.x = spot.x;
            cue.y = spot.y;
            setBalls([...ballsRef.current]);
            startAimAndShoot();
          }
        };
        dragRafId = requestAnimationFrame(stepDrag);
      } else {
        startAimAndShoot();
      }
    } else {
      startAimAndShoot();
    }

    return () => {
      cancelled = true;
      isDraggingCueBallRef.current = false;
      if (dragRafId) cancelAnimationFrame(dragRafId);
      if (pullTimer) clearTimeout(pullTimer);
      if (shootTimer) clearTimeout(shootTimer);
    };
  }, [playMode, turn, shotMoving, winnerSlot, ballInHand, p2Group, isBreakShot, difficulty, executeShot]);

  // Smooth online 50s turn timer countdown loop (runs only during active online waiting turns)
  useEffect(() => {
    if (
      playMode !== 'online' ||
      !onlineRoom ||
      onlineRoom.status !== 'playing' ||
      activeShotMoving ||
      onlineRoom.turnStartedAt === null ||
      onlineRoom.turnStartedAt === undefined
    ) {
      setTurnTimeFraction(1);
      return;
    }

    const duration = onlineRoom.turnDurationMs || POOL_TURN_DURATION_MS;
    const startedAt = onlineRoom.turnStartedAt;

    const updateTimer = () => {
      const serverNowApprox = Date.now() - serverClockOffsetRef.current;
      const elapsed = Math.max(0, serverNowApprox - startedAt);
      setTurnTimeFraction(Math.max(0, Math.min(1, 1 - elapsed / duration)));
    };

    updateTimer();
    const id = setInterval(updateTimer, 100);
    return () => clearInterval(id);
  }, [
    playMode,
    onlineRoom?.status,
    onlineRoom?.turn,
    onlineRoom?.turnStartedAt,
    onlineRoom?.turnDurationMs,
    activeShotMoving,
  ]);

  const renderCtxRef = useRef({
    myThemeId,
    playMode,
    onlineRoom,
    isFfaOnline,
    canShoot,
    activeTurn,
    p1Group,
    p2Group,
    activeShotMoving,
    activeWinnerSlot,
    activeBallInHand,
    activeIsBreakShot,
    activeShooterAimHidden,
    activeShooterCueId,
  });
  renderCtxRef.current = {
    myThemeId,
    playMode,
    onlineRoom,
    isFfaOnline,
    canShoot,
    activeTurn,
    p1Group,
    p2Group,
    activeShotMoving,
    activeWinnerSlot,
    activeBallInHand,
    activeIsBreakShot,
    activeShooterAimHidden,
    activeShooterCueId,
  };

  // =========================================================================
  // ON-DEMAND ZERO-IDLE-OVERHEAD POOL TABLE CANVAS RENDERER
  // =========================================================================
  useEffect(() => {
    requestRenderRef.current();
  }, [
    myThemeId,
    playMode,
    onlineRoom,
    canShoot,
    activeTurn,
    p1Group,
    p2Group,
    activeShotMoving,
    activeWinnerSlot,
    activeBallInHand,
    activeIsBreakShot,
    activeShooterAimHidden,
    activeShooterCueId,
    tableDisplaySize,
    localOnlineMoving,
    shotMoving,
  ]);

  useEffect(() => {
    let rafId = 0;
    let scheduled = false;

    const scheduleDraw = () => {
      dirtyRef.current = true;
      if (!scheduled) {
        scheduled = true;
        rafId = requestAnimationFrame(render);
      }
    };
    requestRenderRef.current = scheduleDraw;

    const render = () => {
      scheduled = false;
      dirtyRef.current = false;

      const canvas = canvasRef.current;
      if (!canvas) {
        scheduleDraw();
        return;
      }
      const dpr = Math.min(window.devicePixelRatio || 1, 1.75);
      if (canvas.width !== Math.round(TABLE_W * dpr) || canvas.height !== Math.round(TABLE_H * dpr)) {
        canvas.width = Math.round(TABLE_W * dpr);
        canvas.height = Math.round(TABLE_H * dpr);
      }
      const ctx = canvas.getContext('2d');
      if (!ctx) return;

      const rc = renderCtxRef.current;

      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, TABLE_W, TABLE_H);

      const theme = getPoolThemeById(rc.myThemeId);

      // 1. Cached Ready-Made Photorealistic Pool Table (IMG_7616_e39a7daa.jpeg, exact 384 x 688 match)
      const tableImg = tableImgRef.current;
      if (tableImg && tableImg.complete && tableImg.naturalWidth > 0) {
        const bgKey = `${theme.id}:${dpr}`;
        if (!cachedBgCanvasRef.current) {
          cachedBgCanvasRef.current = document.createElement('canvas');
        }
        const bgCanvas = cachedBgCanvasRef.current;
        if (cachedBgKeyRef.current !== bgKey) {
          bgCanvas.width = Math.round(TABLE_W * dpr);
          bgCanvas.height = Math.round(TABLE_H * dpr);
          const bgCtx = bgCanvas.getContext('2d');
          if (bgCtx) {
            bgCtx.setTransform(dpr, 0, 0, dpr, 0, 0);
            bgCtx.clearRect(0, 0, TABLE_W, TABLE_H);
            bgCtx.save();
            bgCtx.beginPath();
            bgCtx.roundRect(0, 0, TABLE_W, TABLE_H, 18);
            bgCtx.clip();
            bgCtx.drawImage(tableImg, 0, 0, TABLE_W, TABLE_H);
            if (theme.id !== 'classic_green') {
              bgCtx.save();
              bgCtx.beginPath();
              bgCtx.rect(28, 28, TABLE_W - 56, TABLE_H - 56);
              bgCtx.clip();
              bgCtx.globalCompositeOperation = 'color';
              bgCtx.fillStyle = theme.feltLight;
              bgCtx.fillRect(28, 28, TABLE_W - 56, TABLE_H - 56);
              bgCtx.restore();
            }
            bgCtx.restore();
            cachedBgKeyRef.current = bgKey;
          }
        }
        ctx.drawImage(bgCanvas, 0, 0, TABLE_W, TABLE_H);
      } else {
        ctx.fillStyle = '#0c1322';
        ctx.fillRect(0, 0, TABLE_W, TABLE_H);
      }

      // Ball-in-hand highlight zone
      if (rc.activeBallInHand && rc.canShoot) {
        ctx.save();
        ctx.strokeStyle = 'rgba(250, 204, 21, 0.58)';
        ctx.setLineDash([6, 5]);
        ctx.lineWidth = 1.8;
        ctx.strokeRect(
          FELT_LEFT + 6,
          rc.activeIsBreakShot ? HEAD_STRING_Y - 4 : FELT_TOP + 6,
          FELT_W - 12,
          rc.activeIsBreakShot ? FELT_BOTTOM - HEAD_STRING_Y - 2 : FELT_H - 12
        );
        ctx.restore();
      }

      // Helper for Glossy 3D Phenolic Billiard Balls matching IMG_7609
      const drawGlossyBall = (
        id: number,
        bx: number,
        by: number,
        r: number,
        alpha = 1,
        drawShadow = true
      ) => {
        const spec = BALL_COLORS[id] || { color: '#faf7ef', stripe: false };
        ctx.save();
        if (alpha < 1) ctx.globalAlpha = alpha;

        if (drawShadow) {
          ctx.fillStyle = 'rgba(4, 10, 22, 0.44)';
          ctx.beginPath();
          ctx.arc(bx + 1.8, by + 2.4, r + 0.25, 0, Math.PI * 2);
          ctx.fill();
        }

        ctx.save();
        ctx.beginPath();
        ctx.arc(bx, by, r, 0, Math.PI * 2);
        ctx.clip();

        if (id === 0) {
          ctx.fillStyle = '#faf7ef';
          ctx.fillRect(bx - r, by - r, r * 2, r * 2);
        } else if (spec.stripe) {
          ctx.fillStyle = '#faf7ef';
          ctx.fillRect(bx - r, by - r, r * 2, r * 2);
          ctx.fillStyle = spec.color;
          ctx.fillRect(bx - r, by - r * 0.56, r * 2, r * 1.12);
        } else {
          ctx.fillStyle = spec.color;
          ctx.fillRect(bx - r, by - r, r * 2, r * 2);
        }

        // Rich 3D spherical lighting gradient
        const sphereGrad = ctx.createRadialGradient(
          bx - r * 0.34,
          by - r * 0.36,
          r * 0.08,
          bx + r * 0.14,
          by + r * 0.16,
          r * 1.16
        );
        sphereGrad.addColorStop(0, 'rgba(255,255,255,0.48)');
        sphereGrad.addColorStop(0.42, 'rgba(255,255,255,0)');
        sphereGrad.addColorStop(0.84, 'rgba(0,0,0,0.28)');
        sphereGrad.addColorStop(1, 'rgba(0,0,0,0.5)');
        ctx.fillStyle = sphereGrad;
        ctx.fillRect(bx - r, by - r, r * 2, r * 2);

        // Phenolic resin glossy top-left specular arc + subtle lower rim bounce
        ctx.save();
        ctx.translate(bx - r * 0.34, by - r * 0.36);
        ctx.rotate(-0.58);
        ctx.fillStyle = 'rgba(255,255,255,0.74)';
        ctx.beginPath();
        ctx.ellipse(0, 0, r * 0.28, r * 0.14, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();

        ctx.fillStyle = 'rgba(255,255,255,0.16)';
        ctx.beginPath();
        ctx.arc(bx + r * 0.28, by + r * 0.3, r * 0.2, 0, Math.PI * 2);
        ctx.fill();

        ctx.restore();

        // Crisp subtle outline
        ctx.strokeStyle = 'rgba(8, 12, 22, 0.55)';
        ctx.lineWidth = 0.7;
        ctx.beginPath();
        ctx.arc(bx, by, r, 0, Math.PI * 2);
        ctx.stroke();

        // Crisp number disc (with 6 / 9 underline like IMG_7609)
        if (id > 0 && r >= 4.2) {
          const discR = r * 0.46;
          ctx.fillStyle = '#faf7ef';
          ctx.beginPath();
          ctx.arc(bx, by, discR, 0, Math.PI * 2);
          ctx.fill();

          ctx.fillStyle = '#0f172a';
          ctx.font = `bold ${Math.max(4, Math.round(r * 0.68))}px JetBrains Mono, sans-serif`;
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          ctx.fillText(String(id), bx, by + 0.35);

          if (id === 6 || id === 9) {
            ctx.fillRect(bx - discR * 0.34, by + discR * 0.45, discR * 0.68, 0.7);
          }
        }
        ctx.restore();
      };

      // 6. Track & Animate Pocketed Balls Gliding Smoothly Into Holes (شف كيف الكورة تدخل بالفتحة)
      const currentBalls = ballsRef.current;
      const nowPerf = performance.now();
      const dtRender = Math.min(0.05, Math.max(0.001, (nowPerf - lastRenderFrameAtRef.current) / 1000));
      lastRenderFrameAtRef.current = nowPerf;
      let needsSmoothTick = false;

      // 6b. Smooth 60fps interpolation for opponent cue ball placement (ball-in-hand)
      const cueBall = currentBalls.find((b) => b.id === 0);
      if (
        rc.playMode === 'online' &&
        !rc.canShoot &&
        !rc.activeShotMoving &&
        smoothRemoteCuePosRef.current &&
        cueBall
      ) {
        const { targetX, targetY } = smoothRemoteCuePosRef.current;
        const dx = targetX - cueBall.x;
        const dy = targetY - cueBall.y;
        const dist = Math.hypot(dx, dy);
        if (dist > 0.2 && dist < 140) {
          const alphaCue = 1 - Math.exp(-26 * dtRender);
          cueBall.x += dx * alphaCue;
          cueBall.y += dy * alphaCue;
          cueBall.pocketed = false;
          needsSmoothTick = true;
        } else {
          cueBall.x = targetX;
          cueBall.y = targetY;
          cueBall.pocketed = false;
          smoothRemoteCuePosRef.current = null;
        }
      }

      for (const b of currentBalls) {
        if (!b.pocketed) {
          prevNonPocketedPosRef.current.set(b.id, { x: b.x, y: b.y });
        } else {
          const prevPos = prevNonPocketedPosRef.current.get(b.id);
          if (prevPos) {
            prevNonPocketedPosRef.current.delete(b.id);
            let nearest = POCKETS[0];
            let bestDist = Infinity;
            for (const p of POCKETS) {
              const d2 = (prevPos.x - p.x) ** 2 + (prevPos.y - p.y) ** 2;
              if (d2 < bestDist) {
                bestDist = d2;
                nearest = p;
              }
            }
            sinkingBallsRef.current.push({
              id: b.id,
              startX: prevPos.x,
              startY: prevPos.y,
              targetX: nearest.x,
              targetY: nearest.y,
              startTime: nowPerf,
            });
            if (b.id > 0) {
              const shooterCueId = lastShooterCueIdRef.current || rc.activeShooterCueId;
              const fxMeta = getPocketEffectMetaForCue(shooterCueId);
              if (fxMeta) {
                const dirAngle = Math.atan2(TABLE_H / 2 - nearest.y, TABLE_W / 2 - nearest.x);
                pocketEffectsRef.current.push({
                  id: nextFxIdRef.current++,
                  x: nearest.x,
                  y: nearest.y,
                  dirAngle,
                  fxType: fxMeta.fxType,
                  accentColor: fxMeta.accentColor,
                  startTime: nowPerf,
                  durationMs: 2000,
                  seed: b.id * 17.3 + (nowPerf % 997),
                });
                lastPocketFxAtRef.current = nowPerf;
                poolSound.playPocketFx(shooterCueId);
              }
            }
          }
        }
      }

      if (sinkingBallsRef.current.length > 0) {
        sinkingBallsRef.current = sinkingBallsRef.current.filter((sb) => {
          const rawT = (nowPerf - sb.startTime) / 185;
          if (rawT >= 1) return false;
          const ease = 1 - (1 - rawT) * (1 - rawT);
          const sx = sb.startX + (sb.targetX - sb.startX) * ease;
          const sy = sb.startY + (sb.targetY - sb.startY) * ease;
          const sr = BALL_R * (1 - ease * 0.58);
          const sa = 1 - ease * 0.72;
          drawGlossyBall(sb.id, sx, sy, sr, sa, false);
          return true;
        });
      }

      // 7. Sleek Compact Aim Guide (60fps interpolated for remote players)
      const liveRemoteAim = remoteAimRef.current || rc.onlineRoom?.remoteAim || null;
      let displayAngle = aimAngleRef.current;
      let displayPower = powerNormRef.current;
      if (rc.playMode === 'online' && !rc.canShoot) {
        if (!rc.activeShotMoving && liveRemoteAim) {
          if (!smoothRemoteAimRef.current) {
            smoothRemoteAimRef.current = {
              angle: liveRemoteAim.angle,
              powerNorm: liveRemoteAim.powerNorm,
            };
          } else {
            let diff = (liveRemoteAim.angle - smoothRemoteAimRef.current.angle) % (Math.PI * 2);
            if (diff > Math.PI) diff -= Math.PI * 2;
            if (diff < -Math.PI) diff += Math.PI * 2;
            const powDiff = liveRemoteAim.powerNorm - smoothRemoteAimRef.current.powerNorm;
            if (Math.abs(diff) > 0.0008 || Math.abs(powDiff) > 0.003) {
              const alphaAim = 1 - Math.exp(-26 * dtRender);
              smoothRemoteAimRef.current.angle += diff * alphaAim;
              smoothRemoteAimRef.current.powerNorm += powDiff * alphaAim;
              needsSmoothTick = true;
            } else {
              smoothRemoteAimRef.current.angle = liveRemoteAim.angle;
              smoothRemoteAimRef.current.powerNorm = liveRemoteAim.powerNorm;
            }
          }
          displayAngle = smoothRemoteAimRef.current.angle;
          displayPower = smoothRemoteAimRef.current.powerNorm;
          aimAngleRef.current = displayAngle;
        } else {
          displayAngle = aimAngleRef.current;
          displayPower = 0;
        }
      }

      const shooterGroup =
        rc.playMode === 'online'
          ? rc.onlineRoom?.players.find((p) => p.slot === rc.activeTurn)?.group || null
          : rc.activeTurn === 0
            ? rc.p1Group
            : rc.p2Group;

      const remotePlacingBall =
        rc.playMode === 'online' && !rc.canShoot && rc.activeBallInHand && !liveRemoteAim;

      if (
        !rc.activeShotMoving &&
        rc.activeWinnerSlot === null &&
        !isDraggingCueBallRef.current &&
        !remotePlacingBall &&
        cueBall &&
        !cueBall.pocketed
      ) {
        if (!rc.activeShooterAimHidden) {
          const cleared = rc.isFfaOnline ? true : isGroupCleared(currentBalls, shooterGroup);
          const guide = computeAimGuide(
            currentBalls,
            displayAngle,
            shooterGroup,
            cleared,
            rc.isFfaOnline
          );

          ctx.save();
          ctx.lineCap = 'round';
          // Cue aim ray
          ctx.strokeStyle = 'rgba(10, 15, 28, 0.72)';
          ctx.lineWidth = 3.2;
          ctx.beginPath();
          ctx.moveTo(cueBall.x, cueBall.y);
          ctx.lineTo(guide.endX, guide.endY);
          ctx.stroke();

          ctx.strokeStyle = guide.isIllegalTarget ? '#f87171' : '#ffffff';
          ctx.lineWidth = 1.7;
          ctx.beginPath();
          ctx.moveTo(cueBall.x, cueBall.y);
          ctx.lineTo(guide.endX, guide.endY);
          ctx.stroke();

          // Ghost impact ring
          ctx.strokeStyle = 'rgba(10, 15, 28, 0.72)';
          ctx.lineWidth = 3.0;
          ctx.beginPath();
          ctx.arc(guide.endX, guide.endY, BALL_R, 0, Math.PI * 2);
          ctx.stroke();

          ctx.strokeStyle = guide.isIllegalTarget ? '#f87171' : '#ffffff';
          ctx.lineWidth = 1.6;
          ctx.beginPath();
          ctx.arc(guide.endX, guide.endY, BALL_R, 0, Math.PI * 2);
          ctx.stroke();

          if (guide.hitBall) {
            if (guide.isIllegalTarget) {
              ctx.strokeStyle = '#ef4444';
              ctx.lineWidth = 2.6;
              ctx.beginPath();
              ctx.moveTo(guide.hitBall.x - 5, guide.hitBall.y - 5);
              ctx.lineTo(guide.hitBall.x + 5, guide.hitBall.y + 5);
              ctx.moveTo(guide.hitBall.x + 5, guide.hitBall.y - 5);
              ctx.lineTo(guide.hitBall.x - 5, guide.hitBall.y + 5);
              ctx.stroke();
            }

            if (
              guide.targetPathEndX !== undefined &&
              guide.targetPathEndY !== undefined
            ) {
              ctx.strokeStyle = 'rgba(10, 15, 28, 0.65)';
              ctx.lineWidth = 2.8;
              ctx.beginPath();
              ctx.moveTo(guide.hitBall.x, guide.hitBall.y);
              ctx.lineTo(guide.targetPathEndX, guide.targetPathEndY);
              ctx.stroke();

              ctx.strokeStyle = guide.isIllegalTarget
                ? 'rgba(248, 113, 113, 0.92)'
                : 'rgba(255, 255, 255, 0.96)';
              ctx.lineWidth = 1.7;
              ctx.beginPath();
              ctx.moveTo(guide.hitBall.x, guide.hitBall.y);
              ctx.lineTo(guide.targetPathEndX, guide.targetPathEndY);
              ctx.stroke();

              // Physically accurate post-impact cue-ball deflection path (omitted on straight hits)
              if (guide.cueDeflectEndX !== undefined && guide.cueDeflectEndY !== undefined) {
                ctx.strokeStyle = 'rgba(10, 15, 28, 0.55)';
                ctx.lineWidth = 2.6;
                ctx.beginPath();
                ctx.moveTo(guide.endX, guide.endY);
                ctx.lineTo(guide.cueDeflectEndX, guide.cueDeflectEndY);
                ctx.stroke();

                ctx.strokeStyle = guide.isIllegalTarget
                  ? 'rgba(248, 113, 113, 0.85)'
                  : 'rgba(255, 255, 255, 0.85)';
                ctx.lineWidth = 1.5;
                ctx.beginPath();
                ctx.moveTo(guide.endX, guide.endY);
                ctx.lineTo(guide.cueDeflectEndX, guide.cueDeflectEndY);
                ctx.stroke();
              }
            }
          }
          ctx.restore();
        }
      }

      // 8. Glossy 3D Billiard Balls on Felt
      for (const b of currentBalls) {
        if (b.pocketed) continue;
        drawGlossyBall(b.id, b.x, b.y, BALL_R, 1, true);
        if (b.id === 0 && rc.activeBallInHand && rc.canShoot) {
          ctx.strokeStyle = '#facc15';
          ctx.lineWidth = 2.0;
          ctx.beginPath();
          ctx.arc(b.x, b.y, BALL_R + 4.2, 0, Math.PI * 2);
          ctx.stroke();
        }
      }

      // 8b. Shot Effect Particles
      if (particlesRef.current.length > 0) {
        const dtPart = 0.016;
        particlesRef.current = particlesRef.current.filter((p) => {
          p.x += p.vx * dtPart;
          p.y += p.vy * dtPart;
          p.life -= dtPart;
          if (p.life <= 0) return false;
          ctx.globalAlpha = Math.max(0, p.life / p.maxLife);
          ctx.fillStyle = p.color;
          ctx.beginPath();
          ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
          ctx.fill();
          ctx.globalAlpha = 1;
          return true;
        });
      }

      // 9. Active Shooter's Long Unclipped Cue Stick (on overlay canvas so it extends outside the table!)
      const cueCanvas = cueCanvasRef.current;
      if (cueCanvas) {
        const cueDpr = Math.min(window.devicePixelRatio || 1, 1.5);
        const cueW = TABLE_W + CUE_PAD * 2;
        const cueH = TABLE_H + CUE_PAD * 2;
        if (
          cueCanvas.width !== Math.round(cueW * cueDpr) ||
          cueCanvas.height !== Math.round(cueH * cueDpr)
        ) {
          cueCanvas.width = Math.round(cueW * cueDpr);
          cueCanvas.height = Math.round(cueH * cueDpr);
        }
        const cCtx = cueCanvas.getContext('2d');
        if (cCtx) {
          cCtx.setTransform(cueDpr, 0, 0, cueDpr, 0, 0);
          cCtx.clearRect(0, 0, cueW, cueH);
          if (
            !rc.activeShotMoving &&
            rc.activeWinnerSlot === null &&
            !isDraggingCueBallRef.current &&
            !remotePlacingBall &&
            cueBall &&
            !cueBall.pocketed
          ) {
            const cueSpec = getPoolCueById(rc.activeShooterCueId);
            const pullBackOffset = 14 + displayPower * 52;
            cCtx.save();
            cCtx.translate(CUE_PAD + cueBall.x, CUE_PAD + cueBall.y);
            cCtx.rotate(displayAngle + Math.PI);
            if (!drawCustomCueSpriteCanvas(cCtx, cueSpec.id, pullBackOffset, CUE_LENGTH)) {
              drawCueStickCanvas(cCtx, cueSpec, pullBackOffset, CUE_LENGTH);
            }
            cCtx.restore();
          }

          if (pocketEffectsRef.current.length > 0) {
            cCtx.save();
            cCtx.translate(CUE_PAD, CUE_PAD);
            pocketEffectsRef.current = pocketEffectsRef.current.filter((fx) =>
              drawPocketSpectacleEffect(cCtx, fx, nowPerf)
            );
            cCtx.restore();
          }
        }
      }

      // Only continue animating when balls, particles, sinking animations, pocket effects, or remote aim smoothing are active (0% idle GPU!)
      if (
        rc.activeShotMoving ||
        particlesRef.current.length > 0 ||
        sinkingBallsRef.current.length > 0 ||
        pocketEffectsRef.current.length > 0 ||
        needsSmoothTick ||
        dirtyRef.current
      ) {
        scheduleDraw();
      }
    };

    scheduleDraw();
    return () => cancelAnimationFrame(rafId);
  }, []);

  const pointerToTable = (clientX: number, clientY: number) => {
    const canvas = canvasRef.current;
    if (!canvas) return { x: TABLE_W / 2, y: TABLE_H / 2 };
    const rect = canvas.getBoundingClientRect();
    return {
      x: ((clientX - rect.left) / rect.width) * TABLE_W,
      y: ((clientY - rect.top) / rect.height) * TABLE_H,
    };
  };

  const syncAimOnline = (nextAngle: number, nextPower: number, force = false) => {
    if (playMode !== 'online' || !canShoot) return;
    const now = performance.now();
    if (!force && now - lastAimSentAtRef.current < 25) return;
    lastAimSentAtRef.current = now;
    onSendWs({
      type: 'aim_update',
      angle: nextAngle,
      powerNorm: nextPower,
      spin: spinRef.current,
    });
  };

  const handleCanvasPointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!canShoot) return;
    poolSound.unlock();
    const pos = pointerToTable(e.clientX, e.clientY);
    const cue = ballsRef.current.find((b) => b.id === 0);
    if (!cue || cue.pocketed) return;

    if (activeBallInHand) {
      const distToCue = Math.hypot(pos.x - cue.x, pos.y - cue.y);
      if (distToCue < BALL_R * 3.5) {
        isDraggingCueBallRef.current = true;
        requestRenderRef.current();
        try {
          e.currentTarget.setPointerCapture(e.pointerId);
        } catch {
          // Ignore
        }
        return;
      }
    }

    // Never jump or reset aimAngle on pointerdown; record initial touch for calm tangential drag
    dragAimStateRef.current = {
      active: true,
      pointerId: e.pointerId,
      startPos: pos,
      lastPos: pos,
      moved: false,
      downAt: performance.now(),
    };
    try {
      e.currentTarget.setPointerCapture(e.pointerId);
    } catch {
      // Ignore
    }
  };

  const handleCanvasPointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!canShoot) return;
    const pos = pointerToTable(e.clientX, e.clientY);

    if (isDraggingCueBallRef.current) {
      const clampedX = Math.max(FELT_LEFT + BALL_R + 2, Math.min(FELT_RIGHT - BALL_R - 2, pos.x));
      const minY = activeIsBreakShot ? HEAD_STRING_Y - 4 : FELT_TOP + BALL_R + 2;
      const clampedY = Math.max(minY, Math.min(FELT_BOTTOM - BALL_R - 2, pos.y));
      const cue = ballsRef.current.find((b) => b.id === 0);
      if (cue) {
        let nextX: number | null = null;
        let nextY: number | null = null;
        if (isCueBallPositionValid(clampedX, clampedY, ballsRef.current, activeIsBreakShot)) {
          nextX = clampedX;
          nextY = clampedY;
        } else if (isCueBallPositionValid(clampedX, cue.y, ballsRef.current, activeIsBreakShot)) {
          nextX = clampedX;
          nextY = cue.y;
        } else if (isCueBallPositionValid(cue.x, clampedY, ballsRef.current, activeIsBreakShot)) {
          nextX = cue.x;
          nextY = clampedY;
        } else if (!activeIsBreakShot) {
          const near = findNearestValidCueSpot(ballsRef.current, clampedX, clampedY);
          nextX = near.x;
          nextY = near.y;
        }
        if (nextX !== null && nextY !== null) {
          cue.x = nextX;
          cue.y = nextY;
          requestRenderRef.current();
          if (playMode === 'online') {
            const now = performance.now();
            if (now - lastAimSentAtRef.current > 25) {
              lastAimSentAtRef.current = now;
              onSendWs({ type: 'place_cue_ball', x: nextX, y: nextY });
            }
          } else {
            setBalls([...ballsRef.current]);
          }
        }
      }
      return;
    }

    const d = dragAimStateRef.current;
    if (!d.active) return;
    if (d.pointerId !== null && d.pointerId !== e.pointerId) return;

    const cue = ballsRef.current.find((b) => b.id === 0);
    if (!cue || cue.pocketed) return;

    const moveX = pos.x - d.lastPos.x;
    const moveY = pos.y - d.lastPos.y;
    d.lastPos = pos;

    if (!d.moved && Math.hypot(pos.x - d.startPos.x, pos.y - d.startPos.y) > 4) {
      d.moved = true;
    }

    // Calm damped tangential rotation: natural steady speed anywhere on table, never twitchy or fast
    const distFromCue = Math.hypot(pos.x - cue.x, pos.y - cue.y);
    if (distFromCue > 8) {
      const ux = (pos.x - cue.x) / distFromCue;
      const uy = (pos.y - cue.y) / distFromCue;
      const tangent = -uy * moveX + ux * moveY;
      const effectiveRadius = Math.max(178, distFromCue * 1.55);
      aimAngleRef.current += tangent / effectiveRadius;
      requestRenderRef.current();
      syncAimOnline(aimAngleRef.current, powerNormRef.current);
    }
  };

  const handleCanvasPointerUp = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (isDraggingCueBallRef.current) {
      isDraggingCueBallRef.current = false;
      requestRenderRef.current();
      const cue = ballsRef.current.find((b) => b.id === 0);
      if (cue && playMode === 'online') {
        onSendWs({ type: 'place_cue_ball', x: cue.x, y: cue.y });
      }
    }

    const d = dragAimStateRef.current;
    if (d.active && (d.pointerId === null || d.pointerId === e.pointerId)) {
      const cue = ballsRef.current.find((b) => b.id === 0);
      // Only snap directly on a deliberate quick tap onto a colored target ball when tapToAim is on
      if (
        tapToAim &&
        canShoot &&
        cue &&
        !cue.pocketed &&
        !d.moved &&
        e.type === 'pointerup' &&
        performance.now() - d.downAt < 260
      ) {
        const pos = pointerToTable(e.clientX, e.clientY);
        const tappedBall = ballsRef.current.find(
          (b) => b.id > 0 && !b.pocketed && Math.hypot(pos.x - b.x, pos.y - b.y) <= BALL_R * 2.8
        );
        if (tappedBall) {
          aimAngleRef.current = Math.atan2(tappedBall.y - cue.y, tappedBall.x - cue.x);
          requestRenderRef.current();
        }
      }
      d.active = false;
      d.pointerId = null;
      syncAimOnline(aimAngleRef.current, powerNormRef.current, true);
    }

    if (e.currentTarget.hasPointerCapture(e.pointerId)) {
      e.currentTarget.releasePointerCapture(e.pointerId);
    }
  };

  // Bulletproof Vertical Power Slider Handlers (zero stuck state across touch/WebView)
  const finishPowerDrag = useCallback(() => {
    if (!isDraggingPowerRef.current) return;
    isDraggingPowerRef.current = false;
    powerPointerIdRef.current = null;
    const p = powerNormRef.current;
    if (p >= 0.06 && canShoot) {
      executeShot(aimAngleRef.current, p, spinRef.current);
    } else {
      powerNormRef.current = 0;
      setPowerNorm(0);
      syncAimOnline(aimAngleRef.current, 0, true);
    }
  }, [canShoot, executeShot]);

  useEffect(() => {
    if (!canShoot && isDraggingPowerRef.current) {
      isDraggingPowerRef.current = false;
      powerPointerIdRef.current = null;
      powerNormRef.current = 0;
      setPowerNorm(0);
    }
  }, [canShoot]);

  useEffect(() => {
    const onWindowPointerEnd = (ev: PointerEvent) => {
      if (!isDraggingPowerRef.current) return;
      if (powerPointerIdRef.current !== null && ev.pointerId !== powerPointerIdRef.current) return;
      finishPowerDrag();
    };
    window.addEventListener('pointerup', onWindowPointerEnd);
    window.addEventListener('pointercancel', onWindowPointerEnd);
    return () => {
      window.removeEventListener('pointerup', onWindowPointerEnd);
      window.removeEventListener('pointercancel', onWindowPointerEnd);
    };
  }, [finishPowerDrag]);

  const handlePowerPointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!canShoot) return;
    e.preventDefault();
    e.stopPropagation();
    poolSound.unlock();
    isDraggingPowerRef.current = true;
    powerPointerIdRef.current = e.pointerId;
    powerStartYRef.current = e.clientY;
    powerNormRef.current = 0;
    setPowerNorm(0);
    try {
      e.currentTarget.setPointerCapture(e.pointerId);
    } catch {
      // Ignore
    }
  };

  const handlePowerPointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!isDraggingPowerRef.current || !canShoot) return;
    if (powerPointerIdRef.current !== null && e.pointerId !== powerPointerIdRef.current) return;
    const trackH = powerTrackRef.current?.clientHeight || 190;
    const deltaY = e.clientY - powerStartYRef.current;
    if (deltaY <= 0) {
      if (powerNormRef.current !== 0) {
        powerNormRef.current = 0;
        setPowerNorm(0);
        syncAimOnline(aimAngleRef.current, 0);
      }
      return;
    }
    const pullRange = Math.max(58, Math.min(136, trackH * 0.58));
    const nextP = Math.min(1, deltaY / pullRange);
    powerNormRef.current = nextP;
    setPowerNorm(nextP);
    requestRenderRef.current();
    syncAimOnline(aimAngleRef.current, nextP);
  };

  const handlePowerPointerUp = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!isDraggingPowerRef.current) return;
    if (powerPointerIdRef.current !== null && e.pointerId !== powerPointerIdRef.current) return;
    try {
      if (e.currentTarget.hasPointerCapture(e.pointerId)) {
        e.currentTarget.releasePointerCapture(e.pointerId);
      }
    } catch {
      // Ignore
    }
    finishPowerDrag();
  };

  const nudgeAim = useCallback(
    (deltaRad: number) => {
      if (!canShoot) return;
      const next = aimAngleRef.current + deltaRad;
      aimAngleRef.current = next;
      requestRenderRef.current();
      syncAimOnline(next, powerNormRef.current);
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [canShoot]
  );

  const startFineAimHold = (deltaRad: number) => {
    nudgeAim(deltaRad);
    if (fineAimIntervalRef.current) clearInterval(fineAimIntervalRef.current);
    fineAimIntervalRef.current = setInterval(() => nudgeAim(deltaRad), 45);
  };

  const stopFineAimHold = () => {
    if (fineAimIntervalRef.current) {
      clearInterval(fineAimIntervalRef.current);
      fineAimIntervalRef.current = null;
    }
  };

  const handlePlayAgain = () => {
    clearScheduledEndModal();
    sinkingBallsRef.current = [];
    pocketEffectsRef.current = [];
    prevNonPocketedPosRef.current.clear();
    if (playMode === 'online') {
      onSendWs({ type: 'rematch', cueId: myCueId });
      setShowEndModal(false);
      return;
    }
    const fresh = createInitialPoolBalls();
    ballsRef.current = fresh;
    setBalls(fresh);
    setPocketedOrder([]);
    setTurn(0);
    setP1Group(null);
    setP2Group(null);
    setBallInHand(false);
    setIsBreakShot(true);
    setShotMoving(false);
    setWinnerSlot(null);
    setWinReason(null);
    setMatchReward(null);
    rewardedMatchRef.current = null;
    setShowEndModal(false);
    setPowerNorm(0);
    powerNormRef.current = 0;
    aimAngleRef.current = -Math.PI / 2;
    setStatusMessage('دورك - اسحب للتصويب ثم أطلق من شريط القوة');
  };

  const handleResign = () => {
    setResignConfirmOpen(false);
    setMenuOpen(false);
    if (playMode === 'online') {
      onSendWs({ type: 'resign' });
      if (isFfaOnline) {
        onLeaveOnlineRoom();
      }
      return;
    }
    poolSound.playLose();
    const loser: 0 | 1 = playMode === 'bot' ? 0 : activeTurn === 1 ? 1 : 0;
    const winner: 0 | 1 = loser === 0 ? 1 : 0;
    const winnerName = winner === 0 ? p1Info.name : p2Info.name;
    setWinnerSlot(winner);
    setWinReason(
      playMode === 'bot'
        ? `انسحبت من المباراة — فاز ${winnerName}`
        : `انسحب ${loser === 0 ? p1Info.name : p2Info.name} — فاز ${winnerName}`
    );
    setStatusMessage(`🏆 فاز ${winnerName}!`);
    scheduleEndModal();
  };

  const handleSendEmote = (text: string) => {
    setEmotePickerOpen(false);
    if (playMode === 'online') {
      onSendWs({ type: 'emote', text });
      return;
    }
    if (activeTurn === 1 && playMode === 'local') {
      setP2Bubble(text);
      setTimeout(() => setP2Bubble(null), 2600);
    } else {
      setP1Bubble(text);
      setTimeout(() => setP1Bubble(null), 2600);
    }
  };

  const handleToggleAimGuide = useCallback(() => {
    setShowAimGuide((prev) => {
      const nextShow = !prev;
      if (playMode === 'online' && !amISpectator) {
        onSendWs({ type: 'toggle_aim_hidden', aimHidden: !nextShow });
      }
      return nextShow;
    });
  }, [playMode, amISpectator, onSendWs]);

  const modalCurrentCueId =
    playMode === 'local' && activeTurn === 1 ? p2LocalCueId : myCueId;

  const isP1Turn = activeWinnerSlot === null && activeTurn === (playMode === 'online' ? mySlot : 0);
  const isP2Turn = activeWinnerSlot === null && activeTurn === (playMode === 'online' ? oppSlot : 1);

  return (
    <div
      onPointerDownCapture={() => poolSound.unlock()}
      className="animate-screen-in relative flex h-dvh max-h-dvh w-full flex-col items-center justify-between overflow-hidden overscroll-none touch-none px-1.5 py-1.5 text-white sm:px-3"
      style={{
        backgroundImage: `linear-gradient(180deg, rgba(10, 4, 6, 0.16) 0%, rgba(10, 4, 6, 0.24) 100%), url(${poolBgImgUrl})`,
        backgroundSize: 'cover',
        backgroundPosition: 'center',
        backgroundRepeat: 'no-repeat',
        backgroundColor: '#1a0709',
      }}
    >
      <main className="relative z-10 flex h-full min-h-0 w-full max-w-[490px] flex-1 flex-col justify-between gap-1">
        <div className="flex w-full shrink-0 justify-end px-1 pt-0.5">
          <div
            dir="rtl"
            className="inline-flex min-h-7 items-center gap-1.5 rounded-full border border-sky-300/50 bg-[#101a2b] px-3 py-1 text-xs font-black text-white shadow-lg"
            aria-label={gems >= 999999999999 ? "رصيد الجواهر لا نهائي" : `رصيد الجواهر: ${gems.toLocaleString("en-US")}`}
          >
            <Gem className="h-4 w-4 shrink-0 text-sky-300" />
            <span>{gems >= 999999999999 ? "∞" : gems.toLocaleString("en-US", { notation: "compact", maximumFractionDigits: 1 })}</span>
          </div>
        </div>
        {/* TOP HUD BAR: P1 + 7 Slots | Center Balls | P2 + 7 Slots */}
        <header dir="ltr" className="relative z-30 flex w-full items-start justify-between gap-1 pt-0.5">
          {/* Left Menu Button (•••) */}
          <div className="relative">
            <button
              type="button"
              onClick={() => setMenuOpen((v) => !v)}
              aria-label="خيارات اللعبة"
              className="mt-1 flex h-8 w-7 shrink-0 cursor-pointer items-center justify-center rounded-xl border border-white/15 bg-white/8 text-white hover:bg-white/15 sm:w-8"
            >
              <MoreHorizontal className="h-4 w-4" />
            </button>

            {menuOpen && (
              <div
                dir="rtl"
                className="animate-banner-pop absolute left-0 top-10 z-40 w-48 overflow-hidden rounded-2xl border border-white/15 bg-[#161e30] py-1.5 text-xs font-bold text-white shadow-2xl"
              >
                <button
                  type="button"
                  onClick={() => {
                    setMenuOpen(false);
                    setInfoModalOpen(true);
                  }}
                  className="flex w-full cursor-pointer items-center gap-2.5 px-3.5 py-2.5 text-right hover:bg-white/8"
                >
                  <Info className="h-4 w-4 text-sky-400" />
                  <span>بيانات اللعبة</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setMenuOpen(false);
                    setSettingsModalOpen(true);
                  }}
                  className="flex w-full cursor-pointer items-center gap-2.5 px-3.5 py-2.5 text-right hover:bg-white/8"
                >
                  <Settings className="h-4 w-4 text-amber-400" />
                  <span>الإعدادات</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setTapToAim((v) => !v);
                    setMenuOpen(false);
                  }}
                  className="flex w-full cursor-pointer items-center justify-between px-3.5 py-2.5 text-right hover:bg-white/8"
                >
                  <span>اضغط للتصويب</span>
                  <span
                    className={`rounded-md px-1.5 py-0.5 text-[10px] font-black ${
                      tapToAim ? 'bg-emerald-500/25 text-emerald-300' : 'bg-white/10 text-white/60'
                    }`}
                  >
                    {tapToAim ? 'تشغيل' : 'إيقاف'}
                  </span>
                </button>
                <button
                  type="button"
                  onClick={onToggleMute}
                  className="flex w-full cursor-pointer items-center justify-between px-3.5 py-2.5 text-right hover:bg-white/8"
                >
                  <span>الصوت</span>
                  {muted ? (
                    <VolumeX className="h-4 w-4 text-rose-400" />
                  ) : (
                    <Volume2 className="h-4 w-4 text-emerald-400" />
                  )}
                </button>
                {!amISpectator && activeWinnerSlot === null && (
                  <button
                    type="button"
                    onClick={() => {
                      setMenuOpen(false);
                      setResignConfirmOpen(true);
                    }}
                    className="flex w-full cursor-pointer items-center gap-2.5 border-t border-white/10 px-3.5 py-2.5 text-right text-rose-400 hover:bg-rose-500/10"
                  >
                    <Flag className="h-4 w-4" />
                    <span>استسلام</span>
                  </button>
                )}
              </div>
            )}
          </div>

          {/* Center HUD: FFA (3-4 Players stacked left/right) | 2v2 Teams (stacked under each other) | 1v1 */}
          {isFfaOnline && onlineRoom ? (() => {
            const ordered = [...onlineRoom.players].sort((a, b) => a.slot - b.slot);
            const splitAt = Math.ceil(ordered.length / 2);
            const leftPlayers = ordered.slice(0, splitAt);
            const rightPlayers = ordered.slice(splitAt);
            const paletteFor = (slot: number) =>
              slot === 0
                ? 'from-sky-500 to-blue-800'
                : slot === 1
                  ? 'from-rose-500 to-red-800'
                  : slot === 2
                    ? 'from-emerald-500 to-teal-800'
                    : 'from-amber-500 to-orange-800';
            const showTimer =
              onlineRoom.status === 'playing' &&
              !activeShotMoving &&
              onlineRoom.turnStartedAt != null;

            return (
              <div className="flex flex-1 items-start justify-center gap-1 sm:gap-2">
                {/* LEFT STACKED PLAYERS */}
                <div className="flex min-w-0 flex-1 flex-col items-end gap-1">
                  {leftPlayers.map((p) => {
                    const isTurn = activeWinnerSlot === null && activeTurn === p.slot;
                    const bubble = slotBubbles[p.slot];
                    return (
                      <div
                        key={p.id}
                        className={`relative flex w-full items-center justify-end gap-1 ${
                          p.resigned ? 'opacity-40' : ''
                        }`}
                      >
                        {bubble && <ReactionBubble text={bubble} align="right" />}
                        <div
                          className={`flex min-w-0 flex-1 items-center justify-between gap-1 rounded-lg border px-1.5 py-0.5 shadow-inner ${
                            isTurn
                              ? 'border-emerald-400/75 bg-emerald-950/55'
                              : 'border-white/12 bg-[#0c1322]/90'
                          }`}
                        >
                          <span className="shrink-0 rounded bg-amber-400/20 px-1 text-[9px] font-black text-amber-300">
                            {p.score ?? 0}
                          </span>
                          <span className="truncate text-[10px] font-black text-white">
                            {p.name}
                          </span>
                        </div>
                        <PlayerAvatarBox
                          compact
                          label={p.isBot ? '🤖' : p.name.slice(0, 1)}
                          isActiveTurn={isTurn}
                          showCountdown={showTimer}
                          timeFraction={turnTimeFraction}
                          gradientClass={paletteFor(p.slot)}
                        />
                      </div>
                    );
                  })}
                </div>

                {/* CENTER VS */}
                <div className="flex shrink-0 flex-col items-center gap-0.5 pt-0.5">
                  <div className="flex h-8 w-8 items-center justify-center rounded-xl border border-white/15 bg-[#121a2d] shadow-md sm:h-9 sm:w-9">
                    <span className="text-[11px] font-black tracking-wider text-amber-400 sm:text-xs">
                      VS
                    </span>
                  </div>
                  {canShoot && !amISpectator && (
                    <span className="rounded-full bg-emerald-400 px-1.5 py-0.5 text-[8px] font-black text-[#0a101d]">
                      دورك
                    </span>
                  )}
                </div>

                {/* RIGHT STACKED PLAYERS */}
                <div className="flex min-w-0 flex-1 flex-col items-start gap-1">
                  {rightPlayers.map((p) => {
                    const isTurn = activeWinnerSlot === null && activeTurn === p.slot;
                    const bubble = slotBubbles[p.slot];
                    return (
                      <div
                        key={p.id}
                        className={`relative flex w-full items-center justify-start gap-1 ${
                          p.resigned ? 'opacity-40' : ''
                        }`}
                      >
                        {bubble && <ReactionBubble text={bubble} align="left" />}
                        <PlayerAvatarBox
                          compact
                          label={p.isBot ? '🤖' : p.name.slice(0, 1)}
                          isActiveTurn={isTurn}
                          showCountdown={showTimer}
                          timeFraction={turnTimeFraction}
                          gradientClass={paletteFor(p.slot)}
                        />
                        <div
                          className={`flex min-w-0 flex-1 items-center justify-between gap-1 rounded-lg border px-1.5 py-0.5 shadow-inner ${
                            isTurn
                              ? 'border-emerald-400/75 bg-emerald-950/55'
                              : 'border-white/12 bg-[#0c1322]/90'
                          }`}
                        >
                          <span className="truncate text-[10px] font-black text-white">
                            {p.name}
                          </span>
                          <span className="shrink-0 rounded bg-amber-400/20 px-1 text-[9px] font-black text-amber-300">
                            {p.score ?? 0}
                          </span>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            );
          })() : is2v2Online && onlineRoom ? (() => {
            const myTeamSide: 0 | 1 = amISpectator ? 0 : myTeam;
            const oppTeamSide: 0 | 1 = myTeamSide === 0 ? 1 : 0;
            const t1Players = onlineRoom.players
              .filter((p) => (p.team ?? 0) === myTeamSide)
              .sort((a, b) => a.slot - b.slot);
            const t2Players = onlineRoom.players
              .filter((p) => (p.team ?? 1) === oppTeamSide)
              .sort((a, b) => a.slot - b.slot);
            const t1Group = t1Players[0]?.group || null;
            const t2Group = t2Players[0]?.group || null;
            const showTimer =
              onlineRoom.status === 'playing' &&
              !activeShotMoving &&
              onlineRoom.turnStartedAt != null;

            return (
              <div className="flex flex-1 items-start justify-center gap-1 sm:gap-2">
                {/* TEAM 1 (LEFT SIDE - PLAYERS STACKED VERTICALLY) */}
                <div className="flex min-w-0 flex-1 flex-col items-end gap-1">
                  {t1Players.map((p) => {
                    const isTurn = activeWinnerSlot === null && activeTurn === p.slot;
                    const bubble = slotBubbles[p.slot];
                    return (
                      <div
                        key={p.id}
                        className={`relative flex w-full items-center justify-end gap-1 ${
                          p.resigned ? 'opacity-45' : ''
                        }`}
                      >
                        {bubble && <ReactionBubble text={bubble} align="right" />}
                        <div
                          className={`flex min-w-0 flex-1 items-center justify-between gap-1 rounded-lg border px-1.5 py-0.5 shadow-inner ${
                            isTurn
                              ? 'border-emerald-400/75 bg-emerald-950/55'
                              : 'border-white/12 bg-[#0c1322]/90'
                          }`}
                        >
                          <span className="h-1.5 w-1.5 shrink-0 rounded-full bg-sky-400" />
                          <span className="truncate text-[10px] font-black text-white">
                            {p.name}
                          </span>
                        </div>
                        <PlayerAvatarBox
                          compact
                          label={p.isBot ? '🤖' : p.name.slice(0, 1)}
                          isActiveTurn={isTurn}
                          showCountdown={showTimer}
                          timeFraction={turnTimeFraction}
                          gradientClass="from-sky-500 to-blue-800"
                        />
                      </div>
                    );
                  })}
                  <PlayerGroupSlots group={t1Group} balls={activeBalls} align="right" />
                </div>

                {/* CENTER VS */}
                <div className="flex shrink-0 flex-col items-center gap-0.5 pt-0.5">
                  <div className="flex h-8 w-8 items-center justify-center rounded-xl border border-white/15 bg-[#121a2d] shadow-md sm:h-9 sm:w-9">
                    <span className="text-[11px] font-black tracking-wider text-amber-400 sm:text-xs">
                      VS
                    </span>
                  </div>
                  {canShoot && !amISpectator && (
                    <span className="rounded-full bg-emerald-400 px-1.5 py-0.5 text-[8px] font-black text-[#0a101d]">
                      دورك
                    </span>
                  )}
                </div>

                {/* TEAM 2 (RIGHT SIDE - PLAYERS STACKED VERTICALLY) */}
                <div className="flex min-w-0 flex-1 flex-col items-start gap-1">
                  {t2Players.map((p) => {
                    const isTurn = activeWinnerSlot === null && activeTurn === p.slot;
                    const bubble = slotBubbles[p.slot];
                    return (
                      <div
                        key={p.id}
                        className={`relative flex w-full items-center justify-start gap-1 ${
                          p.resigned ? 'opacity-45' : ''
                        }`}
                      >
                        {bubble && <ReactionBubble text={bubble} align="left" />}
                        <PlayerAvatarBox
                          compact
                          label={p.isBot ? '🤖' : p.name.slice(0, 1)}
                          isActiveTurn={isTurn}
                          showCountdown={showTimer}
                          timeFraction={turnTimeFraction}
                          gradientClass="from-rose-500 to-red-800"
                        />
                        <div
                          className={`flex min-w-0 flex-1 items-center justify-between gap-1 rounded-lg border px-1.5 py-0.5 shadow-inner ${
                            isTurn
                              ? 'border-emerald-400/75 bg-emerald-950/55'
                              : 'border-white/12 bg-[#0c1322]/90'
                          }`}
                        >
                          <span className="truncate text-[10px] font-black text-white">
                            {p.name}
                          </span>
                          <span className="h-1.5 w-1.5 shrink-0 rounded-full bg-rose-400" />
                        </div>
                      </div>
                    );
                  })}
                  <PlayerGroupSlots group={t2Group} balls={activeBalls} align="left" />
                </div>
              </div>
            );
          })() : (
          <div className="flex flex-1 items-start justify-center gap-1 sm:gap-2">
            {/* PLAYER 1 */}
            <div className="relative flex min-w-0 flex-1 flex-col items-end gap-1">
              {p1Bubble && <ReactionBubble text={p1Bubble} align="right" />}

              <div className="flex w-full items-center justify-end gap-1">
                <div className="flex min-w-0 flex-1 flex-col items-end">
                  <div className="flex w-full items-center justify-between gap-1 rounded-lg border border-white/12 bg-[#0c1322]/90 px-1.5 py-0.5 shadow-inner">
                    <span className="flex h-3.5 w-3.5 shrink-0 items-center justify-center rounded-full bg-amber-400 text-[8px] font-black text-[#111827]">
                      ★
                    </span>
                    <span className="truncate text-[10px] font-black text-white sm:text-[11px]">
                      {p1Info.name}
                    </span>
                  </div>
                </div>

                <PlayerAvatarBox
                  label={p1Info.name.slice(0, 1)}
                  isActiveTurn={isP1Turn}
                  showCountdown={
                    playMode === 'online' &&
                    onlineRoom?.status === 'playing' &&
                    !activeShotMoving &&
                    onlineRoom?.turnStartedAt != null
                  }
                  timeFraction={turnTimeFraction}
                  gradientClass="from-sky-500 to-blue-800"
                />
              </div>

              <PlayerGroupSlots group={p1Info.group} balls={activeBalls} align="right" />
            </div>

            {/* CENTER VS BADGE */}
            <div className="flex shrink-0 flex-col items-center gap-0.5 pt-0.5">
              <div className="flex h-9 w-9 items-center justify-center rounded-xl border border-white/15 bg-[#121a2d] shadow-md sm:h-10 sm:w-10">
                <span className="text-xs font-black tracking-wider text-amber-400 sm:text-sm">
                  VS
                </span>
              </div>
              {isP1Turn && !amISpectator && (
                <span className="rounded-full bg-emerald-400 px-1.5 py-0.5 text-[8px] font-black text-[#0a101d]">
                  دورك
                </span>
              )}
            </div>

            {/* PLAYER 2 */}
            <div className="relative flex min-w-0 flex-1 flex-col items-start gap-1">
              {p2Bubble && <ReactionBubble text={p2Bubble} align="left" />}

              <div className="flex w-full items-center justify-start gap-1">
                <PlayerAvatarBox
                  label={playMode === 'bot' ? '🤖' : p2Info.name.slice(0, 1)}
                  isActiveTurn={isP2Turn}
                  showCountdown={
                    playMode === 'online' &&
                    onlineRoom?.status === 'playing' &&
                    !activeShotMoving &&
                    onlineRoom?.turnStartedAt != null
                  }
                  timeFraction={turnTimeFraction}
                  gradientClass="from-rose-500 to-red-800"
                />

                <div className="flex min-w-0 flex-1 flex-col items-start">
                  <div className="flex w-full items-center justify-between gap-1 rounded-lg border border-white/12 bg-[#0c1322]/90 px-1.5 py-0.5 shadow-inner">
                    <span className="truncate text-[10px] font-black text-white sm:text-[11px]">
                      {p2Info.name}
                    </span>
                    <span className="flex h-3.5 w-3.5 shrink-0 items-center justify-center rounded-full bg-amber-400 text-[8px] font-black text-[#111827]">
                      ★
                    </span>
                  </div>
                </div>
              </div>

              <PlayerGroupSlots group={p2Info.group} balls={activeBalls} align="left" />
            </div>
          </div>
          )}

          {/* Right spacer for symmetrical centering */}
          <div className="w-7 shrink-0 sm:w-8" aria-hidden="true" />
        </header>

        {/* Opponent Cue Switch Toast */}
        {cueToast && (
          <div className="animate-banner-pop mx-auto rounded-full border border-sky-400/40 bg-sky-500/20 px-3.5 py-0.5 text-center text-[10px] font-black text-sky-200 shadow-md">
            ✨ {cueToast}
          </div>
        )}

        {/* Status Message Pill */}
        <div className="flex justify-center">
          <div className="rounded-full border border-white/12 bg-black/45 px-3.5 py-0.5 text-center text-[11px] font-extrabold text-white/95 shadow-inner">
            {activeStatusMessage}
          </div>
        </div>

        {/* MAIN LARGE PORTRAIT TABLE AREA */}
        <div dir="ltr" className="relative flex min-h-0 flex-1 items-center justify-center gap-1 sm:gap-2">
          {/* LEFT COMPACT CONTROLS: ⭐ العناصر + Vertical Power Slider */}
          <div className="flex w-[38px] shrink-0 flex-col items-center justify-center gap-2.5 sm:w-[46px]">
            <button
              type="button"
              onClick={() => setItemsModalOpen(true)}
              className="flex cursor-pointer flex-col items-center gap-0.5"
              title="العناصر"
            >
              <div className="flex h-9 w-9 items-center justify-center rounded-full border-2 border-amber-400/80 bg-[#192338] text-amber-300 shadow-lg transition hover:scale-105 sm:h-10 sm:w-10">
                <Star className="h-4 w-4 fill-amber-300 sm:h-5 sm:w-5" />
              </div>
              <span className="text-[8px] font-black text-white/90 sm:text-[9px]">العناصر</span>
            </button>

            <div className="flex flex-col items-center gap-1">
              <div
                ref={powerTrackRef}
                onPointerDown={handlePowerPointerDown}
                onPointerMove={handlePowerPointerMove}
                onPointerUp={handlePowerPointerUp}
                onPointerCancel={handlePowerPointerUp}
                onLostPointerCapture={handlePowerPointerUp}
                className={`relative flex h-[min(215px,30dvh)] w-7 touch-none select-none overscroll-none flex-col items-center rounded-2xl border-[2.5px] border-[#64748b]/65 bg-[#090d14] p-[3px] shadow-[inset_0_2px_8px_rgba(0,0,0,0.85),0_6px_16px_rgba(0,0,0,0.55)] sm:h-[250px] sm:w-8 ${
                  canShoot ? 'cursor-ns-resize' : 'opacity-45'
                }`}
              >
                <div
                  className="relative h-full w-full overflow-hidden rounded-[11px]"
                  style={{
                    background:
                      'linear-gradient(180deg, #355e28 0%, #5b6a24 32%, #87551c 64%, #a83c1c 86%, #8f2213 100%)',
                  }}
                >
                  {/* 7 power segment tick lines matching reference video */}
                  {[14.3, 28.6, 42.9, 57.1, 71.4, 85.7].map((pct) => (
                    <div
                      key={pct}
                      className="pointer-events-none absolute inset-x-0 h-[2px] bg-black/55 shadow-[0_1px_0_rgba(255,255,255,0.08)]"
                      style={{ top: `${pct}%` }}
                    />
                  ))}

                  {/* Vertical miniature cue inside power slider that slides down 1:1 when pulling */}
                  <div
                    className="pointer-events-none absolute left-1/2 top-[3%] h-[94%] w-[10px] -translate-x-1/2"
                    style={{
                      transform: `translateY(${Math.round(powerNorm * 72)}%)`,
                    }}
                  >
                    <svg
                      viewBox="0 0 12 200"
                      className="h-full w-full drop-shadow-[0_1px_2px_rgba(0,0,0,0.85)]"
                      preserveAspectRatio="none"
                    >
                      <defs>
                        <linearGradient id="sliderCueWood" x1="0" y1="0" x2="1" y2="0">
                          <stop offset="0%" stopColor="#924c22" />
                          <stop offset="45%" stopColor="#d89b5d" />
                          <stop offset="100%" stopColor="#5e2a10" />
                        </linearGradient>
                        <linearGradient id="sliderCueShaft" x1="0" y1="0" x2="1" y2="0">
                          <stop offset="0%" stopColor="#c7a06e" />
                          <stop offset="45%" stopColor="#f6dfb7" />
                          <stop offset="100%" stopColor="#a27848" />
                        </linearGradient>
                      </defs>
                      {/* Blue chalk tip & white ferrule */}
                      <rect x="4.5" y="0" width="3" height="3.5" rx="1" fill="#38bdf8" />
                      <rect x="4.4" y="3.5" width="3.2" height="5" fill="#f8fafc" />
                      {/* Tapered maple shaft */}
                      <polygon points="4.4,8.5 7.6,8.5 8.5,112 3.5,112" fill="url(#sliderCueShaft)" />
                      {/* Joint ring */}
                      <rect x="3.4" y="112" width="5.2" height="4" fill="#18181b" />
                      {/* Warm wood butt */}
                      <polygon points="3.4,116 8.6,116 9.5,195 2.5,195" fill="url(#sliderCueWood)" />
                      {/* Bottom bumper */}
                      <rect x="2.7" y="195" width="6.6" height="5" rx="1.5" fill="#0f172a" />
                    </svg>
                  </div>
                </div>
              </div>
              <span className="text-[8px] font-bold text-white/65">اسحب</span>
            </div>
          </div>

          {/* CENTER: HUGE PORTRAIT POOL TABLE + ATTACHED RIGHT TRANSPARENT BALL RETURN RAIL */}
          <div
            ref={tableContainerRef}
            className="relative flex h-full min-h-0 min-w-0 flex-1 items-center justify-center"
          >
            <div className="relative flex max-h-full max-w-full items-center justify-center">
              <div
                className="relative shrink-0"
                style={{
                  width: `${tableDisplaySize.w}px`,
                  height: `${tableDisplaySize.h}px`,
                }}
              >
                <canvas
                  ref={canvasRef}
                  onPointerDown={handleCanvasPointerDown}
                  onPointerMove={handleCanvasPointerMove}
                  onPointerUp={handleCanvasPointerUp}
                  onPointerCancel={handleCanvasPointerUp}
                  onLostPointerCapture={handleCanvasPointerUp}
                  onContextMenu={(e) => e.preventDefault()}
                  className="block h-full w-full touch-none select-none overscroll-none rounded-[18px] shadow-[0_20px_50px_rgba(0,0,0,0.75)]"
                />
                <canvas
                  ref={cueCanvasRef}
                  aria-hidden="true"
                  className="pointer-events-none absolute z-20 select-none"
                  style={{
                    left: `${(-CUE_PAD / TABLE_W) * 100}%`,
                    top: `${(-CUE_PAD / TABLE_H) * 100}%`,
                    width: `${((TABLE_W + CUE_PAD * 2) / TABLE_W) * 100}%`,
                    height: `${((TABLE_H + CUE_PAD * 2) / TABLE_H) * 100}%`,
                  }}
                />
              </div>

              {/* TRANSPARENT CURVED BALL-RETURN RAIL ON RIGHT EDGE OF TABLE */}
              <div
                aria-label="الكرات المدخلة"
                style={{ height: `${Math.round(tableDisplaySize.h * 0.64)}px` }}
                className="relative -ml-1 flex max-h-[420px] w-6 shrink-0 flex-col items-center justify-end self-center overflow-hidden rounded-r-2xl border-2 border-l-0 border-slate-300/45 bg-gradient-to-b from-white/12 via-white/6 to-white/14 py-1.5 shadow-[inset_0_0_8px_rgba(255,255,255,0.2)] backdrop-blur-[2px] sm:w-7"
              >
                <div className="pointer-events-none absolute -left-2 top-0 h-3 w-7 border-b-2 border-t-2 border-slate-300/45 bg-white/10" />
                <div className="flex flex-col-reverse items-center gap-0.5 overflow-y-auto px-0.5">
                  {activePocketedOrder.map((ballId) => (
                    <GlossyBallMini key={ballId} id={ballId} size={16} />
                  ))}
                </div>
              </div>
            </div>
          </div>

          {/* RIGHT COMPACT CONTROLS: Eye (Hide Aim) + Spin Control + Fine Aim (تصويب دقيق) */}
          <div className="relative z-30 flex w-[38px] shrink-0 flex-col items-center justify-center gap-2.5 sm:w-[46px]">
            {!amISpectator && (
              <button
                type="button"
                onClick={handleToggleAimGuide}
                className="flex cursor-pointer flex-col items-center gap-0.5"
                title={showAimGuide ? 'إخفاء خط التصويب' : 'إظهار خط التصويب'}
              >
                <div
                  className={`flex h-9 w-9 items-center justify-center rounded-full border-2 shadow-lg transition hover:scale-105 sm:h-10 sm:w-10 ${
                    showAimGuide
                      ? 'border-sky-400/75 bg-[#192338] text-sky-300'
                      : 'border-rose-400/80 bg-rose-950/75 text-rose-300'
                  }`}
                >
                  {showAimGuide ? (
                    <Eye className="h-4 w-4 sm:h-5 sm:w-5" />
                  ) : (
                    <EyeOff className="h-4 w-4 sm:h-5 sm:w-5" />
                  )}
                </div>
                <span className="text-[8px] font-black text-white/90 sm:text-[9px]">
                  {showAimGuide ? 'التصويب' : 'مخفي'}
                </span>
              </button>
            )}

            <button
              type="button"
              onClick={() => setSpinModalOpen(true)}
              className="flex cursor-pointer flex-col items-center gap-0.5"
              title="دوران الكرة"
            >
              <div className="relative flex h-9 w-9 items-center justify-center rounded-full border-2 border-white/30 bg-gradient-to-br from-white to-slate-300 shadow-lg sm:h-10 sm:w-10">
                <span
                  className="h-2.5 w-2.5 rounded-full bg-rose-600 shadow-xs"
                  style={{
                    transform: `translate(${spin.x * 9}px, ${-spin.y * 9}px)`,
                  }}
                />
              </div>
              <span className="text-[8px] font-bold text-white/80 sm:text-[9px]">الدوران</span>
            </button>

            <div className="flex flex-col items-center gap-1">
              <div className="flex flex-col overflow-hidden rounded-xl border border-white/20 bg-[#192338] shadow-md">
                <button
                  type="button"
                  disabled={!canShoot}
                  onPointerDown={() => startFineAimHold(-0.002)}
                  onPointerUp={stopFineAimHold}
                  onPointerLeave={stopFineAimHold}
                  onPointerCancel={stopFineAimHold}
                  className="flex h-11 w-7 cursor-pointer items-center justify-center border-b border-white/10 text-white hover:bg-white/10 active:bg-white/20 disabled:opacity-40 sm:w-8"
                  aria-label="تصويب للأعلى"
                >
                  <ChevronUp className="h-4 w-4" />
                </button>
                <button
                  type="button"
                  disabled={!canShoot}
                  onPointerDown={() => startFineAimHold(0.002)}
                  onPointerUp={stopFineAimHold}
                  onPointerLeave={stopFineAimHold}
                  onPointerCancel={stopFineAimHold}
                  className="flex h-11 w-7 cursor-pointer items-center justify-center text-white hover:bg-white/10 active:bg-white/20 disabled:opacity-40 sm:w-8"
                  aria-label="تصويب للأسفل"
                >
                  <ChevronDown className="h-4 w-4" />
                </button>
              </div>
              <span className="text-center text-[8px] font-bold leading-tight text-white/75">
                تصويب دقيق
              </span>
            </div>
          </div>
        </div>

        {/* BOTTOM QUICK REACTION BAR */}
        <footer className="relative z-30 shrink-0 pb-0.5">
          {emotePickerOpen && (
            <div className="animate-banner-pop absolute bottom-full left-0 right-0 z-40 mb-2 flex flex-col gap-2 rounded-2xl border border-white/15 bg-[#161e30]/95 p-2.5 shadow-2xl backdrop-blur-md">
              <div className="flex flex-wrap items-center justify-around gap-1 border-b border-white/10 pb-2">
                {QUICK_EMOJIS.map((emoji) => (
                  <button
                    key={emoji}
                    type="button"
                    onClick={() => handleSendEmote(emoji)}
                    className="flex h-9 w-9 cursor-pointer items-center justify-center rounded-xl bg-white/8 text-xl leading-none hover:bg-white/20"
                  >
                    {emoji}
                  </button>
                ))}
              </div>
              <div className="flex flex-wrap items-center justify-center gap-1.5">
                {QUICK_EMOTES.map((txt) => (
                  <button
                    key={txt}
                    type="button"
                    onClick={() => handleSendEmote(txt)}
                    className="cursor-pointer rounded-full border border-white/15 bg-white/10 px-3 py-1 text-xs font-extrabold text-white hover:bg-white/20"
                  >
                    {txt}
                  </button>
                ))}
              </div>
            </div>
          )}

          <button
            type="button"
            onClick={() => setEmotePickerOpen((v) => !v)}
            className="mx-auto flex w-full cursor-pointer items-center justify-center rounded-2xl border border-white/12 bg-white/8 px-3.5 py-2 text-xs font-black text-white/90 hover:bg-white/12"
          >
            <span>تفاعل سريع</span>
          </button>
        </footer>
      </main>

      {/* ITEMS / CUES SHOP MODAL */}
      <PoolItemsModal
        open={itemsModalOpen}
        currentCueId={modalCurrentCueId}
        currentThemeId={myThemeId}
        currentEffectId={myEffectId}
        gems={gems}
        unlockedCueIds={unlockedCueIds}
        onPurchaseCue={onPurchaseCue}
        onClose={() => setItemsModalOpen(false)}
        onConfirm={({ cueId, themeId, effectId }) => {
          if (playMode === 'local' && activeTurn === 1) {
            setP2LocalCueId(cueId);
            onChangeItems({ cueId: myCueId, themeId, effectId });
          } else {
            onChangeItems({ cueId, themeId, effectId });
            if (playMode === 'online') {
              onSendWs({ type: 'select_cue', cueId });
            }
          }
        }}
      />

      {/* CUE SPIN PRESET MODAL */}
      {spinModalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-xs"
          onClick={(e) => {
            if (e.target === e.currentTarget) setSpinModalOpen(false);
          }}
        >
          <div className="animate-banner-pop w-full max-w-[310px] rounded-3xl border border-white/15 bg-[#161e30] p-5 text-center text-white shadow-2xl">
            <h3 className="mb-3 text-base font-black">إعداد مسبق لدوران الكرة</h3>

            <div className="mx-auto mb-4 flex h-24 w-24 items-center justify-center rounded-full border-4 border-white/25 bg-gradient-to-br from-white to-slate-300 shadow-inner">
              <span
                className="h-4 w-4 rounded-full bg-rose-600 shadow"
                style={{
                  transform: `translate(${spin.x * 26}px, ${-spin.y * 26}px)`,
                }}
              />
            </div>

            <div className="mb-4 grid grid-cols-3 gap-2">
              {SPIN_PRESETS.map((preset) => {
                const active =
                  Math.abs(spin.x - preset.spin.x) < 0.05 &&
                  Math.abs(spin.y - preset.spin.y) < 0.05;
                return (
                  <button
                    key={preset.id}
                    type="button"
                    onClick={() => {
                      setSpin(preset.spin);
                      spinRef.current = preset.spin;
                      syncAimOnline(aimAngleRef.current, powerNormRef.current);
                    }}
                    className={`cursor-pointer rounded-xl border px-2 py-2 text-[11px] font-black transition ${
                      active
                        ? 'border-sky-400 bg-sky-500/20 text-sky-300'
                        : 'border-white/12 bg-white/6 text-white/80 hover:bg-white/12'
                    }`}
                  >
                    {preset.label}
                  </button>
                );
              })}
            </div>

            <button
              type="button"
              onClick={() => setSpinModalOpen(false)}
              className="w-full cursor-pointer rounded-xl bg-white/12 py-2.5 text-sm font-black text-white hover:bg-white/20"
            >
              إغلاق
            </button>
          </div>
        </div>
      )}

      {/* GAME INFO MODAL */}
      {infoModalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-xs"
          onClick={(e) => {
            if (e.target === e.currentTarget) setInfoModalOpen(false);
          }}
        >
          <div className="animate-banner-pop w-full max-w-[330px] rounded-3xl border border-white/15 bg-[#161e30] p-5 text-white shadow-2xl">
            <div className="mb-3 flex items-center justify-between">
              <h3 className="m-0 text-base font-black">بيانات اللعبة</h3>
              <button
                type="button"
                onClick={() => setInfoModalOpen(false)}
                className="cursor-pointer rounded-lg bg-white/10 p-1.5"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="space-y-2.5 text-xs font-bold">
              {playMode === 'online' && onlineRoom && (isFfaOnline || is2v2Online) ? (
                onlineRoom.players.map((p) => (
                  <div
                    key={p.id}
                    className="flex items-center justify-between rounded-xl bg-white/6 p-2.5"
                  >
                    <span>
                      {p.name}
                      {is2v2Online
                        ? p.team === 0
                          ? ' (الفريق الأزرق)'
                          : ' (الفريق الأحمر)'
                        : ''}
                    </span>
                    <span className="text-amber-300">
                      {isFfaOnline
                        ? `${p.score ?? 0} نقطة`
                        : p.group === 'solids'
                          ? 'الكرات السادة (1-7)'
                          : p.group === 'stripes'
                            ? 'الكرات المخططة (9-15)'
                            : 'غير محددة بعد'}
                    </span>
                  </div>
                ))
              ) : (
                <>
                  <div className="flex items-center justify-between rounded-xl bg-white/6 p-2.5">
                    <span>{p1Info.name}</span>
                    <span className="text-amber-300">
                      {p1Info.group === 'solids'
                        ? 'الكرات السادة (1-7)'
                        : p1Info.group === 'stripes'
                          ? 'الكرات المخططة (9-15)'
                          : 'غير محددة بعد'}
                    </span>
                  </div>
                  <div className="flex items-center justify-between rounded-xl bg-white/6 p-2.5">
                    <span>{p2Info.name}</span>
                    <span className="text-amber-300">
                      {p2Info.group === 'solids'
                        ? 'الكرات السادة (1-7)'
                        : p2Info.group === 'stripes'
                          ? 'الكرات المخططة (9-15)'
                          : 'غير محددة بعد'}
                    </span>
                  </div>
                </>
              )}
            </div>
          </div>
        </div>
      )}

      {/* SETTINGS MODAL */}
      {settingsModalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-xs"
          onClick={(e) => {
            if (e.target === e.currentTarget) setSettingsModalOpen(false);
          }}
        >
          <div className="animate-banner-pop w-full max-w-[320px] rounded-3xl border border-white/15 bg-[#161e30] p-5 text-white shadow-2xl">
            <div className="mb-3 flex items-center justify-between">
              <h3 className="m-0 text-base font-black">إعدادات البلياردو</h3>
              <button
                type="button"
                onClick={() => setSettingsModalOpen(false)}
                className="cursor-pointer rounded-lg bg-white/10 p-1.5"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="space-y-2.5 text-xs font-bold">
              <button
                type="button"
                onClick={onToggleMute}
                className="flex w-full cursor-pointer items-center justify-between rounded-xl bg-white/8 px-3.5 py-3"
              >
                <span>مؤثرات الصوت</span>
                <span className={!muted ? 'text-emerald-400' : 'text-rose-400'}>
                  {!muted ? 'مُفعّل' : 'مكتوم'}
                </span>
              </button>
              <button
                type="button"
                onClick={handleToggleAimGuide}
                className="flex w-full cursor-pointer items-center justify-between rounded-xl bg-white/8 px-3.5 py-3"
              >
                <span>خط التصويب الإرشادي</span>
                <span className={showAimGuide ? 'text-emerald-400' : 'text-rose-400'}>
                  {showAimGuide ? 'مُفعّل' : 'مخفي'}
                </span>
              </button>
              <button
                type="button"
                onClick={() => setTapToAim((v) => !v)}
                className="flex w-full cursor-pointer items-center justify-between rounded-xl bg-white/8 px-3.5 py-3"
              >
                <span>اضغط على الطاولة للتصويب</span>
                <span className={tapToAim ? 'text-emerald-400' : 'text-white/50'}>
                  {tapToAim ? 'تشغيل' : 'إيقاف'}
                </span>
              </button>
              <button
                type="button"
                onClick={() => {
                  setSettingsModalOpen(false);
                  setItemsModalOpen(true);
                }}
                className="flex w-full cursor-pointer items-center justify-center gap-2 rounded-xl bg-sky-500/20 px-3.5 py-3 text-sky-300"
              >
                <Sparkles className="h-4 w-4" />
                <span>العناصر والعصي</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* RESIGN CONFIRMATION MODAL */}
      {resignConfirmOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-xs">
          <div className="animate-banner-pop w-full max-w-[300px] rounded-3xl border border-white/15 bg-[#161e30] p-5 text-center text-white shadow-2xl">
            <h3 className="mb-1.5 text-lg font-black">هل تريد الانسحاب؟</h3>
            <p className="mb-4 text-xs font-bold text-white/70">
              {is2v2Online
                ? 'في نظام 2 ضد 2 سيخسر فريقك بالكامل عند انسحابك.'
                : isFfaOnline
                  ? 'ستخرج من المباراة إلى القائمة الرئيسية، وسيكمل باقي اللاعبين اللعب.'
                  : 'سيُحتسب الفوز للخصم عند تأكيد الانسحاب.'}
            </p>
            <div className="grid grid-cols-2 gap-2.5">
              <button
                type="button"
                onClick={handleResign}
                className="cursor-pointer rounded-xl bg-rose-600 py-2.5 text-sm font-black text-white"
              >
                نعم، استسلام
              </button>
              <button
                type="button"
                onClick={() => setResignConfirmOpen(false)}
                className="cursor-pointer rounded-xl bg-white/15 py-2.5 text-sm font-black text-white"
              >
                إلغاء
              </button>
            </div>
          </div>
        </div>
      )}

      {/* GAME OVER SUMMARY MODAL (2s delay) */}
      {showEndModal && activeWinnerSlot !== null && (() => {
        const endWinnerName =
          playMode === 'online' && onlineRoom
            ? is2v2Online
              ? onlineRoom.winnerTeam === 0
                ? 'الفريق الأزرق'
                : 'الفريق الأحمر'
              : onlineRoom.players.find((p) => p.slot === activeWinnerSlot)?.name ||
                (activeWinnerSlot === mySlot ? p1Info.name : p2Info.name)
            : activeWinnerSlot === 0
              ? p1Info.name
              : p2Info.name;
        return (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4 backdrop-blur-xs">
          <div className="animate-banner-pop w-full max-w-[330px] rounded-3xl border border-amber-400/35 bg-[#161e30] p-6 text-center text-white shadow-2xl">
            <div className="mx-auto mb-3 inline-flex rounded-full bg-amber-400 px-5 py-1.5 text-base font-black text-[#181a20]">
              🏆 فاز {endWinnerName}!
            </div>
            <p className="mb-3 text-sm font-bold text-white/80">
              {activeWinReason || 'اكتملت المباراة بنجاح'}
            </p>
            {matchReward !== null && matchReward > 0 && (
              <div className="mb-3 inline-flex items-center gap-1.5 rounded-full border border-emerald-400/40 bg-emerald-500/20 px-3.5 py-1 text-xs font-black text-emerald-300">
                <Gem className="h-3.5 w-3.5 text-sky-400" />
                <span>ربحت +{matchReward} جوهرة! (رصيدك: {gems})</span>
              </div>
            )}
            {isFfaOnline && onlineRoom && (
              <div className="mb-4 space-y-1.5 text-xs font-bold">
                {[...onlineRoom.players]
                  .sort((a, b) => (b.score ?? 0) - (a.score ?? 0))
                  .map((p) => (
                    <div
                      key={p.id}
                      className="flex items-center justify-between rounded-xl bg-white/8 px-3 py-1.5"
                    >
                      <span>{p.name}</span>
                      <span className="text-amber-300">{p.score ?? 0} نقطة</span>
                    </div>
                  ))}
              </div>
            )}
            <div className="flex flex-col gap-2.5">
              {!amISpectator && (
                <button
                  type="button"
                  onClick={handlePlayAgain}
                  className="flex w-full cursor-pointer items-center justify-center gap-2 rounded-2xl bg-amber-400 py-3 text-sm font-black text-[#181a20]"
                >
                  <RotateCcw className="h-4 w-4" />
                  <span>العب مرة ثانية</span>
                </button>
              )}
              <button
                type="button"
                onClick={() => {
                  if (playMode === 'online') onLeaveOnlineRoom();
                  else onExitToSetup();
                }}
                className="w-full cursor-pointer rounded-2xl bg-white/12 py-2.5 text-sm font-black text-white"
              >
                العودة للقائمة
              </button>
            </div>
          </div>
        </div>
        );
      })()}
    </div>
  );
}
