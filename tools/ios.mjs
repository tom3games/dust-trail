// iOS シミュレーターの Safari で、タイトルから結果まで人として通す（pointer を JS で送る）
import { writeFileSync, mkdirSync } from 'node:fs'
const U = process.argv[2], URL0 = process.argv[3] || 'http://localhost:8851/'
mkdirSync('shots', { recursive: true })
const api = async (m, p, b) => { const r = await fetch('http://localhost:4723' + p, { method: m, headers: { 'content-type': 'application/json' }, body: b ? JSON.stringify(b) : undefined }); const j = await r.json().catch(() => ({})); return j.value }
const s = await api('POST', '/session', { capabilities: { alwaysMatch: { browserName: 'Safari', platformName: 'iOS', 'safari:useSimulator': true, 'safari:deviceUDID': U } } })
const sid = s.sessionId; if (!sid) { console.log('no session', JSON.stringify(s)); process.exit(1) }
const S = p => '/session/' + sid + p
const exec = (js, args = []) => api('POST', S('/execute/sync'), { script: js, args })
const sleep = ms => new Promise(r => setTimeout(r, ms))
const shot = async name => { const b64 = await api('GET', S('/screenshot')); writeFileSync('shots/ios_' + name + '.png', Buffer.from(b64, 'base64')) }
const out = {}
const t0 = Date.now()
await api('POST', S('/url'), { url: URL0 + '?found=' })
for (let i = 0; i < 80; i++) { if (await exec('return !!window.__dtReady')) break; await sleep(500) }
out.readyMs = Date.now() - t0; out.ua = (await exec('return navigator.userAgent')).slice(0, 80)
out.mobile = await exec('return window.__dt.mobile'); out.fitTitle = await exec('return [document.documentElement.scrollHeight, innerHeight, innerWidth].join(",")')
await shot('title')
const ptr = (id, type) => exec(`document.getElementById('${id}').dispatchEvent(new PointerEvent('${type}',{pointerId:7,pointerType:'touch',bubbles:true,cancelable:true}))`)
await exec(`document.getElementById('start').click()`); await sleep(2500)
out.afterStart = await exec('return window.__dt.S.state')
// 右へ 1 秒押す
const h0 = await exec('return window.__dt.S.hd'); await ptr('bR', 'pointerdown'); await sleep(1000); await ptr('bR', 'pointerup'); out.turnedRight = (await exec('return window.__dt.S.hd')) < h0 - 0.2
await ptr('bL', 'pointerdown'); await sleep(900); await ptr('bL', 'pointerup')
await ptr('bB', 'pointerdown'); await sleep(200); out.boostOn = await exec('return window.__dt.S.boost'); await sleep(1500)
await shot('play1')
await ptr('bJ', 'pointerdown'); await sleep(300); out.jumped = await exec('return !window.__dt.S.grounded'); await sleep(900); await shot('air')
await exec('window.__dt.bot.on = true'); await sleep(15000)
out.fps = await exec('return window.__dt.fps()'); out.pr = await exec('return window.__dt.pr()'); out.fitPlay = await exec('return [document.documentElement.scrollHeight, innerHeight].join(",")')
out.run = await exec('const S=window.__dt.S; return JSON.stringify({t:S.t,d:S.dist,air:S.air,best:S.best})')
await shot('play2')
await exec('window.__dt.endNow()'); await sleep(4500)
out.result = await exec(`return !document.getElementById('result').hidden`); out.fitResult = await exec('return [document.documentElement.scrollHeight, innerHeight].join(",")')
await shot('result')
out.errs = await exec('return (window.__errs||[]).length')
await exec(`document.getElementById('bAgain').click()`); await sleep(1500)
out.retry = await exec('const S=window.__dt.S; return S.state==="play" && S.t<3')
console.log(JSON.stringify(out, null, 1))
await api('DELETE', S(''))
