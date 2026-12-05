import '../mute-auto.mjs'
import { chromium } from 'playwright'
const url = process.argv[2] || 'http://localhost:8851/', out = process.argv[3] || 'shots', W = +(process.argv[4] || 390), H = +(process.argv[5] || 844), tag = process.argv[6] || 'a'
const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--mute-audio'] })
const p = await (await b.newContext({ viewport: { width: W, height: H }, locale: 'ja-JP' })).newPage(); const errs = []
p.on('pageerror', e => errs.push(e.message)); p.on('console', m => { if (m.type() === 'error' && !/GL Driver/.test(m.text())) errs.push(m.text()) })
const t0 = Date.now()
await p.goto(url); await p.waitForFunction('window.__dtReady', null, { timeout: 60000 }); console.log('ready ms', Date.now() - t0)
await p.waitForTimeout(800)
await p.screenshot({ path: `${out}/${tag}_title.png`, timeout: 120000 })
await p.click('#start'); await p.waitForTimeout(200)
await p.evaluate(() => { const J = window.__dt; J.dbg.paused = true; J.bot.on = true })
const snap = async name => { await p.waitForTimeout(250); await p.screenshot({ path: `${out}/${tag}_${name}.png`, timeout: 120000 }) }
await p.evaluate(() => { const J = window.__dt; J.step(120 * 4) }); await snap('t4')
// 空中の場面を探す
let got = 0
for (let i = 0; i < 40 && got < 2; i++) {
  const r = await p.evaluate(() => { const J = window.__dt; for (let k = 0; k < 120 * 3; k++) { J.step(1); if (!J.S.grounded && J.S.airT > 0.9) return { air: J.S.airT, y: J.b.p[1], t: J.S.t, d: J.S.airNow } } return null })
  if (r) { console.log('air', JSON.stringify(r)); await snap('air' + got++); await p.evaluate(() => window.__dt.step(120 * 2)) }
}
await p.evaluate(() => { const J = window.__dt; J.step(120 * 40) }); await snap('t50')
await p.evaluate(() => { const J = window.__dt; J.step(120 * 40) }); await snap('t90')
await p.evaluate(() => { const J = window.__dt; J.endNow(); J.step(120 * 3) }); await p.waitForTimeout(400)
await p.screenshot({ path: `${out}/${tag}_result.png`, timeout: 120000 })
console.log(JSON.stringify({ errs: errs.slice(0, 6), S: await p.evaluate(() => { const S = window.__dt.S; return { dist: S.dist, best: S.best, air: S.air, hops: S.hops, state: S.state } }) }))
await b.close()
