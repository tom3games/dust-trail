import '../mute-auto.mjs'
import { chromium } from 'playwright'
const url = process.argv[2] || 'http://localhost:8851/', W = +(process.argv[3] || 390), H = +(process.argv[4] || 844), secs = +(process.argv[5] || 20)
const b = await chromium.launch({ args: ['--use-angle=metal', '--ignore-gpu-blocklist', '--enable-gpu-rasterization', '--mute-audio'] })
const p = await (await b.newContext({ viewport: { width: W, height: H }, deviceScaleFactor: 3 })).newPage(); const errs = []
p.on('pageerror', e => errs.push(e.message)); p.on('console', m => { if (m.type() === 'error' && !/GL Driver/.test(m.text())) errs.push(m.text()) })
await p.goto(url + '?run=300'); await p.waitForFunction('window.__dtReady', null, { timeout: 60000 })
console.log('gpu', await p.evaluate(() => { const g = document.createElement('canvas').getContext('webgl2'); const e = g.getExtension('WEBGL_debug_renderer_info'); return e ? g.getParameter(e.UNMASKED_RENDERER_WEBGL) : '?' }))
await p.click('#start'); await p.evaluate(() => { window.__dt.bot.on = true })
const out = []
for (let i = 0; i < secs; i += 2) { await p.waitForTimeout(2000); out.push(await p.evaluate(() => { const J = window.__dt; return { fps: +J.fps().toFixed(1), pr: J.pr(), t: +J.S.t.toFixed(1), spd: +Math.hypot(J.S.vx, J.S.vz).toFixed(1), air: J.S.air.toFixed(1), pend: J.world.pending(), calls: J.renderer.info.render.calls, tris: J.renderer.info.render.triangles } })) }
console.log(out.map(o => JSON.stringify(o)).join('\n')); console.log('errs', JSON.stringify(errs.slice(0, 5)))
await b.close()
