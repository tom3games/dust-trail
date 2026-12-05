// 土ぼこり（板を向きそろえて大量に出す）。作りは 1 回の描画
import * as THREE from 'three'
const VS = `attribute vec3 off; attribute float aSize; attribute float aAlpha; attribute vec3 aCol; varying vec2 vUv; varying float vA; varying vec3 vC; varying float vFog;
void main(){ vUv = uv; vA = aAlpha; vC = aCol; vec4 mv = viewMatrix * vec4(off,1.0); mv.xy += position.xy * aSize; gl_Position = projectionMatrix * mv; vFog = -mv.z; }`
const FS = `precision highp float; varying vec2 vUv; varying float vA; varying vec3 vC; varying float vFog; uniform vec3 fogC; uniform float fogN, fogF;
void main(){ vec2 d = vUv - 0.5; float r = length(d) * 2.0; float a = smoothstep(1.0, 0.25, r); a *= a; if (a * vA < 0.003) discard;
  float f = clamp((vFog - fogN) / (fogF - fogN), 0.0, 1.0); vec3 c = mix(vC * (1.0 - 0.25 * r), fogC, f);
  gl_FragColor = vec4(c, a * vA * (1.0 - f * 0.6) * smoothstep(2.5, 9.0, vFog)); }`
export class Dust {
  constructor(scene, cap = 520) {
    this.cap = cap; this.n = 0; this.next = 0
    const g = new THREE.InstancedBufferGeometry(); const q = new THREE.PlaneGeometry(1, 1)
    g.index = q.index; g.setAttribute('position', q.attributes.position); g.setAttribute('uv', q.attributes.uv)
    this.off = new Float32Array(cap * 3); this.size = new Float32Array(cap); this.alpha = new Float32Array(cap); this.col = new Float32Array(cap * 3)
    this.a = { off: new THREE.InstancedBufferAttribute(this.off, 3), size: new THREE.InstancedBufferAttribute(this.size, 1), alpha: new THREE.InstancedBufferAttribute(this.alpha, 1), col: new THREE.InstancedBufferAttribute(this.col, 3) }
    for (const k in this.a) this.a[k].setUsage(THREE.DynamicDrawUsage)
    g.setAttribute('off', this.a.off); g.setAttribute('aSize', this.a.size); g.setAttribute('aAlpha', this.a.alpha); g.setAttribute('aCol', this.a.col)
    g.instanceCount = cap
    this.u = { fogC: { value: new THREE.Color() }, fogN: { value: 60 }, fogF: { value: 250 } }
    this.mesh = new THREE.Mesh(g, new THREE.ShaderMaterial({ vertexShader: VS, fragmentShader: FS, uniforms: this.u, transparent: true, depthWrite: false }))
    this.mesh.frustumCulled = false; this.mesh.renderOrder = 5; scene.add(this.mesh)
    this.p = Array.from({ length: cap }, () => ({ life: 0, t: 0, x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, s0: 1, s1: 2, a0: 0.5, drag: 1.5, buoy: 0.6, r: 1, g: 1, b: 1 }))
  }
  spawn(x, y, z, vx, vy, vz, s0, s1, life, a0, col, drag = 1.6, buoy = 0.5) {
    const p = this.p[this.next]; this.next = (this.next + 1) % this.cap
    p.x = x; p.y = y; p.z = z; p.vx = vx; p.vy = vy; p.vz = vz; p.s0 = s0; p.s1 = s1; p.life = life; p.t = 0; p.a0 = a0; p.r = col[0]; p.g = col[1]; p.b = col[2]; p.drag = drag; p.buoy = buoy
  }
  update(dt, fog) {
    const O = this.off, S = this.size, A = this.alpha, Cc = this.col
    for (let i = 0; i < this.cap; i++) {
      const p = this.p[i]
      if (p.t >= p.life) { A[i] = 0; S[i] = 0; continue }
      p.t += dt
      const k = p.t / p.life, e = Math.exp(-p.drag * dt)
      p.vx *= e; p.vz *= e; p.vy = p.vy * e + p.buoy * dt
      p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt
      O[i * 3] = p.x; O[i * 3 + 1] = p.y; O[i * 3 + 2] = p.z
      S[i] = p.s0 + (p.s1 - p.s0) * Math.sqrt(k)
      A[i] = p.a0 * Math.min(1, k * 12) * Math.pow(1 - k, 1.4)
      Cc[i * 3] = p.r; Cc[i * 3 + 1] = p.g; Cc[i * 3 + 2] = p.b
    }
    for (const k in this.a) this.a[k].needsUpdate = true
    if (fog) { this.u.fogC.value.copy(fog.color); this.u.fogN.value = fog.near; this.u.fogF.value = fog.far }
  }
  alive() { let n = 0; for (const p of this.p) if (p.t < p.life) n++; return n }
}
