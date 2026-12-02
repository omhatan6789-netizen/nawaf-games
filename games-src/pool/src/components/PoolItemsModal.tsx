import { useEffect, useRef, useState } from 'react';
import { Check, Gem, Heart, Lock, X } from 'lucide-react';
import {
  POOL_CUES,
  POOL_THEMES,
  type PoolCueSpec,
  drawCueStickCanvas,
} from '../game/poolCues';
import { POOL_CUE_SPRITE_URLS } from '../game/poolCueSprites';
import { poolSound } from '../game/poolSound';

interface PoolItemsModalProps {
  open: boolean;
  currentCueId: string;
  currentThemeId: string;
  currentEffectId: string;
  gems: number;
  unlockedCueIds: string[];
  onPurchaseCue: (cueId: string, price: number) => boolean;
  onClose: () => void;
  onConfirm: (next: { cueId: string; themeId: string; effectId: string }) => void;
}

function CuePreviewCanvas({ cue }: { cue: PoolCueSpec }) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const w = 230;
    const h = 24;
    canvas.width = w * dpr;
    canvas.height = h * dpr;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, w, h);
    ctx.save();
    ctx.translate(10, h / 2);
    drawCueStickCanvas(ctx, cue, 0, w - 20);
    ctx.restore();
  }, [cue]);

  return (
    <canvas
      ref={canvasRef}
      style={{ width: 230, height: 24 }}
      className="block max-w-full"
    />
  );
}

export function PoolItemsModal({
  open,
  currentCueId,
  currentThemeId,
  currentEffectId,
  gems,
  unlockedCueIds,
  onPurchaseCue,
  onClose,
  onConfirm,
}: PoolItemsModalProps) {
  const [tab, setTab] = useState<'cues' | 'themes' | 'favorites'>('cues');
  const [draftCueId, setDraftCueId] = useState(currentCueId);
  const [draftThemeId, setDraftThemeId] = useState(currentThemeId);
  const [showOwnedOnly, setShowOwnedOnly] = useState(false);
  const [favorites, setFavorites] = useState<Record<string, boolean>>(() => {
    try {
      const parsed = JSON.parse(localStorage.getItem('nawaf_pool_favorite_cues') || '{}');
      return parsed && typeof parsed === 'object' ? parsed : {};
    } catch {
      return {};
    }
  });
  const [notice, setNotice] = useState<{ type: 'error' | 'success'; text: string } | null>(null);
  const [pendingBuyCue, setPendingBuyCue] = useState<PoolCueSpec | null>(null);

  useEffect(() => {
    if (open) {
      setDraftCueId(currentCueId);
      setDraftThemeId(currentThemeId);
      setNotice(null);
      setPendingBuyCue(null);
    }
  }, [open, currentCueId, currentThemeId]);

  if (!open) return null;

  const toggleFavorite = (id: string) => {
    setFavorites((prev) => {
      const next = { ...prev };
      if (next[id]) {
        delete next[id];
      } else {
        next[id] = true;
      }
      try {
        localStorage.setItem('nawaf_pool_favorite_cues', JSON.stringify(next));
      } catch {
        // Ignore storage errors
      }
      return next;
    });
  };

  const isCueUnlocked = (cue: PoolCueSpec) => {
    const price = cue.price ?? 0;
    return price <= 0 || unlockedCueIds.includes(cue.id);
  };

  const handleCueClick = (cue: PoolCueSpec) => {
    const price = cue.price ?? 0;
    if (isCueUnlocked(cue)) {
      setDraftCueId(cue.id);
      setNotice(null);
      return;
    }
    if (gems < price) {
      poolSound.playLocked();
      setNotice({
        type: 'error',
        text: `مامعك ${price}! رصيدك الحالي ${gems} — اربح مباريات ضد البوت أو أونلاين لجمع ${price}`,
      });
      return;
    }
    setNotice(null);
    setPendingBuyCue(cue);
  };

  const handleConfirmPurchase = () => {
    if (!pendingBuyCue) return;
    const price = pendingBuyCue.price ?? 70;
    const ok = onPurchaseCue(pendingBuyCue.id, price);
    if (!ok) {
      poolSound.playLocked();
      setPendingBuyCue(null);
      setNotice({
        type: 'error',
        text: `مامعك ${price}! رصيدك الحالي ${gems}`,
      });
      return;
    }
    poolSound.playPurchase();
    setDraftCueId(pendingBuyCue.id);
    onConfirm({
      cueId: pendingBuyCue.id,
      themeId: draftThemeId,
      effectId: currentEffectId,
    });
    setNotice({
      type: 'success',
      text: 'تم شراء العصا وتجهيزها للعب!',
    });
    setPendingBuyCue(null);
  };

  const favoriteCues = POOL_CUES.filter((c) => Boolean(favorites[c.id]));
  const baseCues = tab === 'favorites' ? favoriteCues : POOL_CUES;
  const visibleCues = showOwnedOnly ? baseCues.filter(isCueUnlocked) : baseCues;

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-black/75 p-2 backdrop-blur-xs sm:items-center sm:p-4"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="animate-banner-pop relative flex max-h-[86dvh] w-full max-w-[430px] flex-col overflow-hidden rounded-3xl border border-white/15 bg-[#121621] text-white shadow-[0_24px_60px_rgba(0,0,0,0.75)]">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-white/10 px-4 py-3.5">
          <div className="inline-flex items-center gap-1 rounded-xl border border-sky-400/30 bg-sky-500/15 px-2.5 py-1.5 text-xs font-black text-sky-300">
            <Gem className="h-3.5 w-3.5 text-sky-400" />
            <span>{gems > 100000000000 ? '∞' : gems}</span>
          </div>

          <div className="text-center">
            <h3 className="m-0 text-base font-black text-white">اختيار العناصر</h3>
            <span className="inline-block text-[10px] font-bold text-white/55">
              رصيدك الحالي: {gems > 100000000000 ? '∞' : gems} جوهرة
            </span>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="إغلاق"
            className="flex h-9 w-9 cursor-pointer items-center justify-center rounded-xl bg-white/8 text-white/80 hover:bg-white/15"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Tabs */}
        <div className="grid grid-cols-3 border-b border-white/10 bg-[#0d111a] px-2 pt-1 text-xs font-extrabold">
          <button
            type="button"
            onClick={() => setTab('cues')}
            className={`cursor-pointer border-b-2 py-2.5 transition ${
              tab === 'cues'
                ? 'border-sky-400 text-sky-400'
                : 'border-transparent text-white/55 hover:text-white/85'
            }`}
          >
            عصي البلياردو
          </button>
          <button
            type="button"
            onClick={() => setTab('themes')}
            className={`cursor-pointer border-b-2 py-2.5 transition ${
              tab === 'themes'
                ? 'border-sky-400 text-sky-400'
                : 'border-transparent text-white/55 hover:text-white/85'
            }`}
          >
            الثيمات
          </button>
          <button
            type="button"
            onClick={() => setTab('favorites')}
            className={`flex cursor-pointer items-center justify-center gap-1 border-b-2 py-2.5 transition ${
              tab === 'favorites'
                ? 'border-rose-400 text-rose-400'
                : 'border-transparent text-white/55 hover:text-white/85'
            }`}
          >
            <Heart
              className={`h-3.5 w-3.5 ${
                tab === 'favorites' || favoriteCues.length > 0 ? 'fill-rose-500 text-rose-500' : ''
              }`}
            />
            <span>المفضلات</span>
            {favoriteCues.length > 0 && (
              <span className="rounded-full bg-rose-500/20 px-1.5 py-0.5 text-[10px] font-black leading-none text-rose-300">
                {favoriteCues.length}
              </span>
            )}
          </button>
        </div>

        {/* Feedback Banner (Insufficient Gems / Purchase Success) */}
        {notice && (
          <div
            className={`mx-3.5 mt-2.5 flex items-center gap-2 rounded-2xl border px-3 py-2 text-xs font-black ${
              notice.type === 'error'
                ? 'border-rose-400/50 bg-rose-500/20 text-rose-200'
                : 'border-emerald-400/50 bg-emerald-500/20 text-emerald-200'
            }`}
          >
            {notice.type === 'error' ? (
              <Lock className="h-4 w-4 shrink-0 text-rose-300" />
            ) : (
              <Check className="h-4 w-4 shrink-0 text-emerald-300" />
            )}
            <span className="flex-1">{notice.text}</span>
          </div>
        )}

        {/* Scrollable Content */}
        <div className="flex-1 space-y-2.5 overflow-y-auto p-3.5">
          {(tab === 'cues' || tab === 'favorites') && visibleCues.length === 0 && (
            <div className="flex flex-col items-center justify-center rounded-2xl border border-white/10 bg-[#1a2030]/70 px-5 py-10 text-center">
              <div className="mb-3 flex h-12 w-12 items-center justify-center rounded-full bg-rose-500/15 text-rose-400">
                <Heart className="h-6 w-6" />
              </div>
              <p className="m-0 text-sm font-black text-white">
                {tab === 'favorites' && favoriteCues.length === 0
                  ? 'لا توجد عصي في المفضلات بعد'
                  : 'لا توجد عصي مطابقة للفلتر'}
              </p>
              <p className="mt-1.5 text-xs font-bold text-white/55">
                {tab === 'favorites' && favoriteCues.length === 0
                  ? 'اضغط على أيقونة القلب بجانب أي عصا لإضافتها إلى المفضلات'
                  : 'جرّب إلغاء خيار عرض المملوك فقط لرؤية جميع العصي'}
              </p>
            </div>
          )}

          {(tab === 'cues' || tab === 'favorites') &&
            visibleCues.map((cue) => {
              const price = cue.price ?? 0;
              const unlocked = isCueUnlocked(cue);
              const selected = unlocked && draftCueId === cue.id;
              const canAfford = gems >= price;
              const fav = Boolean(favorites[cue.id]);
              const customSpriteUrl = POOL_CUE_SPRITE_URLS[cue.id];
              return (
                <div
                  key={cue.id}
                  onClick={() => handleCueClick(cue)}
                  className={`flex cursor-pointer flex-col gap-2 rounded-2xl border p-3 transition ${
                    selected
                      ? 'border-sky-400 bg-sky-500/12 shadow-[0_0_0_1px_rgba(56,189,248,0.45)]'
                      : !unlocked
                        ? 'border-amber-400/25 bg-[#171c2a] hover:border-amber-400/45'
                        : 'border-white/10 bg-[#1a2030] hover:border-white/25'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex min-w-0 items-center gap-2">
                      {!unlocked ? (
                        <span className="inline-flex shrink-0 items-center gap-1 rounded-full border border-amber-400/40 bg-amber-500/15 px-2.5 py-0.5 text-[11px] font-black text-amber-300">
                          <Lock className="h-3 w-3" />
                          <Gem className="h-3 w-3 text-sky-400" />
                          {price}
                        </span>
                      ) : price > 0 ? (
                        <span className="inline-flex shrink-0 items-center gap-1 rounded-full bg-emerald-500/20 px-2.5 py-0.5 text-[11px] font-black text-emerald-300">
                          <Check className="h-3 w-3" />
                          مملوكة
                        </span>
                      ) : (
                        <span className="inline-flex shrink-0 items-center gap-1 rounded-full bg-emerald-500/20 px-2.5 py-0.5 text-[11px] font-black text-emerald-300">
                          {selected && <Check className="h-3 w-3" />}
                          مجاني
                        </span>
                      )}
                    </div>

                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        toggleFavorite(cue.id);
                      }}
                      aria-label="مفضلة"
                      className="cursor-pointer p-1 text-white/45 hover:text-rose-400"
                    >
                      <Heart
                        className={`h-4 w-4 ${fav ? 'fill-rose-500 text-rose-500' : ''}`}
                      />
                    </button>
                  </div>

                  {/* Cue Visual Preview */}
                  <div className="relative flex items-center justify-between gap-2 rounded-xl bg-[#0e131e] px-3 py-2">
                    <div className="relative flex min-w-0 flex-1 items-center">
                      {customSpriteUrl ? (
                        <img
                          src={customSpriteUrl}
                          alt={cue.name}
                          referrerPolicy="no-referrer"
                          className={`h-11 w-full max-w-[245px] object-contain drop-shadow-[0_2px_6px_rgba(0,0,0,0.75)] sm:h-12 ${
                            !unlocked ? 'opacity-55' : ''
                          }`}
                        />
                      ) : (
                        <CuePreviewCanvas cue={cue} />
                      )}
                      {!unlocked && (
                        <div className="pointer-events-none absolute inset-0 flex items-center justify-center">
                          <span className="flex h-7 w-7 items-center justify-center rounded-full border border-amber-400/50 bg-[#0b101b]/90 text-amber-300 shadow-lg">
                            <Lock className="h-3.5 w-3.5" />
                          </span>
                        </div>
                      )}
                    </div>

                    {unlocked ? (
                      <span
                        className={`shrink-0 rounded-lg px-2.5 py-1 text-[11px] font-black ${
                          selected
                            ? 'bg-sky-500 text-white'
                            : 'bg-white/10 text-white/75'
                        }`}
                      >
                        {selected ? 'مُجهزة' : 'تجهيز'}
                      </span>
                    ) : (
                      <span
                        className={`inline-flex shrink-0 items-center gap-1 rounded-lg px-2.5 py-1 text-[11px] font-black ${
                          canAfford
                            ? 'bg-amber-400 text-[#111827] shadow-sm'
                            : 'border border-white/10 bg-white/8 text-white/65'
                        }`}
                      >
                        <Lock className="h-3 w-3" />
                        <span>{canAfford ? `شراء ${price}` : `${price}`}</span>
                      </span>
                    )}
                  </div>
                </div>
              );
            })}

          {tab === 'themes' && (
            <div className="space-y-2.5">
              {POOL_THEMES.map((theme) => {
                const selected = draftThemeId === theme.id;
                return (
                  <button
                    key={theme.id}
                    type="button"
                    onClick={() => setDraftThemeId(theme.id)}
                    className={`flex w-full cursor-pointer items-center justify-between rounded-2xl border p-3 text-right transition ${
                      selected
                        ? 'border-sky-400 bg-sky-500/12'
                        : 'border-white/10 bg-[#1a2030] hover:border-white/25'
                    }`}
                  >
                    <div className="flex items-center gap-3">
                      <div
                        className="h-11 w-20 rounded-xl border-4 shadow-inner"
                        style={{
                          background: `radial-gradient(circle, ${theme.feltLight}, ${theme.feltDark})`,
                          borderColor: theme.railLight,
                        }}
                      />
                      <span className="rounded-full bg-emerald-500/20 px-2.5 py-0.5 text-[11px] font-black text-emerald-300">
                        مجاني
                      </span>
                    </div>
                    <span
                      className={`rounded-xl px-3 py-1 text-xs font-black ${
                        selected ? 'bg-sky-500 text-white' : 'bg-white/10 text-white/75'
                      }`}
                    >
                      {selected ? 'مُفعل' : 'اختيار'}
                    </span>
                  </button>
                );
              })}
            </div>
          )}
        </div>

        {/* Footer: Owned toggle + Confirm */}
        <div className="flex items-center justify-between gap-3 border-t border-white/10 bg-[#0d111a] px-4 py-3">
          <label className="flex cursor-pointer items-center gap-2 text-xs font-bold text-white/75">
            <input
              type="checkbox"
              checked={showOwnedOnly}
              onChange={(e) => setShowOwnedOnly(e.target.checked)}
              className="h-4 w-4 accent-sky-500"
            />
            <span>عرض المملوك فقط</span>
          </label>

          <button
            type="button"
            onClick={() => {
              onConfirm({
                cueId: draftCueId,
                themeId: draftThemeId,
                effectId: currentEffectId,
              });
              onClose();
            }}
            className="cursor-pointer rounded-xl bg-gradient-to-r from-sky-500 to-blue-600 px-6 py-2.5 text-sm font-black text-white shadow-lg active:translate-y-0.5"
          >
            تأكيد
          </button>
        </div>

        {/* Purchase Confirmation Overlay */}
        {pendingBuyCue && (
          <div className="absolute inset-0 z-20 flex items-center justify-center bg-black/80 p-4 backdrop-blur-xs">
            <div className="animate-banner-pop w-full max-w-[330px] rounded-3xl border border-amber-400/40 bg-[#161e30] p-5 text-center shadow-2xl">
              <div className="mx-auto mb-3 inline-flex items-center gap-1.5 rounded-full bg-amber-400/20 px-3 py-1 text-xs font-black text-amber-300">
                <Gem className="h-3.5 w-3.5 text-sky-400" />
                <span>شراء عصا جديدة</span>
              </div>

              {POOL_CUE_SPRITE_URLS[pendingBuyCue.id] && (
                <div className="mb-3 rounded-xl bg-[#0e131e] px-3 py-2.5">
                  <img
                    src={POOL_CUE_SPRITE_URLS[pendingBuyCue.id]}
                    alt={pendingBuyCue.name}
                    referrerPolicy="no-referrer"
                    className="mx-auto h-11 w-full max-w-[240px] object-contain"
                  />
                </div>
              )}

              <p className="mb-4 text-xs font-bold text-white/75">
                السعر: <span className="text-sky-300">{pendingBuyCue.price ?? 70} جوهرة</span> ·
                رصيدك بعد الشراء:{' '}
                <span className="text-emerald-300">
                  {Math.max(0, gems - (pendingBuyCue.price ?? 70))}
                </span>
              </p>

              <div className="grid grid-cols-2 gap-2.5">
                <button
                  type="button"
                  onClick={handleConfirmPurchase}
                  className="cursor-pointer rounded-xl bg-amber-400 py-2.5 text-xs font-black text-[#111827] shadow-md"
                >
                  شراء بـ {pendingBuyCue.price ?? 70} واللعب
                </button>
                <button
                  type="button"
                  onClick={() => setPendingBuyCue(null)}
                  className="cursor-pointer rounded-xl bg-white/12 py-2.5 text-xs font-black text-white"
                >
                  إلغاء
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
