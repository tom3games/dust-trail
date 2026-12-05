// 実時間で遊ばせて（GPU あり）要所を撮る
import '../mute-auto.mjs'
import { chromium } from 'playwright'
const url = process.argv[2] || 'http://localhost:8851/', tag = process.argv[3] || 'rt', W = +(process.argv[4] || 390), H = +(process.argv[5] || 844)
const b = await chromium.launch({ args: ['--use-angle=metal', '--ignore-gpu-blocklist', '--mute-audio'] })
const p = await (await b.newContext({ viewport: { width: W, height: H }, deviceScaleFactor: 2 })).newPage(); const errs = []
p.on('pageerror', e => errs.push(e.message)); p.on('console', m => { if (m.type() === 'error' && !/GL Driver/.test(m.text())) errs.push(m.text()) })
await p.goto(url + '?found='); await p.waitForFunction('window.__dtReady'); await p.waitForTimeout(600)
await p.screenshot({ path: `shots/${tag}_title.png` })
await p.click('#start'); await p.evaluate(() => { window.__dt.bot.on = true })
let n = 0
for (let i = 0; i < 400 && n < 6; i++) {
  await p.waitForTimeout(150)
  const s = await p.evaluate(() => { const S = window.__dt.S; return { air: !S.grounded, t: S.airT, spd: Math.hypot(S.vx, S.vz), tt: S.t } })
  if ((i === 14) || (s.air && s.t > 0.9 && n % 2 === 1) || (s.air && s.t > 0.4 && n % 2 === 0 && n > 0) ) { await p.screenshot({ path: `shots/${tag}_${n}.png` }); n++; await p.waitForTimeout(1500) }
}
console.log('errs', JSON.stringify(errs))
await b.close()
