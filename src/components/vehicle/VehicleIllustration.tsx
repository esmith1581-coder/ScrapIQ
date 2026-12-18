import { useId } from 'react';
import type { BodyStyle, ComponentCondition, ComponentType, DiagramType } from '../../types/domain';

/**
 * Original SVG vehicle illustrations (side view), bundled locally.
 * Reacts to component state: missing wheels, headlights and doors are drawn as absent.
 */

export interface IllustrationProps {
  body: BodyStyle;
  diagram: DiagramType;
  color: string;
  damage?: 'severe' | 'stripped';
  conditions?: Partial<Record<ComponentType, ComponentCondition>>;
  className?: string;
  flip?: boolean;
  showGround?: boolean;
  title?: string;
}

const BODY_PATHS: Record<BodyStyle, string> = {
  sedan: 'M30,132 L24,114 Q22,100 38,95 L116,84 Q140,60 170,53 L256,51 Q282,53 304,80 L362,86 Q379,90 379,105 L377,132 Z',
  hatchback: 'M30,132 L24,114 Q22,100 38,95 L116,84 Q140,60 170,53 L262,51 Q300,55 338,78 L352,92 Q358,102 356,112 L354,132 Z',
  estate: 'M30,132 L24,114 Q22,100 38,95 L116,84 Q140,60 170,53 L330,51 Q348,53 356,74 L366,92 Q372,100 370,112 L368,132 Z',
  liftback: 'M30,132 L24,116 Q22,102 38,97 L110,86 Q140,62 192,49 Q272,50 346,84 L364,92 Q374,98 372,110 L370,132 Z',
  van: 'M28,134 L22,114 Q20,98 34,92 L68,86 Q84,56 104,34 L360,30 Q378,30 380,46 L382,134 Z',
};

const WINDOWS: Record<BodyStyle, string> = {
  sedan: 'M126,83 Q146,63 172,58 L252,57 Q273,59 292,82 Z',
  hatchback: 'M126,83 Q146,63 172,58 L262,57 Q292,61 318,80 L318,83 Z',
  estate: 'M126,83 Q146,63 172,58 L326,57 Q340,60 346,76 L348,83 Z',
  liftback: 'M122,85 Q148,64 192,55 Q258,56 318,82 Z',
  van: 'M80,84 Q92,60 108,42 L150,40 L150,84 Z',
};

const PILLARS: Record<BodyStyle, number[]> = {
  sedan: [212],
  hatchback: [214, 268],
  estate: [214, 282],
  liftback: [212, 270],
  van: [],
};

function shade(hex: string, amt: number): string {
  const n = parseInt(hex.replace('#', ''), 16);
  const r = (n >> 16) & 255;
  const g = (n >> 8) & 255;
  const b = n & 255;
  const f = (c: number) => Math.round(amt >= 0 ? c + (255 - c) * amt : c * (1 + amt));
  return `rgb(${f(r)},${f(g)},${f(b)})`;
}

export function VehicleIllustration({ body, diagram, color, damage, conditions = {}, className, flip, showGround = true, title }: IllustrationProps) {
  const uid = useId().replace(/:/g, '');
  const wheelsMissing = conditions.wheels === 'missing';
  const lightsMissing = conditions.headlights === 'missing';
  const doorsMissing = conditions.doors === 'missing';
  const wheelX = body === 'van' ? [94, 314] : [94, 314];
  const wy = body === 'van' ? 134 : 132;
  const isVan = body === 'van';
  return (
    <svg viewBox="0 0 400 170" className={className} role="img" aria-label={title} style={flip ? { transform: 'scaleX(-1)' } : undefined}>
      {title && <title>{title}</title>}
      <defs>
        <linearGradient id={`b${uid}`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor={shade(color, 0.35)} />
          <stop offset="0.45" stopColor={color} />
          <stop offset="1" stopColor={shade(color, -0.45)} />
        </linearGradient>
        <linearGradient id={`g${uid}`} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#3b4a5e" />
          <stop offset="0.6" stopColor="#151d28" />
          <stop offset="1" stopColor="#0b1118" />
        </linearGradient>
        <radialGradient id={`r${uid}`} cx="0.5" cy="0.45" r="0.6">
          <stop offset="0" stopColor="#e2e8f0" />
          <stop offset="0.7" stopColor="#94a3b8" />
          <stop offset="1" stopColor="#475569" />
        </radialGradient>
        <mask id={`m${uid}`}>
          <rect width="400" height="170" fill="white" />
          {wheelX.map((x) => (
            <circle key={x} cx={x} cy={wy} r={29} fill="black" />
          ))}
        </mask>
      </defs>
      {showGround && <ellipse cx="200" cy={wy + 22} rx="182" ry="7" fill="currentColor" opacity="0.12" />}
      <g mask={`url(#m${uid})`}>
        <path d={BODY_PATHS[body]} fill={`url(#b${uid})`} stroke={shade(color, -0.55)} strokeWidth="1" />
        {/* side crease */}
        <path d={isVan ? 'M30,104 L378,98' : 'M34,104 Q200,92 372,98'} stroke={shade(color, 0.5)} strokeOpacity="0.45" strokeWidth="1.5" fill="none" />
        {/* sill */}
        <path d={isVan ? 'M120,128 L282,128' : 'M124,126 L282,126'} stroke={shade(color, -0.6)} strokeWidth="3" strokeLinecap="round" opacity="0.6" />
      </g>
      {/* windows */}
      <path d={WINDOWS[body]} fill={`url(#g${uid})`} opacity="0.95" />
      {isVan && <path d="M160,40 L356,36 L356,60 L160,62 Z" fill={`url(#g${uid})`} opacity="0.35" />}
      {PILLARS[body].map((x) => (
        <rect key={x} x={x} y="54" width="5" height="32" fill={shade(color, -0.35)} />
      ))}
      {/* door lines */}
      {!doorsMissing ? (
        <g stroke={shade(color, -0.6)} strokeOpacity="0.7" strokeWidth="1.2" fill="none">
          {isVan ? (
            <>
              <path d="M150,40 L150,128" />
              <path d="M226,62 L226,128" />
              <rect x="164" y="96" width="14" height="3" rx="1.5" fill={shade(color, -0.5)} />
            </>
          ) : (
            <>
              <path d="M128,84 Q126,108 132,128" />
              <path d="M214,58 L216,128" />
              <path d={body === 'sedan' ? 'M292,82 Q298,104 292,128' : 'M300,80 Q304,104 298,128'} />
              <rect x="176" y="96" width="14" height="3" rx="1.5" fill={shade(color, -0.5)} />
              <rect x="258" y="96" width="14" height="3" rx="1.5" fill={shade(color, -0.5)} />
            </>
          )}
        </g>
      ) : (
        <g fill="currentColor" opacity="0.18">
          {isVan ? <rect x="150" y="40" width="76" height="88" /> : <path d="M130,84 L292,82 L294,128 L132,128 Z" />}
        </g>
      )}
      {/* mirror */}
      {!isVan && <path d="M132,82 l-10,-4 l2,-6 l10,4 z" fill={shade(color, -0.4)} />}
      {/* headlight & tail light */}
      {!lightsMissing ? (
        <path d={isVan ? 'M24,100 L40,96 L42,104 L26,108 Z' : 'M26,103 L48,97 L52,104 L28,110 Z'} fill="#e6f6ff" stroke="#9cc7e0" strokeWidth="0.8" />
      ) : (
        <path d={isVan ? 'M24,100 L40,96 L42,104 L26,108 Z' : 'M26,103 L48,97 L52,104 L28,110 Z'} fill="#0b1118" opacity="0.7" />
      )}
      <rect x={body === 'hatchback' ? 344 : isVan ? 372 : 366} y={isVan ? 70 : 92} width="8" height={isVan ? 22 : 10} rx="2" fill="#e5484d" opacity="0.9" />
      {/* wheels */}
      {wheelX.map((x) =>
        wheelsMissing ? (
          <g key={x}>
            <circle cx={x} cy={wy} r={11} fill="#475569" />
            <circle cx={x} cy={wy} r={22} fill="none" stroke="currentColor" strokeOpacity="0.3" strokeDasharray="3 4" />
          </g>
        ) : (
          <g key={x}>
            <circle cx={x} cy={wy} r={24} fill="#0d1117" />
            <circle cx={x} cy={wy} r={15} fill={`url(#r${uid})`} />
            {[0, 72, 144, 216, 288].map((a) => (
              <line
                key={a}
                x1={x}
                y1={wy}
                x2={x + 13 * Math.cos((a * Math.PI) / 180)}
                y2={wy + 13 * Math.sin((a * Math.PI) / 180)}
                stroke="#64748b"
                strokeWidth="2.2"
              />
            ))}
            <circle cx={x} cy={wy} r={3.5} fill="#1e293b" />
          </g>
        ),
      )}
      {/* EV/hybrid badge line */}
      {(diagram === 'ev' || diagram === 'hybrid') && (
        <path d="M140,118 L270,118" stroke="#38bdf8" strokeOpacity="0.55" strokeWidth="1.5" strokeDasharray="5 3" />
      )}
      {/* damage overlays */}
      {damage === 'severe' && (
        <g>
          <path d="M22,100 L40,88 L58,98 L52,84 L78,90 L70,78 L104,86 L92,104 L112,112 L80,118 L64,130 L40,120 L28,128 Z" fill="#0b1118" opacity="0.55" />
          <path d="M60,92 L76,104 L68,116 M90,88 L96,100 L86,110 M150,66 L168,78 L160,90 L176,94" stroke="#f8fafc" strokeOpacity="0.55" strokeWidth="1" fill="none" />
          <path d="M126,83 L140,72 L150,80 L162,66" stroke="#f8fafc" strokeOpacity="0.7" strokeWidth="0.8" fill="none" />
        </g>
      )}
      {damage === 'stripped' && <path d="M40,95 L116,84 L120,92 L44,104 Z" fill="#0b1118" opacity="0.5" />}
    </svg>
  );
}

/** Hotspot coordinates in the 400x170 viewBox. */
export const HOTSPOTS: Record<'car' | 'van', Partial<Record<ComponentType | 'residual', [number, number]>>> = {
  car: {
    engine: [78, 102],
    battery_12v: [56, 90],
    headlights: [34, 104],
    ecu: [142, 76],
    transmission: [126, 114],
    catalytic_converter: [158, 140],
    exhaust: [296, 142],
    wheels: [94, 132],
    hv_battery: [204, 130],
    drive_motor: [314, 112],
    wiring: [184, 104],
    doors: [250, 100],
    interior: [232, 70],
    body_panels: [346, 100],
    residual: [266, 120],
  },
  van: {
    engine: [56, 104],
    battery_12v: [44, 94],
    headlights: [30, 102],
    ecu: [96, 72],
    transmission: [118, 116],
    catalytic_converter: [150, 142],
    exhaust: [300, 144],
    wheels: [94, 134],
    wiring: [196, 104],
    doors: [188, 92],
    interior: [124, 62],
    body_panels: [300, 74],
    residual: [262, 116],
  },
};
