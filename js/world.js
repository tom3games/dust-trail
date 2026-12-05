// 世界: 空・光・地形のチャンク・飾り・めじるし。時間（日没までの 0..1）で色を変える
import * as THREE from 'three'
import { CH, SEG, heightAt, colorAt, trailX, landmarksNear, LM } from './terrain.js'
import { chunkProps, buildLandmark } from './props.js'

const lerp = (a, b, t) => a + (b - a) * t
const C = (r, g, b) => new THREE.Color(r, g, b)
// 時刻ごとの色（0=昼下がり 1=日没）
const KEY = {
  zen: [C(0.30, 0.50, 0.80), C(0.20, 0.30, 0.55), C(0.10, 0.12, 0.30)],
  hor: [C(0.90, 0.74, 0.58), C(0.96, 0.60, 0.38), C(0.90, 0.38, 0.28)],
  sun: [C(1.0, 0.92, 0.76), C(1.0, 0.72, 0.44), C(1.0, 0.45, 0.26)],
  hemiSky: [C(0.62, 0.74, 0.95), C(0.74, 0.62, 0.62), C(0.62, 0.42, 0.52)],
  hemiGnd: [C(0.62, 0.44, 0.28), C(0.58, 0.38, 0.26), C(0.50, 0.30, 0.26)],
}
const at3 = (arr, t, out) => { const k = t < 0.5 ? 0 : 1, u = t < 0.5 ? t * 2 : (t - 0.5) * 2; return out.copy(arr[k]).lerp(arr[k + 1], u) }

const SKY_VS = `varying vec3 vD; void main(){ vD = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); gl_Position.z = gl_Position.w; }`
const SKY_FS = `precision highp float; varying vec3 vD;
uniform vec3 zen, hor, sunC, sunD, ridgeC; uniform float glow;
float ridge(float a, float k, float s){ return 0.045*(sin(a*3.0*k+s)+0.55*sin(a*7.3*k+s*2.1)+0.3*sin(a*17.0*k+s*0.7)+0.15*sin(a*41.0*k+s*3.3)); }
void main(){
  vec3 d = normalize(vD); float y = d.y;
  float t = pow(clamp(y,0.0,1.0), 0.55);
  vec3 col = mix(hor, zen, t);
  float sd = max(dot(d, sunD), 0.0);
  col += sunC * (pow(sd, 6.0)*0.22*glow + pow(sd, 90.0)*0.5 + pow(sd, 1400.0)*3.0);
  col = mix(col, hor, exp(-max(y,0.0)*14.0)*0.4);
  float a = atan(d.x, d.z);
  float r1 = 0.035 + ridge(a, 1.0, 1.7), r2 = 0.012 + ridge(a, 1.6, 4.1)*0.7, r3 = -0.004 + ridge(a, 2.3, 8.2)*0.45;
  vec3 c1 = mix(hor, ridgeC, 0.40), c2 = mix(hor, ridgeC, 0.62), c3 = mix(hor, ridgeC, 0.85);
  if (y < r1) col = c1; if (y < r2) col = c2; if (y < r3) col = c3;
  if (y < -0.004) col = mix(hor * 0.86, ridgeC, 0.16 + 0.3 * smoothstep(0.0, -0.3, y));
  gl_FragColor = vec4(col, 1.0);
}`

export class World {
  constructor(scene, opt = {}) {
    this.scene = scene
    this.R = opt.radius ?? 4
    this.chunks = new Map(); this.queue = []; this.lm = new Map()
    this.t = 0.1
    // 空
    this.skyU = { zen: { value: new THREE.Color() }, hor: { value: new THREE.Color() }, sunC: { value: new THREE.Color() }, sunD: { value: new THREE.Vector3() }, ridgeC: { value: new THREE.Color(0.38, 0.22, 0.3) }, glow: { value: 1 } }
    this.sky = new THREE.Mesh(new THREE.SphereGeometry(1000, 32, 16), new THREE.ShaderMaterial({ uniforms: this.skyU, vertexShader: SKY_VS, fragmentShader: SKY_FS, side: THREE.BackSide, depthWrite: false, depthTest: false, fog: false }))
    this.sky.renderOrder = -10; this.sky.frustumCulled = false; scene.add(this.sky)
    // 光
    this.hemi = new THREE.HemisphereLight(0xffffff, 0xffffff, 1.2); scene.add(this.hemi)
    this.sun = new THREE.DirectionalLight(0xffffff, 3.0); this.sun.castShadow = !!opt.shadow
    const sc = this.sun.shadow.camera; sc.left = -34; sc.right = 34; sc.top = 34; sc.bottom = -34; sc.near = 1; sc.far = 220
    this.sun.shadow.mapSize.set(opt.shadowSize || 1024, opt.shadowSize || 1024); this.sun.shadow.bias = -0.0006; this.sun.shadow.normalBias = 0.3
    scene.add(this.sun); scene.add(this.sun.target)
    scene.fog = new THREE.Fog(0xffffff, 70, 250)
    // 地面の材料（砂の細かい模様を重ねる）
    const tl = new THREE.TextureLoader()
    const tex = n => { const t = tl.load('assets/tex/' + n); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 4; return t }
    const map = tex('rocky_terrain_02_diff.webp'), nor = tex('rocky_terrain_02_nor_gl.webp')
    map.colorSpace = THREE.SRGBColorSpace
    this.mat = new THREE.MeshStandardMaterial({ vertexColors: true, map, normalMap: nor, normalScale: new THREE.Vector2(0.55, 0.55), roughness: 1, metalness: 0 })
    this.mat.onBeforeCompile = sh => { sh.fragmentShader = sh.fragmentShader.replace('#include <map_fragment>', 'vec4 sd = texture2D( map, vMapUv ); float ll = dot(sd.rgb, vec3(0.3,0.59,0.11)); diffuseColor.rgb *= mix(vec3(ll), sd.rgb, 0.12) * 3.4;') }
    this.propMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.95, metalness: 0, flatShading: true })
    this.setTime(0.1)
  }
  setTime(t) {
    this.t = t
    const U = this.skyU
    at3(KEY.zen, t, U.zen.value); at3(KEY.hor, t, U.hor.value); at3(KEY.sun, t, U.sunC.value)
    const elev = lerp(0.55, 0.15, Math.pow(t, 1.1)), az = 0.55 // 北（+z）から少し左
    this.sunDir = new THREE.Vector3(Math.sin(az) * Math.cos(elev), Math.sin(elev), Math.cos(az) * Math.cos(elev))
    U.sunD.value.copy(this.sunDir)
    U.ridgeC.value.set(lerp(0.40, 0.30, t), lerp(0.28, 0.14, t), lerp(0.30, 0.26, t))
    U.glow.value = 0.6 + t * 1.4
    this.scene.fog.color.copy(U.hor.value).multiplyScalar(0.86).lerp(U.ridgeC.value, 0.16)
    this.hemi.color.copy(at3(KEY.hemiSky, t, new THREE.Color())); this.hemi.groundColor.copy(at3(KEY.hemiGnd, t, new THREE.Color()))
    this.hemi.intensity = lerp(1.6, 1.25, t)
    this.sun.color.copy(U.sunC.value); this.sun.intensity = lerp(3.4, 2.6, t)
    const far = Math.max(60, this.R * CH - 6); this.scene.fog.far = far; this.scene.fog.near = far * lerp(0.42, 0.3, t)
  }
  follow(p) { // 影と空は、バイクについていく
    this.sky.position.copy(p)
    const sd = this.sunDir, q = 1.5
    const px = Math.round(p.x / q) * q, py = Math.round(p.y / q) * q, pz = Math.round(p.z / q) * q
    this.sun.position.set(px + sd.x * 120, py + sd.y * 120, pz + sd.z * 120); this.sun.target.position.set(px, py, pz); this.sun.target.updateMatrixWorld()
  }
  // ---- チャンク
  key(i, j) { return i * 65536 + j }
  ensureAround(px, pz) {
    const ci = Math.floor(px / CH), cj = Math.floor(pz / CH), R = this.R
    for (let i = ci - R; i <= ci + R; i++) for (let j = cj - R; j <= cj + R; j++) {
      const k = this.key(i, j)
      if (!this.chunks.has(k)) { const c = { i, j, stage: 0, mesh: null, props: null, hits: [], h: null }; this.chunks.set(k, c); this.queue.push(c) }
    }
    // 遠くなった物を捨てる
    for (const [k, c] of this.chunks) {
      if (Math.abs(c.i - ci) > R + 1 || Math.abs(c.j - cj) > R + 1) {
        for (const m of [c.mesh, c.props]) if (m) { this.scene.remove(m); m.geometry.dispose() }
        this.chunks.delete(k)
      }
    }
    this.queue = this.queue.filter(c => this.chunks.get(this.key(c.i, c.j)) === c)
    this.queue.sort((a, b) => ((a.i + 0.5) * CH - px) ** 2 + ((a.j + 0.5) * CH - pz) ** 2 - (((b.i + 0.5) * CH - px) ** 2 + ((b.j + 0.5) * CH - pz) ** 2))
  }
  // 1段ぶん作る（作る物が無ければ false）
  buildStep() {
    const c = this.queue[0]; if (!c) return false
    if (c.stage === 0) {
      const N = SEG + 3, h = new Float32Array(N * N), ox = c.i * CH, oz = c.j * CH, d = CH / SEG
      for (let a = 0; a < N; a++) for (let b = 0; b < N; b++) h[a * N + b] = heightAt(ox + (a - 1) * d, oz + (b - 1) * d)
      c.h = h; c.stage = 1
    } else if (c.stage === 1) {
      const N = SEG + 3, h = c.h, ox = c.i * CH, oz = c.j * CH, d = CH / SEG, M = SEG + 1
      const pos = new Float32Array(M * M * 3), nor = new Float32Array(M * M * 3), col = new Float32Array(M * M * 3), uv = new Float32Array(M * M * 2), tmp = [0, 0, 0]
      for (let a = 0; a < M; a++) for (let b = 0; b < M; b++) {
        const n = (a + 1) * N + (b + 1), y = h[n]
        const gx = (h[n + N] - h[n - N]) / (2 * d), gz = (h[n + 1] - h[n - 1]) / (2 * d), il = 1 / Math.sqrt(gx * gx + 1 + gz * gz)
        const o = a * M + b, x = ox + a * d, z = oz + b * d
        pos[o * 3] = x; pos[o * 3 + 1] = y; pos[o * 3 + 2] = z
        nor[o * 3] = -gx * il; nor[o * 3 + 1] = il; nor[o * 3 + 2] = -gz * il
        colorAt(x, z, y, -gx * il, il, -gz * il, tmp); col[o * 3] = tmp[0]; col[o * 3 + 1] = tmp[1]; col[o * 3 + 2] = tmp[2]
        uv[o * 2] = x / 7; uv[o * 2 + 1] = z / 7
      }
      const idx = new Uint32Array(SEG * SEG * 6); let q = 0
      for (let a = 0; a < SEG; a++) for (let b = 0; b < SEG; b++) { const i0 = a * M + b, i1 = i0 + 1, i2 = i0 + M, i3 = i2 + 1; idx[q++] = i0; idx[q++] = i1; idx[q++] = i2; idx[q++] = i1; idx[q++] = i3; idx[q++] = i2 }
      const g = new THREE.BufferGeometry()
      g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.BufferAttribute(nor, 3)); g.setAttribute('color', new THREE.BufferAttribute(col, 3)); g.setAttribute('uv', new THREE.BufferAttribute(uv, 2)); g.setIndex(new THREE.BufferAttribute(idx, 1))
      g.boundingSphere = new THREE.Sphere(new THREE.Vector3(ox + CH / 2, 20, oz + CH / 2), CH * 0.75 + 40); g.boundingBox = null
      const m = new THREE.Mesh(g, this.mat); m.receiveShadow = true; m.castShadow = true; m.frustumCulled = true
      this.scene.add(m); c.mesh = m; c.h = null; c.stage = 2
    } else {
      const r = chunkProps(c.i, c.j, CH, heightAt, trailX)
      const m = new THREE.Mesh(r.geo, this.propMat); m.castShadow = true; m.receiveShadow = true
      r.geo.computeBoundingSphere()
      this.scene.add(m); c.props = m; c.hits = r.hits; c.stage = 3; this.queue.shift()
    }
    return true
  }
  // 残りのチャンク数
  pending() { return this.queue.length }
  // 近くの当たり（柔らかい押し返しだけ）
  hitsNear(x, z, out) {
    out.length = 0
    const ci = Math.floor(x / CH), cj = Math.floor(z / CH)
    for (let i = ci - 1; i <= ci + 1; i++) for (let j = cj - 1; j <= cj + 1; j++) { const c = this.chunks.get(this.key(i, j)); if (c) for (const h of c.hits) out.push(h) }
    for (const [, o] of this.lm) for (const h of o.hits) out.push(h)
    return out
  }
  // ---- めじるし
  updateLandmarks(px, pz, time) {
    const near = landmarksNear(px, pz, 330)
    const ids = new Set(near.map(m => m.id))
    for (const m of near) {
      if (this.lm.has(m.id)) continue
      const b = buildLandmark(m.type)
      b.group.position.set(m.x, m.hb, m.z); b.group.rotation.y = m.ang
      // 当たりの円は回した後の位置へ
      const ca = Math.cos(m.ang), sa = Math.sin(m.ang)
      b.hits = b.hits.map(h => ({ x: m.x + h.x * ca + h.z * sa, z: m.z - h.x * sa + h.z * ca, r: h.r }))
      this.scene.add(b.group); b.m = m; this.lm.set(m.id, b)
    }
    for (const [id, b] of this.lm) {
      if (!ids.has(id)) { this.scene.remove(b.group); b.group.traverse(o => { if (o.geometry) o.geometry.dispose() }); this.lm.delete(id); continue }
      if (b.spin) b.spin.rotation.x = time * 1.6
      if (b.fire) { const k = 0.85 + Math.sin(time * 17) * 0.08 + Math.sin(time * 29) * 0.06; b.fire.a.scale.set(k, 0.9 + (k - 0.85) * 3, k); b.fire.b.scale.set(1.1 - (k - 0.85), 1 + (k - 0.85) * 4, 1.1 - (k - 0.85)) }
    }
  }
}
export { LM }
