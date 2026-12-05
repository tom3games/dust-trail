// SNS 用画像 og.png（1200x630）。飛んでいる一番いい場面＋題名
import './mute-auto.mjs'
import { chromium } from 'playwright'
const url = process.argv[2] || 'http://localhost:8851/'
const b = await chromium.launch({ args: ['--use-angle=metal', '--ignore-gpu-blocklist', '--mute-audio'] })
const p = await (await b.newContext({ viewport: { width: 1200, height: 630 }, deviceScaleFactor: 1 })).newPage()
await p.goto(url + '?found=&run=400&lang=ja'); await p.waitForFunction('window.__dtReady'); await p.waitForTimeout(500)
await p.click('#start')
await p.evaluate(() => { const J = window.__dt; J.bot.on = true; J.S.t = 150 })
let ok = false
for (let i = 0; i < 600 && !ok; i++) {
  await p.waitForTimeout(100)
  ok = await p.evaluate(() => { const S = window.__dt.S; if (S.t > 250) S.t = 150; return !S.grounded && S.airT > 1.35 && S.vy < 3 && S.vy > -2 })
}
await p.evaluate(() => {
  for (const id of ['hud', 'pad', 'topbtn', 'fx']) document.getElementById(id).style.display = 'none'
  window.__dt.dbg.paused = true
  const d = document.createElement('div')
  d.style.cssText = 'position:fixed;left:56px;bottom:52px;z-index:50;color:#fff4d8;font-family:"Hiragino Kaku Gothic ProN",sans-serif;font-weight:900;font-style:italic'
  d.innerHTML = '<div style="font-size:26px;letter-spacing:.3em;color:#ffd479;text-shadow:0 2px 8px #2a1710">砂まみれの山道を日没まで</div><div style="font-size:124px;line-height:1;margin-top:6px;text-shadow:0 4px 0 #a8401f,0 8px 0 #5a200d,0 16px 30px #2a1710cc;transform:skewX(-6deg);transform-origin:left bottom">ダストトレイル</div>'
  document.body.appendChild(d)
})
await p.waitForTimeout(300)
await p.screenshot({ path: 'og.png' })
console.log('og ok', ok)
await b.close()
