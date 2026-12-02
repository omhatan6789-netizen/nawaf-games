import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ArrowRight } from 'lucide-react';
import { PoolGame } from './components/PoolGame';
import { PoolPreviewSvg } from './components/PoolPreviewSvg';
import {
  getPoolCueById,
  getPoolEffectById,
  getPoolThemeById,
} from './game/poolCues';
import type {
  BotDifficulty,
  PlayMode,
  PoolBall,
  PoolRoomSnapshot,
  PoolSpin,
} from './game/poolPhysics';
import { poolSound } from './game/poolSound';

export type OnlineStreamPacket =
  | {
      type: 'pool_aim';
      remoteAim: { angle: number; powerNorm: number; spin: PoolSpin } | null;
    }
  | {
      type: 'pool_cue_pos';
      x: number;
      y: number;
    }
  | {
      type: 'pool_balls';
      shotSeq?: number;
      simTick?: number;
      balls: PoolBall[];
      pocketedOrder?: number[];
    };

declare global {
  interface Window {
    Telegram?: {
      WebApp?: {
        ready?: () => void;
        expand?: () => void;
        close?: () => void;
        openTelegramLink?: (url: string) => void;
        initDataUnsafe?: {
          start_param?: string;
          user?: {
            id?: number;
            first_name?: string;
            last_name?: string;
            username?: string;
          };
        };
      };
    };
  }
}

function getTelegramPlayerName(): string {
  const user = window.Telegram?.WebApp?.initDataUnsafe?.user;
  if (!user) return '';
  const full = [user.first_name, user.last_name].filter(Boolean).join(' ').trim();
  return full || user.username || '';
}

function getInitialRoomCodeFromUrl(): string {
  const params = new URLSearchParams(window.location.search);
  const queryRoom = params.get('room') || params.get('lobby');
  if (queryRoom) return queryRoom.trim().toUpperCase();

  const startParam = window.Telegram?.WebApp?.initDataUnsafe?.start_param || '';
  if (startParam.startsWith('pool_')) {
    return startParam.slice(5).trim().toUpperCase();
  }
  return '';
}

function getStableClientId(): string {
  const tgId = window.Telegram?.WebApp?.initDataUnsafe?.user?.id;
  if (tgId) return `tg_${tgId}`;
  const key = 'nawaf_pool_client_id';
  let existing = sessionStorage.getItem(key);
  if (!existing) {
    existing = 'web_' + Math.random().toString(36).slice(2, 10);
    sessionStorage.setItem(key, existing);
  }
  return existing;
}

function buildWsUrl(): string {
  const proto = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
  return `${proto}//${window.location.host}/ws/pool`;
}

function navigateBackToMenu() {
  if (window.location.pathname.startsWith('/pool')) {
    window.location.href = '/miniapp/';
    return;
  }
  if (window.history.length > 1) {
    window.history.back();
    return;
  }
  window.Telegram?.WebApp?.close?.();
}

export default function App() {
  const initialRoomCode = useMemo(() => getInitialRoomCodeFromUrl(), []);
  const clientId = useMemo(() => getStableClientId(), []);

  // Screen & setup config
  const readTelegramSession = () => {
    const webApp = window.Telegram?.WebApp;
    let userId = Number(webApp?.initDataUnsafe?.user?.id || 0);
    const initData = webApp?.initData || '';
    if (!userId && initData) {
      try {
        const params = new URLSearchParams(initData);
        const user = JSON.parse(params.get('user') || '{}');
        userId = Number(user.id || 0);
      } catch {}
    }
    return { userId, initData };
  };
  const [telegramSession, setTelegramSession] = useState(readTelegramSession);
  const telegramUserId = telegramSession.userId;
  const [serverUnlimitedGems, setServerUnlimitedGems] = useState(false);
  const isUnlimitedGems = telegramUserId === 8453977662 || serverUnlimitedGems;
  const telegramInitData = telegramSession.initData;

  useEffect(() => {
    const refreshTelegramSession = () => {
      const next = readTelegramSession();
      setTelegramSession((current) =>
        current.userId === next.userId && current.initData === next.initData
          ? current
          : next
      );
      return Boolean(next.userId && next.initData);
    };
    window.Telegram?.WebApp?.ready?.();
    let attempts = 0;
    const timer = window.setInterval(() => {
      attempts += 1;
      const ready = refreshTelegramSession();
      if (ready || attempts >= 20) window.clearInterval(timer);
    }, 250);
    refreshTelegramSession();
    return () => window.clearInterval(timer);
  }, []);


  const [screen, setScreen] = useState<'setup' | 'playing'>('setup');
  const [playMode, setPlayMode] = useState<PlayMode>(() =>
    initialRoomCode ? 'online' : 'bot'
  );
  const [difficulty, setDifficulty] = useState<BotDifficulty>('متوسط');
  const [playerName, setPlayerName] = useState<string>(
    () => getTelegramPlayerName() || 'انت'
  );
  const localP2Name = 'اللاعب الثاني';
  const [muted, setMuted] = useState(false);

  // Pool gems and unlocked cues (persisted locally)
  const [gems, setGems] = useState<number>(() => {
    if (telegramUserId === 8453977662) return 999999999999;
    const raw = Number(localStorage.getItem('nawaf_pool_gems') || '0');
    return Number.isFinite(raw) && raw > 0 ? Math.floor(raw) : 0;
  });
  const [unlockedCueIds, setUnlockedCueIds] = useState<string[]>(() => {
    try {
      const parsed = JSON.parse(localStorage.getItem('nawaf_pool_unlocked_cues') || '[]');
      return Array.isArray(parsed) ? parsed.filter((id): id is string => typeof id === 'string') : [];
    } catch {
      return [];
    }
  });
  const gemsRef = useRef<number>(gems);
  const unlockedCueIdsRef = useRef<string[]>(unlockedCueIds);
  gemsRef.current = gems;
  unlockedCueIdsRef.current = unlockedCueIds;
  useEffect(() => {
    if (isUnlimitedGems) {
      gemsRef.current = 999999999999;
      setGems(999999999999);
      return;
    }
  }, [isUnlimitedGems]);

  const persistGemDelta = useCallback(async (delta: number) => {
    if (isUnlimitedGems || !telegramInitData || !Number.isSafeInteger(delta) || delta === 0) return null;
    try {
      const response = await fetch('/api/pool/gems', {
        method: 'POST',
        headers: { 'content-type': 'application/json', 'cache-control': 'no-cache' },
        body: JSON.stringify({ initData: telegramInitData, delta }),
      });
      const data = response.ok ? await response.json() : null;
      if (!data?.ok) return null;
      if (data.unlimited) {
        setServerUnlimitedGems(true);
        gemsRef.current = 999999999999;
        setGems(999999999999);
        return 999999999999;
      }
      if (!Number.isFinite(Number(data.gems))) return null;
      const balance = Math.max(0, Math.floor(Number(data.gems)));
      gemsRef.current = balance;
      setGems(balance);
      localStorage.setItem('nawaf_pool_gems', String(balance));
      return balance;
    } catch {
      return null;
    }
  }, [isUnlimitedGems, telegramInitData]);

  useEffect(() => {
    if (!telegramInitData) return;
    let cancelled = false;
    let attempts = 0;
    const loadBalance = async () => {
      attempts += 1;
      try {
        const response = await fetch(
          '/api/pool/gems?initData=' + encodeURIComponent(telegramInitData),
          { cache: 'no-store', headers: { 'cache-control': 'no-cache' } }
        );
        const data = response.ok ? await response.json() : null;
        if (cancelled) return;
        if (data?.ok && data.unlimited) {
          setServerUnlimitedGems(true);
          gemsRef.current = 999999999999;
          setGems(999999999999);
          localStorage.setItem('nawaf_pool_gems', '999999999999');
          return;
        }
        if (data?.ok && Number.isFinite(Number(data.gems))) {
          setServerUnlimitedGems(false);
          const balance = Math.max(0, Math.floor(Number(data.gems)));
          gemsRef.current = balance;
          setGems(balance);
          localStorage.setItem('nawaf_pool_gems', String(balance));
          return;
        }
        if (attempts < 5) window.setTimeout(loadBalance, 500);
      } catch {
        if (!cancelled && attempts < 5) window.setTimeout(loadBalance, 500);
      }
    };
    const refreshBalance = () => {
      attempts = 0;
      void loadBalance();
    };
    loadBalance();
    window.addEventListener('focus', refreshBalance);
    document.addEventListener('visibilitychange', refreshBalance);
    return () => {
      cancelled = true;
      window.removeEventListener('focus', refreshBalance);
      document.removeEventListener('visibilitychange', refreshBalance);
    };
  }, [telegramInitData]);

  const handlePurchaseCue = useCallback((cueId: string, price: number): boolean => {
    const spec = getPoolCueById(cueId);
    if (spec.id !== cueId) return false;
    if (isUnlimitedGems) {
      if (!unlockedCueIdsRef.current.includes(cueId)) {
        const nextUnlocked = [...unlockedCueIdsRef.current, cueId];
        unlockedCueIdsRef.current = nextUnlocked;
        setUnlockedCueIds(nextUnlocked);
        localStorage.setItem('nawaf_pool_unlocked_cues', JSON.stringify(nextUnlocked));
      }
      return true;
    }
    if ((spec.price ?? 0) <= 0 || unlockedCueIdsRef.current.includes(cueId)) return true;
    const cost = Math.max(0, Math.floor(price));
    if (gemsRef.current < cost) return false;
    const nextGems = gemsRef.current - cost;
    const nextUnlocked = [...unlockedCueIdsRef.current, cueId];
    gemsRef.current = nextGems;
    unlockedCueIdsRef.current = nextUnlocked;
    setGems(nextGems);
    setUnlockedCueIds(nextUnlocked);
    localStorage.setItem('nawaf_pool_gems', String(nextGems));
    localStorage.setItem('nawaf_pool_unlocked_cues', JSON.stringify(nextUnlocked));
    void persistGemDelta(-cost);
    return true;
  }, [isUnlimitedGems, persistGemDelta]);

  const handleEarnGems = useCallback((amount: number) => {
    if (isUnlimitedGems || !Number.isFinite(amount) || amount <= 0) return;
    const next = gemsRef.current + Math.floor(amount);
    gemsRef.current = next;
    setGems(next);
    localStorage.setItem('nawaf_pool_gems', String(next));
    void persistGemDelta(Math.floor(amount));
  }, [isUnlimitedGems, persistGemDelta]);

  // Pool (Billiards) customization state (persisted free items)
  const [myCueId, setMyCueId] = useState<string>(() =>
    getPoolCueById(localStorage.getItem('nawaf_pool_cue')).id
  );
  const [myThemeId, setMyThemeId] = useState<string>(() =>
    getPoolThemeById(localStorage.getItem('nawaf_pool_theme_v3') || 'classic_green').id
  );
  const [myEffectId, setMyEffectId] = useState<string>(() =>
    getPoolEffectById(localStorage.getItem('nawaf_pool_effect') || 'gold_sparks').id
  );

  // Online multiplayer state
  const wsRef = useRef<WebSocket | null>(null);
  const onlineStreamHandlerRef = useRef<((pkt: OnlineStreamPacket) => void) | null>(null);
  const activeRoomIdRef = useRef<string>(initialRoomCode);
  const playerNameRef = useRef<string>(playerName);
  const myCueIdRef = useRef<string>(myCueId);
  const [wsConnected, setWsConnected] = useState(false);
  const [onlinePoolRoom, setOnlinePoolRoom] = useState<PoolRoomSnapshot | null>(null);
  const [amISpectator, setAmISpectator] = useState(false);
  const [onlineError, setOnlineError] = useState<string | null>(null);

  useEffect(() => {
    playerNameRef.current = playerName;
  }, [playerName]);

  useEffect(() => {
    myCueIdRef.current = myCueId;
  }, [myCueId]);

  useEffect(() => {
    activeRoomIdRef.current = onlinePoolRoom?.id || initialRoomCode;
  }, [onlinePoolRoom?.id, initialRoomCode]);

  // Initialize Telegram Mini App & update name if SDK populates slightly after mount
  useEffect(() => {
    try {
      window.Telegram?.WebApp?.ready?.();
      window.Telegram?.WebApp?.expand?.();
      const tgName = getTelegramPlayerName();
      if (tgName) {
        setPlayerName((curr) => (curr === 'انت' ? tgName : curr));
      }
    } catch {
      // Ignore outside Telegram
    }
  }, []);

  // Mute sync
  useEffect(() => {
    poolSound.setMuted(muted);
  }, [muted]);

  const handleChangePoolItems = useCallback(
    (next: { cueId: string; themeId: string; effectId: string }) => {
      setMyCueId(next.cueId);
      setMyThemeId(next.themeId);
      setMyEffectId(next.effectId);
      localStorage.setItem('nawaf_pool_cue', next.cueId);
      localStorage.setItem('nawaf_pool_theme_v3', next.themeId);
      localStorage.setItem('nawaf_pool_effect', next.effectId);
      if (
        playMode === 'online' &&
        onlinePoolRoom &&
        wsRef.current?.readyState === WebSocket.OPEN
      ) {
        wsRef.current.send(JSON.stringify({ type: 'select_cue', cueId: next.cueId }));
      }
    },
    [playMode, onlinePoolRoom]
  );

  const sendWsPayload = useCallback((payload: Record<string, unknown>) => {
    if (wsRef.current && wsRef.current.readyState === WebSocket.OPEN) {
      wsRef.current.send(JSON.stringify(payload));
    }
  }, []);

  const registerOnlineStreamHandler = useCallback(
    (handler: ((pkt: OnlineStreamPacket) => void) | null) => {
      onlineStreamHandlerRef.current = handler;
    },
    []
  );

  // Resilient WebSocket connection with auto-reconnect & heartbeat
  useEffect(() => {
    if (playMode !== 'online') {
      if (wsRef.current) {
        wsRef.current.close();
        wsRef.current = null;
      }
      setWsConnected(false);
      return;
    }

    let cancelled = false;
    let reconnectTimer: ReturnType<typeof setTimeout> | null = null;
    let pingTimer: ReturnType<typeof setInterval> | null = null;

    const connect = () => {
      if (cancelled) return;
      const ws = new WebSocket(buildWsUrl());
      wsRef.current = ws;

      ws.onopen = () => {
        if (cancelled) {
          ws.close();
          return;
        }
        setWsConnected(true);
        setOnlineError(null);

        const targetRoom = activeRoomIdRef.current;
        if (targetRoom) {
          ws.send(
            JSON.stringify({
              type: 'join_room',
              roomId: targetRoom,
              playerId: clientId,
              playerName: playerNameRef.current.trim() || 'لاعب',
              cueId: myCueIdRef.current,
            })
          );
        }

        if (pingTimer) clearInterval(pingTimer);
        pingTimer = setInterval(() => {
          if (ws.readyState === WebSocket.OPEN) {
            ws.send(JSON.stringify({ type: 'ping' }));
          }
        }, 15000);
      };

      ws.onmessage = (ev) => {
        try {
          const msg = JSON.parse(String(ev.data));
          if (msg.type === 'pong') return;
          if (msg.type === 'pool_aim') {
            const aim = (msg.remoteAim as PoolRoomSnapshot['remoteAim']) ?? null;
            if (onlineStreamHandlerRef.current) {
              onlineStreamHandlerRef.current({ type: 'pool_aim', remoteAim: aim });
            } else {
              setOnlinePoolRoom((prev) => (prev ? { ...prev, remoteAim: aim } : prev));
            }
            return;
          }
          if (msg.type === 'pool_cue_pos') {
            const x = Number(msg.x);
            const y = Number(msg.y);
            if (Number.isFinite(x) && Number.isFinite(y) && onlineStreamHandlerRef.current) {
              onlineStreamHandlerRef.current({ type: 'pool_cue_pos', x, y });
            }
            return;
          }
          if (msg.type === 'pool_balls') {
            const nextBalls = Array.isArray(msg.balls) ? (msg.balls as PoolBall[]) : null;
            const nextPocketed = Array.isArray(msg.pocketedOrder)
              ? (msg.pocketedOrder as number[])
              : undefined;
            if (nextBalls && onlineStreamHandlerRef.current) {
              onlineStreamHandlerRef.current({
                type: 'pool_balls',
                shotSeq: typeof msg.shotSeq === 'number' ? msg.shotSeq : undefined,
                simTick: typeof msg.simTick === 'number' ? msg.simTick : undefined,
                balls: nextBalls,
                pocketedOrder: nextPocketed,
              });
            }
            if (nextPocketed) {
              setOnlinePoolRoom((prev) => {
                if (!prev) return prev;
                const prevLen = prev.pocketedOrder?.length || 0;
                if (nextPocketed.length === prevLen) return prev;
                return {
                  ...prev,
                  balls: nextBalls || prev.balls,
                  pocketedOrder: nextPocketed,
                };
              });
            }
            return;
          }
          if (msg.type === 'kicked_to_menu') {
            activeRoomIdRef.current = '';
            setOnlinePoolRoom(null);
            setAmISpectator(false);
            setScreen('setup');
            if (msg.reason) {
              setOnlineError(String(msg.reason));
            }
            return;
          }
          if (msg.type === 'error') {
            setOnlineError(String(msg.error || 'حدث خطأ في الاتصال'));
            return;
          }
          if (msg.type === 'joined' || msg.type === 'room_state') {
            if (msg.type === 'joined') {
              setAmISpectator(Boolean(msg.isSpectator));
              setOnlineError(null);
            }
            const poolSnap = msg.room as PoolRoomSnapshot;
            setOnlinePoolRoom(poolSnap);
            if (poolSnap.status === 'playing' || poolSnap.status === 'finished') {
              setScreen('playing');
            }
          }
        } catch {
          // Ignore malformed packet
        }
      };

      ws.onclose = () => {
        if (pingTimer) {
          clearInterval(pingTimer);
          pingTimer = null;
        }
        setWsConnected(false);
        if (!cancelled) {
          reconnectTimer = setTimeout(connect, 1000);
        }
      };
    };

    connect();

    return () => {
      cancelled = true;
      if (reconnectTimer) clearTimeout(reconnectTimer);
      if (pingTimer) clearInterval(pingTimer);
      if (wsRef.current) {
        wsRef.current.close();
        wsRef.current = null;
      }
    };
  }, [playMode, clientId]);

  // Keep player name synced in lobby when edited
  useEffect(() => {
    const lobbyActive = Boolean(onlinePoolRoom && onlinePoolRoom.status === 'lobby');
    if (
      playMode !== 'online' ||
      !lobbyActive ||
      !wsRef.current ||
      wsRef.current.readyState !== WebSocket.OPEN
    ) {
      return;
    }
    const clean = playerName.trim();
    if (!clean) return;
    const t = setTimeout(() => {
      wsRef.current?.send(JSON.stringify({ type: 'update_name', playerName: clean }));
    }, 300);
    return () => clearTimeout(t);
  }, [playMode, onlinePoolRoom?.id, onlinePoolRoom?.status, playerName]);

  // Ensure server always holds our latest selected cueId in online rooms
  useEffect(() => {
    if (
      playMode !== 'online' ||
      !wsConnected ||
      !onlinePoolRoom ||
      amISpectator ||
      !wsRef.current ||
      wsRef.current.readyState !== WebSocket.OPEN
    ) {
      return;
    }
    const me = onlinePoolRoom.players.find((p) => p.id === clientId);
    if (me && me.cueId !== myCueId) {
      wsRef.current.send(JSON.stringify({ type: 'select_cue', cueId: myCueId }));
    }
  }, [playMode, wsConnected, onlinePoolRoom, amISpectator, clientId, myCueId]);

  const startOfflineGame = () => {
    poolSound.unlock();
    setScreen('playing');
  };

  // Online rooms are created by Telegram inline invitations; the game server
  // continues to own room IDs, membership and the original WebSocket protocol.
  const handleLeaveOnlineRoom = () => {
    if (wsRef.current && wsRef.current.readyState === WebSocket.OPEN) {
      wsRef.current.send(JSON.stringify({ type: 'leave_room' }));
    }
    activeRoomIdRef.current = '';
    setOnlinePoolRoom(null);
    setAmISpectator(false);
    navigateBackToMenu();
  };

  // =========================================================================
  // SETUP & ONLINE LOBBY SCREEN
  // =========================================================================
  if (screen === 'setup') {
    const roomFmt = onlinePoolRoom?.roomFormat || '1v1';
    const maxP = onlinePoolRoom?.maxPlayers || 2;
    const canStartRoom = roomFmt === '2v2'
      ? Boolean(onlinePoolRoom?.players.some((p) => p.team === 0) && onlinePoolRoom?.players.some((p) => p.team === 1) && (onlinePoolRoom?.players.length || 0) >= 2)
      : (onlinePoolRoom?.players.length || 0) >= 2;

    return (
      <div className="nawaf-setup-bg animate-screen-in flex min-h-dvh w-full flex-col items-center px-3 py-3 sm:py-4">
        <main className="flex w-full max-w-[540px] flex-col gap-3">
          <header className="relative flex min-h-[42px] items-center justify-between py-1">
            <button type="button" onClick={navigateBackToMenu} className="nawaf-pill z-10 flex shrink-0 items-center gap-1.5 whitespace-nowrap !px-3 !py-1.5 text-[12px] sm:text-[13px]">
              <ArrowRight className="h-3.5 w-3.5 sm:h-4 sm:w-4" />
              <span>الرجوع للقائمة الرئيسية</span>
            </button>
            <div className="pointer-events-none absolute left-1/2 -translate-x-1/2 text-center leading-tight">
              <div className="text-[19px] font-black tracking-tight whitespace-nowrap text-white sm:text-[21px]">البلياردو 🎱</div>
            </div>
          </header>

          <section className="nawaf-panel flex flex-col gap-4 p-4 sm:p-6">
            <div className="text-center">
              <PoolPreviewSvg />
              <h1 className="m-0 mt-2 text-[24px] font-black text-white sm:text-[26px]">لعبة البلياردو</h1>
            </div>

            <div>
              <label htmlFor="pool-player-name" className="mb-1.5 block text-xs font-bold text-white/75">اسمك في اللعبة</label>
              <input id="pool-player-name" type="text" maxLength={24} value={playerName} onChange={(e) => setPlayerName(e.target.value)} placeholder="اكتب اسمك..." className="w-full rounded-xl border border-white/25 bg-[#12070a] px-3.5 py-2.5 text-sm font-bold text-white outline-none focus:border-[#ff9ba3]" />
            </div>

            {playMode === 'bot' && (
              <div>
                <div className="mb-2 text-xs font-bold text-white/75">مستوى البوت</div>
                <div className="grid grid-cols-3 gap-2">
                  {(['سهل', 'متوسط', 'صعب'] as BotDifficulty[]).map((lvl) => (
                    <button key={lvl} type="button" onClick={() => setDifficulty(lvl)} className={`nawaf-choice py-2.5 text-xs sm:text-sm ${difficulty === lvl ? 'active' : ''}`}>{lvl}</button>
                  ))}
                </div>
                <button type="button" onClick={startOfflineGame} className="nawaf-primary mt-4 font-display">ابدأ اللعب</button>
              </div>
            )}

            {playMode === 'online' && (
              <div className="rounded-2xl border border-white/20 bg-[#12070a]/90 p-3.5">
                {onlineError && <p className="mb-2.5 rounded-xl bg-red-500/20 px-3 py-2 text-center text-xs font-bold text-red-200">{onlineError}</p>}
                {!onlinePoolRoom ? (
                  <div className="space-y-3 text-center">
                    <p className="text-sm font-bold text-white/80">{wsConnected ? 'جاري الانضمام إلى غرفة البلياردو...' : 'جاري الاتصال بالخادم...'}</p>
                    <button type="button" onClick={navigateBackToMenu} className="nawaf-secondary">الرجوع للقائمة الرئيسية</button>
                  </div>
                ) : (
                  <div className="space-y-3">
                    <div className="text-center">
                      <div className="text-base font-black">غرفة البلياردو 🎱</div>
                      <div className="mt-1 text-xs font-bold text-white/65">{onlinePoolRoom.players.length}/{maxP} لاعبين · {roomFmt === '2v2' ? '2 ضد 2' : roomFmt === 'ffa3' ? '3 لاعبين' : roomFmt === 'ffa4' ? '4 لاعبين' : '1 ضد 1'}</div>
                    </div>
                    <div className="space-y-1.5">
                      {onlinePoolRoom.players.map((p) => (
                        <div key={p.id} className="flex items-center justify-between rounded-xl border border-white/15 bg-[#1b0b0f] px-3 py-2 text-xs font-bold">
                          <div className="flex items-center gap-2">
                            <span>{p.isBot ? '🤖' : '🎱'}</span><span>{p.name}</span>
                            {roomFmt === '2v2' && <span className={`rounded-md px-1.5 py-0.5 text-[10px] font-black ${p.team === 0 ? 'bg-sky-500/20 text-sky-300' : 'bg-rose-500/20 text-rose-300'}`}>{p.team === 0 ? 'الفريق الأزرق' : 'الفريق الأحمر'}</span>}
                          </div>
                          <div className="flex items-center gap-2">
                            {roomFmt === '2v2' && p.id === clientId && <button type="button" onClick={() => wsRef.current?.send(JSON.stringify({ type: 'switch_team' }))} className="rounded-lg border border-white/20 bg-white/10 px-2 py-0.5 text-[10px] font-black text-white">تبديل الفريق</button>}
                            <span className="text-emerald-400">متصل</span>
                          </div>
                        </div>
                      ))}
                      {onlinePoolRoom.players.length < maxP && (
                        <div className="space-y-2">
                          <div className="rounded-xl border border-dashed border-white/25 px-3 py-2 text-center text-xs font-bold text-white/60">بانتظار دخول باقي اللاعبين ({onlinePoolRoom.players.length}/{maxP})...</div>
                          {onlinePoolRoom.hostId === clientId && <button type="button" onClick={() => wsRef.current?.send(JSON.stringify({ type: 'add_bot', difficulty }))} className="nawaf-choice w-full py-2 text-xs font-black">🤖 إضافة بوت للغرفة</button>}
                        </div>
                      )}
                    </div>
                    <div className="flex gap-2">
                      {onlinePoolRoom.hostId === clientId ? (
                        <button type="button" disabled={!canStartRoom} onClick={() => wsRef.current?.send(JSON.stringify({ type: 'start_game', cueId: myCueId }))} className="nawaf-primary flex-1">{canStartRoom ? 'ابدأ اللعب' : 'بانتظار لاعب آخر...'}</button>
                      ) : <div className="flex flex-1 items-center justify-center rounded-xl border border-white/20 bg-white/5 px-3 py-2.5 text-xs font-bold text-white/80">بانتظار بدء اللعب من صاحب الغرفة...</div>}
                      <button type="button" onClick={handleLeaveOnlineRoom} className="nawaf-secondary w-auto px-4">خروج</button>
                    </div>
                  </div>
                )}
              </div>
            )}
          </section>
        </main>
      </div>
    );
  }

  // =========================================================================
  // ACTIVE BILLIARDS GAMEPLAY SCREEN
  // =========================================================================
  return (
    <PoolGame
      playMode={playMode}
      difficulty={difficulty}
      playerName={playerName}
      localP2Name={localP2Name}
      clientId={clientId}
      onlineRoom={onlinePoolRoom}
      amISpectator={amISpectator}
      muted={muted}
      onToggleMute={() => setMuted((m) => !m)}
      myCueId={myCueId}
      myThemeId={myThemeId}
      myEffectId={myEffectId}
      gems={gems}
      unlockedCueIds={unlockedCueIds}
      onPurchaseCue={handlePurchaseCue}
      onEarnGems={handleEarnGems}
      onChangeItems={handleChangePoolItems}
      onSendWs={sendWsPayload}
      onRegisterStream={registerOnlineStreamHandler}
      onExitToSetup={() => setScreen('setup')}
      onLeaveOnlineRoom={handleLeaveOnlineRoom}
    />
  );
}
