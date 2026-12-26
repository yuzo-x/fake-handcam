// Hand-Rig: Knochen, Fingersteuerung (IK) und Haut-Material. Einheit: cm.
import * as THREE from '../lib/three.module.min.js';
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);

export async function loadHandData() {
  const [meta, buf] = await Promise.all([
    fetch('assets/hand.json').then(r => r.json()),
    fetch('assets/hand.bin').then(r => r.arrayBuffer()),
  ]);
  const n = meta.verts; let o = 0;
  const f = c => { const a = new Float32Array(buf, o, c); o += c * 4; return a; };
  const d = { bones: meta.bones, pos: f(n * 3), nor: f(n * 3), uv: f(n * 2), sw: f(n * 4) };
  d.idx = new Uint32Array(buf, o, meta.indices); o += meta.indices * 4;
  d.si = new Uint8Array(buf, o, n * 4);
  return d;
}

export function skinMaterial([col, det], dark = 0) {
  const m = new THREE.MeshPhysicalMaterial({
    map: col, roughness: 1, roughnessMap: det, bumpMap: det, bumpScale: 1,
    specularIntensity: .62, envMapIntensity: .8,
    clearcoat: .11 * (1 - .5 * dark), clearcoatRoughness: .36, // dünner Hautfilm: leichter Glanz auf Knöcheln und Fingern
  });
  // Weiches Licht, das wie bei echter Haut rötlich in den Schatten ausläuft.
  m.onBeforeCompile = s => {
    const src = THREE.ShaderChunk.lights_physical_pars_fragment;
    const a = /vec3 irradiance\s*=\s*dotNL\s*\*\s*directLight\.color;/;
    if (!a.test(src)) console.warn('Haut-Shader: Einhängepunkt fehlt');
    const i = src.indexOf('void RE_Direct_Physical');
    const patched = src.slice(0, i) + src.slice(i)
      .replace(a, `$& vec3 sssW = vec3(.42,.16,.09)*${(1 - .45 * dark).toFixed(3)};
        vec3 sssIrr = clamp((dot(geometryNormal,directLight.direction)+sssW)/((1.+sssW)*(1.+sssW)),0.,1.)*directLight.color;`)
      .replace(/reflectedLight\.directDiffuse\s*\+=\s*irradiance/, 'reflectedLight.directDiffuse += sssIrr');
    // Relief in echten Zentimetern statt abhängig von der Bildgröße
    let bump = THREE.ShaderChunk.bumpmap_pars_fragment.replace(/normalize\(\s*dFdx\(\s*surf_pos\.xyz\s*\)\s*\)/, 'dFdx(surf_pos.xyz)').replace(/normalize\(\s*dFdy\(\s*surf_pos\.xyz\s*\)\s*\)/, 'dFdy(surf_pos.xyz)');
    // an den Nähten der Textur kein Relief, sonst entstehen Linien
    bump = bump.replace(/return vec2\(\s*dBx,\s*dBy\s*\);/, 'return vec2( dBx, dBy ) * step( max( length( dSTdx ), length( dSTdy ) ), .02 );');
    if (!bump.includes('.02 )')) console.warn('Naht-Shader: Einhängepunkt fehlt');
    if (bump === THREE.ShaderChunk.bumpmap_pars_fragment) console.warn('Relief-Shader: Einhängepunkt fehlt');
    s.fragmentShader = s.fragmentShader.replace('#include <lights_physical_pars_fragment>', patched).replace('#include <bumpmap_pars_fragment>', bump);
  };
  return m;
}

// Das Modell hat ein sehr schmales Handgelenk: Unterarm und Gelenk weich verbreitern
function widenWrist(data, pos, m) {
  const h = n => { const a = data.bones.find(b => b.name === n).head; return V(a[0] * m, a[1], a[2]); };
  const w = h('wrist'), z = h('finger2-1').add(h('finger3-1')).multiplyScalar(.5).sub(w).normalize().negate(), x = h('finger5-1').sub(h('finger2-1')); x.addScaledVector(z, -x.dot(z)).normalize();
  const y = z.clone().cross(x), v = V();
  for (let i = 0; i < pos.length; i += 3) {
    v.set(pos[i], pos[i + 1], pos[i + 2]).sub(w); const k = THREE.MathUtils.smoothstep(v.dot(z), -2.2, 1.6), a = v.dot(x) * .17 * k, b = v.dot(y) * .06 * k;
    pos[i] += x.x * a + y.x * b; pos[i + 1] += x.y * a + y.y * b; pos[i + 2] += x.z * a + y.z * b;
  }
}

const FINGERS = { thumb: 1, index: 2, middle: 3, ring: 4, pinky: 5 };
const RADIUS = { thumb: .85, index: .68, middle: .7, ring: .66, pinky: .58 };

export class Hand {
  /** side: -1 = links, 1 = rechts (gespiegelt) */
  constructor(data, material, side) {
    this.side = side;
    const m = side === 1 ? -1 : 1, n = data.pos.length / 3;
    const pos = data.pos.slice(), nor = data.nor.slice(), idx = data.idx.slice();
    if (m < 0) {
      for (let i = 0; i < n; i++) { pos[i * 3] *= -1; nor[i * 3] *= -1; }
      for (let i = 0; i < idx.length; i += 3) { const t = idx[i]; idx[i] = idx[i + 1]; idx[i + 1] = t; }
    }
    widenWrist(data, pos, m);
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    g.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
    g.setAttribute('uv', new THREE.BufferAttribute(data.uv, 2));
    g.setAttribute('skinWeight', new THREE.BufferAttribute(data.sw, 4));
    g.setAttribute('skinIndex', new THREE.BufferAttribute(data.si, 4));
    g.setIndex(new THREE.BufferAttribute(idx, 1));

    const B = this.B = {}; const list = [];
    for (const b of data.bones) {
      const bone = new THREE.Bone(); bone.name = b.name;
      bone.head = V(b.head[0] * m, b.head[1], b.head[2]); bone.tail = V(b.tail[0] * m, b.tail[1], b.tail[2]);
      B[b.name] = bone; list.push(bone);
    }
    this.group = new THREE.Group();
    data.bones.forEach((b, i) => {
      const free = ['lowerarm01', 'lowerarm02', 'wrist'].includes(b.name);
      if (free) { this.group.add(list[i]); list[i].position.copy(list[i].head); }
      else { const p = list[b.parent]; p.add(list[i]); list[i].position.copy(list[i].head).sub(p.head); }
    });
    this.group.updateMatrixWorld(true);
    this.mesh = new THREE.SkinnedMesh(g, material);
    this.mesh.bind(new THREE.Skeleton(list), new THREE.Matrix4());
    this.mesh.frustumCulled = false; this.mesh.castShadow = this.mesh.receiveShadow = true;
    this.group.add(this.mesh);

    // Ruhe-Koordinatensystem der Hand: X rechts, Y Handrücken, Z zum Unterarm
    const wrist = B.wrist.head;
    const fwd = B['finger2-1'].head.clone().add(B['finger3-1'].head).multiplyScalar(.5).sub(wrist).normalize();
    const lat = B['finger5-1'].head.clone().sub(B['finger2-1'].head);
    lat.addScaledVector(fwd, -lat.dot(fwd)).normalize();
    const X = lat.clone().multiplyScalar(side), Z = fwd.clone().negate(), Y = Z.clone().cross(X).normalize();
    this.restQ = new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(X, Y, Z));
    this.restInv = this.restQ.clone().invert();
    const palm = Y.clone().negate();
    this.f = {};
    for (const [name, i] of Object.entries(FINGERS)) {
      const b = [1, 2, 3].map(j => B[`finger${i}-${j}`]);
      const dir = b[2].tail.clone().sub(b[0].head).normalize();
      const bend = name === 'thumb' ? lat.clone().multiplyScalar(.75).addScaledVector(palm, .65).normalize() : palm;
      const last = b[2].tail.clone().sub(b[2].head).normalize();
      const pad = palm.clone().addScaledVector(last, -palm.dot(last)).normalize();
      this.f[name] = {
        miss: V(),
        b, axis: dir.clone().cross(bend).normalize(),
        tip: b[2].tail.clone().addScaledVector(last, -.45).addScaledVector(pad, RADIUS[name] * .8),
        l1: b[1].head.clone().sub(b[0].head), l2: b[2].head.clone().sub(b[1].head),
        couple: name === 'thumb' ? .8 : .62, max: name === 'thumb' ? 1.1 : 1.75,
      };
      this.f[name].l3 = this.f[name].tip.clone().sub(b[2].head);
    }
    this.elbow = V();
  }

  /** Handgelenk setzen. q = Ausrichtung (Identität: Handfläche unten, Finger zeigen nach oben im Bild) */
  setWrist(p, q, elbow) {
    const B = this.B, w = B.wrist;
    w.position.copy(p); w.quaternion.copy(q).multiply(this.restInv);
    const rest = _a.copy(B.lowerarm01.head).sub(w.head).normalize().applyQuaternion(w.quaternion);
    const want = _b.copy(elbow).sub(p).normalize();
    const arm = _q.setFromUnitVectors(rest, want).multiply(w.quaternion);
    for (const n of ['lowerarm02', 'lowerarm01']) {
      B[n].quaternion.copy(arm);
      B[n].position.copy(B[n].head).sub(w.head).applyQuaternion(arm).add(p);
    }
  }

  /** Fingerkuppe an eine Weltposition bringen */
  reach(name, world) {
    const f = this.f[name], w = this.B.wrist;
    const t = _t.copy(world).sub(w.position).applyQuaternion(_qi.copy(w.quaternion).invert()).add(w.head).sub(f.b[0].head);
    const D = t.length(); let lo = -.12, hi = f.max;
    const chain = th => {
      _q2.setFromAxisAngle(f.axis, th); _q3.setFromAxisAngle(f.axis, th * (1 + f.couple));
      return _p.copy(f.l2).applyQuaternion(_q2).add(_c.copy(f.l3).applyQuaternion(_q3)).add(f.l1);
    };
    for (let i = 0; i < 16; i++) { const mid = (lo + hi) / 2; if (chain(mid).length() > D) lo = mid; else hi = mid; }
    const th = (lo + hi) / 2, p = chain(th);
    // Was zur Taste noch fehlt, wenn der Finger ganz gestreckt ist
    f.miss.copy(t).multiplyScalar(Math.max(0, D - p.length()) / D).applyQuaternion(w.quaternion);
    p.normalize();
    f.b[0].quaternion.setFromUnitVectors(p, t.normalize());
    f.b[1].quaternion.setFromAxisAngle(f.axis, th);
    f.b[2].quaternion.setFromAxisAngle(f.axis, th * f.couple);
  }

  /** Fingerkuppe (relativ zum Handgelenk) für eine freie Haltung: Beugung am Grund- und Mittelgelenk, Spreizung zur Seite */
  curl(name, base, mid, spread, out) {
    const f = this.f[name];
    _q2.setFromAxisAngle(f.axis, mid); _q3.setFromAxisAngle(f.axis, mid * (1 + f.couple));
    out.copy(f.l2).applyQuaternion(_q2).add(_c.copy(f.l3).applyQuaternion(_q3)).add(f.l1).applyQuaternion(_q2.setFromAxisAngle(f.axis, base));
    out.add(f.b[0].head).sub(this.B.wrist.head).applyQuaternion(this.restInv); // ab hier: X rechts, Y Handrücken, Z zum Arm
    const r = _t.copy(f.b[0].head).sub(this.B.wrist.head).applyQuaternion(this.restInv);
    return out.sub(r).applyAxisAngle(_y, spread * this.side).add(r);
  }

  /** Ruheposition einer Fingerkuppe relativ zur Hand (für Kalibrierung) */
  restTip(name) { return this.f[name].tip.clone().sub(this.B.wrist.head).applyQuaternion(this.restInv); }
}
const _a = V(), _b = V(), _c = V(), _p = V(), _t = V(), _y = V(0, 1, 0);
const _q = new THREE.Quaternion(), _q2 = new THREE.Quaternion(), _q3 = new THREE.Quaternion(), _qi = new THREE.Quaternion();
