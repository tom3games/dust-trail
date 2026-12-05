// バイクの形の定数と座標の向き（sky-bike の physics.js から、見た目に要る所だけ写した）
export const BIKE = {
  R: 0.25, rt: 0.11,
  rear: [-0.70, -0.50], front: [0.72, -0.50],
  travel: 0.28, rake: 0.42, lean: 0.18,
}
export function basis(b) {
  const cy = Math.cos(b.psi), sy = Math.sin(b.psi), cp = Math.cos(b.th), sp = Math.sin(b.th)
  const h = [cy, 0, -sy], R = [sy, 0, cy]
  const f = [cy * cp, sp, -sy * cp], u = [-cy * sp, cp, sy * sp]
  return { h, R, f, u }
}
const bodyPt = (b, B, x, y) => [b.p[0] + B.f[0] * x + B.u[0] * y, b.p[1] + B.f[1] * x + B.u[1] * y, b.p[2] + B.f[2] * x + B.u[2] * y]
export function wheelCenter(b, B, i, s) {
  const P = BIKE, sh = -b.lean * P.lean
  const base = i ? P.front : P.rear
  const c = bodyPt(b, B, base[0] + sh, base[1])
  const ax = i ? axisF(B) : axisR(B)
  return [c[0] + ax[0] * s, c[1] + ax[1] * s, c[2] + ax[2] * s]
}
export function axisR(B) { const c = 0.98006657784124, s = 0.19866933079506; return [B.u[0] * c - B.f[0] * s, B.u[1] * c - B.f[1] * s, B.u[2] * c - B.f[2] * s] }
export function axisF(B) { const c = Math.cos(BIKE.rake), s = Math.sin(BIKE.rake); return [B.u[0] * c - B.f[0] * s, B.u[1] * c - B.f[1] * s, B.u[2] * c - B.f[2] * s] }
