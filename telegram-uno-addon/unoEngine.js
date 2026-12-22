export const UNO_COLORS = ['red', 'yellow', 'blue', 'green'];
export const UNO_COLOR_VALUES = ['0', '1', '2', '3', '4', '5', '6', '7', '8', '9', 'draw2', 'reverse', 'skip'];

const COLOR_EMOJI = { red: '❤️', yellow: '💛', blue: '💙', green: '💚', wild: '⬛️' };
const VALUE_LABEL_EN = { draw2: 'Draw', reverse: 'Reverse', skip: 'Skip', wild: 'Colorchooser', wild_draw4: 'Draw Four' };
const VALUE_LABEL_AR = { draw2: 'سحب +2', reverse: 'عكس', skip: 'تخطي', wild: 'تغيير لون', wild_draw4: 'سحب +4' };
const COLOR_AR = { red: 'أحمر', yellow: 'أصفر', blue: 'أزرق', green: 'أخضر', wild: 'أسود' };

export const TEXT = {
  en: {
    newGame: () => 'Created a new game! Join the game with /join and start the game with /start',
    joined: (name) => `${name} — Joined the game`,
    left: (name) => `${name} left the game before it started.`,
    closed: 'Closed the lobby. No more players can join this game.',
    opened: 'Opened the lobby. New players may /join the game.',
    needTwo: 'At least 2 players must /join the game before you can start it',
    started: (first) =>
      `First player: ${first}\nUse /close to stop people from joining the game.\nEnable multi-translations with /enable_translations`,
    killed: 'Game ended!',
    chooseColor: () => 'Please choose a color',
    colorChosen: (_name, color) => `${COLOR_EMOJI[color] || ''} ${color.charAt(0).toUpperCase() + color.slice(1)}`,
    played: (_name, card) => `Card Played: ${card}`,
    drew: (_name, n) => `Drawing ${n} card${n === 1 ? '' : 's'}`,
    passed: () => 'Pass',
    skipped: (name, next) => `${name} was skipped!\nNext player: ${next}`,
    uno: () => 'UNO!',
    bluffCaught: (_c, a) => `Bluff called! Giving 4 cards to ${a}`,
    bluffFailed: (c, a) => `${a} didn't bluff! Giving 6 cards to ${c}`,
    winner: (name) => `${name} won!\nGame ended!`,
    nextPlayer: (name) => `Next player: ${name}`,
    turnBtn: 'Make your choice!',
    modes: {
      classic: '🎻 Classic mode',
      fast: '🚀 Sanic mode',
      wild: '🐉 Wild mode',
      text: '✍️ Text mode',
    },
    help: 'Commands:\n/new /join /start /leave /kill /skip /open /close /mode /lang en|ar /stickers /notify_me',
  },
  ar: {
    newGame: () => 'تم إنشاء لعبة جديدة! انضم عبر /join وابدأ اللعبة عبر /start',
    joined: (name, count) => `انضم ${name} إلى اللعبة (${count})`,
    left: (name) => `غادر ${name} اللعبة.`,
    closed: 'تم إغلاق اللوبي. لا يمكن انضمام لاعبين جدد.',
    opened: 'تم فتح اللوبي للانضمام عبر /join.',
    needTwo: 'يجب انضمام لاعبين اثنين على الأقل عبر /join قبل البدء.',
    started: (first) => `أول لاعب: ${first}`,
    killed: 'انتهت اللعبة!',
    chooseColor: () => 'يرجى اختيار لون',
    colorChosen: (_name, color) => `${COLOR_EMOJI[color] || ''} ${COLOR_AR[color] || color}`,
    played: (_name, card) => `تم لعب البطاقة: ${card}`,
    drew: (_name, n) => `سحب ${n === 1 ? 'ورقة واحدة' : `${n} أوراق`}`,
    passed: () => 'تخطي',
    skipped: (name, next) => `تم تخطي ${name}!\nاللاعب التالي: ${next}`,
    uno: () => 'UNO!',
    bluffCaught: (_c, a) => `تم كشف الكذب! سحب 4 أوراق لـ ${a}`,
    bluffFailed: (c, a) => `${a} لم يكذب! سحب 6 أوراق لـ ${c}`,
    winner: (name) => `${name} فاز!\nانتهت اللعبة!`,
    nextPlayer: (name) => `اللاعب التالي: ${name}`,
    turnBtn: 'اختر ورقتك!',
    modes: {
      classic: '🎻 كلاسيك',
      fast: '🚀 سريع',
      wild: '🐉 وايلد',
      text: '✍️ نصي',
    },
    help: 'الأوامر:\n/new /join /start /leave /kill /skip /open /close /mode /lang ar|en /stickers /notify_me',
  },
};

export function cardDisplay(card, lang = 'en') {
  if (card.color === 'wild') return lang === 'ar' ? VALUE_LABEL_AR[card.value] : `⬛️${VALUE_LABEL_EN[card.value]}`;
  const val = lang === 'ar' ? VALUE_LABEL_AR[card.value] || card.value : VALUE_LABEL_EN[card.value] || card.value;
  return `${COLOR_EMOJI[card.color]}${val}`;
}

export function shuffle(arr) {
  const a = [...arr];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

export function makeDeck(mode = 'classic') {
  const deck = [];
  let id = 1;
  const push = (color, value) => deck.push({ id: `c${id++}`, color, value });
  if (mode === 'wild') {
    const vals = ['1', '2', '3', '4', '5', 'draw2', 'reverse', 'skip'];
    for (const c of UNO_COLORS) {
      for (const v of vals) {
        for (let i = 0; i < 4; i++) push(c, v);
      }
    }
    for (let i = 0; i < 6; i++) {
      push('wild', 'wild');
      push('wild', 'wild_draw4');
    }
    return shuffle(deck);
  }
  for (const c of UNO_COLORS) {
    push(c, '0');
    for (const v of ['1', '2', '3', '4', '5', '6', '7', '8', '9', 'draw2', 'reverse', 'skip']) {
      push(c, v);
      push(c, v);
    }
  }
  for (let i = 0; i < 4; i++) {
    push('wild', 'wild');
    push('wild', 'wild_draw4');
  }
  return shuffle(deck);
}

export function createGame(chatId, host, lang = 'en', mode = 'classic') {
  return {
    chatId,
    hostId: host.id,
    lang,
    mode,
    phase: 'lobby',
    lobbyOpen: true,
    players: [{ id: host.id, name: host.name, hand: [] }],
    deck: [],
    discard: [],
    activeColor: 'red',
    currentIndex: 0,
    direction: 1,
    drawCounter: 0,
    pendingWildPlayerId: null,
    pendingBluff: null,
    lastDrawnCardId: null,
  };
}

export function topCard(game) {
  return game.discard[game.discard.length - 1];
}

export function drawCards(game, count) {
  const out = [];
  for (let i = 0; i < count; i++) {
    if (game.deck.length === 0) {
      if (game.discard.length <= 1) break;
      const top = game.discard.pop();
      game.deck = shuffle(game.discard);
      game.discard = [top];
    }
    const c = game.deck.pop();
    if (c) out.push(c);
  }
  return out;
}

export function advance(game, steps = 1) {
  const n = game.players.length;
  game.currentIndex = (game.currentIndex + game.direction * steps + n * 4) % n;
}

/** Checks whether a card can currently be played */
export function isPlayable(game, card, userId) {
  if (game.phase !== 'playing') return false;
  const cur = game.players[game.currentIndex];
  if (!cur || cur.id !== userId) return false;
  if (cur.hand.length === 1 && cur.hand[0].color === 'wild') return false;
  if (game.lastDrawnCardId && card.id !== game.lastDrawnCardId) return false;
  const top = topCard(game);
  if (!top) return true;
  if (card.color !== game.activeColor && card.value !== top.value && card.color !== 'wild') return false;
  if (top.value === 'draw2' && card.value !== 'draw2' && game.drawCounter > 0) return false;
  if (top.value === 'wild_draw4' && card.value !== 'wild_draw4' && game.drawCounter > 0) return false;
  if (top.color === 'wild' && card.color === 'wild') return false;
  return true;
}

export function handPoints(hand) {
  return hand.reduce((s, c) => {
    if (c.color === 'wild') return s + 50;
    if (c.value === 'draw2' || c.value === 'reverse' || c.value === 'skip') return s + 20;
    return s + Number(c.value);
  }, 0);
}

export function startGame(game, fastTurnSeconds = 60) {
  game.deck = makeDeck(game.mode);
  for (const p of game.players) {
    p.hand = game.deck.splice(0, 7);
    p.waitingTime = game.mode === 'fast' ? fastTurnSeconds : undefined;
  }
  let idx = game.deck.findIndex((c) => c.color !== 'wild');
  if (idx === -1) idx = 0;
  const [starter] = game.deck.splice(idx, 1);
  game.discard = [starter];
  game.activeColor = starter.color;
  game.drawCounter = starter.value === 'draw2' ? 2 : 0;
  game.phase = 'playing';
  game.currentIndex = 0;
  game.direction = 1;
  if (starter.value === 'skip') advance(game, 1);
  else if (starter.value === 'reverse') {
    if (game.players.length === 2) advance(game, 1);
    else game.direction = -1;
  }
  return starter;
}

export function applyFastTimeout(game, reductionSec = 20, minSec = 10) {
  if (game.mode !== 'fast' || (game.phase !== 'playing' && game.phase !== 'choose_color')) {
    return { message: '', ended: false };
  }

  const targetId =
    game.phase === 'choose_color' ? game.pendingWildPlayerId : game.players[game.currentIndex]?.id;
  const targetIdx = game.players.findIndex((p) => p.id === targetId);
  if (targetIdx === -1) return { message: '', ended: false };

  const timedOut = game.players[targetIdx];
  const currentWait = timedOut.waitingTime ?? 60;
  game.lastDrawnCardId = null;
  if (game.phase === 'choose_color') {
    game.phase = 'playing';
    game.pendingWildPlayerId = null;
  }

  if (currentWait > 0) {
    timedOut.waitingTime = Math.max(0, currentWait - reductionSec);
    if (timedOut.waitingTime > 0 && timedOut.waitingTime < minSec) {
      timedOut.waitingTime = minSec;
    }
    const penalty = drawCards(game, 1);
    timedOut.hand.push(...penalty);
    game.currentIndex = (targetIdx + game.direction + game.players.length * 4) % game.players.length;
    const nextName = game.players[game.currentIndex].name;
    const msg =
      game.lang === 'ar'
        ? `⏱️ انتهى وقت ${timedOut.name}! تم سحب ورقة وتقليص وقته إلى ${timedOut.waitingTime} ثانية.\nاللاعب التالي: ${nextName}`
        : `Waiting time to skip ${timedOut.name} has been reduced to ${timedOut.waitingTime} seconds.\nNext player: ${nextName}`;
    return { message: msg, ended: false };
  }

  game.players.splice(targetIdx, 1);
  if (game.players.length < 2) {
    game.phase = 'ended';
    game.pendingBluff = null;
    const msg =
      game.lang === 'ar'
        ? `⏱️ نفد وقت ${timedOut.name} وتم استبعاده من اللعبة!\nانتهت اللعبة!`
        : `${timedOut.name} ran out of time and has been removed from the game!\nThe game ended.`;
    return { message: msg, ended: true };
  }

  game.currentIndex = targetIdx % game.players.length;
  const nextName = game.players[game.currentIndex].name;
  const msg =
    game.lang === 'ar'
      ? `⏱️ نفد وقت ${timedOut.name} وتم استبعاده من اللعبة!\nاللاعب التالي: ${nextName}`
      : `${timedOut.name} ran out of time and has been removed from the game!\nNext player: ${nextName}`;
  return { message: msg, ended: false };
}
