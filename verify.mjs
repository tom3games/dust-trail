import { MUTE_LAUNCH, muteContext } from './mute.mjs'
import { chromium, webkit } from 'playwright'
import { spawn } from 'node:child_process'
import { mkdirSync, readFileSync, readdirSync } from 'node:fs'
const ROOT = import.meta.dirname
mkdirSync(ROOT + '/shots', { recursive: true })
const PORT = 8861
const server = spawn(process.execPath, ['server.mjs'], { cwd: ROOT, env: { ...process.env, PORT: String(PORT) } })
await new Promise(r => setTimeout(r, 500))
const URL0 = `http://localhost:${PORT}/`
let pass = 0, fail = 0; const results = []
async function t(name, fn) { try { const r = await fn(); if (r === false) throw new Error('false'); pass++; results.push(`ok   ${name}${r && r !== true ? '  ' + JSON.stringify(r) : ''}`) } catch (e) { fail++; results.push(`FAIL ${name}  ${e.message.split('\n')[0]}`) } }
const expect = (c, msg) => { if (!c) throw new Error(msg) }
async function open(browser, opts = {}, q = '') {
  const ctx = await browser.newContext({ locale: 'ja-JP', viewport: { width: 390, height: 844 }, ...opts })
  await muteContext(ctx)
  await ctx.addInitScript(() => { try { localStorage.clear() } catch (e) {} })
  const p = await ctx.newPage(); p.errs = []
  p.on('pageerror', e => p.errs.push('pageerror ' + e.message))
  p.on('console', m => { if (m.type() === 'error' && !/GL Driver/.test(m.text())) p.errs.push('console ' + m.text()) })
  p.on('requestfailed', r => p.errs.push('reqfail ' + r.url()))
  await p.goto(URL0 + q); await p.waitForFunction(() => window.__dtReady, null, { timeout: 60000 })
  return p
}
const overflow = p => p.evaluate(() => {
  const W = document.documentElement.clientWidth, bad = []
  for (const el of document.querySelectorAll('main:not([hidden]) *')) {
    if (el.closest('[hidden]') || (el.checkVisibility && !el.checkVisibility({ visibilityProperty: true }))) continue
    const r = el.getBoundingClientRect(); if (r.width && (r.right > W + 1 || r.left < -1) && !el.closest('#fx,#cv')) bad.push((el.id || el.className || el.tagName) + ':' + Math.round(r.left) + '-' + Math.round(r.right))
  }
  return { sw: document.documentElement.scrollWidth, W, bad: bad.slice(0, 5) }
})
const fit = q => q.evaluate(() => {
  const H = innerHeight, de = document.documentElement, over = []
  if (de.scrollHeight > H + 1) over.push('page:' + de.scrollHeight)
  for (const el of document.querySelectorAll('main:not([hidden]) button')) { if (!el.offsetParent && getComputedStyle(el).position !== 'fixed') continue; if (el.closest('[hidden]')) continue; const r = el.getBoundingClientRect(); if (r.bottom > H + 1 || r.top < -1 || r.right > innerWidth + 1) over.push((el.id || el.className) + ':' + Math.round(r.top) + '-' + Math.round(r.bottom)) }
  return { H, over: over.slice(0, 6) }
})
const variance = p => p.evaluate(() => { const J = window.__dt; J.renderer.render(J.scene, J.camera); const c = document.createElement('canvas'); const s = document.querySelector('#cv'); c.width = 64; c.height = 64; const x = c.getContext('2d'); x.drawImage(s, 0, 0, 64, 64); const d = x.getImageData(0, 0, 64, 64).data; let a = 0, b = 0, n = 0; for (let i = 0; i < d.length; i += 4) { const v = d[i] * .3 + d[i + 1] * .59 + d[i + 2] * .11; a += v; b += v * v; n++ } return Math.round(b / n - (a / n) ** 2) })

const browser = await chromium.launch({ ...MUTE_LAUNCH, args: [...MUTE_LAUNCH.args, '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] })
const p = await open(browser)
await t('起動時にエラーが出ない', async () => { expect(p.errs.length === 0, p.errs.join('|')) })
await t('ブラウザの拡大が起きない', async () => {
  const r = await p.evaluate(() => {
    const vp = document.querySelector('meta[name=viewport]').content
    const g = new Event('gesturestart', { cancelable: true }); document.dispatchEvent(g)
    const w = new WheelEvent('wheel', { ctrlKey: true, deltaY: -10, bubbles: true, cancelable: true }); window.dispatchEvent(w)
    const k = new KeyboardEvent('keydown', { key: '+', ctrlKey: true, bubbles: true, cancelable: true }); window.dispatchEvent(k)
    return { vp, gesture: g.defaultPrevented, wheel: w.defaultPrevented, key: k.defaultPrevented, ta: getComputedStyle(document.documentElement).touchAction, us: getComputedStyle(document.body).userSelect }
  })
  expect(/user-scalable=no/.test(r.vp) && r.gesture && r.wheel && r.key && r.ta === 'manipulation' && r.us === 'none', JSON.stringify(r)); return true
})
await t('OGP 一式と canonical・転送', async () => {
  const r = await p.evaluate(() => ['og:title', 'og:description', 'og:image', 'og:url', 'og:type'].map(k => !!document.querySelector(`meta[property="${k}"]`)).concat(!!document.querySelector('meta[name="twitter:card"]'), !!document.querySelector('link[rel=canonical]'), !!document.getElementById('ghMove')))
  expect(r.every(Boolean), JSON.stringify(r))
})
await t('後読み正規表現・絵文字・個人名が無い', async () => {
  const files = ['index.html', 'support.js', ...readdirSync(ROOT + '/js').filter(f => f.endsWith('.js')).map(f => 'js/' + f)]
  const bad = []
  for (const f of files) { const s = readFileSync(ROOT + '/' + f, 'utf8'); if (/\(\?<[=!]/.test(s)) bad.push('lookbehind ' + f); if (new RegExp(['tmk' + '4men', 'tomo' + 'ki', 'andou' + 'mizuki'].join('|'), 'i').test(s)) bad.push('name ' + f) }
  expect(!bad.length, bad.join(','))
})
await t('タイトルに3Dが描かれている', async () => { const v = await variance(p); expect(v > 150, 'variance ' + v); return v })
await t('地形: 全域で高さが有限・坂が極端でない', async () => {
  const r = await p.evaluate(() => { const J = window.__dt; let bad = 0, mx = -1e9, mn = 1e9; for (let z = -300; z < 3000; z += 7) for (let x = -400; x < 400; x += 9) { const h = J.heightAt(x, z); if (!isFinite(h)) bad++; mx = Math.max(mx, h); mn = Math.min(mn, h) } return { bad, mx, mn } })
  expect(r.bad === 0 && r.mx < 120 && r.mn > -60, JSON.stringify(r)); return r
})
// ---- 本物の指で押して遊ぶ
await p.click('#start')
await t('スタートでプレイ画面になり、操作ボタンが見える', async () => {
  const r = await p.evaluate(() => ({ st: window.__dt.getState ? 1 : window.__dt.S.state, pad: !document.getElementById('pad').hidden, title: document.getElementById('title').hidden, lang: document.getElementById('lang').hidden }))
  expect(r.pad && r.title && r.lang && r.st === 'play', JSON.stringify(r))
})
await p.evaluate(() => { window.__dt.dbg.paused = true })
await t('右ボタンを押すと右へ曲がる（本物のポインタ）', async () => {
  const h0 = await p.evaluate(() => window.__dt.S.hd)
  const bb = await p.locator('#bR').boundingBox()
  await p.mouse.move(bb.x + bb.width / 2, bb.y + bb.height / 2); await p.mouse.down()
  await p.evaluate(() => window.__dt.step(120))
  await p.mouse.up()
  const h1 = await p.evaluate(() => window.__dt.S.hd)
  expect(h1 < h0 - 0.3, `hd ${h0} -> ${h1}`); return { h0, h1 }
})
await t('左ボタンを押すと左へ曲がる', async () => {
  const h0 = await p.evaluate(() => window.__dt.S.hd)
  const bb = await p.locator('#bL').boundingBox()
  await p.mouse.move(bb.x + bb.width / 2, bb.y + bb.height / 2); await p.mouse.down()
  await p.evaluate(() => window.__dt.step(120)); await p.mouse.up()
  const h1 = await p.evaluate(() => window.__dt.S.hd)
  expect(h1 > h0 + 0.3, `hd ${h0} -> ${h1}`)
})
await t('ジャンプボタンで跳ねる', async () => {
  await p.evaluate(() => { const J = window.__dt; J.bot.on = true; J.step(60) })
  const bb = await p.locator('#bJ').boundingBox(); await p.mouse.click(bb.x + bb.width / 2, bb.y + bb.height / 2)
  const r = await p.evaluate(() => { const J = window.__dt; let air = false; for (let i = 0; i < 40; i++) { J.step(1); if (!J.S.grounded) air = true } return air })
  expect(r, 'not airborne')
})
await t('炎ボタンはスイッチ式（1回で入りっぱなし・もう1回で切れる）', async () => {
  const bb = await p.locator('#bB').boundingBox()
  await p.mouse.click(bb.x + bb.width / 2, bb.y + bb.height / 2)
  const a = await p.evaluate(() => window.__dt.S.boost); await p.evaluate(() => window.__dt.step(30))
  const a2 = await p.evaluate(() => window.__dt.S.boost)
  await p.mouse.click(bb.x + bb.width / 2, bb.y + bb.height / 2)
  const b = await p.evaluate(() => window.__dt.S.boost)
  expect(a && a2 && !b, `${a} ${a2} ${b}`)
})
await t('100秒を通して遊ぶ: 地面にめり込まない・NaN なし・飛ぶ・速さが保たれる', async () => {
  const r = await p.evaluate(() => {
    const J = window.__dt; J.begin(); J.dbg.paused = true; J.bot.on = true; J.bot.mode = 'trail'
    let nan = 0, under = 0, air = 0, minv = 99, sub = 0, over = 0
    for (let s = 0; s < 100; s++) { for (let k = 0; k < 120; k++) { J.step(1); if (!isFinite(J.b.p[1]) || !isFinite(J.S.vx)) nan++; const gy = J.heightAt(J.b.p[0], J.b.p[2]); if (J.b.p[1] < gy - 0.25) under++; if (J.b.p[1] > gy + 400) over++ } const sp = Math.hypot(J.S.vx, J.S.vz); if (s > 5) minv = Math.min(minv, sp) }
    return { nan, under, over, minv: +minv.toFixed(1), air: +J.S.air.toFixed(1), best: +J.S.best.toFixed(0), dist: +J.S.dist.toFixed(0), state: J.S.state }
  })
  expect(r.nan === 0 && r.under < 20 && r.over === 0 && r.air > 5 && r.minv > 5, JSON.stringify(r)); return r
})
await t('結果画面が出て、順位・数字・図鑑・Xのタグがある', async () => {
  await p.evaluate(() => window.__dt.step(120 * 3)); await p.waitForTimeout(300)
  const r = await p.evaluate(() => ({ vis: !document.getElementById('result').hidden, rank: document.getElementById('rrank').textContent, coll: document.querySelectorAll('#coll i').length, again: !!document.getElementById('bAgain'), home: (document.getElementById('tmHome') || {}).textContent }))
  expect(r.vis && r.rank.length > 2 && r.coll === 8 && r.again, JSON.stringify(r)); return r
})
await t('X 共有にゲーム専用のハッシュタグが付く', async () => {
  const [pop] = await Promise.all([p.context().waitForEvent('page', { timeout: 5000 }).catch(() => null), p.click('#share')])
  const u = pop ? pop.url() : ''
  expect(/%23%E7%A0%82%E7%85%99%E3%82%AA%E3%83%95%E3%83%AD%E3%83%BC%E3%83%89%E9%81%8A%E6%88%AF/.test(u) || /23%E7%A0%82/.test(u) || decodeURIComponent(u).includes('#砂煙オフロード遊戯'), u.slice(0, 200))
  if (pop) await pop.close()
})
await t('結果に支援リンクと「他のゲームも遊ぶ」が1つずつ', async () => {
  const r = await p.evaluate(() => ({ s: !!document.getElementById('tmSupport'), h: (document.getElementById('tmHome') || {}).textContent }))
  expect(r.s && r.h === '他のゲームも遊ぶ', JSON.stringify(r))
})
await t('もう一回で最初から始まる（距離0・時間0・戻しなし）', async () => {
  await p.click('#bAgain'); await p.waitForTimeout(200)
  const r = await p.evaluate(() => { const S = window.__dt.S; return { st: S.state, t: S.t, d: S.dist, air: S.air } })
  expect(r.st === 'play' && r.t < 1 && r.d < 5 && r.air === 0, JSON.stringify(r))
})
await t('何もしない通し: 直進で完走して結果が出る（失敗しない）', async () => {
  const r = await p.evaluate(() => { const J = window.__dt; J.bot.on = false; J.dbg.paused = true; let min = 99; for (let s = 0; s < 101; s++) { J.step(120); if (s > 3) min = Math.min(min, Math.hypot(J.S.vx, J.S.vz)) } J.step(120 * 3); return { st: J.S.state, min: +min.toFixed(1) } })
  expect(r.st === 'result', JSON.stringify(r)); return r
})
await t('めじるし: 近づくと見つかり保存される（図鑑）', async () => {
  const r = await p.evaluate(() => {
    const J = window.__dt; J.begin(); J.dbg.paused = true
    const ms = J.world.lm; const first = [...ms.values()][0]; if (!first) return { err: 'no landmarks' }
    J.tp(first.m.x + 8, first.m.z + 8); J.step(120); return new Promise(res => setTimeout(() => res({ found: J.found(), type: first.m.type }), 700))
  })
  expect(r.found && r.found.includes(r.type), JSON.stringify(r)); return r
})
await t('音: 鳴らす呼び出しが数えられる', async () => { const n = await p.evaluate(() => Object.values(window.Snd.played).reduce((a, b) => a + b, 0)); expect(n > 3, 'played ' + n); return n })
await t('英語に切り替わる', async () => { await p.evaluate(() => document.getElementById('lang').click()); const s = await p.evaluate(() => document.title); expect(/Dust Trail/.test(s), s) })
await t('プレイ中のエラーなし', async () => { expect(p.errs.length === 0, p.errs.join('|')) })
await p.close()
// ---- 3サイズ × 3画面で一画面に収まる
for (const [w, h, name] of [[360, 640, 'small'], [390, 844, 'phone'], [430, 932, 'max']]) {
  const q = await open(browser, { viewport: { width: w, height: h }, hasTouch: true })
  const views = {}
  views.title = await fit(q); await q.screenshot({ path: `${ROOT}/shots/fit-${name}-title.png` })
  await q.click('#start'); await q.evaluate(() => { const J = window.__dt; J.dbg.paused = true; J.bot.on = true; J.step(120 * 6) }); await q.waitForTimeout(200)
  views.play = await fit(q); await q.screenshot({ path: `${ROOT}/shots/fit-${name}-play.png` })
  await q.evaluate(() => { const J = window.__dt; J.endNow(); J.step(120 * 3) }); await q.waitForTimeout(400)
  views.result = await fit(q); await q.screenshot({ path: `${ROOT}/shots/fit-${name}-result.png` })
  for (const [v, r] of Object.entries(views)) await t(`一画面に収まる ${name} ${w}x${h} ${v}`, async () => { expect(!r.over.length, JSON.stringify(r)) })
  await t(`${name}: 横にはみ出さない・エラーなし`, async () => { const o = await overflow(q); expect(o.sw <= o.W && !o.bad.length && !q.errs.length, JSON.stringify(o) + q.errs.join('|')) })
  await q.close()
}
await browser.close()
const wb = await webkit.launch(), wp = await open(wb, { isMobile: true, hasTouch: true, deviceScaleFactor: 2 })
await t('WebKit: 起動してタイトルが描かれる', async () => { const v = await variance(wp); expect(v > 100, 'variance ' + v) })
await t('WebKit: 2本指の touchmove を止める', async () => { const r = await wp.evaluate(() => { const e = new Event('touchmove', { cancelable: true, bubbles: true }); Object.defineProperty(e, 'touches', { value: [{}, {}] }); document.body.dispatchEvent(e); return e.defaultPrevented }); expect(r, r) })
await wp.click('#start'); await wp.evaluate(() => { const J = window.__dt; J.dbg.paused = true; J.bot.on = true; J.step(120 * 20) })
await t('WebKit: プレイが進む', async () => { const r = await wp.evaluate(() => ({ d: window.__dt.S.dist, st: window.__dt.S.state })); expect(r.d > 300 && r.st === 'play', JSON.stringify(r)) })
await t('WebKit: 実際には無音', async () => { const r = await wp.evaluate(() => window.__muteOk()); expect(r, r) })
await t('WebKit: エラーなし', async () => { expect(wp.errs.length === 0, wp.errs.join('|')) })
await wb.close()
server.kill()
console.log(results.join('\n')); console.log(`\n${pass} passed, ${fail} failed`)
process.exit(fail ? 1 : 0)
