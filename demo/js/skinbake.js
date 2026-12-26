// Malt beim Start feine Hautdetails (Adern, Sehnen, Knöchelfalten, Nägel, Poren) in zwei Texturen.
import * as THREE from '../lib/three.module.min.js';
const V = a => new THREE.Vector3(...a);
const FS = `precision highp float; precision highp int;
in vec3 vP, vN; in vec2 vU; uniform sampler2D tex; uniform float fill;
uniform vec3 J[20], UP[5]; uniform vec2 NW[5]; uniform vec4 SEG[24]; uniform vec3 TONE; uniform float DK; uniform float SR[24];
layout(location=0) out vec4 oCol; layout(location=1) out vec4 oDet;
float h3(vec3 p){p=fract(p*.1031);p+=dot(p,p.zyx+31.32);return fract((p.x+p.y)*p.z);}
float ns(vec3 p){vec3 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(mix(h3(i),h3(i+vec3(1,0,0)),f.x),mix(h3(i+vec3(0,1,0)),h3(i+vec3(1,1,0)),f.x),f.y),mix(mix(h3(i+vec3(0,0,1)),h3(i+vec3(1,0,1)),f.x),mix(h3(i+vec3(0,1,1)),h3(i+vec3(1,1,1)),f.x),f.y),f.z);}
float fb(vec3 p){return ns(p)*.5+ns(p*2.03+7.)*.3+ns(p*4.1+3.)*.2;}
float cell(vec3 p){vec3 i=floor(p),f=fract(p);float a=9.,b=9.;for(int x=-1;x<=1;x++)for(int y=-1;y<=1;y++)for(int z=-1;z<=1;z++){vec3 o=vec3(x,y,z);vec3 q=o+vec3(h3(i+o),h3(i+o+17.),h3(i+o+41.))-f;float d=dot(q,q);if(d<a){b=a;a=d;}else if(d<b)b=d;}return sqrt(b)-sqrt(a);}
float sd(vec3 p,vec3 a,vec3 b){vec3 q=b-a;return length(p-a-q*clamp(dot(p-a,q)/dot(q,q),0.,1.));}
float sd2(vec2 p,vec2 a,vec2 b){vec2 q=b-a;return length(p-a-q*clamp(dot(p-a,q)/dot(q,q),0.,1.));}
// Hautfarbe: Rötungen fallen auf dunkler Haut weniger auf, Handflächen bleiben heller
vec3 tint(vec3 c,vec3 b,float palm){vec3 r=c/max(b,vec3(.001));r=mix(r,vec3(dot(r,vec3(.34,.33,.33))),.55*DK);return b*r*mix(TONE,vec3(1.,.82,.70),palm*.34*DK);}
float G(float x,float w){return exp(-x*x/(w*w));}
vec3 base(vec2 u){vec3 c=pow(texture(tex,u).rgb,vec3(2.2));float l=dot(c,vec3(.3,.6,.1));c=mix(vec3(l),c,.95);return c*vec3(.97,.895,.885);}
void main(){
  vec3 c=base(vU),c0=c;float H=0.,R=.5;
  if(fill<.5){
    vec3 p=vP,n=normalize(vN);
    int f=0;float best=99.;
    for(int i=0;i<5;i++){float d=min(sd(p,J[i*4],J[i*4+1]),min(sd(p,J[i*4+1],J[i*4+2]),sd(p,J[i*4+2],J[i*4+3])));if(d<best){best=d;f=i;}}
    vec3 up=UP[f],a=J[f*4],b=J[f*4+1],e=J[f*4+2],t=J[f*4+3];
    float onF=1.-smoothstep(1.2,1.7,best),wob=ns(p*3.)*.5+ns(p*7.)*.25-.37;
    float back=smoothstep(.25,.7,n.y);
    // Flecken: gut und schlecht durchblutete Stellen
    float m=fb(p*.8)-.5,m2=fb(p*2.6+11.)-.5;c*=1.+vec3(.10,.34,.36)*m+vec3(.05,.20,.20)*m2;
    // Handrücken: Adern und Sehnen
    vec2 q=p.xz+vec2(ns(vec3(p.xz*.9,1.))-.5,ns(vec3(p.xz*.9,8.))-.5)*.75+vec2(ns(vec3(p.xz*2.4,3.))-.5,0.)*.22;
    float ve=0.;for(int i=0;i<24;i++){if(SR[i]<=0.)continue;float w=SR[i]*1.25,g=G(sd2(q,SEG[i].xy,SEG[i].zw),w);ve=1.-(1.-ve)*(1.-g*.9);}
    ve*=back*(.55+.75*ns(p*.7+5.))*smoothstep(-.2,.9,best);
    H+=ve*.036;c*=mix(vec3(1.),vec3(.80,.93,.97),ve*.55);
    for(int i=1;i<5;i++){vec3 k=J[i*4];vec2 w=vec2(J[8].x*.55+k.x*.18,-.4);float l=clamp((p.z-k.z)/(w.y-k.z),0.,1.);
      float d=p.x-mix(k.x,w.x,l);H+=G(d,.24+.1*l)*.075*back*smoothstep(.0,.1,l)*(1.-smoothstep(.25,.75,l));
      H-=G(d-.75,.42)*.05*back*smoothstep(.04,.14,l)*(1.-smoothstep(.2,.5,l));}
    // Grundknöchel: rötlich, feine Fältchen
    if(f>0){float r=length((p-a)*vec3(1.,.4,1.));float k=G(r,.95)*back;c*=mix(vec3(1.),vec3(1.0,.80,.77),k*.75);
      float s=p.z-a.z+wob*.16;H-=(.5+.5*sin(s*26.+sin(p.x*5.)*.8))*.010*G(r,.7)*back;}
    // Mittelgelenk
    {vec3 d=normalize(e-a);float s=dot(p-b,d),x=dot(p-b,normalize(cross(d,up)));float dr=smoothstep(.0,.55,dot(n,normalize(up-d*dot(up,d))));
      float zone=G(s,.55)*dr*onF;c*=mix(vec3(1.),vec3(1.0,.79,.75),zone*.75);
      float L=0.;for(int i=0;i<7;i++){float o=(float(i)-3.)*.125+(h3(vec3(i,f,2.))-.5)*.06;float ss=s-o*(1.-x*x*.75)+wob*.09;L+=G(ss,.026+.012*h3(vec3(i,f,5.)))*(1.-abs(float(i)-3.)*.17)*(.5+.7*h3(vec3(i,f,9.)))*smoothstep(.75,.25,abs(x)+.12*wob);}
      L=min(L,1.)*dr*onF;if(f==0)L*=.3;H-=L*.030;H+=G(length(vec2(s,x)),.42)*.03*dr*onF;c*=mix(vec3(1.),vec3(.66,.50,.45),L*.62);}
    // Endgelenk
    {vec3 d=normalize(t-e);vec3 u2=normalize(up-d*dot(up,d));float s=dot(p-e,d),x=dot(p-e,normalize(cross(d,up)));float dr=smoothstep(.0,.55,dot(n,u2));
      {float L=0.;for(int i=0;i<4;i++){float ss=s-(float(i)-1.5)*.1*(1.-x*x*.6)+wob*.06;L+=G(ss,.022)*(.45+.6*h3(vec3(i,f,21.)));}
      L=min(L,1.)*dr*onF*smoothstep(.62,.2,abs(x));H-=L*.02;c*=mix(vec3(1.),vec3(.70,.55,.50),L*.55);}
      // Fingerkuppe besser durchblutet
      float se=dot(p-t,d);c*=mix(vec3(1.),vec3(1.02,.80,.78),smoothstep(-1.5,-.2,se)*onF*.6);
      // Nagel
      vec2 w=NW[f];float y=se+w.y*.5-NOFF,ax=abs(x)/w.x;float ay=y/(w.y*.5);
      float nr=max(ax,abs(ay)*1.);nr=pow(pow(ax,3.4)+pow(abs(ay),ay<0.?2.6:3.6),1./3.)+wob*.02;
      float vis=smoothstep(.05,.3,dot(n,u2))*onF;
      float in_=(1.-smoothstep(.93,1.,nr))*vis,fold=G(nr-1.04,.09)*vis*(ay>.55?.35:1.);
      vec3 nail=vec3(.62,.335,.285)*(1.+.12*(ns(vec3(x*9.,1.,se*1.2))-.5));
      nail=mix(nail,vec3(.72,.53,.47),(1.-smoothstep(.28,.40,length(vec2(ax*.62,ay+1.02))))*.55);
      nail*=mix(vec3(1.),TONE,.42);nail=mix(nail,vec3(.78,.68,.58),smoothstep(.70,.80,ay+ax*ax*.12)*.8);
      c=mix(tint(c,c0,smoothstep(.1,-.6,n.y)),nail,in_);H+=in_*.012;c*=mix(vec3(1.),vec3(.62,.42,.38),fold*.65);H-=fold*.02;R=mix(R,.24,in_);
      if(in_>.5){H+=(ns(vec3(x*30.,2.,se*.6))-.5)*.0015;oCol=vec4(c,1.);oDet=vec4(H,R,0.,1.);return;}}
    // Poren und feines Hautrelief, ein paar Leberflecken
    float ce=cell(p*13.),c2=cell(p*24.+5.);H-=(1.-smoothstep(0.,.32,ce))*.0042+(1.-smoothstep(0.,.3,c2))*.0018;c*=1.-(1.-smoothstep(0.,.3,ce))*.055;
    R+=(fb(p*3.5)-.5)*.22-.05*G(best-.7,.3)*onF;
    vec3 gi=floor(p*.55);float mo=length(fract(p*.55)-(.25+.5*vec3(h3(gi),h3(gi+3.),h3(gi+9.))));c*=mix(vec3(1.),vec3(.55,.40,.34),(1.-smoothstep(.022,.045,mo))*step(.72,h3(gi+21.))*.7);
  }
  if(fill>.5)c*=TONE;oCol=vec4(c,1.);oDet=vec4(H,R,0.,1.);
}`;
export function bakeSkin(R, data, tone) {
  const B = Object.fromEntries(data.bones.map(b => [b.name, { h: V(b.head), t: V(b.tail) }]));
  const w = B.wrist.h, fwd = B['finger2-1'].h.clone().add(B['finger3-1'].h).multiplyScalar(.5).sub(w).normalize();
  const lat = B['finger5-1'].h.clone().sub(B['finger2-1'].h); lat.addScaledVector(fwd, -lat.dot(fwd)).normalize();
  const X = lat.clone().negate(), Z = fwd.clone().negate(), Y = Z.clone().cross(X).normalize();
  const M = new THREE.Matrix4().makeBasis(X, Y, Z).invert(), c = v => v.clone().sub(w).applyMatrix4(M);
  const J = [], UP = [];
  for (let f = 1; f <= 5; f++) {
    for (const j of [1, 2, 3]) J.push(c(B[`finger${f}-${j}`].h)); J.push(c(B[`finger${f}-3`].t));
    UP.push(f === 1 ? new THREE.Vector3(.75, .65, 0).normalize() : new THREE.Vector3(0, 1, 0));
  }
  // Venennetz auf dem Handrücken (x: zum kleinen Finger negativ, z: zum Arm positiv)
  const k = i => [J[(i - 1) * 4].x, J[(i - 1) * 4].z], mid = (a, b, d) => [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2 + d];
  const w23 = mid(k(2), k(3), .2), w34 = mid(k(3), k(4), .2), w45 = mid(k(4), k(5), .1), A = (p, x, z) => [p[0] + x, p[1] + z];
  const a1 = A(w23, .1, 3.0), a2 = A(w34, -.1, 2.5), a3 = A(w45, .15, 2.6), a4 = A(a2, .1, 1.7), o1 = [1.5, -.6], o2 = [-1.2, -.8], t1 = A(k(1), -.6, -1.4);
  const S = [[w23, a1, .17], [w34, a2, .18], [w45, a3, .17], [a2, a3, .16], [a2, a4, .19], [a1, a4, .15], [a1, o1, .21], [a3, o2, .21], [a4, o2, .17], [t1, o1, .17], [o1, [1.7, 5], .22], [o2, [-.8, 6], .22], [[.3, 1.6], [1.7, 3.6], .15]];
  const SEG = [], SR = []; for (let i = 0; i < 24; i++) { const s = S[i]; SEG.push(s ? new THREE.Vector4(...s[0], ...s[1]) : new THREE.Vector4()); SR.push(s ? s[2] : 0); }
  const g = new THREE.BufferGeometry(), n = data.pos.length / 3, P = new Float32Array(n * 3), N = new Float32Array(n * 3), v = new THREE.Vector3();
  const bs = [X, Y, Z];
  for (let i = 0; i < n; i++) {
    v.fromArray(data.pos, i * 3).sub(w); for (let a = 0; a < 3; a++) P[i * 3 + a] = v.dot(bs[a]);
    v.fromArray(data.nor, i * 3); for (let a = 0; a < 3; a++) N[i * 3 + a] = v.dot(bs[a]);
  }
  g.setAttribute('position', new THREE.BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.BufferAttribute(N, 3)); g.setAttribute('uv', new THREE.BufferAttribute(data.uv, 2)); g.setIndex(new THREE.BufferAttribute(data.idx, 1));
  const tex = data.skin.clone(); tex.colorSpace = THREE.NoColorSpace; tex.needsUpdate = true;
  const fill = { value: 1 }, off = { value: new THREE.Vector2() }, m = new THREE.ShaderMaterial({
    glslVersion: THREE.GLSL3, side: THREE.DoubleSide, depthTest: false, depthWrite: false,
    uniforms: { tex: { value: tex }, fill, off, J: { value: J }, UP: { value: UP }, NW: { value: [[.60, 1.35], [.47, 1.12], [.50, 1.18], [.47, 1.12], [.38, .92]].map(a => new THREE.Vector2(...a)) }, SEG: { value: SEG }, SR: { value: SR }, TONE: { value: new THREE.Vector3(...tone.tone) }, DK: { value: tone.dark } },
    vertexShader: 'uniform vec2 off;out vec3 vP,vN;out vec2 vU;void main(){vP=position;vN=normal;vU=uv;gl_Position=vec4(uv*2.-1.+off,0.,1.);}', fragmentShader: FS.replaceAll('NOFF', '.02'),
  });
  const rt = new THREE.WebGLRenderTarget(3072, 1536, { count: 2, type: THREE.HalfFloatType, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter, magFilter: THREE.LinearFilter, depthBuffer: false });
  for (const t of rt.textures) { t.anisotropy = 8; t.generateMipmaps = true; t.minFilter = THREE.LinearMipmapLinearFilter; }
  const scene = new THREE.Scene(), cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1), full = new THREE.Mesh(new THREE.BufferGeometry(), m), hand = new THREE.Mesh(g, m);
  full.geometry.setAttribute('position', new THREE.Float32BufferAttribute([0, 0, 0, 0, 0, 0, 0, 0, 0], 3)); full.geometry.setAttribute('uv', new THREE.Float32BufferAttribute([0, 0, 2, 0, 0, 2], 2)); full.geometry.setAttribute('normal', new THREE.Float32BufferAttribute([0, 1, 0, 0, 1, 0, 0, 1, 0], 3));
  full.frustumCulled = hand.frustumCulled = false; const old = R.autoClear; R.autoClear = false;
  R.setRenderTarget(rt); scene.add(full); R.render(scene, cam); scene.remove(full); fill.value = 0; scene.add(hand);
  // Ränder der Hautinseln verbreitern, damit an den Nähten keine Linien entstehen
  for (const r of [8, 4, 2]) for (let i = 0; i < 8; i++) { off.value.set(Math.cos(i * Math.PI / 4) * r * 2 / 3072, Math.sin(i * Math.PI / 4) * r * 2 / 1536); R.render(scene, cam); }
  off.value.set(0, 0); R.render(scene, cam);
  R.setRenderTarget(null); R.autoClear = old; g.dispose(); m.dispose(); tex.dispose();
  return rt.textures;
}
