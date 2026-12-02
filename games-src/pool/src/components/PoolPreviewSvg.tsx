export function PoolPreviewSvg() {
  const rackBalls: {
    id: number;
    x: number;
    y: number;
    color: string;
    stripe?: boolean;
  }[] = [
    { id: 1, x: 168, y: 78, color: '#eab308' },
    { id: 11, x: 180, y: 71, color: '#dc2626', stripe: true },
    { id: 5, x: 180, y: 85, color: '#f97316' },
    { id: 2, x: 192, y: 64, color: '#1d4ed8' },
    { id: 8, x: 192, y: 78, color: '#0b0e14' },
    { id: 10, x: 192, y: 92, color: '#1d4ed8', stripe: true },
    { id: 9, x: 204, y: 57, color: '#eab308', stripe: true },
    { id: 7, x: 204, y: 71, color: '#7f1d1d' },
    { id: 14, x: 204, y: 85, color: '#15803d', stripe: true },
    { id: 4, x: 204, y: 99, color: '#4338ca' },
  ];

  return (
    <svg
      viewBox="0 0 300 156"
      className="mx-auto block h-auto w-full max-w-[280px] drop-shadow-[0_10px_20px_rgba(0,0,0,0.5)]"
      aria-hidden="true"
    >
      <defs>
        <linearGradient id="poolPrevWoodRail" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#7c421d" />
          <stop offset="50%" stopColor="#5c2e12" />
          <stop offset="100%" stopColor="#3b1b08" />
        </linearGradient>
        <radialGradient id="poolPrevGreenFelt" cx="50%" cy="50%" r="65%">
          <stop offset="0%" stopColor="#338a42" />
          <stop offset="100%" stopColor="#1e5e2b" />
        </radialGradient>
        <linearGradient id="poolPrevSteel" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#e2e8f0" />
          <stop offset="50%" stopColor="#94a3b8" />
          <stop offset="100%" stopColor="#475569" />
        </linearGradient>
        <linearGradient id="poolPrevBasicShaft" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#cfa978" />
          <stop offset="45%" stopColor="#f5e2c4" />
          <stop offset="100%" stopColor="#a77d4f" />
        </linearGradient>
        <linearGradient id="poolPrevBasicButt" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#7a3a18" />
          <stop offset="45%" stopColor="#b06233" />
          <stop offset="100%" stopColor="#4d210b" />
        </linearGradient>
      </defs>

      {/* Transparent Right Ball Return Track */}
      <path
        d="M254 44 L272 44 Q280 44 280 52 L280 132 Q280 138 274 138 Q268 138 268 132 L268 54 L254 54"
        fill="rgba(255,255,255,0.08)"
        stroke="rgba(203,213,225,0.55)"
        strokeWidth="2.5"
      />

      {/* Outer Table Classic Wood Frame */}
      <rect
        x="12"
        y="12"
        width="250"
        height="132"
        rx="18"
        fill="url(#poolPrevWoodRail)"
        stroke="#210e03"
        strokeWidth="3"
      />

      {/* Brushed Steel Corner Plates */}
      <path d="M14 32 L14 16 L30 16" fill="none" stroke="url(#poolPrevSteel)" strokeWidth="4.5" strokeLinecap="round" />
      <path d="M244 16 L260 16 L260 32" fill="none" stroke="url(#poolPrevSteel)" strokeWidth="4.5" strokeLinecap="round" />
      <path d="M14 124 L14 140 L30 140" fill="none" stroke="url(#poolPrevSteel)" strokeWidth="4.5" strokeLinecap="round" />
      <path d="M244 140 L260 140 L260 124" fill="none" stroke="url(#poolPrevSteel)" strokeWidth="4.5" strokeLinecap="round" />

      {/* Inner Classic Tournament Green Felt */}
      <rect
        x="26"
        y="26"
        width="222"
        height="104"
        rx="6"
        fill="url(#poolPrevGreenFelt)"
        stroke="#133d1b"
        strokeWidth="2.5"
      />

      {/* 6 Pockets */}
      {[
        [28, 28],
        [137, 25],
        [246, 28],
        [28, 128],
        [137, 131],
        [246, 128],
      ].map(([cx, cy], idx) => (
        <circle key={idx} cx={cx} cy={cy} r="7.5" fill="#07080b" stroke="#64748b" strokeWidth="1.2" />
      ))}

      {/* Head String Line */}
      <line x1="84" y1="28" x2="84" y2="128" stroke="rgba(255,255,255,0.28)" strokeWidth="1.2" />

      {/* Crisp Aim Guide */}
      <line x1="84" y1="78" x2="160" y2="78" stroke="#ffffff" strokeWidth="1.8" />
      <circle cx="158" cy="78" r="6.5" fill="none" stroke="#ffffff" strokeWidth="1.3" />

      {/* Cue Ball with Phenolic Gloss */}
      <circle cx="84" cy="78" r="6.8" fill="#faf7ef" stroke="#94a3b8" strokeWidth="0.7" />
      <ellipse cx="81.8" cy="75.4" rx="2.3" ry="1.2" fill="#ffffff" />

      {/* Authentic Original Numbered Pool Balls (Solids + Stripes + 8-Ball) */}
      {rackBalls.map((b) => (
        <g key={b.id}>
          <clipPath id={`prevBallClip-${b.id}`}>
            <circle cx={b.x} cy={b.y} r="6.4" />
          </clipPath>
          <g clipPath={`url(#prevBallClip-${b.id})`}>
            {b.stripe ? (
              <>
                <circle cx={b.x} cy={b.y} r="6.4" fill="#faf7ef" />
                <rect x={b.x - 6.6} y={b.y - 3.6} width="13.2" height="7.2" fill={b.color} />
              </>
            ) : (
              <circle cx={b.x} cy={b.y} r="6.4" fill={b.color} />
            )}
          </g>
          <circle cx={b.x} cy={b.y} r="6.4" fill="none" stroke="#0b0e14" strokeWidth="0.7" />
          <circle cx={b.x} cy={b.y} r="2.8" fill="#faf7ef" />
          <text
            x={b.x}
            y={b.y + 1.4}
            textAnchor="middle"
            fontSize="4.2"
            fontWeight="800"
            fill="#0f172a"
            fontFamily="sans-serif"
          >
            {b.id}
          </text>
          <ellipse cx={b.x - 2} cy={b.y - 2.3} rx="1.8" ry="0.9" fill="rgba(255,255,255,0.55)" />
        </g>
      ))}

      {/* Original Basic Wooden Cue Stick (thin front tip -> thicker wood butt) */}
      <g transform="translate(8, 82) rotate(-4)">
        {/* Black rubber bumper */}
        <rect x="0" y="-3.2" width="3" height="6.4" rx="1" fill="#0f172a" />
        {/* Tapered warm wood butt */}
        <polygon points="3,-3.1 33,-2.2 33,2.2 3,3.1" fill="url(#poolPrevBasicButt)" />
        {/* Joint collar */}
        <rect x="33" y="-2.2" width="2.5" height="4.4" fill="#18181b" />
        {/* Tapered pale maple shaft */}
        <polygon points="35.5,-2.1 65,-1.2 65,1.2 35.5,2.1" fill="url(#poolPrevBasicShaft)" />
        {/* White ferrule & blue chalk tip */}
        <rect x="65" y="-1.2" width="2.8" height="2.4" fill="#f8fafc" />
        <rect x="67.8" y="-1.1" width="1.8" height="2.2" rx="0.6" fill="#38bdf8" />
      </g>
    </svg>
  );
}
