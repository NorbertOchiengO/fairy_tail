/** Pure depth-table maths for the Moments line. No DOM. One float p drives everything. */
export interface DepthRow { d: number; x: number; floor: number; h: number; blur: number; opacity: number }
export const DEPTH_TABLE: readonly DepthRow[] = [
  { d: -1, x: 1.2, floor: 1.14, h: 1.18, blur: 0, opacity: 1 },
  { d: 0, x: 0.744, floor: 0.89, h: 0.832, blur: 0, opacity: 1 },
  { d: 1, x: 0.496, floor: 0.777, h: 0.574, blur: 1.5, opacity: 1 },
  { d: 2, x: 0.346, floor: 0.704, h: 0.436, blur: 4, opacity: 1 },
  { d: 3, x: 0.235, floor: 0.651, h: 0.334, blur: 8, opacity: 0.86 },
  { d: 4, x: 0.15, floor: 0.616, h: 0.258, blur: 12, opacity: 0.5 },
  { d: 5, x: 0.085, floor: 0.59, h: 0.19, blur: 17, opacity: 0 },
]
export const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v))

/** Linear interpolation between table rows; clamped outside -1..5. */
export function depthAt(d: number, table: readonly DepthRow[] = DEPTH_TABLE): DepthRow {
  const c = clamp(d, table[0]!.d, table.at(-1)!.d)
  let i = 0
  while (i < table.length - 2 && c > table[i + 1]!.d) i++
  const a = table[i]!, b = table[i + 1]!
  const t = (c - a.d) / (b.d - a.d)
  const m = (k: keyof DepthRow) => a[k] + (b[k] - a[k]) * t
  return { d: c, x: m('x'), floor: m('floor'), h: m('h'), blur: m('blur'), opacity: m('opacity') }
}

export interface FrameBox { x: number; y: number; w: number; h: number; blur: number; opacity: number; z: number }
export interface LayoutOpts {
  /** Multiply heights of frames at d >= 3 (collision relief against the copy block). */
  shrinkFar?: number
  /** Multiply every height (phones). */
  hScale?: number
  /** Phones: re-centre the line so the front frame sits at xAnchor (x' = xAnchor + (x - 0.744) * xScale). */
  xAnchor?: number
  xScale?: number
  /** Move every floor line down (fraction of H). */
  floorShift?: number
}
/** Frame geometry for item i at float position p inside a stage of W x H. x,y are the top-left corner; width = 0.75 * height. */
export function frameBox(i: number, p: number, W: number, H: number, o: LayoutOpts = {}): FrameBox {
  const d = i - p
  const r = depthAt(d)
  const far = d >= 3 ? (o.shrinkFar ?? 1) : 1
  const h = r.h * H * far * (o.hScale ?? 1)
  const w = h * 0.75
  const cx = (o.xAnchor == null ? r.x : o.xAnchor + (r.x - 0.744) * (o.xScale ?? 1)) * W
  return { x: cx - w / 2, y: (r.floor + (o.floorShift ?? 0)) * H - h, w, h, blur: r.blur, opacity: r.opacity, z: 100 - Math.round(Math.abs(d) * 10) }
}

/** Nearest valid index. */
export const settle = (p: number, count: number) => clamp(Math.round(p), 0, count - 1)
/** Pixels of pull that equal one frame. */
export const pullPerFrame = (W: number) => Math.max(150, W * 0.2)
