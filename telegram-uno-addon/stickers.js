import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const IMAGES_DIR = path.join(__dirname, 'images');

export const UNO_COLORS = ['red', 'yellow', 'blue', 'green'];
export const UNO_COLOR_VALUES = ['0', '1', '2', '3', '4', '5', '6', '7', '8', '9', 'draw2', 'reverse', 'skip'];

const COLOR_META = {
  red: { short: 'r', emoji: '❤️', ar: 'أحمر', en: 'Red' },
  yellow: { short: 'y', emoji: '💛', ar: 'أصفر', en: 'Yellow' },
  blue: { short: 'b', emoji: '💙', ar: 'أزرق', en: 'Blue' },
  green: { short: 'g', emoji: '💚', ar: 'أخضر', en: 'Green' },
};

const VALUE_META = {
  '0': { file: '0', ar: '٠', en: '0' },
  '1': { file: '1', ar: '١', en: '1' },
  '2': { file: '2', ar: '٢', en: '2' },
  '3': { file: '3', ar: '٣', en: '3' },
  '4': { file: '4', ar: '٤', en: '4' },
  '5': { file: '5', ar: '٥', en: '5' },
  '6': { file: '6', ar: '٦', en: '6' },
  '7': { file: '7', ar: '٧', en: '7' },
  '8': { file: '8', ar: '٨', en: '8' },
  '9': { file: '9', ar: '٩', en: '9' },
  draw2: { file: 'draw', ar: 'سحب +2', en: 'Draw' },
  reverse: { file: 'reverse', ar: 'عكس', en: 'Reverse' },
  skip: { file: 'skip', ar: 'تخطي', en: 'Skip' },
  wild: { file: 'colorchooser', ar: 'تغيير لون', en: 'Colorchooser' },
  wild_draw4: { file: 'draw_four', ar: 'سحب +4', en: 'Draw Four' },
};

/** Complete 114 PNG sticker pack loaded from ./images/ */
export const UNO_STICKER_PACK = (() => {
  const list = [];

  for (const color of UNO_COLORS) {
    const cm = COLOR_META[color];
    for (const val of UNO_COLOR_VALUES) {
      const vm = VALUE_META[val];
      list.push({
        id: `${cm.short}_${vm.file}`,
        imageFile: `classic/${cm.short}_${vm.file}.png`,
        emoji: cm.emoji,
        cardColor: color,
        cardValue: val,
        muted: false,
      });
    }
  }
  list.push(
    { id: 'colorchooser', imageFile: 'classic/colorchooser.png', emoji: '⬛️', cardColor: 'wild', cardValue: 'wild', muted: false },
    { id: 'draw_four', imageFile: 'classic/draw_four.png', emoji: '⬛️', cardColor: 'wild', cardValue: 'wild_draw4', muted: false }
  );

  for (const color of UNO_COLORS) {
    const cm = COLOR_META[color];
    for (const val of UNO_COLOR_VALUES) {
      const vm = VALUE_META[val];
      list.push({
        id: `gray_${cm.short}_${vm.file}`,
        imageFile: `classic_lowsat/${cm.short}_${vm.file}.png`,
        emoji: '⬜',
        cardColor: color,
        cardValue: val,
        muted: true,
      });
    }
  }
  list.push(
    { id: 'gray_colorchooser', imageFile: 'classic_lowsat/colorchooser.png', emoji: '⬛', cardColor: 'wild', cardValue: 'wild', muted: true },
    { id: 'gray_draw_four', imageFile: 'classic_lowsat/draw_four.png', emoji: '⬛', cardColor: 'wild', cardValue: 'wild_draw4', muted: true }
  );

  list.push(
    { id: 'option_draw2', imageFile: 'options/option_draw2.png', emoji: '🃏', actionKey: 'option_draw2' },
    { id: 'option_pass2', imageFile: 'options/option_pass2.png', emoji: '⏭️', actionKey: 'option_pass2' },
    { id: 'option_bluff', imageFile: 'options/option_bluff.png', emoji: '🕵️', actionKey: 'option_bluff' },
    { id: 'option_info', imageFile: 'options/option_info.png', emoji: '❓', actionKey: 'option_info' },
    { id: 'option_draw', imageFile: 'options/option_draw.png', emoji: '🃏', actionKey: 'option_draw' },
    { id: 'option_pass', imageFile: 'options/option_pass.png', emoji: '⏭️', actionKey: 'option_pass' }
  );

  return list;
})();

export function getUnoColorEmoji(color) {
  return color === 'wild' ? '⬛️' : COLOR_META[color]?.emoji || '⚪';
}

export function getUnoCardLabel(color, value, lang = 'en') {
  if (color === 'wild') return lang === 'ar' ? VALUE_META[value].ar : `⬛️${VALUE_META[value].en}`;
  return lang === 'ar'
    ? `${COLOR_META[color].ar} ${VALUE_META[value].ar}`
    : `${COLOR_META[color].emoji}${VALUE_META[value].en}`;
}

export function getUnoStickerFilePath(specOrId) {
  const spec = typeof specOrId === 'string'
    ? UNO_STICKER_PACK.find((s) => s.id === specOrId)
    : specOrId;
  if (!spec?.imageFile) return null;
  const full = path.join(IMAGES_DIR, spec.imageFile);
  return fs.existsSync(full) ? full : null;
}

export function renderUnoStickerPng(specOrId) {
  const full = getUnoStickerFilePath(specOrId);
  if (!full) throw new Error(`UNO sticker asset not found for: ${typeof specOrId === 'string' ? specOrId : specOrId?.id}`);
  return fs.readFileSync(full);
}
