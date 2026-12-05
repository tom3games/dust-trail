import '../mute-auto.mjs'
import { chromium } from 'playwright'
const url = process.argv[2] || 'http://localhost:8851/', mode = process.argv[3] || 'trail'
const b = await chromium.launch({ args: ['--use-angle=metal', '--ignore-gpu-blocklist', '--mute-audio'] })
const p = await (await b.newContext({ viewport: { width: 390, height: 844 } })).newPage(); const errs = []
p.on('pageerror', e => errs.push(e.message))
await p.goto(url + '?found='); await p.waitForFunction('window.__dtReady'); await p.click('#start')
const r = await p.evaluate(mode => {
  const J = window.__dt; J.dbg.paused = true; J.bot.on = true; J.bot.mode = mode
  const rows = [], low = []; let lowT = 0, maxLow = 0, nan = 0, under = 0, hops = 0, was = true, flights = []
  for (let s = 0; s < 100; s++) {
    for (let k = 0; k < 120; k++) {
      J.step(1)
      if (mode === 'free' && k === 0 && s % 10 === 0) { J.bot.tx = J.b.p[0] + (Math.random() - 0.5) * 300; J.bot.tz = J.b.p[2] + 120 + Math.random() * 100 }
      if (!isFinite(J.b.p[1]) || !isFinite(J.S.vx)) nan++
      const gy = J.heightAt(J.b.p[0], J.b.p[2]); if (J.b.p[1] < gy - 0.2) under++
      if (!J.S.grounded && was) hops++; was = J.S.grounded
    }
    const sp = Math.hypot(J.S.vx, J.S.vz); rows.push(sp)
    if (sp < 5) { lowT++; maxLow = Math.max(maxLow, lowT) } else lowT = 0
  }
  rows.sort((a, b) => a - b)
  return { minSpd: rows[0].toFixed(1), p10: rows[10].toFixed(1), med: rows[50].toFixed(1), max: rows[99].toFixed(1), maxLowSec: maxLow, nan, under, flights: hops, air: J.S.air.toFixed(1), best: J.S.best.toFixed(0), dist: (J.S.dist / 1000).toFixed(2), hops: J.S.hops, found: J.found() }
}, mode)
console.log(mode, JSON.stringify(r), 'errs', errs.length)
await b.close()
