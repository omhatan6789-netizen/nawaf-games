export type PoolPocketFxType =
  | 'dragon_fire'
  | 'fate_threads'
  | 'fairy_magic'
  | 'katana_slash'
  | 'rose_inferno'
  | 'rock_shockwave'
  | 'horror_haunt'
  | 'dark_blade'
  | 'earth_shatter'
  | 'cash_rain'
  | 'police_siren'
  | 'pink_ribbon'
  | 'royal_gold'
  | 'jet_sonic'
  | 'ocean_splash'
  | 'icy_blizzard'
  | 'frost_fire'
  | 'hellfire_blaze'
  | 'spirit_hand'
  | 'cosmic_aurora'
  | 'winter_birds'
  | 'skull_graffiti'
  | 'spark_burst';

export interface PoolCueSpec {
  id: string;
  name: string;
  nameAr: string;
  originalGems: number;
  price?: number;
  baseColor: string;
  shaftColor: string;
  accentColor: string;
  isCustomArt?: boolean;
  pocketFx?: PoolPocketFxType;
  pocketFxLabelAr?: string;
  pattern:
    | 'classic'
    | 'ink_dragon'
    | 'thread_of_fate'
    | 'fairy_wand'
    | 'cyber_katana'
    | 'flaming_rose'
    | 'rock_guitar'
    | 'rainbow'
    | 'money'
    | 'police'
    | 'flamboyant'
    | 'black_rose'
    | 'red_sparks'
    | 'blue_flash'
    | 'night_flowers'
    | 'gold_imperial'
    | 'custom_art';
}

export interface PoolFeltTheme {
  id: string;
  nameAr: string;
  feltLight: string;
  feltDark: string;
  railLight: string;
  railDark: string;
}

export interface PoolEffectSpec {
  id: string;
  nameAr: string;
  color: string;
}

export const POOL_CUES: PoolCueSpec[] = [
  {
    id: 'basic',
    name: 'Basic',
    nameAr: 'العصا الكلاسيكية',
    originalGems: 0,
    price: 0,
    baseColor: '#090c12',
    shaftColor: '#f1f5f9',
    accentColor: '#10b981',
    pattern: 'classic',
  },
  {
    id: 'ink_dragon',
    name: 'Ink Dragon',
    nameAr: 'عصا التنين الأحمر',
    originalGems: 333,
    price: 333,
    baseColor: '#18181b',
    shaftColor: '#dc2626',
    accentColor: '#f97316',
    isCustomArt: true,
    pocketFx: 'dragon_fire',
    pocketFxLabelAr: 'تأثير: تنين أحمر ينفث نارًا (ثانيتين)',
    pattern: 'ink_dragon',
  },
  {
    id: 'thread_of_fate',
    name: 'Thread of Fate',
    nameAr: 'خيط القدر الذهبي',
    originalGems: 110,
    price: 110,
    baseColor: '#78350f',
    shaftColor: '#fde047',
    accentColor: '#fef08a',
    isCustomArt: true,
    pocketFx: 'fate_threads',
    pocketFxLabelAr: 'تأثير: خيوط ومقص القدر الذهبي (ثانيتين)',
    pattern: 'thread_of_fate',
  },
  {
    id: 'fairy_wand',
    name: 'Fairy Enchantment',
    nameAr: 'عصا الجنية السحرية',
    originalGems: 110,
    price: 110,
    baseColor: '#f9a8d4',
    shaftColor: '#e9d5ff',
    accentColor: '#6ee7b7',
    isCustomArt: true,
    pocketFx: 'fairy_magic',
    pocketFxLabelAr: 'تأثير: فراشات وبريق سحري (ثانيتين)',
    pattern: 'fairy_wand',
  },
  {
    id: 'cyber_katana',
    name: 'Cyber Katana',
    nameAr: 'سيف الكاتانا الأسود',
    originalGems: 333,
    price: 333,
    baseColor: '#111827',
    shaftColor: '#cbd5e1',
    accentColor: '#f8fafc',
    isCustomArt: true,
    pocketFx: 'katana_slash',
    pocketFxLabelAr: 'تأثير: ضربة الكاتانا المزدوجة (ثانيتين)',
    pattern: 'cyber_katana',
  },
  {
    id: 'flaming_rose',
    name: 'Flaming Rose',
    nameAr: 'الوردة المشتعلة',
    originalGems: 110,
    price: 110,
    baseColor: '#3f2e18',
    shaftColor: '#f97316',
    accentColor: '#fbbf24',
    isCustomArt: true,
    pocketFx: 'rose_inferno',
    pocketFxLabelAr: 'تأثير: وردة نارية وبتلات مشتعلة (ثانيتين)',
    pattern: 'flaming_rose',
  },
  {
    id: 'rock_guitar',
    name: 'Rock Guitar',
    nameAr: 'جيتار الروك',
    originalGems: 110,
    price: 110,
    baseColor: '#27272a',
    shaftColor: '#a1a1aa',
    accentColor: '#facc15',
    isCustomArt: true,
    pocketFx: 'rock_shockwave',
    pocketFxLabelAr: 'تأثير: موجات ونغمات كهربائية (ثانيتين)',
    pattern: 'rock_guitar',
  },
  // --- 39 New Legendary Cues (99 Gems Each) ---
  {
    id: 'horror_girl',
    name: 'Horror Girl',
    nameAr: 'طيف الرعب',
    originalGems: 333,
    price: 333,
    baseColor: '#09090b',
    shaftColor: '#27272a',
    accentColor: '#e2e8f0',
    isCustomArt: true,
    pocketFx: 'horror_haunt',
    pattern: 'custom_art',
  },
  {
    id: 'iron_spear',
    name: 'Iron Spear',
    nameAr: 'الرمح الفولاذي',
    originalGems: 333,
    price: 333,
    baseColor: '#1e293b',
    shaftColor: '#94a3b8',
    accentColor: '#e2e8f0',
    isCustomArt: true,
    pocketFx: 'dark_blade',
    pattern: 'custom_art',
  },
  {
    id: 'floating_shards',
    name: 'Floating Shards',
    nameAr: 'الشظايا الطائرة',
    originalGems: 110,
    price: 110,
    baseColor: '#18181b',
    shaftColor: '#52525b',
    accentColor: '#94a3b8',
    isCustomArt: true,
    pocketFx: 'earth_shatter',
    pattern: 'custom_art',
  },
  {
    id: 'mecha_centipede',
    name: 'Mecha Centipede',
    nameAr: 'أم أربعة وأربعين',
    originalGems: 110,
    price: 110,
    baseColor: '#27272a',
    shaftColor: '#a1a1aa',
    accentColor: '#cbd5e1',
    isCustomArt: true,
    pocketFx: 'earth_shatter',
    pattern: 'custom_art',
  },
  {
    id: 'cash_bundles',
    name: 'Cash Bundles',
    nameAr: 'حزم الأموال',
    originalGems: 110,
    price: 110,
    baseColor: '#9d174d',
    shaftColor: '#22c55e',
    accentColor: '#4ade80',
    isCustomArt: true,
    pocketFx: 'cash_rain',
    pattern: 'custom_art',
  },
  {
    id: 'police_cuffs',
    name: 'Police Cuffs',
    nameAr: 'عصا الشرطة والأصفاد',
    originalGems: 333,
    price: 333,
    baseColor: '#0f172a',
    shaftColor: '#3b82f6',
    accentColor: '#ef4444',
    isCustomArt: true,
    pocketFx: 'police_siren',
    pattern: 'custom_art',
  },
  {
    id: 'pink_serpent',
    name: 'Pink Serpent',
    nameAr: 'الشريط الوردي',
    originalGems: 110,
    price: 110,
    baseColor: '#9d174d',
    shaftColor: '#ec4899',
    accentColor: '#2dd4bf',
    isCustomArt: true,
    pocketFx: 'pink_ribbon',
    pattern: 'custom_art',
  },
  {
    id: 'obsidian_engraved',
    name: 'Obsidian Engraved',
    nameAr: 'الأوبسيديان المنقوش',
    originalGems: 110,
    price: 110,
    baseColor: '#09090b',
    shaftColor: '#3f3f46',
    accentColor: '#a1a1aa',
    isCustomArt: true,
    pocketFx: 'dark_blade',
    pattern: 'custom_art',
  },
  {
    id: 'golden_rose_scepter',
    name: 'Golden Rose Scepter',
    nameAr: 'صولجان الوردة الذهبية',
    originalGems: 110,
    price: 110,
    baseColor: '#451a03',
    shaftColor: '#d97706',
    accentColor: '#fde047',
    isCustomArt: true,
    pocketFx: 'royal_gold',
    pattern: 'custom_art',
  },
  {
    id: 'ebony_gold_coil',
    name: 'Ebony Gold Coil',
    nameAr: 'الأبنوس الذهبي',
    originalGems: 110,
    price: 110,
    baseColor: '#18181b',
    shaftColor: '#ca8a04',
    accentColor: '#fef08a',
    isCustomArt: true,
    pocketFx: 'royal_gold',
    pattern: 'custom_art',
  },
  {
    id: 'airliner_jet',
    name: 'Airliner Jet',
    nameAr: 'طائرة السماء',
    originalGems: 110,
    price: 110,
    baseColor: '#0284c7',
    shaftColor: '#e2e8f0',
    accentColor: '#38bdf8',
    isCustomArt: true,
    pocketFx: 'jet_sonic',
    pattern: 'custom_art',
  },
  {
    id: 'swordfish',
    name: 'Swordfish',
    nameAr: 'سمكة أبو سيف',
    originalGems: 110,
    price: 110,
    baseColor: '#0369a1',
    shaftColor: '#06b6d4',
    accentColor: '#67e8f9',
    isCustomArt: true,
    pocketFx: 'ocean_splash',
    pattern: 'custom_art',
  },
  {
    id: 'abyssal_angler',
    name: 'Abyssal Angler',
    nameAr: 'رمح الأعماق',
    originalGems: 110,
    price: 110,
    baseColor: '#27272a',
    shaftColor: '#2dd4bf',
    accentColor: '#67e8f9',
    isCustomArt: true,
    pocketFx: 'ocean_splash',
    pattern: 'custom_art',
  },
  {
    id: 'ocean_wave_stick',
    name: 'Ocean Wave',
    nameAr: 'أمواج المحيط',
    originalGems: 110,
    price: 110,
    baseColor: '#0c4a6e',
    shaftColor: '#0284c7',
    accentColor: '#bae6fd',
    isCustomArt: true,
    pocketFx: 'ocean_splash',
    pattern: 'custom_art',
  },
  {
    id: 'coral_reef',
    name: 'Coral Reef',
    nameAr: 'الشعاب المرجانية',
    originalGems: 110,
    price: 110,
    baseColor: '#b45309',
    shaftColor: '#14b8a6',
    accentColor: '#5eead4',
    isCustomArt: true,
    pocketFx: 'ocean_splash',
    pattern: 'custom_art',
  },
  {
    id: 'skull_case_cue',
    name: 'Skull Graffiti',
    nameAr: 'جماجم الشوارع',
    originalGems: 110,
    price: 110,
    baseColor: '#18181b',
    shaftColor: '#f8fafc',
    accentColor: '#cbd5e1',
    isCustomArt: true,
    pocketFx: 'skull_graffiti',
    pattern: 'custom_art',
  },
  {
    id: 'pastel_sticker_cue',
    name: 'Pastel Stickers',
    nameAr: 'ملصقات الباستيل',
    originalGems: 110,
    price: 110,
    baseColor: '#ec4899',
    shaftColor: '#f9a8d4',
    accentColor: '#fde047',
    isCustomArt: true,
    pocketFx: 'pink_ribbon',
    pattern: 'custom_art',
  },
  {
    id: 'violet_trident',
    name: 'Violet Trident',
    nameAr: 'الرمح البنفسجي',
    originalGems: 333,
    price: 333,
    baseColor: '#581c87',
    shaftColor: '#cbd5e1',
    accentColor: '#c084fc',
    isCustomArt: true,
    pocketFx: 'dark_blade',
    pattern: 'custom_art',
  },
  {
    id: 'crimson_spear',
    name: 'Crimson Spear',
    nameAr: 'رمح الجحيم القرمزي',
    originalGems: 110,
    price: 110,
    baseColor: '#450a0a',
    shaftColor: '#dc2626',
    accentColor: '#facc15',
    isCustomArt: true,
    pocketFx: 'hellfire_blaze',
    pattern: 'custom_art',
  },
  {
    id: 'starry_ice_branch',
    name: 'Starry Ice Branch',
    nameAr: 'غصن الجليد النجمي',
    originalGems: 333,
    price: 333,
    baseColor: '#0369a1',
    shaftColor: '#7dd3fc',
    accentColor: '#e0f2fe',
    isCustomArt: true,
    pocketFx: 'icy_blizzard',
    pattern: 'custom_art',
  },
  {
    id: 'snowflake_scepter',
    name: 'Snowflake Scepter',
    nameAr: 'صولجان ندفة الثلج',
    originalGems: 333,
    price: 333,
    baseColor: '#1e3a8a',
    shaftColor: '#93c5fd',
    accentColor: '#e0f2fe',
    isCustomArt: true,
    pocketFx: 'icy_blizzard',
    pattern: 'custom_art',
  },
  {
    id: 'aurora_borealis',
    name: 'Aurora Borealis',
    nameAr: 'الشفق القطبي',
    originalGems: 110,
    price: 110,
    baseColor: '#064e3b',
    shaftColor: '#10b981',
    accentColor: '#34d399',
    isCustomArt: true,
    pocketFx: 'cosmic_aurora',
    pattern: 'custom_art',
  },
  {
    id: 'hellfire_branch',
    name: 'Hellfire Branch',
    nameAr: 'غصن النار القرمزي',
    originalGems: 110,
    price: 110,
    baseColor: '#450a0a',
    shaftColor: '#dc2626',
    accentColor: '#f97316',
    isCustomArt: true,
    pocketFx: 'hellfire_blaze',
    pattern: 'custom_art',
  },
  {
    id: 'ice_queen_wave',
    name: 'Ice Queen Wave',
    nameAr: 'أميرة الجليد',
    originalGems: 333,
    price: 333,
    baseColor: '#1d4ed8',
    shaftColor: '#60a5fa',
    accentColor: '#dbeafe',
    isCustomArt: true,
    pocketFx: 'icy_blizzard',
    pattern: 'custom_art',
  },
  {
    id: 'winter_birds_branch',
    name: 'Winter Birds',
    nameAr: 'عصافير الشتاء',
    originalGems: 110,
    price: 110,
    baseColor: '#3f2e18',
    shaftColor: '#f8fafc',
    accentColor: '#bae6fd',
    isCustomArt: true,
    pocketFx: 'winter_birds',
    pattern: 'custom_art',
  },
  {
    id: 'royal_jade_mace',
    name: 'Royal Crimson Mace',
    nameAr: 'الصولجان الملكي القرمزي',
    originalGems: 110,
    price: 110,
    baseColor: '#7f1d1d',
    shaftColor: '#b91c1c',
    accentColor: '#f59e0b',
    isCustomArt: true,
    pocketFx: 'royal_gold',
    pattern: 'custom_art',
  },
  {
    id: 'snow_blossom',
    name: 'Snow Blossom',
    nameAr: 'زهر الثلج الأزرق',
    originalGems: 333,
    price: 333,
    baseColor: '#0c4a6e',
    shaftColor: '#38bdf8',
    accentColor: '#f8fafc',
    isCustomArt: true,
    pocketFx: 'icy_blizzard',
    pattern: 'custom_art',
  },
  {
    id: 'blood_demon_blade',
    name: 'Blood Demon Blade',
    nameAr: 'نصل شيطان الدم',
    originalGems: 333,
    price: 333,
    baseColor: '#18181b',
    shaftColor: '#b91c1c',
    accentColor: '#ef4444',
    isCustomArt: true,
    pocketFx: 'hellfire_blaze',
    pattern: 'custom_art',
  },
  {
    id: 'demonic_halberd',
    name: 'Demonic Halberd',
    nameAr: 'فأس الشيطان',
    originalGems: 110,
    price: 110,
    baseColor: '#18181b',
    shaftColor: '#52525b',
    accentColor: '#dc2626',
    isCustomArt: true,
    pocketFx: 'dark_blade',
    pattern: 'custom_art',
  },
  {
    id: 'shadow_scythe',
    name: 'Shadow Scythe',
    nameAr: 'منجل الظل',
    originalGems: 110,
    price: 110,
    baseColor: '#09090b',
    shaftColor: '#3f3f46',
    accentColor: '#cbd5e1',
    isCustomArt: true,
    pocketFx: 'dark_blade',
    pattern: 'custom_art',
  },
  {
    id: 'bone_spine',
    name: 'Bone Spine',
    nameAr: 'العمود الفقري',
    originalGems: 110,
    price: 110,
    baseColor: '#44403c',
    shaftColor: '#a8a29e',
    accentColor: '#e7e5e4',
    isCustomArt: true,
    pocketFx: 'skull_graffiti',
    pattern: 'custom_art',
  },
  {
    id: 'great_shark',
    name: 'Great Shark',
    nameAr: 'القرش الأبيض',
    originalGems: 333,
    price: 333,
    baseColor: '#0f172a',
    shaftColor: '#64748b',
    accentColor: '#38bdf8',
    isCustomArt: true,
    pocketFx: 'ocean_splash',
    pattern: 'custom_art',
  },
  {
    id: 'donut_rainbow',
    name: 'Donut Rainbow',
    nameAr: 'الدونات الملونة',
    originalGems: 110,
    price: 110,
    baseColor: '#ec4899',
    shaftColor: '#60a5fa',
    accentColor: '#c084fc',
    isCustomArt: true,
    pocketFx: 'pink_ribbon',
    pattern: 'custom_art',
  },
  {
    id: 'star_moon_wand',
    name: 'Star & Moon Wand',
    nameAr: 'صولجان النجمة والقمر',
    originalGems: 110,
    price: 110,
    baseColor: '#92400e',
    shaftColor: '#fbbf24',
    accentColor: '#fef08a',
    isCustomArt: true,
    pocketFx: 'cosmic_aurora',
    pattern: 'custom_art',
  },
  {
    id: 'frost_fire_lance',
    name: 'Frost & Fire Lance',
    nameAr: 'رمح الجليد والنار',
    originalGems: 333,
    price: 333,
    baseColor: '#0284c7',
    shaftColor: '#f97316',
    accentColor: '#38bdf8',
    isCustomArt: true,
    pocketFx: 'frost_fire',
    pattern: 'custom_art',
  },
  {
    id: 'azure_runeblade',
    name: 'Azure Runeblade',
    nameAr: 'السيف الجليدي الأزرق',
    originalGems: 333,
    price: 333,
    baseColor: '#1e3a8a',
    shaftColor: '#38bdf8',
    accentColor: '#bae6fd',
    isCustomArt: true,
    pocketFx: 'icy_blizzard',
    pattern: 'custom_art',
  },
  {
    id: 'spirit_mist_hand',
    name: 'Spirit Mist',
    nameAr: 'الضباب الشبحي',
    originalGems: 110,
    price: 110,
    baseColor: '#0e7490',
    shaftColor: '#a5f3fc',
    accentColor: '#e0f2fe',
    isCustomArt: true,
    pocketFx: 'spirit_hand',
    pattern: 'custom_art',
  },
  {
    id: 'silver_rose_wand',
    name: 'Silver Rose',
    nameAr: 'الوردة الفضية',
    originalGems: 333,
    price: 333,
    baseColor: '#27272a',
    shaftColor: '#94a3b8',
    accentColor: '#e2e8f0',
    isCustomArt: true,
    pocketFx: 'royal_gold',
    pattern: 'custom_art',
  },
  {
    id: 'imperial_gold_dragon',
    name: 'Imperial Gold Dragon',
    nameAr: 'التنين الذهبي الملكي',
    originalGems: 333,
    price: 333,
    baseColor: '#7f1d1d',
    shaftColor: '#f59e0b',
    accentColor: '#fef08a',
    isCustomArt: true,
    pocketFx: 'royal_gold',
    pattern: 'custom_art',
  },
  // --- Classic Free Cues ---
  {
    id: 'rainbow',
    name: 'Rainbow Popsicle',
    nameAr: 'قوس قزح',
    originalGems: 10,
    baseColor: '#ec4899',
    shaftColor: '#fde047',
    accentColor: '#38bdf8',
    pocketFx: 'spark_burst',
    pattern: 'rainbow',
  },
  {
    id: 'big_bucks',
    name: 'Big Bucks Cue',
    nameAr: 'عصا الثروة',
    originalGems: 15,
    baseColor: '#14532d',
    shaftColor: '#22c55e',
    accentColor: '#fde047',
    pocketFx: 'spark_burst',
    pattern: 'money',
  },
  {
    id: 'enforcement',
    name: 'Enforcement Cue',
    nameAr: 'عصا الدورية',
    originalGems: 10,
    baseColor: '#0f172a',
    shaftColor: '#3b82f6',
    accentColor: '#ef4444',
    pocketFx: 'spark_burst',
    pattern: 'police',
  },
  {
    id: 'flamboyant',
    name: 'Flamboyant Cue',
    nameAr: 'الشريط المتوهج',
    originalGems: 10,
    baseColor: '#831843',
    shaftColor: '#ec4899',
    accentColor: '#2dd4bf',
    pocketFx: 'spark_burst',
    pattern: 'flamboyant',
  },
  {
    id: 'black_rose',
    name: 'Black Rose',
    nameAr: 'الوردة السوداء',
    originalGems: 20,
    baseColor: '#18181b',
    shaftColor: '#ca8a04',
    accentColor: '#fef08a',
    pocketFx: 'spark_burst',
    pattern: 'black_rose',
  },
  {
    id: 'red_sparks',
    name: 'Red Sparks',
    nameAr: 'الشرار الأحمر',
    originalGems: 15,
    baseColor: '#450a0a',
    shaftColor: '#ef4444',
    accentColor: '#fca5a5',
    pocketFx: 'spark_burst',
    pattern: 'red_sparks',
  },
  {
    id: 'blue_flash',
    name: 'Blue Flash',
    nameAr: 'الوميض الأزرق',
    originalGems: 15,
    baseColor: '#0c4a6e',
    shaftColor: '#38bdf8',
    accentColor: '#bae6fd',
    pocketFx: 'spark_burst',
    pattern: 'blue_flash',
  },
  {
    id: 'night_flowers',
    name: 'Night Flowers',
    nameAr: 'زهور الليل',
    originalGems: 15,
    baseColor: '#1e1b4b',
    shaftColor: '#6366f1',
    accentColor: '#fb7185',
    pocketFx: 'spark_burst',
    pattern: 'night_flowers',
  },
  {
    id: 'gold_imperial',
    name: 'Imperial Gold',
    nameAr: 'الذهب الملكي',
    originalGems: 25,
    baseColor: '#451a03',
    shaftColor: '#f59e0b',
    accentColor: '#fef3c7',
    pocketFx: 'spark_burst',
    pattern: 'gold_imperial',
  },
];

export const POOL_THEMES: PoolFeltTheme[] = [
  {
    id: 'classic_blue',
    nameAr: 'الأزرق الاحترافي',
    feltLight: '#319ad9',
    feltDark: '#155d8f',
    railLight: '#8e1b18',
    railDark: '#4e0c0a',
  },
  {
    id: 'classic_green',
    nameAr: 'الأخضر الكلاسيكي',
    feltLight: '#38913b',
    feltDark: '#266d29',
    railLight: '#692d14',
    railDark: '#3f1808',
  },
  {
    id: 'royal_crimson',
    nameAr: 'الأحمر الملكي',
    feltLight: '#9e1c28',
    feltDark: '#6b1019',
    railLight: '#3d1e12',
    railDark: '#220f08',
  },
  {
    id: 'midnight_blue',
    nameAr: 'الأزرق الليلي',
    feltLight: '#1d4ed8',
    feltDark: '#1e3a8a',
    railLight: '#4a2511',
    railDark: '#2a1307',
  },
];

export const POOL_EFFECTS: PoolEffectSpec[] = [
  { id: 'none', nameAr: 'بدون تأثير', color: '#ffffff' },
  { id: 'gold_sparks', nameAr: 'شرار ذهبي', color: '#fde047' },
  { id: 'ice_trail', nameAr: 'أثر جليدي', color: '#38bdf8' },
  { id: 'crimson_flame', nameAr: 'لهب قرمزي', color: '#f43f5e' },
];

export function getPoolCueById(id?: string | null): PoolCueSpec {
  return POOL_CUES.find((c) => c.id === id) || POOL_CUES[0];
}

export function getPoolThemeById(id?: string | null): PoolFeltTheme {
  return POOL_THEMES.find((t) => t.id === id) || POOL_THEMES[0];
}

export function getPoolEffectById(id?: string | null): PoolEffectSpec {
  return POOL_EFFECTS.find((e) => e.id === id) || POOL_EFFECTS[0];
}

/**
 * Draws a stylized billiard cue stick horizontally along +X from x=startX to x=endX
 * (tip at startX, butt at endX) so it can be rotated to any aim angle on Canvas.
 */
export function drawCueStickCanvas(
  ctx: CanvasRenderingContext2D,
  cue: PoolCueSpec,
  startX: number,
  length: number
) {
  const endX = startX + length;
  const tipLen = 3;
  const ferruleLen = 4.5;

  ctx.save();
  // Subtle drop shadow beneath the cue
  ctx.shadowColor = 'rgba(0,0,0,0.45)';
  ctx.shadowBlur = 5;
  ctx.shadowOffsetY = 3;

  // Sleek tapered cue profile: very slim at front tip, slightly thicker at rear butt
  const tipR = 1.25;
  const buttR = 3.55;

  ctx.beginPath();
  ctx.moveTo(startX, -tipR);
  ctx.lineTo(endX, -buttR);
  ctx.arc(endX, 0, buttR, -Math.PI / 2, Math.PI / 2);
  ctx.lineTo(startX, tipR);
  ctx.closePath();

  // Fill shaft/body according to cue pattern
  const grad = ctx.createLinearGradient(startX, 0, endX, 0);
  if (cue.pattern === 'rainbow') {
    grad.addColorStop(0, '#fef08a');
    grad.addColorStop(0.22, '#f97316');
    grad.addColorStop(0.4, '#ef4444');
    grad.addColorStop(0.58, '#a855f7');
    grad.addColorStop(0.78, '#3b82f6');
    grad.addColorStop(1, '#10b981');
  } else if (cue.pattern === 'money') {
    grad.addColorStop(0, '#dcfce7');
    grad.addColorStop(0.32, '#22c55e');
    grad.addColorStop(0.68, '#15803d');
    grad.addColorStop(1, '#14532d');
  } else if (cue.pattern === 'police') {
    grad.addColorStop(0, '#e2e8f0');
    grad.addColorStop(0.35, '#1d4ed8');
    grad.addColorStop(0.68, '#0f172a');
    grad.addColorStop(1, '#dc2626');
  } else if (cue.pattern === 'flamboyant') {
    grad.addColorStop(0, '#f9a8d4');
    grad.addColorStop(0.4, '#ec4899');
    grad.addColorStop(0.75, '#14b8a6');
    grad.addColorStop(1, '#831843');
  } else if (cue.pattern === 'black_rose') {
    grad.addColorStop(0, '#fef08a');
    grad.addColorStop(0.3, '#27272a');
    grad.addColorStop(0.72, '#ca8a04');
    grad.addColorStop(1, '#18181b');
  } else if (cue.pattern === 'red_sparks') {
    grad.addColorStop(0, '#fecaca');
    grad.addColorStop(0.32, '#ef4444');
    grad.addColorStop(0.72, '#7f1d1d');
    grad.addColorStop(1, '#18181b');
  } else if (cue.pattern === 'blue_flash') {
    grad.addColorStop(0, '#e0f2fe');
    grad.addColorStop(0.34, '#38bdf8');
    grad.addColorStop(0.72, '#0369a1');
    grad.addColorStop(1, '#082f49');
  } else if (cue.pattern === 'night_flowers') {
    grad.addColorStop(0, '#e0e7ff');
    grad.addColorStop(0.36, '#4f46e5');
    grad.addColorStop(0.72, '#be185d');
    grad.addColorStop(1, '#1e1b4b');
  } else if (cue.pattern === 'gold_imperial') {
    grad.addColorStop(0, '#fef3c7');
    grad.addColorStop(0.36, '#f59e0b');
    grad.addColorStop(0.74, '#b45309');
    grad.addColorStop(1, '#451a03');
  } else {
    // Classic Meucci-style sleek black shaft & butt with crisp white & emerald inlays
    grad.addColorStop(0, '#141820');
    grad.addColorStop(0.45, '#0b0e14');
    grad.addColorStop(1, '#080a0e');
  }

  ctx.fillStyle = grad;
  ctx.fill();
  ctx.shadowColor = 'transparent';

  // Decorative pattern overlays clipped cleanly inside the slim tapered silhouette
  ctx.save();
  ctx.clip();

  // Front chalk tip + crisp white ferrule
  ctx.fillStyle = cue.pattern === 'classic' ? '#1e293b' : '#0ea5e9';
  ctx.fillRect(startX, -4, tipLen, 8);
  ctx.fillStyle = '#f8fafc';
  ctx.fillRect(startX + tipLen, -4, ferruleLen, 8);

  if (cue.pattern === 'classic') {
    // 1. White joint collar around ~29% from tip
    const jointX = startX + length * 0.29;
    ctx.fillStyle = '#f1f5f9';
    ctx.fillRect(jointX, -4, 4.5, 8);

    // 2. Elongated white pointed spear inlays along the forearm (33% -> 49%)
    const ptStart = startX + length * 0.34;
    const ptEnd = startX + length * 0.49;
    ctx.fillStyle = '#f8fafc';
    ctx.beginPath();
    ctx.moveTo(ptStart, 0);
    ctx.lineTo(ptEnd, -2.1);
    ctx.lineTo(ptEnd, -0.5);
    ctx.closePath();
    ctx.fill();

    ctx.beginPath();
    ctx.moveTo(ptStart, 0);
    ctx.lineTo(ptEnd, 2.1);
    ctx.lineTo(ptEnd, 0.5);
    ctx.closePath();
    ctx.fill();

    // Thin emerald-green & silver accent ring at top of grip wrap
    ctx.fillStyle = '#10b981';
    ctx.fillRect(ptEnd, -4, 2, 8);
    ctx.fillStyle = '#e2e8f0';
    ctx.fillRect(ptEnd + 2, -4, 1, 8);

    // 3. Butt sleeve emerald rings + white diamond inlays with center dots (73% -> 89%)
    const sleeveStart = startX + length * 0.73;
    const sleeveEnd = startX + length * 0.89;
    ctx.fillStyle = '#10b981';
    ctx.fillRect(sleeveStart, -4, 2.2, 8);
    ctx.fillRect(sleeveEnd - 2.2, -4, 2.2, 8);
    ctx.fillStyle = '#e2e8f0';
    ctx.fillRect(sleeveStart + 2.4, -4, 0.9, 8);
    ctx.fillRect(sleeveEnd - 3.3, -4, 0.9, 8);

    const dMid = (sleeveStart + sleeveEnd) / 2;
    const dHalfLen = (sleeveEnd - sleeveStart) * 0.28;
    for (const dy of [-1.45, 1.45]) {
      ctx.fillStyle = '#f8fafc';
      ctx.beginPath();
      ctx.moveTo(dMid - dHalfLen, dy);
      ctx.lineTo(dMid, dy - 0.95);
      ctx.lineTo(dMid + dHalfLen, dy);
      ctx.lineTo(dMid, dy + 0.95);
      ctx.closePath();
      ctx.fill();

      ctx.fillStyle = '#090c12';
      ctx.beginPath();
      ctx.arc(dMid, dy, 0.45, 0, Math.PI * 2);
      ctx.fill();
    }

    // 4. White butt cap (89% -> 96.5%) + black rubber bumper at the end
    const capStart = sleeveEnd;
    const bumperStart = startX + length * 0.962;
    ctx.fillStyle = '#f1f5f9';
    ctx.fillRect(capStart, -4, bumperStart - capStart, 8);
    ctx.fillStyle = '#07090d';
    ctx.fillRect(bumperStart, -4, endX - bumperStart + 6, 8);
  } else if (cue.pattern === 'red_sparks' || cue.pattern === 'blue_flash') {
    ctx.strokeStyle = cue.accentColor;
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    for (let px = startX + length * 0.25; px < endX - 10; px += 18) {
      ctx.moveTo(px, -1.8);
      ctx.lineTo(px + 8, 1.8);
      ctx.lineTo(px + 16, -1.5);
    }
    ctx.stroke();
  } else if (cue.pattern === 'flamboyant') {
    ctx.strokeStyle = '#2dd4bf';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    for (let px = startX + length * 0.22; px < endX - 8; px += 20) {
      ctx.moveTo(px, -2.4);
      ctx.quadraticCurveTo(px + 10, 3.0, px + 20, -2.4);
    }
    ctx.stroke();
  } else if (cue.pattern === 'black_rose' || cue.pattern === 'gold_imperial') {
    ctx.fillStyle = '#fde047';
    for (let px = startX + length * 0.3; px < endX - 12; px += 24) {
      ctx.beginPath();
      ctx.arc(px, 0, 1.4, 0, Math.PI * 2);
      ctx.fill();
    }
  } else if (cue.pattern === 'money') {
    ctx.fillStyle = '#fde047';
    for (let px = startX + length * 0.26; px < endX - 12; px += 22) {
      ctx.fillRect(px, -3.5, 3.5, 7);
    }
  } else if (cue.pattern === 'police') {
    ctx.fillStyle = '#ef4444';
    ctx.fillRect(startX + length * 0.3, -4, 14, 8);
    ctx.fillStyle = '#38bdf8';
    ctx.fillRect(startX + length * 0.42, -4, 14, 8);
  } else if (cue.pattern === 'night_flowers') {
    ctx.fillStyle = '#fb7185';
    for (let px = startX + length * 0.28; px < endX - 12; px += 22) {
      ctx.beginPath();
      ctx.arc(px, 0, 1.5, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  // Glossy specular highlight along top edge of cue stick
  const gloss = ctx.createLinearGradient(0, -buttR, 0, 0);
  gloss.addColorStop(0, 'rgba(255,255,255,0.42)');
  gloss.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = gloss;
  ctx.fillRect(startX + tipLen + ferruleLen, -buttR, length, buttR);

  ctx.restore();

  // Thin crisp outline
  ctx.strokeStyle = 'rgba(15, 23, 42, 0.72)';
  ctx.lineWidth = 0.85;
  ctx.stroke();

  ctx.restore();
}
