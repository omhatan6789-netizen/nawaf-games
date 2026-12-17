import { Direction, PitchVisualState, VictoryChampion } from '../types/telegramBot.ts';

export const PITCH_WIDTH = 800;
export const PITCH_HEIGHT = 450;

const CROWD_COLORS = [
  '#EF4444',
  '#3B82F6',
  '#F59E0B',
  '#E2E8F0',
  '#10B981',
  '#F43F5E',
  '#60A5FA',
  '#FBBF24',
];

const CONFETTI_PIECES = [
  { x: 75, y: 74, c: '#FACC15', r: 22, w: 13, h: 6 },
  { x: 110, y: 182, c: '#EF4444', r: -18, w: 11, h: 5 },
  { x: 155, y: 128, c: '#38BDF8', r: 42, w: 12, h: 6 },
  { x: 205, y: 94, c: '#34D399', r: -35, w: 11, h: 5 },
  { x: 245, y: 245, c: '#F472B6', r: 28, w: 12, h: 6 },
  { x: 295, y: 84, c: '#FBBF24', r: -14, w: 13, h: 5 },
  { x: 345, y: 132, c: '#F87171', r: 52, w: 12, h: 6 },
  { x: 400, y: 78, c: '#60A5FA', r: -42, w: 11, h: 5 },
  { x: 455, y: 192, c: '#A78BFA', r: 30, w: 13, h: 6 },
  { x: 505, y: 92, c: '#34D399', r: -25, w: 12, h: 5 },
  { x: 555, y: 138, c: '#FACC15', r: 16, w: 12, h: 6 },
  { x: 605, y: 88, c: '#FB7185', r: -50, w: 11, h: 5 },
  { x: 655, y: 228, c: '#38BDF8', r: 38, w: 12, h: 6 },
  { x: 695, y: 96, c: '#FBBF24', r: -28, w: 11, h: 5 },
  { x: 735, y: 165, c: '#F43F5E', r: 46, w: 12, h: 5 },
  { x: 185, y: 316, c: '#38BDF8', r: -32, w: 12, h: 5 },
  { x: 315, y: 285, c: '#10B981', r: 24, w: 11, h: 5 },
  { x: 485, y: 295, c: '#FACC15', r: -20, w: 12, h: 6 },
  { x: 615, y: 318, c: '#FB7185', r: 34, w: 11, h: 5 },
  { x: 420, y: 345, c: '#34D399', r: -40, w: 12, h: 5 },
];

export function escapeXml(str: string): string {
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export function getGoalCoords(dir?: Direction): { x: number; y: number } {
  switch (dir) {
    case 'left':
      return { x: 256, y: 122 };
    case 'right':
      return { x: 544, y: 122 };
    case 'top-left':
      return { x: 246, y: 84 };
    case 'bottom-left':
      return { x: 246, y: 162 };
    case 'top-right':
      return { x: 554, y: 84 };
    case 'bottom-right':
      return { x: 554, y: 162 };
    default:
      return { x: 400, y: 118 };
  }
}

export function getKeeperPose(dir?: Direction): {
  x: number;
  y: number;
  rot: number;
  scale: number;
  diveSide: 'left' | 'right' | 'center';
} {
  switch (dir) {
    case 'left':
      return { x: 288, y: 136, rot: -52, scale: 1.02, diveSide: 'left' };
    case 'right':
      return { x: 512, y: 136, rot: 52, scale: 1.02, diveSide: 'right' };
    case 'top-left':
      return { x: 280, y: 102, rot: -42, scale: 1.02, diveSide: 'left' };
    case 'bottom-left':
      return { x: 282, y: 162, rot: -68, scale: 1.02, diveSide: 'left' };
    case 'top-right':
      return { x: 520, y: 102, rot: 42, scale: 1.02, diveSide: 'right' };
    case 'bottom-right':
      return { x: 518, y: 162, rot: 68, scale: 1.02, diveSide: 'right' };
    default:
      return { x: 400, y: 126, rot: 0, scale: 1.06, diveSide: 'center' };
  }
}

function renderDetailedBall(cx: number, cy: number, scale = 1, withShadow = true): string {
  return `<g transform="translate(${cx}, ${cy}) scale(${scale})">
    ${withShadow ? `<ellipse cx="0" cy="14" rx="13" ry="4.5" fill="rgba(0,0,0,0.36)" />` : ''}
    <circle cx="0" cy="0" r="14.5" fill="url(#ball-sphere)" stroke="#0F172A" stroke-width="1.8" />
    <polygon points="0,-6.5 6,-2 3.8,5.2 -3.8,5.2 -6,-2" fill="#0F172A" />
    <path d="M 0,-6.5 L 0,-13 M 6,-2 L 12.5,-4.5 M 3.8,5.2 L 8.5,11 M -3.8,5.2 L -8.5,11 M -6,-2 L -12.5,-4.5" stroke="#1E293B" stroke-width="1.5" stroke-linecap="round" />
    <circle cx="-4.5" cy="-5.5" r="3" fill="rgba(255,255,255,0.45)" />
  </g>`;
}

function renderGoalkeeper(params: {
  x: number;
  y: number;
  rot: number;
  scale: number;
  primary: string;
  dark: string;
  accent: string;
  pose: 'ready' | 'dive-left' | 'dive-right' | 'dive-center' | 'watch';
}): string {
  const { x, y, rot, scale, primary, dark, accent, pose } = params;

  let leftArmPath = 'M -15,-10 L -27,2 L -34,-8';
  let leftGlove = { x: -35, y: -10 };
  let rightArmPath = 'M 15,-10 L 27,2 L 34,-8';
  let rightGlove = { x: 35, y: -10 };
  let legsMarkup = `
    <path d="M -9,18 L -15,44" stroke="#0F172A" stroke-width="8.5" stroke-linecap="round" />
    <path d="M 9,18 L 15,44" stroke="#0F172A" stroke-width="8.5" stroke-linecap="round" />
    <path d="M -11.5,31 L -14.5,43" stroke="${primary}" stroke-width="7.5" stroke-linecap="round" />
    <path d="M 11.5,31 L 14.5,43" stroke="${primary}" stroke-width="7.5" stroke-linecap="round" />
    <ellipse cx="-16" cy="45.5" rx="7" ry="3.8" fill="#FFFFFF" stroke="#0F172A" stroke-width="1.2" />
    <ellipse cx="16" cy="45.5" rx="7" ry="3.8" fill="#FFFFFF" stroke="#0F172A" stroke-width="1.2" />
  `;

  if (pose === 'dive-left' || pose === 'dive-right' || pose === 'dive-center') {
    leftArmPath = 'M -14,-12 L -26,-26 L -34,-38';
    leftGlove = { x: -35, y: -40 };
    rightArmPath = 'M 14,-12 L 26,-26 L 34,-38';
    rightGlove = { x: 35, y: -40 };
    legsMarkup = `
      <path d="M -8,18 L -12,45" stroke="#0F172A" stroke-width="8.5" stroke-linecap="round" />
      <path d="M 8,18 L 14,42" stroke="#0F172A" stroke-width="8.5" stroke-linecap="round" />
      <path d="M -10,31 L -12,44" stroke="${primary}" stroke-width="7.5" stroke-linecap="round" />
      <path d="M 11,30 L 14,42" stroke="${primary}" stroke-width="7.5" stroke-linecap="round" />
      <ellipse cx="-13" cy="46.5" rx="6.8" ry="3.6" fill="#FFFFFF" stroke="#0F172A" stroke-width="1.2" />
      <ellipse cx="15" cy="43.5" rx="6.8" ry="3.6" fill="#FFFFFF" stroke="#0F172A" stroke-width="1.2" />
    `;
  }

  return `<g transform="translate(${x}, ${y}) rotate(${rot}) scale(${scale})">
    ${pose === 'ready' || pose === 'watch' ? `<ellipse cx="0" cy="49" rx="26" ry="6.5" fill="rgba(0,0,0,0.4)" />` : ''}
    ${legsMarkup}
    <!-- Shorts -->
    <rect x="-16" y="10" width="32" height="14" rx="4" fill="#0B1220" stroke="rgba(255,255,255,0.14)" stroke-width="1" />
    <!-- Arms -->
    <path d="${leftArmPath}" fill="none" stroke="${primary}" stroke-width="8" stroke-linecap="round" stroke-linejoin="round" />
    <path d="${rightArmPath}" fill="none" stroke="${primary}" stroke-width="8" stroke-linecap="round" stroke-linejoin="round" />
    <!-- Padded Gloves -->
    <g transform="translate(${leftGlove.x}, ${leftGlove.y})">
      <circle cx="0" cy="0" r="8.2" fill="#FFFFFF" stroke="${accent}" stroke-width="2.5" />
      <path d="M -4,3 L 4,3" stroke="${primary}" stroke-width="2.2" stroke-linecap="round" />
    </g>
    <g transform="translate(${rightGlove.x}, ${rightGlove.y})">
      <circle cx="0" cy="0" r="8.2" fill="#FFFFFF" stroke="${accent}" stroke-width="2.5" />
      <path d="M -4,3 L 4,3" stroke="${primary}" stroke-width="2.2" stroke-linecap="round" />
    </g>
    <!-- Jersey -->
    <rect x="-17" y="-17" width="34" height="33" rx="7" fill="${primary}" stroke="rgba(255,255,255,0.28)" stroke-width="1.4" />
    <path d="M -17,-8 L 17,-8" stroke="${dark}" stroke-width="4" opacity="0.45" />
    <path d="M -6,-17 Q 0,-11 6,-17" fill="none" stroke="#FFFFFF" stroke-width="2.2" />
    <text x="0" y="7" text-anchor="middle" fill="#FFFFFF" font-size="14" font-weight="900" font-family="Cairo, DejaVu Sans, sans-serif">1</text>
    <!-- Neck & Head -->
    <rect x="-4" y="-22" width="8" height="6" rx="2" fill="#EAB38F" />
    <circle cx="0" cy="-30" r="11.5" fill="#FDBA74" stroke="#C27848" stroke-width="1" />
    <path d="M -11.5,-32 Q 0,-44 11.5,-32 Q 6,-35 0,-34 Q -6,-35 -11.5,-32 Z" fill="#1E293B" />
    <circle cx="-4" cy="-29" r="1.3" fill="#0F172A" />
    <circle cx="4" cy="-29" r="1.3" fill="#0F172A" />
  </g>`;
}

function renderStriker(params: {
  x: number;
  y: number;
  tilt: number;
  primary: string;
  highlight: string;
  dark: string;
  kickStyle: 'ready' | 'kick-left' | 'kick-right' | 'kick-center' | 'kick-high';
}): string {
  const { x, y, tilt, primary, highlight, dark, kickStyle } = params;

  let leftLegRot = 0;
  let rightLegRot = 0;
  let leftArm = 'M -17,-15 L -30,7';
  let rightArm = 'M 17,-15 L 30,7';

  if (kickStyle === 'kick-left') {
    leftLegRot = 10;
    rightLegRot = -34;
    leftArm = 'M -17,-15 L -36,-6';
    rightArm = 'M 17,-15 L 32,8';
  } else if (kickStyle === 'kick-right') {
    leftLegRot = 16;
    rightLegRot = 40;
    leftArm = 'M -17,-15 L -34,6';
    rightArm = 'M 17,-15 L 36,-8';
  } else if (kickStyle === 'kick-center') {
    leftLegRot = -8;
    rightLegRot = 36;
    leftArm = 'M -17,-15 L -34,-2';
    rightArm = 'M 17,-15 L 34,-2';
  } else if (kickStyle === 'kick-high') {
    leftLegRot = -10;
    rightLegRot = 52;
    leftArm = 'M -17,-15 L -38,-14';
    rightArm = 'M 17,-15 L 36,-10';
  }

  return `<g transform="translate(${x}, ${y}) rotate(${tilt})">
    <ellipse cx="0" cy="49" rx="26" ry="7.5" fill="rgba(0,0,0,0.45)" />
    <!-- Left Support Leg -->
    <g transform="translate(-9, 18) rotate(${leftLegRot})">
      <path d="M 0,0 L -3,27" stroke="#FDBA74" stroke-width="9.5" stroke-linecap="round" />
      <path d="M -1.5,14 L -3,26" stroke="${primary}" stroke-width="9" stroke-linecap="round" />
      <ellipse cx="-4" cy="29" rx="8" ry="4.2" fill="#F59E0B" stroke="#0F172A" stroke-width="1.2" />
    </g>
    <!-- Right Kicking Leg -->
    <g transform="translate(9, 18) rotate(${rightLegRot})">
      <path d="M 0,0 L 3,27" stroke="#FDBA74" stroke-width="9.5" stroke-linecap="round" />
      <path d="M 1.5,14 L 3,26" stroke="${primary}" stroke-width="9" stroke-linecap="round" />
      <ellipse cx="4" cy="29" rx="8" ry="4.2" fill="#F59E0B" stroke="#0F172A" stroke-width="1.2" />
    </g>
    <!-- Shorts -->
    <rect x="-17" y="10" width="34" height="15" rx="4" fill="#0B1220" stroke="rgba(255,255,255,0.16)" stroke-width="1" />
    <!-- Arms -->
    <path d="${leftArm}" stroke="${highlight}" stroke-width="8.5" stroke-linecap="round" />
    <path d="${rightArm}" stroke="${highlight}" stroke-width="8.5" stroke-linecap="round" />
    <circle cx="${kickStyle === 'ready' ? -30 : -35}" cy="${kickStyle === 'ready' ? 7 : kickStyle === 'kick-high' ? -14 : -2}" r="4.2" fill="#FDBA74" />
    <circle cx="${kickStyle === 'ready' ? 30 : 35}" cy="${kickStyle === 'ready' ? 7 : kickStyle === 'kick-high' ? -10 : -4}" r="4.2" fill="#FDBA74" />
    <!-- Jersey (seen from behind looking at goal) -->
    <rect x="-19" y="-19" width="38" height="34" rx="8" fill="${primary}" stroke="rgba(255,255,255,0.32)" stroke-width="1.5" />
    <path d="M -18,-10 L 18,-10" stroke="${dark}" stroke-width="4" opacity="0.4" />
    <path d="M -7,-19 Q 0,-13 7,-19" fill="none" stroke="#FFFFFF" stroke-width="2.2" />
    <text x="0" y="6" text-anchor="middle" fill="#FFFFFF" font-size="18" font-weight="900" font-family="Cairo, DejaVu Sans, sans-serif">7</text>
    <!-- Neck & Back of Head with Styled Hair -->
    <rect x="-4.5" y="-24" width="9" height="6" rx="2" fill="#FDBA74" />
    <circle cx="0" cy="-33" r="12.5" fill="#1E293B" stroke="#0F172A" stroke-width="1.2" />
    <path d="M -9,-38 Q 0,-46 9,-38" fill="none" stroke="#334155" stroke-width="2.5" stroke-linecap="round" />
  </g>`;
}

function renderVictoryChampions(
  champions: VictoryChampion[],
  winningTeam: 'red' | 'blue',
  animProgress?: number
): string {
  const champColor = winningTeam === 'red' ? '#DC2626' : '#2563EB';
  const champDark = winningTeam === 'red' ? '#991B1B' : '#1E40AF';
  const champAccent = winningTeam === 'red' ? '#FCA5A5' : '#93C5FD';
  const spacing =
    champions.length <= 2 ? 64 : champions.length <= 4 ? 58 : champions.length <= 6 ? 52 : 46;
  const startX = 400 - ((Math.max(1, champions.length) - 1) * spacing) / 2;
  const isAnimated = typeof animProgress === 'number' && Number.isFinite(animProgress);
  const t = isAnimated ? animProgress : 0;

  interface ChampPose {
    champ: VictoryChampion;
    idx: number;
    cx: number;
    baseCy: number;
    y: number;
    bounce: number;
    bodyTilt: number;
    footTuck: number;
    shadowRx: number;
    shadowOpacity: number;
    hasGloves: boolean;
    lShoulder: { x: number; y: number };
    rShoulder: { x: number; y: number };
  }

  const poses: ChampPose[] = champions.map((champ, idx) => {
    const cx = startX + idx * spacing;
    const baseCy = 274 + (idx % 2 === 1 ? -3 : 0);
    const hasGloves = champ.role === 'goalkeeper' || champ.role === 'both';

    // Cohesive huddle jump: whole team hops up together twice per loop with tiny ripple
    const theta = t * Math.PI * 2 * 2 + idx * 0.16;
    const bounce = isAnimated ? Math.abs(Math.sin(theta)) : 0;
    const jumpY = bounce * 27;
    const y = baseCy - jumpY;
    const bodyTilt = isAnimated ? Math.sin(theta * 0.5 + idx * 0.3) * 3.2 : 0;
    const tiltRad = (bodyTilt * Math.PI) / 180;
    const cosT = Math.cos(tiltRad);
    const sinT = Math.sin(tiltRad);

    const toWorld = (lx: number, ly: number) => ({
      x: cx + lx * cosT - ly * sinT,
      y: y + lx * sinT + ly * cosT,
    });

    return {
      champ,
      idx,
      cx,
      baseCy,
      y,
      bounce,
      bodyTilt,
      footTuck: bounce * 7,
      shadowRx: Math.max(12, 22 - bounce * 8),
      shadowOpacity: Math.max(0.16, 0.42 - bounce * 0.22),
      hasGloves,
      lShoulder: toWorld(-17, -14),
      rShoulder: toWorld(17, -14),
    };
  });

  // Back layer: arms reaching behind neighbors' necks onto far shoulders
  const backShoulderArms = poses
    .slice(0, poses.length - 1)
    .map((leftP, idx) => {
      const rightP = poses[idx + 1];
      const targetX = leftP.rShoulder.x - 4;
      const targetY = leftP.rShoulder.y - 3;
      const midX = (rightP.lShoulder.x + targetX) / 2;
      const midY = Math.min(rightP.lShoulder.y, targetY) - 9;

      const rightHand = rightP.hasGloves
        ? `<circle cx="${targetX.toFixed(1)}" cy="${targetY.toFixed(1)}" r="6.8" fill="#FFFFFF" stroke="${champAccent}" stroke-width="2.2" />`
        : `<circle cx="${targetX.toFixed(1)}" cy="${targetY.toFixed(1)}" r="4.2" fill="#FDBA74" stroke="${champDark}" stroke-width="0.9" />`;

      return `<g>
        <path d="M ${rightP.lShoulder.x.toFixed(1)},${rightP.lShoulder.y.toFixed(1)} Q ${midX.toFixed(
          1
        )},${midY.toFixed(1)} ${targetX.toFixed(1)},${targetY.toFixed(1)}" fill="none" stroke="${champDark}" stroke-width="9.5" stroke-linecap="round" />
        <path d="M ${rightP.lShoulder.x.toFixed(1)},${rightP.lShoulder.y.toFixed(1)} Q ${midX.toFixed(
          1
        )},${midY.toFixed(1)} ${targetX.toFixed(1)},${targetY.toFixed(1)}" fill="none" stroke="${champColor}" stroke-width="7.2" stroke-linecap="round" />
        ${rightHand}
      </g>`;
    })
    .join('');

  // Bodies + outer celebration arms (only on first/last players; inner teammates hold shoulders)
  const bodiesMarkup = poses
    .map((p) => {
      const isFirst = p.idx === 0;
      const isLast = p.idx === poses.length - 1;
      const leftArmTipX = -31 - p.bounce * 3;
      const leftArmTipY = isAnimated ? -20 - p.bounce * 20 : -31;
      const rightArmTipX = 31 + p.bounce * 3;
      const rightArmTipY = isAnimated ? -20 - p.bounce * 20 : -31;

      const outerLeftArm = isFirst
        ? `<path d="M -17,-12 Q -25,-18 ${leftArmTipX.toFixed(1)},${leftArmTipY.toFixed(1)}" fill="none" stroke="${champColor}" stroke-width="8" stroke-linecap="round" />
           ${
             p.hasGloves
               ? `<circle cx="${leftArmTipX.toFixed(1)}" cy="${(leftArmTipY - 1).toFixed(1)}" r="7.5" fill="#FFFFFF" stroke="${champAccent}" stroke-width="2.5" />`
               : `<circle cx="${leftArmTipX.toFixed(1)}" cy="${(leftArmTipY - 1).toFixed(1)}" r="4.2" fill="#FDBA74" />`
           }`
        : '';

      const outerRightArm = isLast
        ? `<path d="M 17,-12 Q 25,-18 ${rightArmTipX.toFixed(1)},${rightArmTipY.toFixed(1)}" fill="none" stroke="${champColor}" stroke-width="8" stroke-linecap="round" />
           ${
             p.hasGloves
               ? `<circle cx="${rightArmTipX.toFixed(1)}" cy="${(rightArmTipY - 1).toFixed(1)}" r="7.5" fill="#FFFFFF" stroke="${champAccent}" stroke-width="2.5" />`
               : `<circle cx="${rightArmTipX.toFixed(1)}" cy="${(rightArmTipY - 1).toFixed(1)}" r="4.2" fill="#FDBA74" />`
           }`
        : '';

      const mouthMarkup =
        p.bounce > 0.4
          ? `<path d="M -4,-27 Q 0,-21 4,-27 Z" fill="#7C2D12" />`
          : `<path d="M -3.5,-26.5 Q 0,-23 3.5,-26.5" fill="none" stroke="#7C2D12" stroke-width="1.6" stroke-linecap="round" />`;

      return `<g>
        <ellipse cx="${p.cx.toFixed(1)}" cy="${p.baseCy + 49}" rx="${p.shadowRx.toFixed(
          1
        )}" ry="6" fill="rgba(0,0,0,${p.shadowOpacity.toFixed(2)})" />
        <g transform="translate(${p.cx.toFixed(1)}, ${p.y.toFixed(1)}) rotate(${p.bodyTilt.toFixed(1)})">
          <path d="M -8,18 L -11,${(44 - p.footTuck).toFixed(1)}" stroke="#FDBA74" stroke-width="8.5" stroke-linecap="round" />
          <path d="M 8,18 L 11,${(44 - p.footTuck).toFixed(1)}" stroke="#FDBA74" stroke-width="8.5" stroke-linecap="round" />
          <path d="M -9.5,31 L -11,${(43 - p.footTuck).toFixed(1)}" stroke="${champColor}" stroke-width="8" stroke-linecap="round" />
          <path d="M 9.5,31 L 11,${(43 - p.footTuck).toFixed(1)}" stroke="${champColor}" stroke-width="8" stroke-linecap="round" />
          <ellipse cx="-12" cy="${(45.5 - p.footTuck).toFixed(1)}" rx="7" ry="3.8" fill="#F59E0B" />
          <ellipse cx="12" cy="${(45.5 - p.footTuck).toFixed(1)}" rx="7" ry="3.8" fill="#F59E0B" />
          <rect x="-16" y="10" width="32" height="14" rx="4" fill="#0B1220" />
          ${outerLeftArm}
          ${outerRightArm}
          <rect x="-19" y="-19" width="38" height="34" rx="7.5" fill="${champColor}" stroke="rgba(255,255,255,0.4)" stroke-width="1.5" />
          <path d="M -18,-10 L 18,-10" stroke="${champDark}" stroke-width="3.5" opacity="0.4" />
          <text x="0" y="-7" text-anchor="middle" fill="#FEF08A" font-size="8" font-weight="800" font-family="Cairo, Noto Sans Arabic, sans-serif">${escapeXml(
            p.champ.name.slice(0, 8)
          )}</text>
          <text x="0" y="10" text-anchor="middle" fill="#FFFFFF" font-size="16" font-weight="900" font-family="Cairo, DejaVu Sans, sans-serif">${p.champ.jerseyNumber}</text>
          <rect x="-4" y="-23" width="8" height="5" rx="2" fill="#FDBA74" />
          <circle cx="0" cy="-32" r="12" fill="#FDBA74" stroke="#C27848" stroke-width="1" />
          <path d="M -11.5,-34 Q 0,-46 11.5,-34 Z" fill="#1E293B" />
          <circle cx="-4" cy="-31" r="1.3" fill="#0F172A" />
          <circle cx="4" cy="-31" r="1.3" fill="#0F172A" />
          ${mouthMarkup}
        </g>
      </g>`;
    })
    .join('');

  // Front layer: left player's right arm draped cleanly over right neighbor's shoulder
  const frontShoulderArms = poses
    .slice(0, poses.length - 1)
    .map((leftP, idx) => {
      const rightP = poses[idx + 1];
      const targetX = rightP.lShoulder.x + 4;
      const targetY = rightP.lShoulder.y - 3;
      const midX = (leftP.rShoulder.x + targetX) / 2;
      const midY = Math.min(leftP.rShoulder.y, targetY) - 6;

      const leftHand = leftP.hasGloves
        ? `<circle cx="${targetX.toFixed(1)}" cy="${targetY.toFixed(1)}" r="6.8" fill="#FFFFFF" stroke="${champAccent}" stroke-width="2.2" />`
        : `<circle cx="${targetX.toFixed(1)}" cy="${targetY.toFixed(1)}" r="4.2" fill="#FDBA74" stroke="${champDark}" stroke-width="0.9" />`;

      return `<g>
        <path d="M ${leftP.rShoulder.x.toFixed(1)},${leftP.rShoulder.y.toFixed(1)} Q ${midX.toFixed(
          1
        )},${midY.toFixed(1)} ${targetX.toFixed(1)},${targetY.toFixed(1)}" fill="none" stroke="${champDark}" stroke-width="9.5" stroke-linecap="round" />
        <path d="M ${leftP.rShoulder.x.toFixed(1)},${leftP.rShoulder.y.toFixed(1)} Q ${midX.toFixed(
          1
        )},${midY.toFixed(1)} ${targetX.toFixed(1)},${targetY.toFixed(1)}" fill="none" stroke="${champColor}" stroke-width="7.2" stroke-linecap="round" />
        ${leftHand}
      </g>`;
    })
    .join('');

  const playersMarkup = `${backShoulderArms}${bodiesMarkup}${frontShoulderArms}`;

  const pulse = isAnimated ? Math.sin(t * Math.PI * 2) : 0;
  const trophyFloat = isAnimated ? -Math.abs(Math.sin(t * Math.PI * 2)) * 5 : 0;
  const haloRadius = 32 + pulse * 6;
  const haloOpacity = 0.22 + (pulse + 1) * 0.08;
  const starScaleA = (0.7 + 0.45 * Math.abs(Math.sin(t * Math.PI * 2))).toFixed(2);
  const starScaleB = (0.7 + 0.45 * Math.abs(Math.cos(t * Math.PI * 2))).toFixed(2);

  // Championship Trophy sitting at center foreground with pulsing golden celebration glow
  const trophyMarkup = `<g transform="translate(400, 355)">
    <ellipse cx="0" cy="28" rx="22" ry="6" fill="rgba(0,0,0,0.4)" />
    <circle cx="0" cy="-4" r="${haloRadius.toFixed(1)}" fill="rgba(250,204,21,${haloOpacity.toFixed(2)})" />
    <g transform="translate(0, ${trophyFloat.toFixed(1)})">
      <rect x="-14" y="18" width="28" height="9" rx="3" fill="#78350F" stroke="#FBBF24" stroke-width="1.2" />
      <rect x="-5" y="6" width="10" height="13" fill="#F59E0B" />
      <path d="M -16,-18 L 16,-18 L 11,6 L -11,6 Z" fill="url(#trophy-gold)" stroke="#FEF08A" stroke-width="1.5" />
      <path d="M -16,-14 Q -26,-12 -22,-2 Q -18,3 -12,2" fill="none" stroke="#FBBF24" stroke-width="3" stroke-linecap="round" />
      <path d="M 16,-14 Q 26,-12 22,-2 Q 18,3 12,2" fill="none" stroke="#FBBF24" stroke-width="3" stroke-linecap="round" />
      <circle cx="-5" cy="-10" r="2.2" fill="#FFFFFF" opacity="0.8" />
    </g>
    <g transform="translate(-32, -22) scale(${starScaleA})">
      <path d="M 0,-7 L 1.8,-1.8 L 7,0 L 1.8,1.8 L 0,7 L -1.8,1.8 L -7,0 L -1.8,-1.8 Z" fill="#FEF08A" />
    </g>
    <g transform="translate(33, -18) scale(${starScaleB})">
      <path d="M 0,-6 L 1.5,-1.5 L 6,0 L 1.5,1.5 L 0,6 L -1.5,1.5 L -6,0 L -1.5,-1.5 Z" fill="#FDE047" />
    </g>
  </g>`;

  return `${playersMarkup}${trophyMarkup}`;
}

export function renderPitchSceneSvg(visual: PitchVisualState, animProgress?: number): string {
  const {
    mode,
    variant = 'classic',
    kickingTeam,
    defendingTeam,
    shotDir = 'center',
    diveDir = 'center',
    winningTeam = 'red',
    champions = [],
  } = visual;

  const keeperPrimary = defendingTeam === 'red' ? '#DC2626' : '#0284C7';
  const keeperDark = defendingTeam === 'red' ? '#991B1B' : '#075985';
  const keeperAccent = defendingTeam === 'red' ? '#FCA5A5' : '#67E8F9';

  const strikerPrimary = kickingTeam === 'red' ? '#DC2626' : '#2563EB';
  const strikerHighlight = kickingTeam === 'red' ? '#EF4444' : '#3B82F6';
  const strikerDark = kickingTeam === 'red' ? '#991B1B' : '#1E3A8A';

  const target = getGoalCoords(shotDir);
  const keeperEnd = getKeeperPose(diveDir);

  const isShootingLeft =
    shotDir === 'left' || shotDir === 'top-left' || shotDir === 'bottom-left';
  const isShootingRight =
    shotDir === 'right' || shotDir === 'top-right' || shotDir === 'bottom-right';

  // Crowd rows
  let crowdMarkup = '';
  for (let r = 0; r < 5; r++) {
    let rowDots = '';
    for (let c = 0; c < 44; c++) {
      const idx = (r * 13 + c * 7) % CROWD_COLORS.length;
      const cx = 16 + c * 17.5 + (r % 2) * 7;
      const cy = 44 + r * 16;
      rowDots += `<circle cx="${cx}" cy="${cy - 4}" r="3.4" fill="#CBD5E1" opacity="0.55" /><rect x="${
        cx - 4.5
      }" y="${cy}" width="9" height="7" rx="3" fill="${CROWD_COLORS[idx]}" opacity="${
        0.55 + r * 0.08
      }" />`;
    }
    crowdMarkup += rowDots;
  }

  // Turf stripes
  const stripesMarkup = [0, 1, 2, 3, 4, 5, 6]
    .map(
      (s) =>
        `<rect x="0" y="${182 + s * 38}" width="800" height="19" fill="rgba(255,255,255,0.055)" />`
    )
    .join('');

  // Advanced 5-zone markers on ready
  const proTargetsMarkup =
    mode === 'ready' && variant === 'advanced'
      ? `<g opacity="0.72">
          ${[
            { x: 246, y: 84 },
            { x: 246, y: 162 },
            { x: 400, y: 118 },
            { x: 554, y: 84 },
            { x: 554, y: 162 },
          ]
            .map(
              (pt) => `
            <circle cx="${pt.x}" cy="${pt.y}" r="11" fill="rgba(250,204,21,0.12)" stroke="#FDE047" stroke-width="1.8" stroke-dasharray="4 2.5" />
            <circle cx="${pt.x}" cy="${pt.y}" r="2.8" fill="#FDE047" />
          `
            )
            .join('')}
        </g>`
      : '';

  const topTitle =
    mode === 'victory'
      ? `${champions.length} ${champions.length === 1 ? 'لاعب' : 'لاعبين'} • ${
          winningTeam === 'red' ? 'أبطال الفريق الأحمر' : 'أبطال الفريق الأزرق'
        }`
      : mode === 'missed'
      ? 'ضاعت فوق العارضة • MISSED'
      : mode === 'ready'
      ? variant === 'advanced'
        ? 'المتطورة — اختر من 5 زوايا'
        : 'وقت الحسم — اختر زاويتك'
      : mode === 'goal'
      ? 'هدف رائع • GOAL'
      : 'تصدى لها الحارس • SAVED';

  const titleColor =
    mode === 'victory' || mode === 'goal'
      ? '#FCD34D'
      : mode === 'saved'
      ? '#67E8F9'
      : mode === 'missed'
      ? '#FDA4AF'
      : '#F8FAFC';

  const titleBorder =
    mode === 'victory' || mode === 'goal'
      ? 'rgba(250,204,21,0.5)'
      : mode === 'saved'
      ? 'rgba(34,211,238,0.5)'
      : mode === 'missed'
      ? 'rgba(251,113,133,0.5)'
      : 'rgba(148,163,184,0.35)';

  // Confetti markup for goal & victory (animates continuously when animProgress is given)
  const confettiMarkup =
    mode === 'goal' || mode === 'victory'
      ? `<g opacity="0.94">${CONFETTI_PIECES.map((p, idx) => {
          const isAnim = typeof animProgress === 'number' && Number.isFinite(animProgress);
          const t = isAnim ? animProgress : 0;
          const x = isAnim ? p.x + Math.sin(t * Math.PI * 2 + idx * 0.85) * 14 : p.x;
          const y = isAnim ? ((p.y - 35 + t * 390) % 390) + 35 : p.y;
          const rot = isAnim ? p.r + t * 360 * (idx % 2 === 0 ? 1 : -1) : p.r;
          return `<rect x="${x.toFixed(1)}" y="${y.toFixed(1)}" width="${p.w}" height="${p.h}" rx="1.5" fill="${p.c}" transform="rotate(${rot.toFixed(
            1
          )} ${x.toFixed(1)} ${y.toFixed(1)})" />`;
        }).join('')}</g>`
      : '';

  let actionLayerMarkup = '';

  if (mode === 'victory') {
    const safeChampions: VictoryChampion[] =
      champions.length > 0
        ? champions
        : winningTeam === 'red'
        ? [
            { name: 'نواف', role: 'goalkeeper', jerseyNumber: 1 },
            { name: 'layan', role: 'shooter', jerseyNumber: 7 },
            { name: 'Faisal', role: 'shooter', jerseyNumber: 10 },
          ]
        : [
            { name: 'سعود', role: 'goalkeeper', jerseyNumber: 1 },
            { name: 'مها', role: 'shooter', jerseyNumber: 7 },
            { name: 'زياد', role: 'shooter', jerseyNumber: 9 },
          ];

    actionLayerMarkup = `
      ${renderVictoryChampions(safeChampions, winningTeam, animProgress)}
      ${confettiMarkup}
    `;
  } else if (mode === 'ready') {
    actionLayerMarkup = `
      ${renderGoalkeeper({
        x: 400,
        y: 140,
        rot: 0,
        scale: 1,
        primary: keeperPrimary,
        dark: keeperDark,
        accent: keeperAccent,
        pose: 'ready',
      })}
      ${renderDetailedBall(400, 316, 1, true)}
      ${renderStriker({
        x: 400,
        y: 382,
        tilt: 0,
        primary: strikerPrimary,
        highlight: strikerHighlight,
        dark: strikerDark,
        kickStyle: 'ready',
      })}
    `;
  } else if (mode === 'missed') {
    actionLayerMarkup = `
      ${renderGoalkeeper({
        x: 400,
        y: 140,
        rot: 0,
        scale: 1,
        primary: keeperPrimary,
        dark: keeperDark,
        accent: keeperAccent,
        pose: 'watch',
      })}
      <!-- Upward Missed Shot Trajectory -->
      <path d="M 400,316 Q 412,175 432,18" fill="none" stroke="rgba(251,113,133,0.6)" stroke-width="5" stroke-dasharray="10 7" stroke-linecap="round" />
      ${renderDetailedBall(432, 26, 0.72, false)}
      ${renderStriker({
        x: 400,
        y: 368,
        tilt: 7,
        primary: strikerPrimary,
        highlight: strikerHighlight,
        dark: strikerDark,
        kickStyle: 'kick-high',
      })}
    `;
  } else if (mode === 'goal') {
    const strikerX = isShootingLeft ? 390 : isShootingRight ? 410 : 400;
    const kickStyle = isShootingLeft
      ? 'kick-left'
      : isShootingRight
      ? 'kick-right'
      : 'kick-center';
    const strikerTilt = isShootingLeft ? -8 : isShootingRight ? 8 : 4;

    actionLayerMarkup = `
      <!-- Golden Comet Beam from Penalty Spot to Net -->
      <polygon points="389,316 411,316 ${target.x + 14},${target.y} ${target.x - 14},${target.y}" fill="url(#comet-beam)" opacity="0.88" />
      <circle cx="${target.x}" cy="${target.y}" r="26" fill="rgba(250,204,21,0.22)" stroke="#FDE047" stroke-width="2" stroke-dasharray="5 4" />
      ${renderGoalkeeper({
        x: keeperEnd.x,
        y: keeperEnd.y,
        rot: keeperEnd.rot,
        scale: keeperEnd.scale,
        primary: keeperPrimary,
        dark: keeperDark,
        accent: keeperAccent,
        pose:
          keeperEnd.diveSide === 'left'
            ? 'dive-left'
            : keeperEnd.diveSide === 'right'
            ? 'dive-right'
            : 'dive-center',
      })}
      ${renderDetailedBall(target.x, target.y, 0.82, false)}
      ${confettiMarkup}
      <g>
        <rect x="330" y="218" width="140" height="32" rx="8" fill="rgba(15,23,42,0.82)" stroke="#FACC15" stroke-width="1.8" />
        <text x="400" y="240" text-anchor="middle" fill="#FACC15" font-size="20" font-weight="900" font-family="Cairo, DejaVu Sans, sans-serif">GOOOOL!</text>
      </g>
      ${renderStriker({
        x: strikerX,
        y: 368,
        tilt: strikerTilt,
        primary: strikerPrimary,
        highlight: strikerHighlight,
        dark: strikerDark,
        kickStyle,
      })}
    `;
  } else {
    // mode === 'saved'
    const strikerX = isShootingLeft ? 390 : isShootingRight ? 410 : 400;
    const kickStyle = isShootingLeft
      ? 'kick-left'
      : isShootingRight
      ? 'kick-right'
      : 'kick-center';
    const strikerTilt = isShootingLeft ? -7 : isShootingRight ? 7 : 3;

    actionLayerMarkup = `
      <!-- Shot Trajectory to Save Point -->
      <line x1="400" y1="316" x2="${target.x}" y2="${target.y}" stroke="rgba(103,232,249,0.45)" stroke-width="3.5" stroke-dasharray="8 6" stroke-linecap="round" />
      ${renderGoalkeeper({
        x: keeperEnd.x,
        y: keeperEnd.y,
        rot: keeperEnd.rot,
        scale: keeperEnd.scale,
        primary: keeperPrimary,
        dark: keeperDark,
        accent: keeperAccent,
        pose:
          keeperEnd.diveSide === 'left'
            ? 'dive-left'
            : keeperEnd.diveSide === 'right'
            ? 'dive-right'
            : 'dive-center',
      })}
      <!-- Cyan Save Shockwave Rings + Ball Centered at Save Point -->
      <g transform="translate(${target.x}, ${target.y})">
        <circle cx="0" cy="0" r="36" fill="rgba(34,211,238,0.22)" stroke="#22D3EE" stroke-width="3" />
        <circle cx="0" cy="0" r="23" fill="none" stroke="#FFFFFF" stroke-width="2" stroke-dasharray="6 4" />
      </g>
      ${renderDetailedBall(target.x, target.y, 0.86, false)}
      ${renderStriker({
        x: strikerX,
        y: 368,
        tilt: strikerTilt,
        primary: strikerPrimary,
        highlight: strikerHighlight,
        dark: strikerDark,
        kickStyle,
      })}
    `;
  }

  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 800 450" width="800" height="450">
    <defs>
      <linearGradient id="stadium-sky" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0%" stop-color="#050B18" />
        <stop offset="65%" stop-color="#0D1B36" />
        <stop offset="100%" stop-color="#13264A" />
      </linearGradient>
      <linearGradient id="turf-base" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0%" stop-color="#146534" />
        <stop offset="55%" stop-color="#1A7E42" />
        <stop offset="100%" stop-color="#11552B" />
      </linearGradient>
      <radialGradient id="turf-spotlight" cx="50%" cy="46%" r="54%">
        <stop offset="0%" stop-color="rgba(255,255,255,0.14)" />
        <stop offset="100%" stop-color="rgba(0,0,0,0.22)" />
      </radialGradient>
      <linearGradient id="flood-left" x1="0" y1="0" x2="1" y2="1">
        <stop offset="0%" stop-color="rgba(254,249,195,0.34)" />
        <stop offset="100%" stop-color="rgba(254,249,195,0)" />
      </linearGradient>
      <linearGradient id="flood-right" x1="1" y1="0" x2="0" y2="1">
        <stop offset="0%" stop-color="rgba(254,249,195,0.34)" />
        <stop offset="100%" stop-color="rgba(254,249,195,0)" />
      </linearGradient>
      <linearGradient id="post-shade" x1="0" y1="0" x2="1" y2="0">
        <stop offset="0%" stop-color="#CBD5E1" />
        <stop offset="45%" stop-color="#FFFFFF" />
        <stop offset="100%" stop-color="#94A3B8" />
      </linearGradient>
      <linearGradient id="comet-beam" x1="0" y1="1" x2="0" y2="0">
        <stop offset="0%" stop-color="rgba(250,204,21,0.08)" />
        <stop offset="100%" stop-color="rgba(250,204,21,0.68)" />
      </linearGradient>
      <radialGradient id="ball-sphere" cx="35%" cy="30%" r="70%">
        <stop offset="0%" stop-color="#FFFFFF" />
        <stop offset="72%" stop-color="#E2E8F0" />
        <stop offset="100%" stop-color="#94A3B8" />
      </radialGradient>
      <linearGradient id="trophy-gold" x1="0" y1="0" x2="1" y2="1">
        <stop offset="0%" stop-color="#FEF08A" />
        <stop offset="50%" stop-color="#F59E0B" />
        <stop offset="100%" stop-color="#B45309" />
      </linearGradient>
      <pattern id="net-grid" width="14" height="14" patternUnits="userSpaceOnUse">
        <path d="M 14 0 L 0 0 0 14" fill="none" stroke="rgba(255,255,255,0.32)" stroke-width="1" />
      </pattern>
    </defs>

    <!-- Night Stadium Backdrop & Stands -->
    <rect width="800" height="184" fill="url(#stadium-sky)" />
    <rect x="0" y="32" width="800" height="106" fill="rgba(15,23,42,0.55)" />
    <line x1="0" y1="40" x2="800" y2="40" stroke="rgba(148,163,184,0.22)" stroke-width="1.5" />
    ${crowdMarkup}

    <!-- Floodlights -->
    <polygon points="38,20 310,190 60,190" fill="url(#flood-left)" />
    <polygon points="762,20 740,190 490,190" fill="url(#flood-right)" />
    <g>
      <rect x="14" y="10" width="48" height="22" rx="5" fill="#1E293B" stroke="#F59E0B" stroke-width="1.8" />
      <circle cx="24" cy="21" r="4" fill="#FEF08A" />
      <circle cx="38" cy="21" r="4" fill="#FEF08A" />
      <circle cx="52" cy="21" r="4" fill="#FEF08A" />
      <rect x="738" y="10" width="48" height="22" rx="5" fill="#1E293B" stroke="#F59E0B" stroke-width="1.8" />
      <circle cx="748" cy="21" r="4" fill="#FEF08A" />
      <circle cx="762" cy="21" r="4" fill="#FEF08A" />
      <circle cx="776" cy="21" r="4" fill="#FEF08A" />
    </g>

    <!-- Top Broadcast Title Banner -->
    <g>
      <rect x="235" y="10" width="330" height="30" rx="8" fill="rgba(9,17,27,0.88)" stroke="${titleBorder}" stroke-width="1.4" />
      <text x="400" y="30" text-anchor="middle" fill="${titleColor}" font-size="14" font-weight="800" font-family="Cairo, Noto Sans Arabic, sans-serif">${escapeXml(
        topTitle
      )}</text>
    </g>

    <!-- Stadium LED Advertising Boards Behind the Goal -->
    <g>
      <rect x="0" y="138" width="800" height="44" fill="#070D19" />
      <rect x="10" y="143" width="185" height="34" rx="5" fill="#0F1F4A" stroke="#3B82F6" stroke-width="1.5" />
      <text x="102" y="165" text-anchor="middle" fill="#FDE047" font-size="14" font-weight="800" font-family="Cairo, Noto Sans Arabic, sans-serif">نواف القوت</text>

      <rect x="204" y="143" width="190" height="34" rx="5" fill="${
        mode === 'saved' ? '#064E3B' : '#581216'
      }" stroke="${mode === 'saved' ? '#34D399' : '#F87171'}" stroke-width="1.5" />
      <text x="299" y="165" text-anchor="middle" fill="#FFFFFF" font-size="14" font-weight="800" font-family="Cairo, Noto Sans Arabic, sans-serif">نواف أطلق حارس</text>

      <rect x="406" y="143" width="190" height="34" rx="5" fill="${
        mode === 'goal' || mode === 'missed' ? '#7F1230' : '#3B1806'
      }" stroke="${mode === 'goal' || mode === 'missed' ? '#FB7185' : '#FBBF24'}" stroke-width="1.5" />
      <text x="501" y="165" text-anchor="middle" fill="#FDE68A" font-size="14" font-weight="800" font-family="Cairo, Noto Sans Arabic, sans-serif">يا فاشللل</text>

      <rect x="605" y="143" width="185" height="34" rx="5" fill="#0F1F4A" stroke="#3B82F6" stroke-width="1.5" />
      <text x="697" y="165" text-anchor="middle" fill="#FDE047" font-size="14" font-weight="800" font-family="Cairo, Noto Sans Arabic, sans-serif">نواف القوت</text>
    </g>

    <!-- Striped Green Football Turf -->
    <rect x="0" y="182" width="800" height="268" fill="url(#turf-base)" />
    ${stripesMarkup}
    <rect x="0" y="182" width="800" height="268" fill="url(#turf-spotlight)" />

    <!-- Pitch Markings -->
    <line x1="0" y1="184" x2="800" y2="184" stroke="rgba(255,255,255,0.8)" stroke-width="3" />
    <polygon points="165,184 635,184 718,358 82,358" fill="none" stroke="rgba(255,255,255,0.78)" stroke-width="3" />
    <polygon points="272,184 528,184 558,250 242,250" fill="none" stroke="rgba(255,255,255,0.68)" stroke-width="2.5" />
    <path d="M 328 358 Q 400 390 472 358" fill="none" stroke="rgba(255,255,255,0.78)" stroke-width="2.5" />
    <ellipse cx="400" cy="316" rx="8.5" ry="4" fill="#FFFFFF" />

    <!-- Close-Up Goal Frame & Net -->
    <g>
      <!-- Ground shadows under posts -->
      <ellipse cx="195" cy="191" rx="10" ry="3.5" fill="rgba(0,0,0,0.42)" />
      <ellipse cx="605" cy="191" rx="10" ry="3.5" fill="rgba(0,0,0,0.42)" />
      <!-- Back net & side stanchions -->
      <polygon points="212,68 588,68 566,184 234,184" fill="url(#net-grid)" stroke="rgba(255,255,255,0.5)" stroke-width="1.5" />
      <polygon points="195,58 212,68 234,184 195,190" fill="url(#net-grid)" stroke="rgba(255,255,255,0.5)" stroke-width="1.5" />
      <polygon points="605,58 588,68 566,184 605,190" fill="url(#net-grid)" stroke="rgba(255,255,255,0.5)" stroke-width="1.5" />
      <!-- Crisp 3D-shaded white goalposts & crossbar -->
      <path d="M 195 190 L 195 58 L 605 58 L 605 190" fill="none" stroke="#94A3B8" stroke-width="11" stroke-linecap="round" stroke-linejoin="round" />
      <path d="M 195 190 L 195 58 L 605 58 L 605 190" fill="none" stroke="#FFFFFF" stroke-width="7.5" stroke-linecap="round" stroke-linejoin="round" />
      ${proTargetsMarkup}
    </g>

    <!-- Foreground Characters & Ball -->
    ${actionLayerMarkup}
  </svg>`;
}
