// ダストトレイル: 砂ぼこりの山道を日没まで走り回って飛ぶ。失敗も出し直しも無い
import * as THREE from 'three'
import { heightAt, trailX, landmarksNear } from './terrain.js'
import { World } from './world.js'
import { Dust } from './fx.js'
import { BikeView } from './bikeview.js'
import { basis, wheelCenter } from './bikephys.js'

// 拡大止め
{
  const opt = { passive: false }
  ;['gesturestart', 'gesturechange', 'gestureend'].forEach(n => document.addEventListener(n, e => e.preventDefault(), opt))
  document.addEventListener('touchmove', e => { if (e.touches && e.touches.length > 1) e.preventDefault() }, opt)
  let last = 0
  document.addEventListener('touchend', e => { const n = Date.now(); if (n - last < 300 && !(e.target.closest && e.target.closest('button,a'))) e.preventDefault(); last = n }, opt)
  document.addEventListener('dblclick', e => e.preventDefault(), opt)
  window.addEventListener('wheel', e => { if (e.ctrlKey) e.preventDefault() }, opt)
  window.addEventListener('contextmenu', e => e.preventDefault())
  window.addEventListener('keydown', e => { if ((e.ctrlKey || e.metaKey) && ['+', '-', '=', '0', ';'].indexOf(e.key) >= 0) e.preventDefault() })
}
window.__dtUp = true
const $ = s => document.querySelector(s)
const clamp = (v, a, b) => Math.max(a, Math.min(b, v))
const Q = new URLSearchParams(location.search)

// ---------------- 文言
const ICON = [
  '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M3 21V11a9 9 0 0 1 18 0v10M8 21v-7a4 4 0 0 1 8 0v7"/></svg>',
  '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 12v9M8 21h8M12 12V3M12 12h8M12 12H4M12 12l5-5M12 12l-5 5"/></svg>',
  '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 21V5a2 2 0 0 1 4 0M12 5a2 2 0 0 0-4 0M6 14v-4M6 14h6M18 16v-5M18 16h-6M21 21H3"/></svg>',
  '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M2 17V9h10v8M12 11h5l4 4v2M2 17h19"/><circle cx="7" cy="18" r="2" fill="currentColor"/><circle cx="17" cy="18" r="2" fill="currentColor"/></svg>',
  '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M5 21 7 16h10l2 5zM8 16l1-5h6l1 5M10 11l1-5h2l1 5M9 6h6"/></svg>',
  '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M6 4h12v7H6zM4 4l8-3 8 3M8 11l-2 10M16 11l2 10M6 16h12"/></svg>',
  '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 3c1 4 5 6 5 11a5 5 0 0 1-10 0c0-2 1-3 2-4 0 2 1 3 2 3 0-4-1-6 1-10zM3 21l18-3M3 18l18 3"/></svg>',
  '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 21c0-9 3-14 8-14M20 21c0-9-3-14-8-14M7 21c0-6 2-10 5-10M17 21c0-6-2-10-5-10M12 7V21M2 21h20"/></svg>',
]
const L = {
  ja: {
    sub: '砂まみれの山道を日没まで', name: 'ダスト<br>トレイル', lead: '走り回って、飛ぶだけ。転んでもやり直しなし', start: '走り出す', howT: '遊び方', ok: 'わかった',
    h1: '左右で曲がる。アクセルは勝手に入っている', h2: 'タップで跳ねる。ジャンプ台の手前で押すと高く飛ぶ', h3: '炎のボタンでダッシュ。もう一度押すと止まる', h4: '山の中の変わった場所に近づくと、見つけた印がつく',
    credit: '3D: Quaternius・Poly Haven（CC0）。音: CC0 ほか、ダッシュの音は Work With Sounds / La Fonderie（CC BY 4.0）。', rt: '日が暮れた', sd: '走った距離', sj: '最長ジャンプ', sa: '空にいた時間', retry: 'もう一回', loading: '砂の山道へ',
    ranks: ['砂ひとつぶ', '靴の中に砂', '髪まで砂まみれ', '全身砂まみれ', '砂ぼこりの化身'],
    places: ['岩のアーチ', '風車', '巨大サボテン', '廃トラック', '岩の塔', '給水塔', '野営の火', '巨大な骨'],
    newp: n => '見つけた: ' + n, share: (j, a, d, r) => `砂まみれの山道を日没まで走って、最長${j}mのジャンプ。空に${a}秒・${d}km走った（${r}）`, kmU: 'km', secU: '秒',
  },
  en: {
    sub: 'A dusty trail until sundown', name: 'DUST<br>TRAIL', lead: 'Just ride around and fly. No crashes, no restarts.', start: 'RIDE', howT: 'How to play', ok: 'OK',
    h1: 'Left / right to steer. The throttle is already on.', h2: 'Tap to hop. Tap just before a ramp to fly higher.', h3: 'Flame button: boost. Tap again to stop.', h4: 'Ride close to odd places in the hills to mark them found.',
    credit: '3D: Quaternius, Poly Haven (CC0). Sounds: CC0 and others; boost sound by Work With Sounds / La Fonderie (CC BY 4.0).', rt: 'SUNDOWN', sd: 'Distance', sj: 'Longest jump', sa: 'Time airborne', retry: 'AGAIN', loading: 'To the dusty trail',
    ranks: ['One grain of sand', 'Sand in the shoes', 'Sand in the hair', 'Covered in sand', 'Spirit of the dust'],
    places: ['Rock arch', 'Windmill', 'Giant cactus', 'Old truck', 'Rock tower', 'Water tower', 'Campfire', 'Giant ribs'],
    newp: n => 'Found: ' + n, share: (j, a, d, r) => `I rode a dusty trail until sundown: longest jump ${j} m, ${a} s in the air, ${d} km (${r})`, kmU: 'km', secU: 's',
  },
}
const TAG = '#砂煙オフロード遊戯'
let lang = (navigator.language || 'ja').startsWith('ja') ? 'ja' : 'en'
try { const s = localStorage.getItem('dt_lang'); if (s) lang = s } catch (e) {}
if (Q.get('lang')) lang = Q.get('lang')
function applyLang() {
  document.documentElement.lang = lang
  for (const el of document.querySelectorAll('[data-t]')) { const v = L[lang][el.dataset.t]; if (v != null) el.innerHTML = v }
  $('#lang').textContent = lang === 'ja' ? 'EN' : 'JA'
  document.title = lang === 'ja' ? 'ダストトレイル｜砂まみれの山道を飛ばすオフロードバイクのゲーム' : 'Dust Trail | Dusty off-road bike game'
}

// ---------------- 保存（見つけた場所）
let found = new Set()
try { found = new Set(JSON.parse(localStorage.getItem('dt_found') || '[]')) } catch (e) {}
const saveFound = () => { try { localStorage.setItem('dt_found', JSON.stringify([...found])) } catch (e) {} }
if (Q.get('found') != null) found = new Set(Q.get('found').split(',').filter(Boolean).map(Number))

// ---------------- 描画の用意
const MOBILE = /iPhone|iPad|Android|Mobile/i.test(navigator.userAgent) || (navigator.maxTouchPoints > 1 && innerWidth < 900)
const cv = $('#cv')
const renderer = new THREE.WebGLRenderer({ canvas: cv, antialias: !MOBILE, powerPreference: 'high-performance' })
let PR = Math.min(devicePixelRatio || 1, MOBILE ? 1.6 : 2)
renderer.setPixelRatio(PR)
renderer.outputColorSpace = THREE.SRGBColorSpace
renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.05
renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFShadowMap
const scene = new THREE.Scene()
const camera = new THREE.PerspectiveCamera(64, 1, 0.3, 1400)
let W = 0, H = 0
function fit() {
  const w = cv.clientWidth, h = cv.clientHeight
  if (w === W && h === H) return
  W = w; H = h; renderer.setSize(w, h, false); camera.aspect = w / h; camera.updateProjectionMatrix()
  const f = $('#fx'); f.width = Math.round(w * 0.5); f.height = Math.round(h * 0.5)
}
addEventListener('resize', fit); if (window.visualViewport) visualViewport.addEventListener('resize', fit)

const world = new World(scene, { radius: 2, shadow: true, shadowSize: MOBILE ? 1024 : 2048 })
const dust = new Dust(scene, MOBILE ? 420 : 640)
const bv = new BikeView(scene, {})

// ---------------- バイクの状態
const G = 7.6
const b = { p: [0, 0, 0], th: 0, psi: 0, lean: 0.1, s: [0.1, 0.1], sv: [0, 0], delta: 0, speed: 0, psiRate: 0, g: [true, true], wheelRot: [0, 0], nitro: 1, nitroOn: false, crashed: null, hang: false, noFront: false }
const S = {
  hd: 0, vx: 0, vz: 0, vy: 0, grounded: true, steer: 0, jumpReq: 0, boost: false, t: 0, state: 'load',
  dist: 0, best: 0, air: 0, airNow: 0, airT: 0, airStartX: 0, airStartZ: 0, lastSpd: 0, hitCd: 0, newFound: [], lastLand: -9999, hops: 0, popT: 0, endT: 0, sag: 0, landInfo: null, target: null,
}
const RUN = Q.get('run') ? +Q.get('run') : 100
const SPAWN = { x: trailX(8), z: 8 }

function groundY(x, z, hd) {
  const fx = Math.sin(hd), fz = Math.cos(hd)
  const hR = heightAt(x - fx * 0.70, z - fz * 0.70), hF = heightAt(x + fx * 0.72, z + fz * 0.72)
  const th = Math.atan2(hF - hR, 1.42)
  return { y: (hR + hF) / 2 + 0.36 + 0.5 * Math.cos(th) - 0.10, th }
}
function resetRun() {
  S.hd = Math.atan2(trailX(30) - trailX(8), 22)
  S.vx = Math.sin(S.hd) * 4; S.vz = Math.cos(S.hd) * 4; S.vy = 0; S.grounded = true; S.steer = 0; S.jumpReq = 0; S.boost = false; S.t = 0
  S.dist = 0; S.best = 0; S.air = 0; S.airNow = 0; S.airT = 0; S.newFound = []; S.hitCd = 0; S.endT = 0; S.landInfo = null; S.lastLand = -9999
  b.nitro = 1; b.nitroOn = false
  const gy = groundY(SPAWN.x, SPAWN.z, S.hd)
  b.p = [SPAWN.x, gy.y, SPAWN.z]; b.th = gy.th; b.psi = S.hd - Math.PI / 2
  S.state = 'play'
}

// ---------------- 入力
const key = { l: false, r: false }
const touch = { l: false, r: false }
function holdBtn(el, k) {
  const down = e => { e.preventDefault(); touch[k] = true; try { el.setPointerCapture(e.pointerId) } catch (er) {} }
  const up = () => { touch[k] = false }
  el.addEventListener('pointerdown', down); el.addEventListener('pointerup', up); el.addEventListener('pointercancel', up); el.addEventListener('lostpointercapture', up)
}
holdBtn($('#bL'), 'l'); holdBtn($('#bR'), 'r')
const tapBtn = (el, fn) => el.addEventListener('pointerdown', e => { e.preventDefault(); fn() })
function doJump() { if (S.state === 'play') S.jumpReq = 0.14 }
function doBoost() { if (S.state !== 'play') return; if (!S.boost && b.nitro < 0.05) return; S.boost = !S.boost; if (S.boost) Snd.play('whoosh', { vol: 0.5 }) }
tapBtn($('#bJ'), doJump); tapBtn($('#bB'), doBoost)
addEventListener('keydown', e => {
  if (e.repeat) return
  const k = e.key.toLowerCase()
  if (k === 'a' || k === 'arrowleft') key.l = true
  else if (k === 'd' || k === 'arrowright') key.r = true
  else if (k === ' ' || k === 'arrowup' || k === 'w') { doJump(); e.preventDefault() }
  else if (k === 'shift' || k === 'b') doBoost()
})
addEventListener('keyup', e => { const k = e.key.toLowerCase(); if (k === 'a' || k === 'arrowleft') key.l = false; else if (k === 'd' || k === 'arrowright') key.r = false })
const bot = { on: false, mode: 'trail', tx: 0, tz: 0, jumpGap: 3, nextJump: 0 }

// ---------------- 音
const Snd = window.Snd
Snd.def({
  land: ['snd/land1.mp3', 'snd/land2.mp3', 'snd/land3.mp3'], gravel: ['snd/gravel1.mp3', 'snd/gravel2.mp3', 'snd/gravel3.mp3'], grunt: 'snd/grunt1.mp3',
  swish: 'snd/swish.mp3', whoosh: 'snd/whoosh.mp3', spring: 'snd/spring.mp3', thud: 'snd/pebbles.mp3', find: 'snd/save.mp3',
})
function startLoops() {
  if (!Snd.ctx || Snd.loops.engine) return
  Snd.loop('engine', 'snd/engine.wav', 0.0001, 0.2); Snd.loop('engineHi', 'snd/engine_hi.wav', 0.0001, 0.2)
  Snd.loop('wind', 'snd/wind.mp3', 0.0001, 0.6); Snd.loop('nitro', 'snd/nitro.mp3', 0.0001, 0.2)
}
function soundUpdate(spd, air) {
  const L2 = Snd.loops, c = Snd.ctx; if (!c) return
  const on = S.state === 'play' || S.state === 'end'
  const r = clamp(spd / 40, 0, 1)
  if (L2.engine && L2.engine.node) {
    const wob = (air ? 0.25 : 0) + Math.sin(performance.now() / 90) * 0.01
    L2.engine.node.playbackRate.setTargetAtTime(0.6 + r * 0.8 + wob, c.currentTime, 0.03)
    L2.engine.g.gain.setTargetAtTime(on ? 0.1 + (1 - r) * 0.12 : 0.0001, c.currentTime, 0.05)
    if (L2.engineHi && L2.engineHi.node) { L2.engineHi.node.playbackRate.setTargetAtTime(0.62 + r * 0.6 + wob, c.currentTime, 0.03); L2.engineHi.g.gain.setTargetAtTime(on ? Math.max(0.0001, (r - 0.25) * 0.22) : 0.0001, c.currentTime, 0.05) }
  }
  if (L2.wind && L2.wind.node) L2.wind.g.gain.setTargetAtTime(on ? clamp((spd - 8) / 30, 0, 1) * 0.5 + (air ? 0.12 : 0) : 0.0001, c.currentTime, 0.1)
  if (L2.nitro && L2.nitro.node) L2.nitro.g.gain.setTargetAtTime(S.boost && S.state === 'play' ? 0.16 : 0.0001, c.currentTime, 0.06)
}

// ---------------- ほこり
function dustColor(out) { const t = world.t; out[0] = (0.88 - t * 0.12) * (1 - t * 0.1); out[1] = 0.70 - t * 0.2; out[2] = 0.50 - t * 0.2; return out }
const _c = [0, 0, 0]
let dAcc = 0
function emitTrail(dt, spd) {
  const fx = Math.sin(S.hd), fz = Math.cos(S.hd)
  dAcc += (spd / 28) * (S.grounded ? 80 : 0) * (S.boost ? 1.4 : 1) * dt
  const n = Math.floor(dAcc); dAcc -= n
  for (let i = 0; i < n; i++) {
    const rx = b.p[0] - fx * 0.72, rz = b.p[2] - fz * 0.72, j = () => Math.random() - 0.5
    dustColor(_c)
    const sd = Math.random() < 0.5 ? -1 : 1, rgx = -fz, rgz = fx, lat = sd * (1.5 + Math.random() * 4.5)
    dust.spawn(rx + rgx * sd * 0.4, heightAt(rx, rz) + 0.25, rz + rgz * sd * 0.4, -fx * spd * 0.22 + rgx * lat + S.vx * 0.15, 1.4 + Math.random() * 3.2, -fz * spd * 0.22 + rgz * lat + S.vz * 0.15, 0.9, 3.4 + Math.random() * 2.6, 1.8 + Math.random() * 1.2, 0.5, _c, 1.5, 0.9)
  }
}
function burst(x, z, power) {
  const n = Math.round(clamp(power * 2.2, 8, 46))
  for (let i = 0; i < n; i++) {
    const a = Math.random() * 6.283, v = (3 + Math.random() * 7) * clamp(power / 10, 0.5, 1.6)
    dustColor(_c)
    dust.spawn(x + Math.cos(a) * 0.6, heightAt(x, z) + 0.3, z + Math.sin(a) * 0.6, Math.cos(a) * v + S.vx * 0.3, 1 + Math.random() * 3, Math.sin(a) * v + S.vz * 0.3, 1.2, 4.5 + Math.random() * 3, 1.6 + Math.random() * 1.0, 0.55, _c, 2.2, 0.6)
  }
}

// ---------------- 物理（固定刻み 120Hz）
const hitsTmp = []
function physics(dt) {
  const want = bot.on ? botSteer() : ((touch.l || key.l) ? 1 : 0) - ((touch.r || key.r) ? 1 : 0)
  S.steer += (want - S.steer) * Math.min(1, 7 * dt)
  const spd = Math.hypot(S.vx, S.vz), x = b.p[0], z = b.p[2]
  const om = 3.1 / (1 + spd / 20) * (S.grounded ? 1 : 0.45)
  S.hd += S.steer * om * dt
  b.psiRate = S.steer * om
  const hf = Math.sin(S.hd), hz = Math.cos(S.hd)
  let vF = S.vx * hf + S.vz * hz, vL = S.vx * hz - S.vz * hf
  if (S.state === 'end') S.boost = false
  if (b.nitro <= 0) S.boost = false
  b.nitroOn = S.boost
  if (S.grounded) {
    const target = S.state === 'end' ? 0 : (S.boost ? 41 : 26)
    vF += clamp((target - vF) * (S.state === 'end' ? 0.5 : 1.3), -12, 15) * dt
    vL *= Math.exp(-(4.0 + (S.boost ? 1 : 0)) * dt)
    S.vx = vF * hf + vL * hz; S.vz = vF * hz - vL * hf
    const e = 0.8, gx = (heightAt(x + e, z) - heightAt(x - e, z)) / (2 * e), gz = (heightAt(x, z + e) - heightAt(x, z - e)) / (2 * e), k = G / (1 + gx * gx + gz * gz)
    S.vx -= gx * k * dt; S.vz -= gz * k * dt
    const d = Math.exp(-0.0016 * spd * dt); S.vx *= d; S.vz *= d
  } else {
    vL *= Math.exp(-0.5 * dt)
    S.vx = vF * hf + vL * hz; S.vz = vF * hz - vL * hf
  }
  if (S.boost) b.nitro = Math.max(0, b.nitro - 0.17 * dt); else b.nitro = Math.min(1, b.nitro + 0.06 * dt)
  let px = x + S.vx * dt, pz = z + S.vz * dt
  // やわらかい当たり（岩・サボテン・めじるしの柱）。止まらず、はじかれるだけ
  S.hitCd -= dt
  if (b.p[1] - groundY(x, z, S.hd).y < 1.6) {
    world.hitsNear(px, pz, hitsTmp)
    for (const h of hitsTmp) {
      const dx = px - h.x, dz = pz - h.z, rr = h.r + 0.55
      if (dx * dx + dz * dz < rr * rr) {
        const d = Math.hypot(dx, dz) || 0.01, nx = dx / d, nz = dz / d
        px = h.x + nx * rr; pz = h.z + nz * rr
        const vn = S.vx * nx + S.vz * nz
        if (vn < 0) {
          S.vx -= 1.25 * vn * nx; S.vz -= 1.25 * vn * nz; S.vx *= 0.93; S.vz *= 0.93
          if (S.hitCd <= 0 && vn < -5) { S.hitCd = 0.4; Snd.play('thud', { vol: clamp(-vn / 30, 0.2, 0.8) }); burst(px, pz, 8) }
        }
      }
    }
  }
  // 縦
  const g2 = groundY(px, pz, S.hd), gc = g2.y
  let y = b.p[1]
  if (S.grounded) {
    const vyG = (gc - y) / dt, vyB = S.vy - G * dt
    if (S.jumpReq > 0 && S.popT <= 0) {
      S.grounded = false; S.vy = Math.max(S.vy, 0) + 6.2; y += S.vy * dt; S.vy -= G * dt; S.popT = 0.3; S.jumpReq = 0
      Snd.play('spring', { vol: 0.3 }); S.airStartX = px; S.airStartZ = pz; S.airT = 0; S.hops++
    } else if (vyG < vyB - 1.0) {
      S.grounded = false; S.vy = Math.min(S.vy, 14); y += S.vy * dt - 0.5 * G * dt * dt; S.vy = S.vy - G * dt; S.airStartX = px; S.airStartZ = pz; S.airT = 0
      if (S.lastSpd > 12) Snd.play('swish', { vol: 0.25 })
    } else { y = gc; S.vy = vyG }
  } else {
    const ny = y + S.vy * dt - 0.5 * G * dt * dt
    if (ny <= gc) {
      const ahead = groundY(px + S.vx * dt, pz + S.vz * dt, S.hd).y
      const rise = (ahead - gc) / dt, impact = Math.max(0, -(S.vy - rise))
      y = gc; S.vy = rise; S.grounded = true
      const dd = Math.hypot(px - S.airStartX, pz - S.airStartZ)
      if (S.airT > 0.5) {
        S.air += S.airT; if (dd > S.best) S.best = dd
        S.lastLand = performance.now(); S.landInfo = { d: dd, t: S.airT, impact }
        const k = Math.max(0.88, 1 - impact * 0.004); S.vx *= k; S.vz *= k
        burst(px, pz, impact * 1.4)
        Snd.play('land', { vol: clamp(impact / 16, 0.25, 0.9) }); Snd.play('gravel', { vol: clamp(impact / 20, 0.15, 0.7), delay: 0.02 })
        if (impact > 12) Snd.play('grunt', { vol: 0.3, delay: 0.03 })
        S.sag = clamp(impact * 0.025, 0, 0.28)
      } else if (S.airT > 0.12) Snd.play('gravel', { vol: 0.15 })
      S.airNow = 0
    } else { y = ny; S.vy -= G * dt }
  }
  if (!S.grounded) { S.airT += dt; S.airNow = Math.hypot(px - S.airStartX, pz - S.airStartZ) }
  S.popT -= dt; S.jumpReq -= dt
  b.p[0] = px; b.p[1] = y; b.p[2] = pz
  const hv = Math.hypot(S.vx, S.vz)
  if (S.grounded) b.th += (g2.th - b.th) * Math.min(1, 16 * dt)
  else {
    let ta = clamp(Math.atan2(S.vy, Math.max(4, hv)), -0.75, 0.65)
    const k = clamp(1 - (y - gc) / 3.2, 0, 1) * (S.vy < 0 ? 1 : 0.3)
    ta = ta + (g2.th - ta) * k
    b.th += (ta - b.th) * Math.min(1, (3 + k * 10) * dt)
  }
  b.psi = S.hd - Math.PI / 2
  b.speed = hv; b.delta = S.steer * 0.45
  S.dist += hv * dt; S.lastSpd = hv
}
function botSteer() {
  const x = b.p[0], z = b.p[2]
  let tx = trailX(z + 40), tz = z + 40
  if (bot.mode === 'free') { tx = bot.tx; tz = bot.tz }
  let d = Math.atan2(tx - x, tz - z) - S.hd; while (d > Math.PI) d -= 6.283; while (d < -Math.PI) d += 6.283
  return clamp(d * 2.2, -1, 1)
}

// ---------------- 見た目の同期
function syncBike(dt) {
  const B = basis(b)
  for (let i = 0; i < 2; i++) {
    let s = 0
    if (S.grounded) {
      const fx = Math.sin(S.hd), fz = Math.cos(S.hd), o = i ? 0.72 : -0.70
      const hg = heightAt(b.p[0] + fx * o, b.p[2] + fz * o)
      const c0 = wheelCenter(b, B, i, 0)[1], c1 = wheelCenter(b, B, i, 1)[1]
      s = clamp((hg + 0.36 - c0) / Math.max(0.2, c1 - c0), 0, 0.28)
    }
    b.s[i] += (s - b.s[i]) * (S.grounded ? 0.55 : 0.12)
    if (S.sag) b.s[i] = Math.min(0.28, b.s[i] + S.sag * 0.5)
  }
  S.sag *= 0.8
  b.g = [S.grounded, S.grounded]
  b.lean += ((S.grounded ? 0.12 + (S.boost ? 0.25 : 0) : (S.vy > 0 ? 0.25 : -0.15)) - b.lean) * 0.15
  b.wheelRot[0] += b.speed / 0.36 * dt; b.wheelRot[1] += b.speed / 0.36 * dt
  bv.sync(b)
}

// ---------------- カメラ
const cam = { yaw: 0, dist: 7, h: 2.9, look: new THREE.Vector3(), init: false, tx: 0 }
const _v = new THREE.Vector3(), _v2 = new THREE.Vector3()
function updateCamera(dt, title) {
  const p = b.p, hv = Math.hypot(S.vx, S.vz)
  if (title) {
    cam.tx += dt * 0.12
    const a = S.hd + 0.62 + Math.sin(cam.tx) * 0.12
    _v.set(p[0] + Math.sin(a) * 6.2, p[1] + 0.9, p[2] + Math.cos(a) * 6.2)
    _v.y = Math.max(_v.y, heightAt(_v.x, _v.z) + 0.7)
    if (cam.init) camera.position.lerp(_v, Math.min(1, 3 * dt)); else camera.position.copy(_v)
    camera.lookAt(p[0], p[1] + 0.85, p[2])
    camera.fov += (50 - camera.fov) * Math.min(1, 3 * dt); camera.updateProjectionMatrix(); cam.init = true; cam.yaw = S.hd
    return
  }
  let dy = S.hd - cam.yaw; while (dy > Math.PI) dy -= 6.283; while (dy < -Math.PI) dy += 6.283
  cam.yaw += dy * Math.min(1, 3.6 * dt)
  const air = !S.grounded ? clamp(S.airT / 0.6, 0, 1) : 0
  const tdist = 6.6 + hv * 0.06 + air * 2.2 + (S.boost ? 1.4 : 0)
  const th = 2.7 + air * 1.3 + (S.boost ? 0.3 : 0)
  cam.dist += (tdist - cam.dist) * Math.min(1, 2.2 * dt); cam.h += (th - cam.h) * Math.min(1, 2.2 * dt)
  const cx = p[0] - Math.sin(cam.yaw) * cam.dist, cz = p[2] - Math.cos(cam.yaw) * cam.dist
  _v.set(cx, Math.max(p[1] + cam.h - clamp(S.vy, -12, 8) * 0.12, heightAt(cx, cz) + 1.3), cz)
  if (cam.init) camera.position.lerp(_v, Math.min(1, 9 * dt)); else camera.position.copy(_v)
  _v2.set(p[0] + Math.sin(cam.yaw) * 5, p[1] + 1.0 + clamp(S.vy, -10, 10) * 0.08, p[2] + Math.cos(cam.yaw) * 5)
  if (cam.init) cam.look.lerp(_v2, Math.min(1, 10 * dt)); else cam.look.copy(_v2)
  camera.lookAt(cam.look)
  const tf = 62 + clamp((hv - 18) * 0.55, 0, 14) + (S.boost ? 7 : 0) + air * 3
  camera.fov += (tf - camera.fov) * Math.min(1, 2.5 * dt); camera.updateProjectionMatrix()
  cam.init = true
}

// ---------------- 速さの線とめじるしの矢印（2D）
const fxc = $('#fx'), fctx = fxc.getContext('2d')
const lines = Array.from({ length: 34 }, () => ({ a: Math.random() * 6.283, r: Math.random(), l: Math.random() }))
function drawFx(dt) {
  const w = fxc.width, h = fxc.height; fctx.clearRect(0, 0, w, h)
  if (S.state !== 'play' && S.state !== 'end') return
  const hv = Math.hypot(S.vx, S.vz), k = clamp((hv - 22) / 18, 0, 1) * (0.6 + (S.grounded ? 0 : 0.4))
  if (k > 0.02) {
    const cx = w / 2, cy = h * 0.45, mr = Math.hypot(w, h) / 2
    fctx.lineCap = 'round'
    for (const l of lines) {
      l.r += dt * (1.4 + k * 2.4); if (l.r > 1) { l.r = 0.55 + Math.random() * 0.1; l.a = Math.random() * 6.283; l.l = 0.4 + Math.random() }
      const r0 = (0.5 + l.r * 0.5) * mr * 0.9, r1 = r0 + mr * 0.08 * (0.4 + l.l) * (1 + k)
      fctx.strokeStyle = `rgba(255,244,216,${(0.10 + 0.4 * k) * l.r})`; fctx.lineWidth = 1 + k * 1.6 * l.r
      fctx.beginPath(); fctx.moveTo(cx + Math.cos(l.a) * r0, cy + Math.sin(l.a) * r0); fctx.lineTo(cx + Math.cos(l.a) * r1, cy + Math.sin(l.a) * r1); fctx.stroke()
    }
  }
  if (S.target && S.state === 'play') {
    const t = S.target, v = _v.set(t.x, t.hb + 14, t.z).project(camera)
    let sx = v.x, sy = v.y
    const behind = v.z > 1
    if (behind) { sx = -sx; sy = -sy }
    const on = !behind && Math.abs(sx) < 0.92 && sy > -0.8 && sy < 0.85
    const mx = clamp(sx, -0.86, 0.86), my = clamp(sy, -0.72, 0.8)
    fctx.save(); fctx.translate((mx * 0.5 + 0.5) * w, (-my * 0.5 + 0.5) * h)
    const s = Math.min(w, h) * 0.035
    fctx.fillStyle = '#ffd479'; fctx.strokeStyle = '#2a1710'; fctx.lineWidth = 2.2
    if (on) { fctx.beginPath(); fctx.moveTo(-s, -s * 0.8); fctx.lineTo(s, -s * 0.8); fctx.lineTo(0, s * 0.9); fctx.closePath(); fctx.fill(); fctx.stroke() }
    else { fctx.rotate(Math.atan2(-sy * h, sx * w)); fctx.beginPath(); fctx.moveTo(s * 1.1, 0); fctx.lineTo(-s * 0.7, -s * 0.9); fctx.lineTo(-s * 0.2, 0); fctx.lineTo(-s * 0.7, s * 0.9); fctx.closePath(); fctx.fill(); fctx.stroke() }
    fctx.restore()
  }
}

// ---------------- 場面
const slotsEl = $('#slots')
slotsEl.innerHTML = ICON.map((s, i) => `<i data-i="${i}">${s}</i>`).join('')
function refreshSlots() { slotsEl.querySelectorAll('i').forEach(e => e.classList.toggle('on', found.has(+e.dataset.i))) }
function show(id) { for (const el of document.querySelectorAll('.screen')) el.hidden = el.id !== id }
function setPlay(on) { $('#hud').hidden = !on; $('#pad').hidden = !on; $('#lang').hidden = on }

function toTitle() {
  S.state = 'title'; show('title'); setPlay(false)
  world.setTime(0.3)
  S.hd = Math.atan2(trailX(30) - trailX(8), 22); S.vx = S.vz = 0; S.vy = 0; S.grounded = true
  const gy = groundY(SPAWN.x, SPAWN.z, S.hd); b.p = [SPAWN.x, gy.y, SPAWN.z]; b.th = gy.th; b.psi = S.hd - Math.PI / 2; b.speed = 0; b.psiRate = 0
  cam.init = false
}
function begin() {
  Snd.init(); startLoops()
  world.R = MOBILE ? 4 : 5
  resetRun(); show(''); setPlay(true); world.setTime(0); cam.init = false; cam.yaw = S.hd
  $('#air').classList.remove('on'); refreshSlots(); S.target = null
}
function rankOf(dist, air, best, nf) {
  const sc = dist / 1000 * 8 + air * 1.2 + best / 12 + nf * 4
  return { sc, i: sc < 22 ? 0 : sc < 40 ? 1 : sc < 58 ? 2 : sc < 78 ? 3 : 4 }
}
function endRun() { S.state = 'end'; S.endT = 0 }
function showResult() {
  S.state = 'result'; setPlay(false); show('result')
  const nf = S.newFound.length
  $('#sDist').innerHTML = (S.dist / 1000).toFixed(1) + '<small>' + L[lang].kmU + '</small>'
  $('#sJump').innerHTML = Math.round(S.best) + '<small>m</small>'
  $('#sAir').innerHTML = S.air.toFixed(1) + '<small>' + L[lang].secU + '</small>'
  const rk = rankOf(S.dist, S.air, S.best, found.size)
  $('#rrank').textContent = L[lang].ranks[rk.i]
  $('#coll').innerHTML = ICON.map((s, i) => `<i class="${S.newFound.includes(i) ? 'new' : found.has(i) ? 'on' : ''}">${s}</i>`).join('')
  $('#cnote').textContent = nf ? L[lang].newp(S.newFound.map(i => L[lang].places[i]).join(' / ')) : (found.size + ' / 8')
  S.result = { dist: S.dist, best: S.best, air: S.air, rank: rk.i, found: found.size, sc: rk.sc }
}
$('#start').addEventListener('click', begin)
$('#bAgain').addEventListener('click', begin)
$('#howBtn').addEventListener('click', () => { $('#how').hidden = false })
$('#howClose').addEventListener('click', () => { $('#how').hidden = true })
$('#lang').addEventListener('click', () => { lang = lang === 'ja' ? 'en' : 'ja'; try { localStorage.setItem('dt_lang', lang) } catch (e) {} applyLang() })
$('#mute').addEventListener('click', () => { Snd.init(); Snd.setMute(!Snd.muted); $('#mutewave').style.display = Snd.muted ? 'none' : '' })
$('#share').addEventListener('click', () => {
  const r = S.result || { best: 0, air: 0, dist: 0, rank: 0 }
  const t = L[lang].share(Math.round(r.best), r.air.toFixed(0), (r.dist / 1000).toFixed(1), L[lang].ranks[r.rank]) + '\n' + TAG
  window.open('https://x.com/intent/post?text=' + encodeURIComponent(t) + '&url=' + encodeURIComponent('https://tom3games.com/play/dust-trail/'), '_blank', 'noopener')
})

// ---------------- 主ループ
let accT = 0, last = performance.now(), frames = 0, fpsT = 0, fpsAvg = 60, lmT = 0, chunkT = 0, slowT = 0, idleA = 0, idleB = 0
const DT = 1 / 120
const dbg = { paused: false }
function stepSim(dt) {
  if (S.state === 'play' || S.state === 'end') {
    physics(dt)
    if (S.state === 'play') { S.t += dt; if (S.t >= RUN) endRun() }
    else { S.endT += dt; if (S.endT > 1.8) showResult() }
  }
}
function frame(now) {
  requestAnimationFrame(frame)
  const rdt = Math.min(0.1, (now - last) / 1000); last = now
  fit()
  if (!dbg.paused) { accT += rdt; let n = 0; while (accT >= DT && n < 12) { accT -= DT; stepSim(DT); n++ } if (n >= 12) accT = 0 }
  const dt = rdt
  if (S.state === 'play') world.setTime(clamp(S.t / RUN, 0, 1))
  else if (S.state === 'end' || S.state === 'result') world.setTime(1)
  const spd = Math.hypot(S.vx, S.vz)
  if (S.state === 'play' || S.state === 'end') emitTrail(dt, spd)
  else if (S.state === 'title') {
    const fx = Math.sin(S.hd), fz = Math.cos(S.hd)
    idleA += dt * 6
    while (idleA > 1) { idleA--; dustColor(_c); dust.spawn(b.p[0] - fx * 0.9, heightAt(b.p[0], b.p[2]) + 0.3, b.p[2] - fz * 0.9, (Math.random() - 0.5) * 1.5, 0.8, (Math.random() - 0.5) * 1.5, 0.5, 2.0, 2.2, 0.28, _c, 1.2, 0.3) }
    idleB += dt * 4
    while (idleB > 1) { idleB--; dustColor(_c); const a = Math.random() * 6.283, r = 6 + Math.random() * 14, x = b.p[0] + Math.cos(a) * r, z = b.p[2] + Math.sin(a) * r; dust.spawn(x, heightAt(x, z) + 0.3, z, -3, 0.2, 0.5, 1.2, 4.5, 3.2, 0.12, _c, 0.2, 0.1) }
  }
  dust.update(dt, scene.fog)
  syncBike(dt)
  if (bv.lampM) bv.setLamp(world.t > 0.55 ? clamp((world.t - 0.55) * 2.2, 0, 1) * 0.55 : 0)
  updateCamera(dt, S.state === 'title')
  world.follow(camera.position)
  chunkT -= dt
  if (chunkT <= 0) { chunkT = 0.2; world.ensureAround(b.p[0], b.p[2]) }
  const t0 = performance.now(); let steps = 0
  while (world.pending() && steps < 3 && performance.now() - t0 < (MOBILE ? 7 : 5)) { world.buildStep(); steps++ }
  lmT -= dt
  if (lmT <= 0) { lmT = 0.3; world.updateLandmarks(b.p[0], b.p[2], now / 1000); discover() }
  else for (const [, o] of world.lm) { if (o.spin) o.spin.rotation.x = now / 1000 * 1.6 }
  if (S.state === 'play') {
    $('#sun').style.left = (clamp(S.t / RUN, 0, 1) * 100) + '%'
    const inAir = !S.grounded && S.airT > 0.45
    $('#air').classList.toggle('on', inAir || (performance.now() - S.lastLand < 1100 && !!S.landInfo))
    if (inAir) $('#airn').textContent = Math.round(S.airNow); else if (S.landInfo) $('#airn').textContent = Math.round(S.landInfo.d)
    $('#bB').classList.toggle('on', S.boost); $('#tankfg').style.strokeDashoffset = String(226 * (1 - b.nitro))
  }
  soundUpdate(spd, !S.grounded)
  drawFx(dt)
  renderer.render(scene, camera)
  frames++; fpsT += rdt
  if (fpsT >= 1) {
    fpsAvg = frames / fpsT; frames = 0; fpsT = 0
    if (S.state === 'play') {
      if (fpsAvg < 40 && PR > 0.8) { slowT++; if (slowT >= 2) { PR = Math.max(0.75, PR - 0.25); renderer.setPixelRatio(PR); W = 0; slowT = 0 } } else slowT = 0
    }
  }
}
function discover() {
  if (S.state !== 'play') return
  const near = landmarksNear(b.p[0], b.p[2], 400)
  let best = null, bd = 1e9
  for (const m of near) {
    const d = Math.hypot(m.x - b.p[0], m.z - b.p[2])
    if (!found.has(m.type) && d < bd) { bd = d; best = m }
    if (d < 34 && !found.has(m.type)) {
      found.add(m.type); S.newFound.push(m.type); saveFound(); refreshSlots()
      const e = slotsEl.querySelector(`i[data-i="${m.type}"]`); e.classList.remove('pop'); void e.offsetWidth; e.classList.add('pop')
      Snd.play('find', { vol: 0.5 })
    }
  }
  S.target = best
}

// ---------------- 起動
async function boot() {
  applyLang(); refreshSlots(); fit()
  $('#loadbar').style.width = '15%'
  world.setTime(0.3)
  await Promise.all([
    bv.loadRider('assets/models/Rider.glb').catch(() => {}),
    new Promise(res => {
      let n = 0; const total = 25 * 3
      const stepFn = () => {
        world.ensureAround(SPAWN.x, SPAWN.z)
        const t0 = performance.now()
        while (world.pending() && performance.now() - t0 < 10) { world.buildStep(); n++ }
        $('#loadbar').style.width = (15 + 75 * Math.min(1, n / total)) + '%'
        if (world.pending()) setTimeout(stepFn, 0); else res()
      }
      stepFn()
    }),
  ])
  toTitle(); fit(); world.R = 3
  world.updateLandmarks(b.p[0], b.p[2], 0)
  syncBike(0.016)
  for (let i = 0; i < 3; i++) { updateCamera(0.016, true); world.follow(camera.position); renderer.render(scene, camera) }
  $('#loadbar').style.width = '100%'
  await new Promise(r => setTimeout(r, 120))
  $('#load').hidden = true
  window.__dtReady = true
  requestAnimationFrame(frame)
  if (Q.get('autostart')) begin()
}
window.__dt = {
  S, b, world, dust, camera, bot, dbg, scene, renderer, found: () => [...found], heightAt, begin, endNow: () => { if (S.state === 'play') endRun() },
  step(n = 1) { for (let i = 0; i < n; i++) stepSim(DT) }, fps: () => fpsAvg, pr: () => PR,
  tp(x, z) { b.p[0] = x; b.p[2] = z; b.p[1] = groundY(x, z, S.hd).y + 0.5 },
  jump: doJump, boost: doBoost, mobile: MOBILE, trailX,
}
boot().catch(e => { console.error(e); const d = document.createElement('div'); d.id = 'boot-err'; d.textContent = 'boot: ' + (e && e.stack || e); document.body.appendChild(d) })
