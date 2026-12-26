// Lädt die fertig berechneten Hautdetails (Farbe und Relief). Erzeugt werden die Bilder mit tools/skin/bake.sh.
// Beim Start berechnen geht nicht: Windows braucht zum Übersetzen des Shaders über eine Minute.
import * as THREE from '../lib/three.module.min.js';
const image = async url => {
  const r = await fetch(url); if (!r.ok) throw new Error(`${url}: ${r.status}`);
  return createImageBitmap(await r.blob(), { imageOrientation: 'flipY', premultiplyAlpha: 'none', colorSpaceConversion: 'none' });
};
/** variant 0/1: linke und rechte Hand haben andere Adern, Haare und Leberflecken. Gibt [Farbe, Relief + Rauheit] zurück */
export async function loadSkin(R, name, variant) {
  const [a, b] = await Promise.all([image(`assets/skin/${name}-${variant}.webp`), image(`assets/skin/relief-${variant}.webp`)]);
  const col = new THREE.Texture(a); col.flipY = false; col.colorSpace = THREE.SRGBColorSpace; col.anisotropy = 8; col.needsUpdate = true;
  // Relief liegt mit 12 Bit in zwei Farbkanälen, damit es keine Stufen gibt; hier wieder zusammensetzen
  const raw = new THREE.Texture(b); raw.flipY = false; raw.colorSpace = THREE.NoColorSpace; raw.generateMipmaps = false; raw.minFilter = raw.magFilter = THREE.NearestFilter; raw.needsUpdate = true;
  const rt = new THREE.WebGLRenderTarget(b.width, b.height, { type: THREE.HalfFloatType, format: THREE.RGFormat, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter, magFilter: THREE.LinearFilter, depthBuffer: false, anisotropy: 8 });
  const m = new THREE.ShaderMaterial({ glslVersion: THREE.GLSL3, depthTest: false, depthWrite: false, uniforms: { t: { value: raw } }, vertexShader: 'void main(){gl_Position=vec4(position.xy,0.,1.);}',
    fragmentShader: 'precision highp float;uniform highp sampler2D t;out vec4 o;void main(){vec3 c=floor(texelFetch(t,ivec2(gl_FragCoord.xy),0).rgb*255.+.5);o=vec4((c.r*256.+c.g)/65520.*.25-.1,c.b/255.,0.,1.);}' });
  const q = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), m), s = new THREE.Scene(); q.frustumCulled = false; s.add(q);
  R.setRenderTarget(rt); R.render(s, new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1)); R.setRenderTarget(null); q.geometry.dispose(); m.dispose(); raw.dispose(); b.close();
  return [col, rt.texture];
}
