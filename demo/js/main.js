import * as THREE from '../lib/three.module.min.js';
import { Hand, loadHandData, skinMaterial } from './hand.js';
import { bakeSkin } from './skinbake.js';
import { buildKeyboard } from './keyboard.js';
import { buildMouse, buildDesk } from './props.js';
import { Rig, KB } from './rig.js';
import { loadStyle, SKINS, customize } from './style.js';
import { startDemo } from './demo.js';

const Q = new URLSearchParams(location.search), num = (k, d) => Q.has(k) ? +Q.get(k) : d;
const cfg = await fetch('settings').then(r => r.json()).catch(() => ({}));
const wanted = await loadStyle(Q.get('style')), styleName = wanted ? Q.get('style') : cfg.style, base = wanted ?? await loadStyle(cfg.style) ?? await loadStyle('basic');
let colors = JSON.stringify(cfg.colors?.[styleName] ?? {}); const style = customize(base, JSON.parse(colors));
const skinName = Q.get('skin') ?? cfg.skin ?? 'light', tone = SKINS[skinName] ?? SKINS.light;
const W = num('w', 1380), H = num('h', 500), FPS = num('fps', 30), SHUTTER = 1 / 60;

let SUB = num('q', cfg.q ?? 6);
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
  box(0xf6f3ff, 9, 16, .5, 8, 2, 17, -14); box(style.mood, 3.2, .5, 8, 20, -22, 9, 2); box(0xffc79a, 1.3, 26, 6, .5, 0, 8, 22); box(0xf0eaff, 5, .5, 8, 8, 22, 9, -10);
  const p = new THREE.PMREMGenerator(R); scene.environment = p.fromScene(s, .03).texture; scene.environmentIntensity = style.env;
}
const light = (c, i, x, y, z, soft, size) => {
  const l = new THREE.DirectionalLight(c, i); l.home = new THREE.Vector3(x, y, z); l.soft = soft; l.position.copy(l.home); l.castShadow = true;
  l.shadow.mapSize.set(size, size / 2); const s = l.shadow.camera; s.left = -64; s.right = 64; s.top = 26; s.bottom = -26; s.near = 10; s.far = 220; l.shadow.bias = -.0006; l.shadow.normalBias = .06; l.shadow.radius = 2.5;
  scene.add(l, l.target); return l;
};
const lights = [light(0xfbf6ff, 2.2, 22, 80, -52, 12, 4096), light(style.mood, .42, -70, 48, 30, 14, 2048)];
// Raumlicht aus allen Richtungen: gibt weiche Kontaktschatten unter Fingern und Tasten
const sky = light(0xfff1e6, 1.0, 0, 90, 0, 0, 2048);

const [data] = await Promise.all([loadHandData()]);
const kb = buildKeyboard(style); kb.group.position.set(KB.x, 0, KB.z); kb.group.rotation.x = .075; scene.add(kb.group);
const mouse = buildMouse(style, !!cfg.shop); scene.add(mouse.group, buildDesk(style));
const skin = skinMaterial(bakeSkin(R, data, tone), tone.dark), L = new Hand(data, skin, -1), RH = new Hand(data, skin, 1); scene.add(L.group, RH.group);
scene.updateMatrixWorld(true);
const rig = new Rig(L, RH, kb, mouse); rig.sens = num('maus', cfg.maus ?? 1);

// --- Bild: mehrere Teilbilder pro Frame ergeben Bewegungsunschärfe, weiche Schatten und Kantenglättung
const rt = t => new THREE.WebGLRenderTarget(W, H, { type: t, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter });
const one = rt(THREE.HalfFloatType), acc = rt(THREE.FloatType), blurA = new THREE.WebGLRenderTarget(W >> 2, H >> 2, { type: THREE.HalfFloatType }), blurB = blurA.clone();
R.getContext().getExtension('OES_texture_float_linear'); R.getContext().getExtension('EXT_float_blend');
const fsCam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1), quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2)), fsScene = new THREE.Scene(); quad.frustumCulled = false; fsScene.add(quad);
const VS = 'varying vec2 v;void main(){v=uv;gl_Position=vec4(position.xy,0.,1.);}';
const pass = (fs, u, extra = {}) => new THREE.ShaderMaterial({ vertexShader: VS, fragmentShader: 'varying vec2 v;' + fs, uniforms: u, depthTest: false, depthWrite: false, ...extra });
const add = pass('uniform sampler2D a;uniform float k;void main(){gl_FragColor=vec4(min(texture2D(a,v).rgb,vec3(12.))*k,1.);}', { a: { value: one.texture }, k: { value: 1 / SUB } }, { blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor });
const blur = pass('uniform sampler2D a;uniform vec2 d;void main(){vec3 c=vec3(0.);float s=0.;for(int i=-6;i<=6;i++){float w=exp(-float(i*i)/14.);c+=texture2D(a,v+d*float(i)).rgb*w;s+=w;}gl_FragColor=vec4(c/s,1.);}', { a: { value: null }, d: { value: new THREE.Vector2() } });
// Gratis-Version: Schriftzug fest im Bild, bis ein Pack gekauft ist
const mark = (() => { const c = document.createElement('canvas'); c.width = cfg.preview ? W : 2; c.height = cfg.preview ? H : 2; const x = c.getContext('2d'); x.fillStyle = '#000'; x.fillRect(0, 0, c.width, c.height);
  if (cfg.preview) { x.fillStyle = '#fff'; x.textAlign = 'center'; x.font = `800 ${H * .13}px "Inter","Noto Sans",sans-serif`; x.fillText('PREVIEW', W * .64, H * .24); x.font = `600 ${H * .04}px "Inter","Noto Sans",sans-serif`; x.fillText('Unlock a pack in Fake Handcam', W * .64, H * .31); }
  return new THREE.CanvasTexture(c); })();
const post = pass(`uniform sampler2D a,b,m;uniform vec2 r;uniform float t,g;
float h(vec2 p){vec3 q=fract(vec3(p.xyx)*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
vec3 film(vec3 x){x*=.92;return clamp((x*(2.51*x+.03))/(x*(2.43*x+.59)+.14),0.,1.);}
vec3 S(vec2 p){vec2 e=.62/r;return (texture2D(a,p).rgb*2.+texture2D(a,p+vec2(e.x,0.)).rgb+texture2D(a,p-vec2(e.x,0.)).rgb+texture2D(a,p+vec2(0.,e.y)).rgb+texture2D(a,p-vec2(0.,e.y)).rgb)/6.;}
void main(){vec2 c=v-.5;float q=dot(c*vec2(1.,r.y/r.x),c*vec2(1.,r.y/r.x));vec2 p=.5+c*(1.-.045*(.25-q)*1.0);
vec3 x;vec2 ca=c*.0007;x=vec3(S(p+ca).r,S(p).g,S(p-ca).b);
vec3 bl=(S(p+vec2(1.7,0.)/r)+S(p-vec2(1.7,0.)/r)+S(p+vec2(0.,1.7)/r)+S(p-vec2(0.,1.7)/r))*.25;x=max(x+clamp((x-bl)*.55,-.12,.12)*smoothstep(0.,.08,x),0.);
x=x*vec3(1.03,1.,.97)+texture2D(b,p).rgb*.08+vec3(.0035,.0032,.004);x*=1.-.9*q;x=film(x*1.02);
x=pow(x,vec3(1./2.2));float l=dot(x,vec3(.3,.6,.1));
vec2 f=floor(v*r);float n=h(f+t*61.)+h(f.yx+t*37.+9.)-1.;vec2 f2=floor(v*r/2.);vec3 cn=vec3(h(f2+t*17.),h(f2+t*23.+5.),h(f2+t*29.+11.))-.5;
x+=(n*.022+cn*.022)*g*(1.15-l*.8);x=mix(x,vec3(1.),texture2D(m,v).r*.5);gl_FragColor=vec4(x,1.);}`, { m: { value: mark }, a: { value: acc.texture }, b: { value: blurB.texture }, r: { value: new THREE.Vector2(W, H) }, t: { value: 0 }, g: { value: num('rauschen', cfg.rauschen ?? 1) } });
const full = (m, target) => { quad.material = m; R.setRenderTarget(target); R.render(fsScene, fsCam); };
const halton = (i, b) => { let f = 1, r = 0; while (i) { f /= b; r += f * (i % b); i = Math.floor(i / b); } return r; };

function sim(dt) { const n = Math.max(1, Math.ceil(dt / (1 / 240))); for (let i = 0; i < n; i++) rig.step(dt / n); }
let frameNo = 0;
function frame(dt) {
  dt = Math.min(dt, .1); const open = Math.min(SHUTTER, dt); if (dt > open) sim(dt - open);
  R.setRenderTarget(acc); R.setClearColor(0, 1); R.clear();
  for (let i = 0; i < SUB; i++) {
    if (open > 0) sim(open / SUB);
    for (const l of lights) { const a = halton(i + 1, 2) * 6.283, d = Math.sqrt((i + .5) / SUB) * l.soft; l.position.set(l.home.x + Math.cos(a) * d, l.home.y, l.home.z + Math.sin(a) * d); }
    { const a = halton(i + 1, 3) * 6.283 + .7, r = Math.sqrt((i + .5) / SUB) * .93; sky.position.set(Math.cos(a) * r * 90, Math.sqrt(1 - r * r) * 90, Math.sin(a) * r * 90); }
    cam.setViewOffset(W, H, halton(i + 1, 2) - .5, halton(i + 1, 3) - .5, W, H);
    R.shadowMap.needsUpdate = true; R.setRenderTarget(one); R.clear(); R.render(scene, cam); full(add, acc);
  }
  blur.uniforms.a.value = acc.texture; blur.uniforms.d.value.set(5 / W, 0); full(blur, blurA);
  blur.uniforms.a.value = blurA.texture; blur.uniforms.d.value.set(0, 5 / H); full(blur, blurB);
  post.uniforms.t.value = (frameNo++ % 97) / 97; full(post, null);
}

// Einstellungen aus der App sofort übernehmen (Werte in der URL haben Vorrang)
const applySettings = c => {
  if (!!c.preview !== !!cfg.preview) return location.reload();
  if (!Q.has('style') && c.style !== styleName) return location.reload();
  if (!Q.has('skin') && c.skin && c.skin !== skinName && (c.skin in SKINS)) return location.reload();
  const next = JSON.stringify(c.colors?.[styleName] ?? {}); if (next !== colors) { colors = next; const s = customize(base, JSON.parse(next)); kb.recolor(s); mouse.recolor(s); }
  rig.sens = num('maus', c.maus ?? 1); post.uniforms.g.value = num('rauschen', c.rauschen ?? 1);
  SUB = num('q', c.q ?? 6); add.uniforms.k.value = 1 / SUB;
};
const input = m => {
  if (m.k) rig.key(m.k, !!m.d); else if (m.b) rig.button(m.b, !!m.d); else if (m.m) rig.mouseMove(...m.m); else if (m.cfg) applySettings(m.cfg);
};
const demo = Q.has('demo'); if (demo) startDemo(input);
// ?web: Probierfenster auf der Website, Eingaben kommen von der Seite außen herum
const web = Q.has('web'); if (web) window.handcam = { input };
if (!Q.has('manual') && !web) { const es = new EventSource('events'); es.onmessage = e => { const m = JSON.parse(e.data); if (!demo || m.cfg) input(m); }; es.onerror = () => { for (const k of [...rig.keys.keys()]) rig.key(k, false); }; }

if (Q.has('manual')) window.handcam = { input, frame, rig, scene, cam, R, run(s) { for (let i = 0; i < Math.round(s * 30); i++) sim(1 / 30); frame(1 / 30); } }, frame(1 / 30);
else {
  let last = performance.now();
  const loop = now => { requestAnimationFrame(loop); const d = now - last; if (d < 1000 / FPS - 4) return; last = now; frame(d / 1000); };
  requestAnimationFrame(loop);
}
document.title = 'Handcam bereit';
