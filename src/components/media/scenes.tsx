// Procedural, deterministic illustration scenes used as DEMONSTRATION imagery.
// They are original artwork (not photographs of any property). Real photography is supplied via
// Supabase Storage / admin uploads and rendered by <Media> — the `demo:<scene>` prefix selects these.
import { useId, type ReactNode } from 'react'

const W = 1600
const H = 1000

function rng(seed: number) {
  let a = seed >>> 0
  return () => {
    a |= 0
    a = (a + 0x6d2b79f5) | 0
    let t = Math.imul(a ^ (a >>> 15), 1 | a)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}
function hash(s: string) {
  let h = 2166136261
  for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619)
  return h >>> 0
}

function ridge(seed: number, baseY: number, amp: number, freq: number, step = 16): string {
  const r = rng(seed)
  const p1 = r() * 6.28
  const p2 = r() * 6.28
  const p3 = r() * 6.28
  let d = `M -40 ${H + 40} L -40 ${baseY}`
  for (let x = -40; x <= W + 40; x += step) {
    const y = baseY - amp * (0.55 * Math.sin(x * freq + p1) + 0.28 * Math.sin(x * freq * 2.37 + p2) + 0.17 * Math.sin(x * freq * 5.1 + p3))
    d += ` L ${x} ${y.toFixed(1)}`
  }
  return d + ` L ${W + 40} ${H + 40} Z`
}

function acacia(x: number, y: number, s: number, fill: string) {
  return (
    <g key={`${x}-${y}`} transform={`translate(${x} ${y}) scale(${s})`} fill={fill}>
      <path d="M-5 0 C-4 -40 -8 -70 -30 -105 L-24 -108 C-8 -86 0 -80 2 -62 C4 -80 14 -92 34 -110 L40 -106 C18 -84 8 -64 6 0 Z" />
      <ellipse cx="-12" cy="-118" rx="92" ry="16" />
      <ellipse cx="46" cy="-110" rx="62" ry="12" />
      <ellipse cx="-70" cy="-104" rx="44" ry="9" />
    </g>
  )
}
function pine(x: number, y: number, s: number, fill: string) {
  return (
    <g key={`${x}-${y}`} transform={`translate(${x} ${y}) scale(${s})`} fill={fill}>
      <rect x="-3" y="-8" width="6" height="14" />
      <path d="M0 -150 L26 -88 L12 -88 L34 -40 L16 -40 L38 0 L-38 0 L-16 -40 L-34 -40 L-12 -88 L-26 -88 Z" />
    </g>
  )
}

interface SceneProps {
  uid: string
  seed: number
}
type Stop = [number, string]
const Grad = ({ id, stops, vertical = true }: { id: string; stops: Stop[]; vertical?: boolean }) => (
  <linearGradient id={id} x1="0" y1="0" x2={vertical ? 0 : 1} y2={vertical ? 1 : 0}>
    {stops.map(([o, c]) => (
      <stop key={o} offset={o} stopColor={c} />
    ))}
  </linearGradient>
)
const Glow = ({ id, color, o = 0.9 }: { id: string; color: string; o?: number }) => (
  <radialGradient id={id}>
    <stop offset="0" stopColor={color} stopOpacity={o} />
    <stop offset="1" stopColor={color} stopOpacity="0" />
  </radialGradient>
)
function stars(seed: number, n: number, maxY: number) {
  const r = rng(seed)
  return Array.from({ length: n }, (_, i) => (
    <circle key={i} cx={r() * W} cy={r() * maxY} r={0.6 + r() * 1.6} fill="#f6efe0" opacity={0.35 + r() * 0.6} />
  ))
}
function bokeh(seed: number, n: number, y0: number, y1: number, color: string) {
  const r = rng(seed)
  return Array.from({ length: n }, (_, i) => (
    <circle key={i} cx={r() * W} cy={y0 + r() * (y1 - y0)} r={6 + r() * 22} fill={color} opacity={0.12 + r() * 0.35} filter="url(#blur)" />
  ))
}
function mist(y: number, h: number, color: string, o: number, id: string) {
  return <rect x="0" y={y} width={W} height={h} fill={`url(#${id})`} opacity={o} />
}
const MistGrad = ({ id, color }: { id: string; color: string }) => (
  <linearGradient id={id} x1="0" y1="0" x2="0" y2="1">
    <stop offset="0" stopColor={color} stopOpacity="0" />
    <stop offset="0.5" stopColor={color} stopOpacity="1" />
    <stop offset="1" stopColor={color} stopOpacity="0" />
  </linearGradient>
)

type SceneFn = (p: SceneProps) => ReactNode

const valleyDawn: SceneFn = ({ uid, seed }) => (
  <>
    <defs>
      <Grad id={`${uid}s`} stops={[[0, '#26394a'], [0.45, '#b99276'], [0.78, '#f0d3ab'], [1, '#f6e6c8']]} />
      <Glow id={`${uid}g`} color="#fff1cf" />
      <MistGrad id={`${uid}m`} color="#f6e8d0" />
    </defs>
    <rect width={W} height={H} fill={`url(#${uid}s)`} />
    <circle cx="1040" cy="560" r="420" fill={`url(#${uid}g)`} />
    <circle cx="1040" cy="580" r="62" fill="#fff6dd" />
    <path d={ridge(seed + 1, 640, 120, 0.004)} fill="#c9b29c" opacity="0.8" />
    {mist(560, 140, '', 0.7, `${uid}m`)}
    <path d={ridge(seed + 2, 720, 150, 0.0055)} fill="#8f9a9a" />
    {mist(650, 150, '', 0.6, `${uid}m`)}
    <path d={ridge(seed + 3, 820, 160, 0.0045)} fill="#4f6a62" />
    <path d={ridge(seed + 4, 920, 120, 0.007)} fill="#243b39" />
    <path d={ridge(seed + 5, 1010, 90, 0.009)} fill="#101a24" />
    {[240, 410, 1280].map((x, i) => acacia(x, 940 + i * 8, 0.8 - i * 0.1, '#0b141c'))}
  </>
)

const lakeMist: SceneFn = ({ uid, seed }) => (
  <>
    <defs>
      <Grad id={`${uid}s`} stops={[[0, '#9db1b6'], [0.6, '#dfe1d6'], [1, '#f1e8d6']]} />
      <Grad id={`${uid}w`} stops={[[0, '#9fb3b4'], [1, '#4b6a68']]} />
      <MistGrad id={`${uid}m`} color="#f4efe2" />
    </defs>
    <rect width={W} height={H} fill={`url(#${uid}s)`} />
    <path d={ridge(seed + 1, 520, 170, 0.0038)} fill="#a2b2ae" />
    <path d={ridge(seed + 2, 590, 130, 0.0058)} fill="#6f8b82" />
    {mist(470, 160, '', 0.8, `${uid}m`)}
    <rect x="0" y="600" width={W} height="400" fill={`url(#${uid}w)`} />
    <g transform="translate(0 1200) scale(1 -1)" opacity="0.35">
      <path d={ridge(seed + 2, 600, 130, 0.0058)} fill="#2f4a45" />
    </g>
    {[0, 1, 2, 3, 4, 5].map((i) => (
      <rect key={i} x={200 + i * 230} y={650 + i * 45} width={420 - i * 40} height="3" fill="#f3ecda" opacity="0.5" />
    ))}
    {mist(560, 110, '', 0.9, `${uid}m`)}
    <path d={ridge(seed + 6, 1020, 100, 0.01)} fill="#1b2c2a" />
    {[90, 190, 1400, 1510].map((x, i) => pine(x, 1000, 1.6 - (i % 2) * 0.4, '#0f1d1d'))}
  </>
)

const acaciaSunset: SceneFn = ({ uid, seed }) => (
  <>
    <defs>
      <Grad id={`${uid}s`} stops={[[0, '#1e2c3a'], [0.4, '#8a5a4a'], [0.72, '#e29a58'], [1, '#f6cf8c']]} />
      <Glow id={`${uid}g`} color="#ffd9a0" />
    </defs>
    <rect width={W} height={H} fill={`url(#${uid}s)`} />
    <circle cx="800" cy="690" r="520" fill={`url(#${uid}g)`} />
    <circle cx="800" cy="700" r="92" fill="#fff0c8" />
    <path d={ridge(seed + 1, 780, 40, 0.003)} fill="#6d4a40" opacity="0.7" />
    <path d={ridge(seed + 2, 860, 26, 0.006)} fill="#2d2a2e" />
    <path d={ridge(seed + 3, 1030, 20, 0.01)} fill="#101a24" />
    {acacia(330, 900, 1.5, '#0e1620')}
    {acacia(1180, 880, 1.15, '#0e1620')}
    {acacia(930, 850, 0.6, '#16202a')}
    {acacia(1470, 930, 0.7, '#0e1620')}
  </>
)

const forestLight: SceneFn = ({ uid, seed }) => {
  const r = rng(seed)
  return (
    <>
      <defs>
        <Grad id={`${uid}s`} stops={[[0, '#cfd9c8'], [1, '#6f8d78']]} />
        <linearGradient id={`${uid}r`} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#fff6d6" stopOpacity="0.55" />
          <stop offset="1" stopColor="#fff6d6" stopOpacity="0" />
        </linearGradient>
      </defs>
      <rect width={W} height={H} fill={`url(#${uid}s)`} />
      <path d={ridge(seed + 1, 560, 90, 0.005)} fill="#7d9a86" />
      {Array.from({ length: 18 }, (_, i) => pine(40 + i * 90 + r() * 40, 640 + r() * 40, 1.7 + r() * 0.8, '#4a6b58'))}
      {Array.from({ length: 16 }, (_, i) => pine(r() * W, 800 + r() * 50, 2.6 + r() * 1.2, '#2c4a3d'))}
      {[300, 520, 720, 980, 1180].map((x, i) => (
        <polygon key={x} points={`${x},0 ${x + 90 + i * 12},0 ${x - 280},${H}  ${x - 420},${H}`} fill={`url(#${uid}r)`} opacity={0.5} />
      ))}
      {Array.from({ length: 9 }, (_, i) => pine(60 + i * 190 + r() * 60, 1040, 4.2 + r() * 1.5, '#13241f'))}
    </>
  )
}

const nightSky: SceneFn = ({ uid, seed }) => (
  <>
    <defs>
      <Grad id={`${uid}s`} stops={[[0, '#070d14'], [0.6, '#12212f'], [1, '#2a3e4a']]} />
      <Glow id={`${uid}g`} color="#f3e3b8" o={0.5} />
      <Glow id={`${uid}f`} color="#ff9c4a" o={0.8} />
    </defs>
    <rect width={W} height={H} fill={`url(#${uid}s)`} />
    {stars(seed, 220, 640)}
    <circle cx="1180" cy="230" r="230" fill={`url(#${uid}g)`} />
    <circle cx="1180" cy="230" r="46" fill="#f6ecd2" />
    <path d={ridge(seed + 1, 760, 110, 0.0042)} fill="#17262f" />
    <path d={ridge(seed + 2, 880, 90, 0.006)} fill="#0e1a21" />
    <circle cx="520" cy="930" r="180" fill={`url(#${uid}f)`} />
    <path d="M500 960 q 12 -50 24 -4 q 14 -34 14 4 z" fill="#ffc97a" />
    <path d={ridge(seed + 3, 1040, 50, 0.01)} fill="#070d14" />
    {[1220, 1340].map((x, i) => pine(x, 1000, 2 + i * 0.4, '#050a10'))}
  </>
)

const poolDay: SceneFn = ({ uid, seed }) => (
  <>
    <defs>
      <Grad id={`${uid}s`} stops={[[0, '#b9d2d6'], [1, '#f1ebdc']]} />
      <Grad id={`${uid}w`} stops={[[0, '#5ea7a5'], [1, '#2e7a7d']]} />
    </defs>
    <rect width={W} height={H} fill={`url(#${uid}s)`} />
    <path d={ridge(seed + 1, 470, 90, 0.004)} fill="#b8c8bf" />
    <path d={ridge(seed + 2, 540, 70, 0.007)} fill="#7e9a8a" />
    <rect x="0" y="540" width={W} height="460" fill="#e4d6bc" />
    <path d="M180 640 H1420 L1560 940 H40 Z" fill="#f6efe0" />
    <path d="M230 676 H1370 L1490 912 H110 Z" fill={`url(#${uid}w)`} />
    {Array.from({ length: 9 }, (_, i) => (
      <rect key={i} x={300 + i * 130} y={700 + (i % 3) * 36} width={160} height="3" fill="#e6fbfb" opacity="0.55" />
    ))}
    {[260, 520, 1080, 1340].map((x, i) => (
      <g key={x} transform={`translate(${x} 980)`}>
        <path d={`M0 0 L22 -34 L96 -34 L112 0 Z`} fill={['#b68b56', '#f6efe0', '#53695b', '#101a24'][i]} />
      </g>
    ))}
    <g fill="#53695b">
      <rect x="1470" y="470" width="8" height="170" />
      <path d="M1380 490 Q1474 440 1570 490 Q1474 470 1380 490 Z" />
    </g>
  </>
)

const lodgeWindow: SceneFn = ({ uid, seed }) => (
  <>
    <defs>
      <Grad id={`${uid}s`} stops={[[0, '#c58f58'], [1, '#f1cf9c']]} />
      <Grad id={`${uid}w`} stops={[[0, '#2b2018'], [1, '#17110d']]} />
      <Glow id={`${uid}l`} color="#ffcf8a" o={0.8} />
      <clipPath id={`${uid}c`}>
        <path d="M520 230 a280 280 0 0 1 560 0 V700 H520 Z" />
      </clipPath>
    </defs>
    <rect width={W} height={H} fill={`url(#${uid}w)`} />
    <g clipPath={`url(#${uid}c)`}>
      <rect x="500" y="0" width="600" height="720" fill={`url(#${uid}s)`} />
      <path d={ridge(seed + 1, 520, 90, 0.007).replace(/-40/g, '400').replace(`${W + 40}`, '1200')} fill="#6c8576" />
      <path d={ridge(seed + 2, 600, 70, 0.01).replace(/-40/g, '400').replace(`${W + 40}`, '1200')} fill="#2f4a42" />
    </g>
    <path d="M520 230 a280 280 0 0 1 560 0 V700 H520 Z" fill="none" stroke="#e9e0d0" strokeWidth="10" opacity="0.8" />
    <path d="M800 -50 V700 M520 400 H1080" stroke="#e9e0d0" strokeWidth="6" opacity="0.6" />
    <rect x="260" y="760" width="1080" height="150" rx="16" fill="#e9e0d0" opacity="0.9" />
    <rect x="260" y="700" width="420" height="120" rx="40" fill="#f6efe0" />
    <rect x="260" y="890" width="1080" height="110" fill="#101a24" />
    <circle cx="1400" cy="560" r="260" fill={`url(#${uid}l)`} />
    <rect x="1392" y="560" width="16" height="140" fill="#b68b56" />
    <path d="M1360 560 L1440 560 L1420 500 L1380 500 Z" fill="#ffe3ab" />
  </>
)

const diningTable: SceneFn = ({ uid, seed }) => (
  <>
    <defs>
      <Grad id={`${uid}s`} stops={[[0, '#0a1119'], [1, '#2a2118']]} />
      <filter id="blur">
        <feGaussianBlur stdDeviation="6" />
      </filter>
      <Glow id={`${uid}c`} color="#ffd58a" o={0.9} />
    </defs>
    <rect width={W} height={H} fill={`url(#${uid}s)`} />
    {bokeh(seed, 40, 80, 520, '#ffd58a')}
    <path d={ridge(seed + 1, 620, 40, 0.01)} fill="#0b1318" />
    <path d="M-40 760 L1640 760 L1640 1040 L-40 1040 Z" fill="#241a12" />
    <path d="M140 700 H1460 L1620 960 H-20 Z" fill="#e9e0d0" />
    <path d="M140 700 H1460 L1480 730 H120 Z" fill="#cdbfa6" />
    {Array.from({ length: 7 }, (_, i) => {
      const x = 260 + i * 180
      return (
        <g key={i}>
          <circle cx={x} cy={760} r="70" fill={`url(#${uid}c)`} />
          <rect x={x - 5} y="770" width="10" height="38" fill="#f6efe0" />
          <path d={`M${x} 746 q 8 12 0 22 q -8 -10 0 -22`} fill="#ffcf7a" />
        </g>
      )
    })}
    {Array.from({ length: 6 }, (_, i) => (
      <ellipse key={i} cx={310 + i * 220} cy={870} rx="76" ry="22" fill="#f6efe0" stroke="#b68b56" strokeWidth="3" />
    ))}
  </>
)

const celebration: SceneFn = ({ uid, seed }) => (
  <>
    <defs>
      <Grad id={`${uid}s`} stops={[[0, '#1d2d3d'], [0.6, '#8a6a5a'], [1, '#e0b27c']]} />
      <filter id="blur">
        <feGaussianBlur stdDeviation="5" />
      </filter>
    </defs>
    <rect width={W} height={H} fill={`url(#${uid}s)`} />
    {stars(seed, 60, 300)}
    <path d={ridge(seed + 1, 700, 60, 0.005)} fill="#3a3c40" />
    <path d="M200 760 L520 330 L800 700 L1080 280 L1420 760 Z" fill="#f6efe0" opacity="0.95" />
    <path d="M200 760 L520 330 L800 700 L1080 280 L1420 760 L1420 790 L200 790 Z" fill="#b68b56" opacity="0.5" />
    <path d="M-20 740 Q 400 640 800 700 T 1620 660" stroke="#fff0c8" strokeWidth="3" fill="none" />
    {Array.from({ length: 22 }, (_, i) => (
      <circle key={i} cx={-20 + i * 76} cy={700 - Math.sin(i * 0.8) * 20 + (i % 2) * 10} r="7" fill="#ffe3a0" />
    ))}
    {bokeh(seed + 3, 24, 400, 800, '#ffe3a0')}
    <rect x="0" y="790" width={W} height="220" fill="#101a24" />
    {[300, 700, 1100].map((x) => (
      <g key={x}>
        <circle cx={x} cy={880} r="60" fill="#e9e0d0" />
        <circle cx={x} cy={860} r="14" fill="#b68b56" />
      </g>
    ))}
  </>
)

const trail: SceneFn = ({ uid, seed }) => (
  <>
    <defs>
      <Grad id={`${uid}s`} stops={[[0, '#b6c7c2'], [1, '#f2e7cf']]} />
    </defs>
    <rect width={W} height={H} fill={`url(#${uid}s)`} />
    <path d={ridge(seed + 1, 480, 180, 0.0035)} fill="#9fb3a8" />
    <path d={ridge(seed + 2, 640, 120, 0.005)} fill="#6b8a74" />
    <path d={ridge(seed + 3, 800, 90, 0.007)} fill="#47684f" />
    <path d="M-40 1040 L-40 960 C400 940 520 820 760 800 C1000 780 980 700 1200 680 C1360 664 1440 620 1640 600 L1640 1040 Z" fill="#2d4a3a" />
    <path d="M520 1040 C680 930 700 850 900 820 C1060 796 1100 730 1280 700 C1330 690 1380 670 1420 664 C1360 700 1240 740 1130 790 C960 860 900 940 760 1040 Z" fill="#e4cfa3" />
    {[180, 340, 1240, 1400].map((x, i) => acacia(x, 960 + i * 10, 0.9, '#173024'))}
  </>
)

const summit: SceneFn = ({ uid, seed }) => (
  <>
    <defs>
      <Grad id={`${uid}s`} stops={[[0, '#2c4258'], [0.5, '#c58f86'], [1, '#f6d9ae']]} />
      <MistGrad id={`${uid}m`} color="#f9ecd5" />
      <Glow id={`${uid}g`} color="#fff0cc" />
    </defs>
    <rect width={W} height={H} fill={`url(#${uid}s)`} />
    <circle cx="520" cy="520" r="360" fill={`url(#${uid}g)`} />
    <path d="M-40 760 L220 470 L360 600 L560 380 L760 640 L980 440 L1220 700 L1400 520 L1640 760 L1640 1040 L-40 1040 Z" fill="#6f7f8a" />
    {mist(640, 160, '', 0.95, `${uid}m`)}
    <path d="M-40 900 L180 640 L330 760 L520 560 L760 840 L1000 620 L1250 860 L1640 700 L1640 1040 L-40 1040 Z" fill="#33495a" />
    {mist(790, 130, '', 0.9, `${uid}m`)}
    <path d={ridge(seed + 3, 1030, 100, 0.006)} fill="#101a24" />
  </>
)

const garden: SceneFn = ({ uid, seed }) => {
  const r = rng(seed)
  return (
    <>
      <defs>
        <Grad id={`${uid}s`} stops={[[0, '#d6e0d3'], [1, '#f4ecd9']]} />
      </defs>
      <rect width={W} height={H} fill={`url(#${uid}s)`} />
      <path d={ridge(seed + 1, 480, 70, 0.005)} fill="#a8bba9" />
      <rect x="0" y="470" width={W} height="540" fill="#6f8f6c" />
      <path d="M0 1010 L0 780 Q 400 700 800 780 T 1600 740 L1600 1010 Z" fill="#53695b" />
      <path d="M560 1010 Q 700 860 800 780 Q 900 700 1000 640 L1060 650 Q 960 740 900 800 Q 820 900 760 1010 Z" fill="#e8d9b8" />
      {Array.from({ length: 120 }, (_, i) => {
        const x = r() * W
        const y = 760 + r() * 240
        return <circle key={i} cx={x} cy={y} r={3 + r() * 6} fill={['#e9e0d0', '#b68b56', '#d9a0a0', '#f6efe0'][i % 4]} opacity="0.9" />
      })}
      {[120, 1480].map((x) => acacia(x, 760, 1.2, '#2d4a3a'))}
    </>
  )
}

const spa: SceneFn = ({ uid, seed }) => (
  <>
    <defs>
      <Grad id={`${uid}s`} stops={[[0, '#dfe5dc'], [1, '#b9c9bf']]} />
      <Glow id={`${uid}g`} color="#fff" o={0.6} />
    </defs>
    <rect width={W} height={H} fill={`url(#${uid}s)`} />
    <circle cx="800" cy="520" r="380" fill={`url(#${uid}g)`} />
    {[300, 230, 160, 90].map((r, i) => (
      <ellipse key={r} cx="800" cy="800" rx={r * 2.6} ry={r * 0.6} fill="none" stroke="#53695b" strokeWidth="2" opacity={0.2 + i * 0.12} />
    ))}
    <ellipse cx="800" cy="820" rx="560" ry="120" fill="#8aa89b" opacity="0.5" />
    <g fill="#3b4a45">
      <ellipse cx="800" cy="720" rx="120" ry="40" />
      <ellipse cx="800" cy="668" rx="86" ry="30" />
      <ellipse cx="800" cy="626" rx="54" ry="22" />
      <ellipse cx="800" cy="594" rx="30" ry="14" />
    </g>
    <path d={ridge(seed + 1, 1030, 60, 0.008)} fill="#53695b" />
  </>
)

const campfire: SceneFn = (p) => {
  const { uid, seed } = p
  return (
    <>
      <defs>
        <Grad id={`${uid}s`} stops={[[0, '#050a10'], [1, '#1c2a34']]} />
        <Glow id={`${uid}f`} color="#ff9c4a" o={0.9} />
      </defs>
      <rect width={W} height={H} fill={`url(#${uid}s)`} />
      {stars(seed, 260, 600)}
      <path d={ridge(seed + 1, 800, 90, 0.005)} fill="#0e1a21" />
      <path d="M980 880 L1180 560 L1380 880 Z" fill="#26343f" />
      <path d="M1180 560 L1250 880 H1110 Z" fill="#101a24" />
      <circle cx="560" cy="860" r="320" fill={`url(#${uid}f)`} />
      <path d="M540 900 q 14 -80 28 -20 q 18 -50 14 20 z" fill="#ffd27a" />
      <path d="M500 905 L620 880 M500 880 L620 905" stroke="#2a1a10" strokeWidth="14" strokeLinecap="round" />
      <path d={ridge(seed + 2, 1040, 40, 0.01)} fill="#04080d" />
    </>
  )
}

export const SCENES: Record<string, SceneFn> = {
  'valley-dawn': valleyDawn,
  'lake-mist': lakeMist,
  'acacia-sunset': acaciaSunset,
  'forest-light': forestLight,
  'night-sky': nightSky,
  'pool-day': poolDay,
  'lodge-window': lodgeWindow,
  'dining-table': diningTable,
  celebration,
  trail,
  summit,
  garden,
  spa,
  campfire,
}
export const SCENE_NAMES = Object.keys(SCENES)

export interface SceneArtProps {
  name: string
  seed?: number
  className?: string
  label?: string
  drift?: boolean
}

export function SceneArt({ name, seed, className = '', label, drift }: SceneArtProps) {
  const id = useId().replace(/:/g, '')
  const fn = SCENES[name] ?? SCENES['valley-dawn']
  const s = seed ?? hash(name)
  return (
    <svg
      viewBox={`0 0 ${W} ${H}`}
      preserveAspectRatio="xMidYMid slice"
      className={`${className} ${drift ? 'animate-drift' : ''}`}
      role={label ? 'img' : undefined}
      aria-label={label}
      aria-hidden={label ? undefined : true}
      focusable="false"
    >
      <defs>
        <filter id={`${id}n`} x="0" y="0" width="100%" height="100%">
          <feTurbulence type="fractalNoise" baseFrequency="0.9" numOctaves="2" seed={s % 97} />
          <feColorMatrix values="0 0 0 0 1  0 0 0 0 1  0 0 0 0 1  0 0 0 0.5 0" />
        </filter>
      </defs>
      {fn({ uid: id, seed: s })}
      <rect width={W} height={H} filter={`url(#${id}n)`} opacity="0.12" style={{ mixBlendMode: 'overlay' }} />
    </svg>
  )
}
