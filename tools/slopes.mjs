import { heightAt, trailX } from '../js/terrain.js'
let max = 0, n = 0, over = 0, mn = 1e9, mx = -1e9, mxTrail = 0, sum = 0
for (let z = -200; z < 3000; z += 1.5) for (let dx = -150; dx <= 150; dx += 3) {
  const x = trailX(z) + dx, h = heightAt(x, z), hx = heightAt(x + 1.5, z), hz = heightAt(x, z + 1.5)
  const s = Math.hypot(hx - h, hz - h) / 1.5
  n++; sum += s; if (s > max) max = s; if (s > 1.0) over++; mn = Math.min(mn, h); mx = Math.max(mx, h)
  if (Math.abs(dx) < 6 && s > mxTrail) mxTrail = s
}
console.log({ n, maxSlope: max.toFixed(2), meanSlope: (sum / n).toFixed(2), over1: (over / n * 100).toFixed(2) + '%', hmin: mn.toFixed(1), hmax: mx.toFixed(1), maxSlopeTrail: mxTrail.toFixed(2) })
// 道の高さの断面（z 0..400）
let line = ''
for (let z = 0; z <= 440; z += 10) line += heightAt(trailX(z), z).toFixed(1) + ' '
console.log(line)
