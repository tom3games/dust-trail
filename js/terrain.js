// 砂ぼこりの山道の地形。高さは式で決まる（物理も見た目も同じ式）。チャンク（36m 四方）ごとに面を作る
// 決定的な値ノイズだけを使う（端末差が出ない）
export const CH = 36, SEG = 24

export function hash(ix, iz, s = 0) {
  let h = (Math.imul(ix, 374761393) + Math.imul(iz, 668265263) + Math.imul(s, 1442695041)) | 0
  h = Math.imul(h ^ (h >>> 13), 1274126177)
  h ^= h >>> 16
  return (h >>> 0) / 4294967296
}
const sm = t => t * t * (3 - 2 * t)
function vnoise(x, z, s) {
  const ix = Math.floor(x), iz = Math.floor(z), fx = sm(x - ix), fz = sm(z - iz)
  const a = hash(ix, iz, s), b = hash(ix + 1, iz, s), c = hash(ix, iz + 1, s), d = hash(ix + 1, iz + 1, s)
  return a + (b - a) * fx + (c - a) * fz + (a - b - c + d) * fx * fz
}
function fbm(x, z, oct, s) {
  let v = 0, a = 0.5, n = 0
  for (let i = 0; i < oct; i++) { v += a * vnoise(x, z, s + i * 7); n += a; x = x * 2.03 + 11.7; z = z * 2.03 - 5.3; a *= 0.5 }
  return v / n
}
const ss = (a, b, x) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t) }

// 山道（z 方向へうねる）。道の中心の x
export const trailX = z => 62 * Math.sin(z / 260) + 28 * Math.sin(z / 97 + 1.3)
export const trailDX = z => 62 / 260 * Math.cos(z / 260) + 28 / 97 * Math.cos(z / 97 + 1.3)

// ジャンプ台: 位置 (cx,cz)・向き (dx,dz)・長さ L・高さ H・幅 W。登って先端で切れ落ちる
const rampCache = new Map()
function mkRamp(cx, cz, ang, L, H, W) { return { cx, cz, dx: Math.sin(ang), dz: Math.cos(ang), L, H, W, reach: L + 8 + W } }
function cellRamp(i, j) {
  const k = i * 100003 + j
  let r = rampCache.get(k)
  if (r !== undefined) return r
  r = null
  const p = hash(i, j, 3)
  if (p < 0.5) {
    const cx = i * 80 + 40 + (hash(i, j, 4) - 0.5) * 36, cz = j * 80 + 40 + (hash(i, j, 5) - 0.5) * 36
    if (Math.abs(cx - trailX(cz)) > 14) r = mkRamp(cx, cz, hash(i, j, 6) * 6.283, 12 + hash(i, j, 7) * 12, 2.6 + hash(i, j, 8) * 4, 6 + hash(i, j, 9) * 4)
  }
  rampCache.set(k, r); return r
}
// 山道に沿う大ジャンプ台（110m ごと。道の向きに合わせる）
const TR = 170
const trailRampCache = new Map()
function slabRamp(k) {
  let r = trailRampCache.get(k)
  if (r !== undefined) return r
  r = null
  if (k >= 1 || k <= -1) {
    const z = k * TR + 40 + hash(k, 0, 11) * 40, x = trailX(z) + (hash(k, 0, 12) - 0.5) * 8
    const ang = Math.atan2(trailDX(z), 1)
    r = mkRamp(x, z, ang, 18 + hash(k, 0, 13) * 10, 4.5 + hash(k, 0, 14) * 3.5, 9 + hash(k, 0, 15) * 3)
    r.big = true
  }
  trailRampCache.set(k, r); return r
}
function rampAdd(r, x, z) {
  const px = x - r.cx, pz = z - r.cz
  if (px > r.reach || px < -r.reach || pz > r.reach || pz < -r.reach) return 0
  const u = px * r.dx + pz * r.dz + r.L * 0.5, v = px * r.dz - pz * r.dx
  const av = Math.abs(v)
  if (av > r.W || u < -2 || u > r.L + 4) return 0
  const lf = 1 - ss(r.W * 0.55, r.W, av)
  let prof
  if (u < 0) prof = 0
  else if (u <= r.L) prof = r.H * Math.pow(u / r.L, 1.25)
  else prof = r.H * (1 - ss(0, 3.2, u - r.L))
  return prof * lf
}

// 場所（めじるし）: 360m ごとに1つ
export const LM = 360
const lmCache = new Map()
export function cellLandmark(i, j) {
  const k = i * 100003 + j
  let m = lmCache.get(k)
  if (m !== undefined) return m
  m = null
  if (hash(i, j, 21) < 0.8 || (i === 0 && j <= 1)) {
    const cz = j * LM + LM * (0.25 + 0.5 * hash(i, j, 22))
    let cx = i * LM + LM * (0.2 + 0.6 * hash(i, j, 23))
    if (i === 0) cx = trailX(cz) + (hash(i, j, 24) < 0.5 ? -1 : 1) * (22 + hash(i, j, 25) * 20)
    let type = Math.floor(hash(i, j, 26) * 8)
    if (i === 0 && j === 0) type = 1
    if (i === 0 && j === 1) type = 0
    m = { x: cx, z: cz, type, ang: hash(i, j, 27) * 6.283, id: i + ',' + j, hb: 0 }
    m.hb = rawH(cx, cz)
  }
  lmCache.set(k, m); return m
}
export function landmarksNear(x, z, R) {
  const out = [], i0 = Math.floor((x - R) / LM), i1 = Math.floor((x + R) / LM), j0 = Math.floor((z - R) / LM), j1 = Math.floor((z + R) / LM)
  for (let i = i0; i <= i1; i++) for (let j = j0; j <= j1; j++) { const m = cellLandmark(i, j); if (m) out.push(m) }
  return out
}

// 土地の高さ（ジャンプ台・めじるしの整地の前）
function rawH(x, z) {
  const tx = trailX(z), dtr = Math.abs(x - tx)
  const tw = ss(5, 30, dtr)          // 0=道の上 1=道から遠い
  const big = (fbm(x / 340, z / 340, 3, 1) - 0.5) * 56
  const mount = Math.pow(Math.max(0, fbm(x / 520 + 9, z / 520 - 4, 3, 5) - 0.5) * 2, 1.4) * 55 * tw
  const dune = (1 - Math.abs(2 * fbm(x / 60, z / 90, 3, 9) - 1)) * 5
  const fine = (fbm(x / 9, z / 9, 2, 13) - 0.5) * 0.8
  let h = (big * (0.14 + 0.86 * tw)) + mount + dune * (0.22 + 0.78 * tw) + fine
  // 道の上のうねり（小さなジャンプが連続する所と、ならした所が交互に来る）
  const rip = ss(0.35, 0.65, fbm(z / 260, 0.5, 2, 17))
  h += (1 - tw) * rip * 0.55 * Math.sin(z * 0.62 + Math.sin(z / 40) * 2)
  return h
}
const SP = { x: 0, z: 8, h: 0 }
SP.x = trailX(8); SP.h = rawH(SP.x, SP.z)
export function heightAt(x, z) {
  let h = rawH(x, z)
  // ジャンプ台（周りのマス 3x3）
  const ci = Math.floor(x / 80), cj = Math.floor(z / 80)
  for (let i = ci - 1; i <= ci + 1; i++) for (let j = cj - 1; j <= cj + 1; j++) { const r = cellRamp(i, j); if (r) h += rampAdd(r, x, z) }
  const k0 = Math.floor(z / TR)
  for (let k = k0 - 1; k <= k0 + 1; k++) { const r = slabRamp(k); if (r) h += rampAdd(r, x, z) }
  // スタート地をならす
  { const d = Math.hypot(x - SP.x, z - SP.z); if (d < 70) h += (SP.h - h) * (1 - ss(20, 70, d)) }
  // めじるしの足元をならす
  const li = Math.floor(x / LM), lj = Math.floor(z / LM)
  for (let i = li - 1; i <= li + 1; i++) for (let j = lj - 1; j <= lj + 1; j++) {
    const m = cellLandmark(i, j); if (!m) continue
    const d = Math.hypot(x - m.x, z - m.z)
    if (d < 46) h += (m.hb - h) * (1 - ss(18, 46, d))
  }
  return h
}
export function slopeAt(x, z) {
  const e = 0.8
  const gx = (heightAt(x + e, z) - heightAt(x - e, z)) / (2 * e), gz = (heightAt(x, z + e) - heightAt(x, z - e)) / (2 * e)
  return { gx, gz }
}

// 色: 砂・赤い岩・道の明るい砂
export function colorAt(x, z, h, nx, ny, nz, out) {
  const tx = trailX(z), dtr = Math.abs(x - tx), road = 1 - ss(4, 13, dtr)
  const n1 = fbm(x / 14, z / 14, 2, 31), n2 = fbm(x / 90, z / 90, 2, 33)
  let r = 0.80 + 0.07 * (n1 - 0.5), g = 0.58 + 0.06 * (n1 - 0.5), b = 0.37 + 0.05 * (n1 - 0.5)
  const rock = ss(0.80, 0.62, ny)
  r += (0.50 - r) * rock; g += (0.27 - g) * rock; b += (0.19 - b) * rock
  const hi = ss(18, 52, h)
  r += (0.66 - r) * hi * 0.5; g += (0.52 - g) * hi * 0.5; b += (0.44 - b) * hi * 0.5
  const t2 = (n2 - 0.5) * 0.22
  r += t2 * 0.8; g += t2 * 0.5; b += t2 * 0.3
  r += (0.93 - r) * road * 0.55; g += (0.77 - g) * road * 0.55; b += (0.53 - b) * road * 0.55
  out[0] = r; out[1] = g; out[2] = b
}
