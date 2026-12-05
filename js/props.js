// 岩・サボテン・枯れ木・草と、めじるし 8 種の形。どれも頂点に色を焼いた低ポリ（非 indexed）
import * as THREE from 'three'
import { mergeGeometries } from '../vendor/jsm/utils/BufferGeometryUtils.js'
import { hash } from './terrain.js'

const V3 = (x, y, z) => new THREE.Vector3(x, y, z)
function paint(g, rgb, vary = 0.08, seed = 1, topLight = 0.18) {
  g = g.index ? g.toNonIndexed() : g
  g.deleteAttribute('uv')
  g.computeVertexNormals()
  const p = g.attributes.position, n = p.count, col = new Float32Array(n * 3)
  let ymax = -1e9, ymin = 1e9
  for (let i = 0; i < n; i++) { ymax = Math.max(ymax, p.getY(i)); ymin = Math.min(ymin, p.getY(i)) }
  for (let t = 0; t < n; t += 3) {
    const k = (hash(t, seed, 5) - 0.5) * vary * 2
    const yy = ((p.getY(t) + p.getY(t + 1) + p.getY(t + 2)) / 3 - ymin) / Math.max(0.001, ymax - ymin)
    for (let j = 0; j < 3; j++) {
      const f = 1 + k + (yy - 0.5) * topLight
      col[(t + j) * 3] = rgb[0] * f; col[(t + j) * 3 + 1] = rgb[1] * f; col[(t + j) * 3 + 2] = rgb[2] * f
    }
  }
  g.setAttribute('color', new THREE.BufferAttribute(col, 3))
  return g
}
function rockGeo(seed, detail = 1) {
  const g = new THREE.IcosahedronGeometry(1, detail)
  const p = g.attributes.position
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), y = p.getY(i), z = p.getZ(i)
    const k = 1 + (hash(Math.round(x * 50), Math.round(y * 50) + seed, Math.round(z * 50)) - 0.5) * 0.42
    p.setXYZ(i, x * k, y * k * 0.85, z * k)
  }
  return g
}
export class Bld {
  constructor() { this.list = [] }
  add(g, rgb, pos = [0, 0, 0], rot = [0, 0, 0], sc = [1, 1, 1], vary = 0.08, seed = 1, topLight = 0.18) {
    g = paint(g, rgb, vary, seed, topLight)
    const m = new THREE.Matrix4().compose(V3(...pos), new THREE.Quaternion().setFromEuler(new THREE.Euler(...rot)), V3(...sc))
    g.applyMatrix4(m); this.list.push(g); return this
  }
  geo() { return mergeGeometries(this.list, false) }
}
const ROCKC = [[0.36, 0.2, 0.14], [0.42, 0.27, 0.19], [0.32, 0.2, 0.16]]
let G = null
function geos() {
  if (G) return G
  G = {}
  G.rock = [0, 1, 2].map(i => paint(rockGeo(i * 7), ROCKC[i], 0.1, i + 1, 0.3))
  const cac = () => {
    const b = new Bld(), c = [0.36, 0.5, 0.3]
    b.add(new THREE.CylinderGeometry(0.34, 0.4, 3.6, 8), c, [0, 1.8, 0], [0, 0, 0], [1, 1, 1], 0.05, 3, 0.1)
    b.add(new THREE.SphereGeometry(0.34, 8, 6), c, [0, 3.6, 0], [0, 0, 0], [1, 1, 1], 0.05, 4, 0.1)
    b.add(new THREE.CylinderGeometry(0.2, 0.2, 1.0, 7), c, [0.65, 1.7, 0], [0, 0, Math.PI / 2], [1, 1, 1], 0.05, 5, 0.1)
    b.add(new THREE.CylinderGeometry(0.2, 0.2, 1.2, 7), c, [1.15, 2.3, 0], [0, 0, 0], [1, 1, 1], 0.05, 6, 0.1)
    b.add(new THREE.SphereGeometry(0.2, 7, 5), c, [1.15, 2.9, 0], [0, 0, 0], [1, 1, 1], 0.05, 7, 0.1)
    b.add(new THREE.CylinderGeometry(0.18, 0.18, 0.8, 7), c, [-0.55, 2.2, 0], [0, 0, Math.PI / 2], [1, 1, 1], 0.05, 8, 0.1)
    b.add(new THREE.CylinderGeometry(0.18, 0.18, 0.9, 7), c, [-0.95, 2.65, 0], [0, 0, 0], [1, 1, 1], 0.05, 9, 0.1)
    b.add(new THREE.SphereGeometry(0.18, 7, 5), c, [-0.95, 3.1, 0], [0, 0, 0], [1, 1, 1], 0.05, 10, 0.1)
    return b.geo()
  }
  G.cactus = cac()
  const tr = () => {
    const b = new Bld(), c = [0.4, 0.31, 0.24]
    b.add(new THREE.CylinderGeometry(0.1, 0.24, 3.4, 6), c, [0, 1.7, 0], [0, 0, 0.06], [1, 1, 1], 0.06, 2, 0.1)
    b.add(new THREE.CylinderGeometry(0.04, 0.1, 1.6, 5), c, [0.55, 2.5, 0], [0, 0, -0.9], [1, 1, 1], 0.06, 3, 0.1)
    b.add(new THREE.CylinderGeometry(0.03, 0.08, 1.3, 5), c, [-0.5, 2.9, 0.1], [0.2, 0, 0.8], [1, 1, 1], 0.06, 4, 0.1)
    b.add(new THREE.CylinderGeometry(0.03, 0.07, 1.0, 5), c, [0.1, 3.2, 0.4], [0.9, 0, 0.1], [1, 1, 1], 0.06, 5, 0.1)
    return b.geo()
  }
  G.tree = tr()
  G.shrub = paint(new THREE.IcosahedronGeometry(0.7, 0), [0.58, 0.46, 0.27], 0.12, 5, 0.2)
  const tf = () => {
    const b = new Bld(), c = [0.8, 0.7, 0.45]
    for (let i = 0; i < 5; i++) { const a = i * 1.26; b.add(new THREE.ConeGeometry(0.07, 0.8, 4), c, [Math.cos(a) * 0.12, 0.38, Math.sin(a) * 0.12], [Math.sin(a) * 0.35, 0, -Math.cos(a) * 0.35], [1, 1, 1], 0.1, i, 0.3) }
    return b.geo()
  }
  G.tuft = tf()
  return G
}

// チャンク 1 枚ぶんの飾り。戻り: { geo, hits:[{x,z,r}] }
export function chunkProps(cx, cz, CH, heightAt, trailXf) {
  const g = geos(), parts = [], hits = []
  const m = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler()
  const put = (geo, x, z, s, ry, dy = 0, sy = 1) => {
    const y = heightAt(x, z) + dy
    m.compose(V3(x, y, z), q.setFromEuler(e.set(0, ry, 0)), V3(s, s * sy, s))
    parts.push(geo.clone().applyMatrix4(m))
  }
  const ox = cx * CH, oz = cz * CH
  const R = (i, s) => hash(cx * 131 + i, cz * 71 + s, 41)
  // 岩
  for (let i = 0; i < 16; i++) {
    const x = ox + R(i, 1) * CH, z = oz + R(i, 2) * CH
    if (Math.abs(x - trailXf(z)) < 6.5) continue
    const big = Math.pow(R(i, 3), 3), s = 0.45 + big * 2.6
    put(g.rock[Math.floor(R(i, 4) * 3)], x, z, s, R(i, 5) * 6.28, -0.18 * s, 0.9 + R(i, 6) * 0.5)
    if (s > 1.0) hits.push({ x, z, r: s * 0.92 })
  }
  // サボテン・枯れ木
  for (let i = 0; i < 4; i++) {
    const x = ox + R(i, 11) * CH, z = oz + R(i, 12) * CH
    if (Math.abs(x - trailXf(z)) < 6.5) continue
    if (R(i, 13) < 0.65) { const s = 0.9 + R(i, 14) * 0.7; put(g.cactus, x, z, s, R(i, 15) * 6.28); hits.push({ x, z, r: 0.5 * s }) }
    else { const s = 0.9 + R(i, 14) * 0.6; put(g.tree, x, z, s, R(i, 15) * 6.28); hits.push({ x, z, r: 0.3 * s }) }
  }
  // 低木・草
  for (let i = 0; i < 9; i++) { const x = ox + R(i, 21) * CH, z = oz + R(i, 22) * CH; put(g.shrub, x, z, 0.6 + R(i, 23) * 0.7, R(i, 24) * 6.28, 0.1, 0.7) }
  for (let i = 0; i < 46; i++) {
    const x = ox + R(i, 31) * CH, z = oz + R(i, 32) * CH
    if (Math.abs(x - trailXf(z)) < 4.5 && R(i, 33) < 0.8) continue
    put(g.tuft, x, z, 0.45 + R(i, 34) * 0.5, R(i, 35) * 6.28)
  }
  return { geo: mergeGeometries(parts, false), hits }
}

// ---- めじるし 8 種（名前は data.js）。原点が足元。戻り { group, hits, spin?, fire? }
const CL = {
  rock: [0.52, 0.34, 0.25], rock2: [0.62, 0.44, 0.32], rust: [0.55, 0.3, 0.18], rust2: [0.42, 0.25, 0.17], steel: [0.5, 0.52, 0.54],
  wood: [0.45, 0.34, 0.24], white: [0.85, 0.82, 0.74], bone: [0.9, 0.86, 0.74], cloth: [0.8, 0.3, 0.2], green: [0.36, 0.5, 0.3],
}
const lmMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.95, metalness: 0, flatShading: true })
const mesh = (b, shadow = true) => { const m = new THREE.Mesh(b.geo(), lmMat); m.castShadow = shadow; m.receiveShadow = true; return m }
export function buildLandmark(type) {
  const grp = new THREE.Group(), hits = []
  const B = new Bld()
  const out = { group: grp, hits, spin: null, fire: null, r: 30 }
  if (type === 0) { // 岩のアーチ
    const rk = (s, pos, sc, col = CL.rock) => B.add(rockGeo(s, 2), col, pos, [0, s, 0], sc, 0.1, s, 0.3)
    rk(1, [-9.5, 4, 0], [5, 10, 5.4]); rk(2, [9.5, 3.6, 0.3], [5.4, 9.4, 5.2], CL.rock2)
    rk(3, [-9, 9.5, 0], [4.5, 3.6, 4.4], CL.rock2); rk(4, [9, 9.2, 0], [4.6, 3.4, 4.2])
    rk(5, [0, 11.2, 0], [11.5, 2.6, 4]); rk(6, [-3, 12.6, 0.3], [5, 1.8, 3.2], CL.rock2); rk(7, [4, 12.4, 0], [4, 1.6, 3])
    for (let i = 0; i < 6; i++) rk(10 + i, [-18 + i * 7 + hash(i, 1, 1) * 4, 0.5, 6 + hash(i, 2, 1) * 8], [1.4 + i % 3, 1, 1.4 + i % 2], i % 2 ? CL.rock : CL.rock2)
    hits.push({ x: -9.5, z: 0, r: 4.7 }, { x: 9.5, z: 0.3, r: 4.8 })
    grp.add(mesh(B))
  } else if (type === 1) { // 風車
    const leg = (x, z) => { const t = new THREE.CylinderGeometry(0.16, 0.3, 17, 5); B.add(t, CL.steel, [x * 0.55, 8.4, z * 0.55], [z * 0.012, 0, -x * 0.012], [1, 1, 1], 0.05, 1, 0.2) }
    ;[[2, 2], [-2, 2], [2, -2], [-2, -2]].forEach(([x, z]) => leg(x, z))
    for (let k = 0; k < 5; k++) { const y = 2 + k * 3.3, w = 3.2 - k * 0.4; B.add(new THREE.BoxGeometry(w * 2, 0.12, 0.12), CL.steel, [0, y, w], [0, 0, 0], [1, 1, 1], 0.03, 2, 0); B.add(new THREE.BoxGeometry(w * 2, 0.12, 0.12), CL.steel, [0, y, -w], [0, 0, 0], [1, 1, 1], 0.03, 3, 0); B.add(new THREE.BoxGeometry(0.12, 0.12, w * 2), CL.steel, [w, y, 0], [0, 0, 0], [1, 1, 1], 0.03, 4, 0); B.add(new THREE.BoxGeometry(0.12, 0.12, w * 2), CL.steel, [-w, y, 0], [0, 0, 0], [1, 1, 1], 0.03, 5, 0) }
    B.add(new THREE.BoxGeometry(1.6, 1.2, 3.2), CL.rust2, [0, 17.3, 0], [0, 0, 0], [1, 1, 1], 0.05, 6)
    B.add(new THREE.BoxGeometry(5.6, 0.1, 0.9), CL.rust, [-3.4, 17.5, 0], [0, 0, 0], [1, 1, 1], 0.05, 7, 0)
    B.add(new THREE.BoxGeometry(0.1, 1.8, 2.2), CL.rust, [-6, 18.2, 0], [0, 0, 0], [1, 1, 1], 0.05, 8, 0)
    B.add(new THREE.CylinderGeometry(3.6, 3.6, 3.4, 12), CL.rust2, [9, 1.7, -6], [0, 0, 0], [1, 1, 1], 0.06, 9)
    grp.add(mesh(B))
    const W = new Bld()
    for (let i = 0; i < 20; i++) { const a = i / 20 * 6.283; W.add(new THREE.BoxGeometry(0.1, 3.4, 0.9), i % 2 ? CL.rust : CL.steel, [0, Math.cos(a) * 2.2, Math.sin(a) * 2.2], [a, 0, 0], [1, 1, 1], 0.05, 9 + i, 0) }
    W.add(new THREE.TorusGeometry(3.6, 0.07, 4, 24), CL.steel, [0, 0, 0], [0, Math.PI / 2, 0], [1, 1, 1], 0.03, 1, 0)
    const wm = mesh(W); wm.position.set(1.2, 17.5, 0); grp.add(wm); out.spin = wm
    hits.push({ x: 0, z: 0, r: 2.6 }, { x: 9, z: -6, r: 3.8 })
  } else if (type === 2) { // 巨大サボテン
    const c = CL.green
    B.add(new THREE.CylinderGeometry(1.5, 1.8, 17, 10), c, [0, 8.5, 0], [0, 0, 0], [1, 1, 1], 0.04, 3, 0.12)
    B.add(new THREE.SphereGeometry(1.5, 10, 8), c, [0, 17, 0], [0, 0, 0], [1, 1, 1], 0.04, 4, 0.12)
    B.add(new THREE.CylinderGeometry(0.9, 0.9, 5, 8), c, [3.4, 8.4, 0], [0, 0, Math.PI / 2], [1, 1, 1], 0.04, 5, 0.12)
    B.add(new THREE.CylinderGeometry(0.9, 0.9, 7, 8), c, [5.9, 11.8, 0], [0, 0, 0], [1, 1, 1], 0.04, 6, 0.12)
    B.add(new THREE.SphereGeometry(0.9, 8, 6), c, [5.9, 15.3, 0], [0, 0, 0], [1, 1, 1], 0.04, 7, 0.12)
    B.add(new THREE.CylinderGeometry(0.8, 0.8, 4, 8), c, [-2.9, 6.2, 0], [0, 0, Math.PI / 2], [1, 1, 1], 0.04, 8, 0.12)
    B.add(new THREE.CylinderGeometry(0.8, 0.8, 5.5, 8), c, [-4.9, 8.9, 0], [0, 0, 0], [1, 1, 1], 0.04, 9, 0.12)
    B.add(new THREE.SphereGeometry(0.8, 8, 6), c, [-4.9, 11.7, 0], [0, 0, 0], [1, 1, 1], 0.04, 10, 0.12)
    B.add(new THREE.SphereGeometry(0.5, 7, 5), [0.95, 0.5, 0.65], [0, 17.8, 0], [0, 0, 0], [1, 1, 1], 0.05, 11, 0)
    grp.add(mesh(B)); hits.push({ x: 0, z: 0, r: 2.1 })
  } else if (type === 3) { // 廃トラック
    B.add(new THREE.BoxGeometry(4.6, 2.6, 2.8), CL.rust, [-2.4, 2.2, 0], [0, 0, 0.0], [1, 1, 1], 0.06, 1)
    B.add(new THREE.BoxGeometry(2.4, 2.4, 2.6), CL.white, [1.2, 2.1, 0], [0, 0, 0], [1, 1, 1], 0.06, 2)
    B.add(new THREE.BoxGeometry(0.1, 1.0, 2.2), [0.25, 0.3, 0.32], [2.43, 2.7, 0], [0, 0, 0], [1, 1, 1], 0.02, 3, 0)
    B.add(new THREE.BoxGeometry(7.4, 0.35, 2.7), CL.rust2, [-0.4, 0.75, 0], [0, 0, 0], [1, 1, 1], 0.06, 4)
    B.add(new THREE.BoxGeometry(0.2, 1.4, 2.7), CL.rust2, [-4.6, 1.5, 0], [0, 0, 0], [1, 1, 1], 0.06, 5)
    for (const [x, z] of [[1.6, 1.5], [1.6, -1.5], [-2.8, 1.5], [-2.8, -1.5]]) B.add(new THREE.CylinderGeometry(0.62, 0.62, 0.5, 12), [0.12, 0.12, 0.12], [x, 0.62, z], [Math.PI / 2, 0, 0], [1, 1, 1], 0.05, 6, 0)
    B.add(new THREE.BoxGeometry(2.3, 0.1, 2.2), CL.rust2, [-2.4, 3.55, 0], [0, 0, 0.1], [1, 1, 1], 0.05, 7, 0)
    for (let i = 0; i < 5; i++) B.add(new THREE.TorusGeometry(0.55, 0.25, 6, 12), [0.1, 0.1, 0.1], [7 + (i % 2) * 0.1, 0.3 + (i > 2 ? 0.5 : 0) * 1.2, -2.5 + (i % 3) * 1.4], [Math.PI / 2, 0, 0], [1, 1, 1], 0.05, 8, 0)
    const m = mesh(B); m.rotation.set(0, 0, -0.05); grp.add(m); hits.push({ x: -0.5, z: 0, r: 3.4 })
  } else if (type === 4) { // 岩の塔
    const st = [[0, 4.5, 8, 7.6], [6.2, 3.8, 7, 6.6], [11.4, 3.2, 5.6, 5.4], [15.6, 2.8, 4.6, 4.4], [19.2, 3.6, 3.4, 5.4]]
    st.forEach(([y, h, a, b], i) => B.add(rockGeo(20 + i, 2), i % 2 ? CL.rock2 : CL.rock, [i % 2 ? 0.6 : -0.5, y + h * 0.5, 0], [0, i, 0], [a * 0.5, h, b * 0.5], 0.1, i + 3, 0.3))
    B.add(rockGeo(33, 2), CL.rock2, [-9, 2, 4], [0, 1, 0], [3, 2.4, 3], 0.1, 7, 0.3)
    grp.add(mesh(B)); hits.push({ x: 0, z: 0, r: 4.2 }, { x: -9, z: 4, r: 2.8 })
  } else if (type === 5) { // 給水塔
    for (const [x, z] of [[3, 3], [-3, 3], [3, -3], [-3, -3]]) B.add(new THREE.CylinderGeometry(0.2, 0.28, 15, 5), CL.steel, [x, 7.5, z], [0, 0, 0], [1, 1, 1], 0.04, 1, 0.1)
    for (let k = 0; k < 3; k++) { const y = 3.5 + k * 4; B.add(new THREE.BoxGeometry(6.3, 0.15, 0.15), CL.steel, [0, y, 3], [0, 0, 0], [1, 1, 1], 0.03, 2, 0); B.add(new THREE.BoxGeometry(6.3, 0.15, 0.15), CL.steel, [0, y, -3], [0, 0, 0], [1, 1, 1], 0.03, 3, 0); B.add(new THREE.BoxGeometry(0.15, 0.15, 6.3), CL.steel, [3, y, 0], [0, 0, 0], [1, 1, 1], 0.03, 4, 0); B.add(new THREE.BoxGeometry(0.15, 0.15, 6.3), CL.steel, [-3, y, 0], [0, 0, 0], [1, 1, 1], 0.03, 5, 0) }
    B.add(new THREE.CylinderGeometry(4.6, 4.6, 5.4, 14), CL.rust, [0, 17.7, 0], [0, 0, 0], [1, 1, 1], 0.07, 6)
    B.add(new THREE.ConeGeometry(5.2, 2.6, 14), CL.rust2, [0, 22.7, 0], [0, 0, 0], [1, 1, 1], 0.06, 7)
    for (let i = 0; i < 4; i++) B.add(new THREE.TorusGeometry(4.65, 0.09, 4, 20), CL.rust2, [0, 15.8 + i * 1.4, 0], [Math.PI / 2, 0, 0], [1, 1, 1], 0.03, 8 + i, 0)
    grp.add(mesh(B)); hits.push({ x: 3, z: 3, r: 0.6 }, { x: -3, z: 3, r: 0.6 }, { x: 3, z: -3, r: 0.6 }, { x: -3, z: -3, r: 0.6 })
  } else if (type === 6) { // 野営の火
    B.add(new THREE.ConeGeometry(3.2, 3.2, 4), CL.cloth, [-7, 1.6, 4], [0, 0.7, 0], [1, 1, 1], 0.06, 1, 0.1)
    B.add(new THREE.ConeGeometry(2.6, 2.6, 4), [0.82, 0.74, 0.55], [8, 1.3, -3], [0, 0.2, 0], [1, 1, 1], 0.06, 2, 0.1)
    for (let i = 0; i < 9; i++) { const a = i / 9 * 6.283; B.add(rockGeo(40 + i, 1), CL.rock, [Math.cos(a) * 1.7, 0.3, Math.sin(a) * 1.7], [0, a, 0], [0.5, 0.45, 0.5], 0.1, i, 0.2) }
    for (let i = 0; i < 4; i++) B.add(new THREE.CylinderGeometry(0.16, 0.16, 2.2, 6), [0.2, 0.14, 0.1], [0, 0.55, 0], [1.1, i * 0.8, 0], [1, 1, 1], 0.06, i, 0.1)
    for (const a of [-1, 1]) B.add(new THREE.CylinderGeometry(0.28, 0.28, 3.6, 6), CL.wood, [a * 4.6 + 1, 0.4, 5.5], [0, a * 0.6, Math.PI / 2], [1, 1, 1], 0.06, 3, 0.1)
    B.add(new THREE.CylinderGeometry(0.06, 0.06, 9, 5), CL.wood, [-3, 4.5, 6], [0, 0, 0.03], [1, 1, 1], 0.03, 4, 0)
    B.add(new THREE.BoxGeometry(2.2, 1.3, 0.05), [0.95, 0.8, 0.25], [-1.9, 8.2, 6], [0, 0, 0], [1, 1, 1], 0.03, 5, 0)
    grp.add(mesh(B))
    const f = new THREE.Group()
    const fm = (c, o) => new THREE.MeshBasicMaterial({ color: c, transparent: true, opacity: o, blending: THREE.AdditiveBlending, depthWrite: false })
    const mk = (r, h, c, o) => { const g = new THREE.ConeGeometry(r, h, 8, 1, true); g.translate(0, h / 2, 0); const m = new THREE.Mesh(g, fm(c, o)); f.add(m); return m }
    out.fire = { g: f, a: mk(0.9, 2.4, 0xff7a20, 0.8), b: mk(0.55, 1.7, 0xffd060, 0.95) }
    f.position.y = 0.5; grp.add(f)
    hits.push({ x: -7, z: 4, r: 1.7 }, { x: 8, z: -3, r: 1.4 })
  } else { // 巨大な骨
    for (let i = 0; i < 8; i++) {
      const z = (i - 3.5) * 2.7, k = 1 - Math.pow((i - 3.5) / 4.6, 2)
      for (const s of [-1, 1]) {
        const pts = []; for (let t = 0; t <= 10; t++) { const a = t / 10 * 1.9; pts.push(V3(s * (Math.sin(a) * 8.5 * k + 0.4), Math.cos(a) * 8.2 * k * 0.95 - 0.2, z)) }
        B.add(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 14, 0.5 * (0.6 + k * 0.5), 6), CL.bone, [0, 0.2, 0], [0, 0, 0], [1, 1, 1], 0.06, i * 2 + (s > 0 ? 1 : 0), 0.15)
      }
    }
    B.add(new THREE.CylinderGeometry(0.55, 0.55, 22, 7), CL.bone, [0, 0.2, 0], [Math.PI / 2, 0, 0], [1, 1, 1], 0.05, 40, 0.1)
    B.add(rockGeo(44, 1), CL.bone, [0, 2.2, -14.5], [0, 0, 0], [3.4, 2.2, 3.8], 0.05, 41, 0.2)
    grp.add(mesh(B)); hits.push({ x: 0, z: -14.5, r: 3 })
  }
  return out
}
