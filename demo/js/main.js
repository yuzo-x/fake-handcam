import * as THREE from '../lib/three.module.min.js';
import { Hand, loadHandData, skinMaterial } from './hand.js';
import { loadSkin } from './skin.js';
import { buildKeyboard } from './keyboard.js';
import { buildMouse, buildDesk } from './props.js';
import { Rig, KB } from './rig.js';
import { loadStyle, SKINS, customize } from './style.js';
import { startDemo } from './demo.js';

const clamp = THREE.MathUtils.clamp, Q = new URLSearchParams(location.search), num = (k, d) => Q.has(k) ? +Q.get(k) : d;
const cfg = await fetch('settings').then(r => r.json()).catch(() => ({}));
const wanted = await loadStyle(Q.get('style')), styleName = wanted ? Q.get('style') : cfg.style, base = wanted ?? await loadStyle(cfg.style) ?? await loadStyle('basic');
let colors = JSON.stringify(cfg.colors?.[styleName] ?? {}); const style = customize(base, JSON.parse(colors));
const skinName = [Q.get('skin'), cfg.skin].find(n => n in SKINS) ?? 'light', tone = SKINS[skinName];
const W = num('w', 1380), H = num('h', 500), FPS = num('fps', 30), SHUTTER = 1 / 60;

const samples = q => q >= 10 ? 14 : q; // "Best" rechnet mehr Teilbilder: weichere Schatten
let SUB = samples(num('q', cfg.q ?? 6));
const canvas = document.getElementById('c');
const R = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance', preserveDrawingBuffer: Q.has('manual') });
R.setPixelRatio(1); R.setSize(W, H, false); R.toneMapping = THREE.NoToneMapping; R.autoClear = false;
R.shadowMap.enabled = true; R.shadowMap.type = THREE.PCFShadowMap; R.shadowMap.autoUpdate = false;

const scene = new THREE.Scene(); scene.background = new THREE.Color(0x050407);
// Kamera fast senkrecht von oben. 87 cm Bildbreite: links und rechts ist nur Mousepad (90 cm) zu sehen
const cam = new THREE.PerspectiveCamera(2 * Math.atan(87 * H / W / 2 / 92) * 180 / Math.PI, W / H, 10, 300);
const Z = { links: [-20, 6, .34], rechts: [25, 6, .34], tastatur: [-15, 3, .36] }[Q.get('zoom')];
cam.position.set(0, 92, 9); cam.lookAt(0, 0, 0);
if (Z) { cam.position.set(Z[0], 92, Z[1] + 9); cam.lookAt(Z[0], 0, Z[1]); cam.zoom = 1 / Z[2]; }
if (Q.has('schraeg')) { const [x, z] = Z ?? [0, 0]; cam.position.set(x + num('sx', 30), num('sy', 34), z + num('sd', 60)); cam.lookAt(x, 3, z); cam.zoom = num('sz', 1.2); }
cam.updateProjectionMatrix();

// Umgebungslicht: weiße Softbox oben, lila Licht von links und unten
{
  const s = new THREE.Scene(), box = (c, i, sx, sy, sz, x, y, z) => { const m = new THREE.Mesh(new THREE.BoxGeometry(sx, sy, sz), new THREE.MeshBasicMaterial({ color: new THREE.Color(c).multiplyScalar(i) })); m.position.set(x, y, z); s.add(m); };
  s.add(new THREE.Mesh(new THREE.SphereGeometry(40, 32, 16), new THREE.MeshBasicMaterial({ color: 0x1a181d, side: THREE.BackSide })));
  box(0xf6f3ff, 9, 16, .5, 8, 2, 17, -14); box(style.mood, 1.7, .5, 8, 20, -22, 9, 2); box(0xffd9bd, .8, 26, 6, .5, 0, 8, 22); box(0xf0eaff, 5, .5, 8, 8, 22, 9, -10);
  const p = new THREE.PMREMGenerator(R); scene.environment = p.fromScene(s, .03).texture; scene.environmentIntensity = style.env * num('le', .44);
}
const light = (c, i, x, y, z, soft, size) => {
  const l = new THREE.DirectionalLight(c, i); l.home = new THREE.Vector3(x, y, z); l.soft = soft; l.position.copy(l.home); l.castShadow = true;
  l.shadow.mapSize.set(size, size / 2); const s = l.shadow.camera; s.left = -64; s.right = 64; s.top = 26; s.bottom = -26; s.near = 10; s.far = 220; l.shadow.bias = -.0006; l.shadow.normalBias = .06; l.shadow.radius = 2.5;
  scene.add(l, l.target); return l;
};
// Hauptlicht: LED-Panel über dem Tisch. Punktlicht statt Sonne, damit es wie eine echte Lampe zum Rand hin abfällt und Schatten auseinanderlaufen
const lamp = (c, e, x, y, z, soft, size) => {
  const d2 = x * x + y * y + z * z, l = new THREE.SpotLight(c, e * d2, 0, .72, .5, 2); l.home = new THREE.Vector3(x, y, z); l.soft = soft; l.position.copy(l.home); l.castShadow = true;
  l.shadow.mapSize.set(size, size / 2); l.shadow.focus = .4; l.shadow.camera.near = 30; l.shadow.camera.far = 220; l.shadow.bias = -.00012; l.shadow.normalBias = .05; l.shadow.radius = 5; scene.add(l, l.target); return l;
};
const lights = [lamp(num('lc', 0xfff9f3), num('l1', 3.15), 14, 78, -34, 13, 4096), light(style.mood, num('l2', .2), -70, 48, 30, 14, 2048)];
const screen = new THREE.DirectionalLight(0xbfd0ff, 0); screen.position.set(-6, 26, -60); scene.add(screen);
const glow = { v: .5, to: .5, hue: .5, hueTo: .5, next: 0, t: 0, on: num('mon', 1) };
function stepScreen(dt) {
  const g = glow; g.t += dt; if (g.t > g.next) { g.next = g.t + .4 + Math.random() * Math.random() * 6; g.to = .25 + Math.random() * .75; g.hueTo = Math.random(); }
  const e = 1 - Math.exp(-dt * 7); g.v += (g.to - g.v) * e; g.hue += (g.hueTo - g.hue) * e * .5; screen.intensity = g.v * .24 * g.on; screen.color.setRGB(.62 + .3 * g.hue, .8, 1.05 - .25 * g.hue);
}
// Raumlicht aus allen Richtungen: gibt weiche Kontaktschatten unter Fingern und Tasten
const sky = light(0xf3f1ff, num('l3', 1.0), 0, 90, 0, 0, 2048);

const two = SUB > 3, [data, skin0, skin1] = await Promise.all([loadHandData(), loadSkin(R, skinName, 0), two && loadSkin(R, skinName, 1)]); // "Low" spart Grafikspeicher: beide Hände gleich
const kb = buildKeyboard(style); kb.group.position.set(KB.x, 0, KB.z); kb.group.rotation.x = .075; scene.add(kb.group);
const mouse = buildMouse(style, !!cfg.shop); scene.add(mouse.group, buildDesk(style));
const skinL = skinMaterial(skin0, tone.dark), skinR = two ? skinMaterial(skin1, tone.dark) : skinL;
const L = new Hand(data, skinL, -1), RH = new Hand(data, skinR, 1); scene.add(L.group, RH.group);
scene.updateMatrixWorld(true);
const rig = new Rig(L, RH, kb, mouse); rig.sens = num('maus', cfg.maus ?? 1);

// --- Bild: mehrere Teilbilder pro Frame ergeben Bewegungsunschärfe, weiche Schatten und Kantenglättung
const rt = t => new THREE.WebGLRenderTarget(W, H, { type: t, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter });
const one = rt(THREE.HalfFloatType), GL = R.getContext(), acc = rt(GL.getExtension('EXT_float_blend') && GL.getExtension('OES_texture_float_linear') && GL.getExtension('EXT_color_buffer_float') ? THREE.FloatType : THREE.HalfFloatType), blurA = new THREE.WebGLRenderTarget(W >> 2, H >> 2, { type: THREE.HalfFloatType }), blurB = blurA.clone();
const fsCam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1), quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2)), fsScene = new THREE.Scene(); quad.frustumCulled = false; fsScene.add(quad);
const VS = 'varying vec2 v;void main(){v=uv;gl_Position=vec4(position.xy,0.,1.);}';
const pass = (fs, u, extra = {}) => new THREE.ShaderMaterial({ vertexShader: VS, fragmentShader: 'varying vec2 v;' + fs, uniforms: u, depthTest: false, depthWrite: false, ...extra });
const add = pass('uniform sampler2D a;uniform float k;void main(){gl_FragColor=vec4(min(texture2D(a,v).rgb,vec3(12.))*k,1.);}', { a: { value: one.texture }, k: { value: 1 / SUB } }, { blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor });
const blur = pass('uniform sampler2D a;uniform vec2 d;void main(){vec3 c=vec3(0.);float s=0.;for(int i=-6;i<=6;i++){float w=exp(-float(i*i)/14.);c+=texture2D(a,v+d*float(i)).rgb*w;s+=w;}gl_FragColor=vec4(c/s,1.);}', { a: { value: null }, d: { value: new THREE.Vector2() } });
// Gratis-Version: Schriftzug fest im Bild, bis ein Pack gekauft ist
const mark = (() => { const c = document.createElement('canvas'); c.width = cfg.preview ? W : 2; c.height = cfg.preview ? H : 2; const x = c.getContext('2d'); x.fillStyle = '#000'; x.fillRect(0, 0, c.width, c.height);
  if (cfg.preview) { x.fillStyle = '#fff'; x.textAlign = 'center'; x.font = `800 ${H * .13}px "Inter","Noto Sans",sans-serif`; x.fillText('PREVIEW', W * .64, H * .24); x.font = `600 ${H * .04}px "Inter","Noto Sans",sans-serif`; x.fillText('Unlock a pack in Fake Handcam', W * .64, H * .31); }
  return new THREE.CanvasTexture(c); })();
const post = pass(`uniform sampler2D a,b,m;uniform vec2 r;uniform float t,g,ex,cs;
float h(vec2 p){vec3 q=fract(vec3(p.xyx)*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
vec3 film(vec3 x){x*=.92;return clamp((x*(2.51*x+.03))/(x*(2.43*x+.59)+.14),0.,1.);}
vec3 S(vec2 p){vec2 e=.62/r;return (texture2D(a,p).rgb*2.+texture2D(a,p+vec2(e.x,0.)).rgb+texture2D(a,p-vec2(e.x,0.)).rgb+texture2D(a,p+vec2(0.,e.y)).rgb+texture2D(a,p-vec2(0.,e.y)).rgb)/6.;}
void main(){vec2 c=v-.5;float q=dot(c*vec2(1.,r.y/r.x),c*vec2(1.,r.y/r.x));vec2 p=.5+c*(1.-.045*(.25-q)*1.0);
vec3 x;vec2 ca=c*.0007;x=vec3(S(p+ca).r,S(p).g,S(p-ca).b);
vec3 bl=(S(p+vec2(1.7,0.)/r)+S(p-vec2(1.7,0.)/r)+S(p+vec2(0.,1.7)/r)+S(p-vec2(0.,1.7)/r))*.25;x=max(x+clamp((x-bl)*.55,-.12,.12)*smoothstep(0.,.08,x),0.);
vec3 Y=vec3(.3,.6,.1);float yx=dot(x,Y),yb=max(dot(bl,Y),1e-4);x=mix(x,bl*(yx/yb),.6*cs);
x=x*vec3(1.03,1.,.97)+texture2D(b,p).rgb*.08+vec3(.0035,.0032,.004);x*=1.-.9*q;x=film(x*ex);
x=pow(x,vec3(1./2.2));float l=dot(x,vec3(.3,.6,.1));
vec2 f=floor(v*r);float n=h(f+t*61.)+h(f.yx+t*37.+9.)-1.;vec2 f2=floor(v*r/2.);vec3 cn=vec3(h(f2+t*17.),h(f2+t*23.+5.),h(f2+t*29.+11.))-.5;
x+=(n*.022+cn*.022)*g*(1.15-l*.8)+n*.003;x=mix(x,vec3(1.),texture2D(m,v).r*.5);gl_FragColor=vec4(x,1.);}`, { m: { value: mark }, a: { value: acc.texture }, b: { value: blurB.texture }, r: { value: new THREE.Vector2(W, H) }, t: { value: 0 }, ex: { value: 1.02 }, cs: { value: num('cs', 1) }, g: { value: num('rauschen', cfg.rauschen ?? 1) } });
const full = (m, target) => { quad.material = m; R.setRenderTarget(target); R.render(fsScene, fsCam); };
const halton = (i, b) => { let f = 1, r = 0; while (i) { f /= b; r += f * (i % b); i = Math.floor(i / b); } return r; };

function sim(dt) { const n = Math.max(1, Math.ceil(dt / (1 / 240))); for (let i = 0; i < n; i++) rig.step(dt / n); }
// Die Kamera hängt an einem Arm am Tisch: Anschläge und Absetzen der Maus lassen das Bild minimal zittern
const shake = { x: 0, y: 0, vx: 0, vy: 0, on: num('wackeln', 1) }, camX = cam.position.x, camZ = cam.position.z;
function stepShake(dt) {
  const k = rig.bump * 4 * shake.on; rig.bump = 0; if (k) { shake.vx += (Math.random() - .5) * k; shake.vy += (.5 + Math.random() * .5) * k; }
  for (let i = 0; i < 4; i++) for (const [p, v, w] of [['x', 'vx', 58], ['y', 'vy', 71]]) { const h = dt / 4; shake[v] += (-w * w * shake[p] - 2 * .16 * w * shake[v]) * h; shake[p] += shake[v] * h; }
  cam.position.x = camX + shake.x; cam.position.z = camZ + shake.y; cam.updateMatrixWorld();
}
let frameNo = 0;
// Schnelle Bewegung braucht mehr Teilbilder, sonst sieht man in der Unschärfe einzelne Kanten. Wert: Weg der schnellsten Hand in Pixeln pro Belichtung
const was = [new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3()]; let path = 0;
function measure(dt) { let d = 0; [rig.wl, rig.wr, mouse.group.position].forEach((p, i) => { d = Math.max(d, p.distanceTo(was[i])); was[i].copy(p); }); path = dt > 0 ? d / dt * SHUTTER * W / 87 : 0; }
function frame(dt) {
  dt = Math.min(dt, .1); stepScreen(dt); stepShake(dt / 2); stepShake(dt / 2); const open = Math.min(SHUTTER, dt); if (dt > open) { sim(dt - open); measure(dt); }
  // immer ganze Vielfache: Lampen durchlaufen dieselben Punkte, sonst flackern ruhende Schatten
  const n = SUB * clamp(Math.ceil(path / (SUB > 3 ? 3 : 6) / SUB), 1, Math.max(1, Math.floor((SUB > 3 ? 18 : 6) / SUB))); add.uniforms.k.value = 1 / n;
  R.setRenderTarget(acc); R.setClearColor(0, 1); R.clear();
  for (let k = 0; k < n; k++) {
    if (open > 0) sim(open / n);
    const i = k % SUB;
    for (const l of lights) { const a = halton(i + 1, 2) * 6.283, d = Math.sqrt((i + .5) / SUB) * l.soft; l.position.set(l.home.x + Math.cos(a) * d, l.home.y, l.home.z + Math.sin(a) * d); }
    { const a = halton(i + 1, 3) * 6.283 + .7, r = Math.sqrt((i + .5) / SUB) * .93; sky.position.set(Math.cos(a) * r * 90, Math.sqrt(1 - r * r) * 90, Math.sin(a) * r * 90); }
    cam.setViewOffset(W, H, halton(i + 1, 2) - .5, halton(i + 1, 3) - .5, W, H);
    R.shadowMap.needsUpdate = true; R.setRenderTarget(one); R.clear(); R.render(scene, cam); full(add, acc);
  }
  if (dt <= open) measure(dt); // 60 Bilder pro Sekunde: Tempo vom letzten Bild nehmen
  blur.uniforms.a.value = acc.texture; blur.uniforms.d.value.set(5 / W, 0); full(blur, blurA);
  blur.uniforms.a.value = blurA.texture; blur.uniforms.d.value.set(0, 5 / H); full(blur, blurB);
  post.uniforms.ex.value = 1.02 * (1 + .006 * Math.sin(glow.t * .23) + .004 * Math.sin(glow.t * .61 + 2)); post.uniforms.t.value = (frameNo++ % 97) / 97; full(post, null);
}

// Einstellungen aus der App sofort übernehmen (Werte in der URL haben Vorrang)
const applySettings = c => {
  if (!!c.preview !== !!cfg.preview) return location.reload();
  if (!Q.has('style') && c.style !== styleName) return location.reload();
  if (!Q.has('skin') && c.skin && c.skin !== skinName && (c.skin in SKINS)) return location.reload();
  const next = JSON.stringify(c.colors?.[styleName] ?? {}); if (next !== colors) { colors = next; const s = customize(base, JSON.parse(next)); kb.recolor(s); mouse.recolor(s); }
  rig.sens = num('maus', c.maus ?? 1); post.uniforms.g.value = num('rauschen', c.rauschen ?? 1);
  SUB = samples(num('q', c.q ?? 6));
};
let lastFrame = Infinity; const asleep = () => performance.now() - lastFrame > 500;
const input = m => {
  if (asleep() && (m.m || m.d)) return;
  if (m.k) rig.key(m.k, !!m.d); else if (m.b) rig.button(m.b, !!m.d); else if (m.m) rig.mouseMove(...m.m); else if (m.cfg) applySettings(m.cfg);
};
const demo = Q.has('demo'); if (demo) startDemo(input);
// ?web: Probierfenster auf der Website, Eingaben kommen von der Seite außen herum
const web = Q.has('web'); if (web) window.handcam = { input };
if (!Q.has('manual') && !web) { const es = new EventSource('events'); let version; es.onmessage = e => { const m = JSON.parse(e.data); if (m.version) { if (version && version !== m.version) location.reload(); version = m.version; return; } if (!demo || m.cfg) input(m); }; es.onerror = () => { for (const k of [...rig.keys.keys()]) rig.key(k, false); for (const b in rig.btn) if (rig.btn[b]) rig.button(b, false); }; }

if (Q.has('manual')) window.handcam = { input, frame, rig, scene, cam, R, run(s) { for (let i = 0; i < Math.round(s * 30); i++) sim(1 / 30); frame(1 / 30); } }, frame(1 / 30);
else {
  let last = performance.now();
  const loop = now => { requestAnimationFrame(loop); if (window.handcamSleep) { last = now; return; } const d = now - last; if (d < 1000 / FPS - 4) return; last = now; lastFrame = performance.now(); frame(d / 1000); };
  requestAnimationFrame(loop);
}
// Grafiktreiber neu gestartet: Overlay neu laden, sonst bleibt das Bild stehen
canvas.addEventListener('webglcontextlost', e => { e.preventDefault(); setTimeout(() => location.reload(), 1500); });
document.title = 'Handcam bereit';
