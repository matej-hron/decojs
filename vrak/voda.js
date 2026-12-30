// Voda: útlum světla po barvách, kaustika, hladina se Snelliovým oknem, světelné paprsky a závěrečné zpracování obrazu.
import * as THREE from 'three';

export const LOW = matchMedia('(pointer:coarse)').matches; // telefon nebo tablet: úspornější grafika
export const SUN = new THREE.Vector3(.38, .86, .3).normalize();
// Uniformy sdílené všemi materiály ve scéně
export const U = {
  uT: { value: 0 }, uC: { value: null }, uSun: { value: SUN },
  uShip: { value: new THREE.Matrix4() }, uIn: { value: 0 },
  uExt: { value: new THREE.Vector3(.115, .043, .036) }, uSunK: { value: new THREE.Vector3(.052, .019, .014) }, // útlum vody a slunce na metr
  uDeep: { value: new THREE.Vector3(.003, .028, .052) }, uShal: { value: new THREE.Vector3(.05, .44, .52) }, uGlow: { value: new THREE.Vector3(.05, .17, .16) }, uDk: { value: .04 },
  uBox: { value: [new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3()] }, // dva kvádry tmavého vnitřku
  uSilt: { value: 0 }, uSiltC: { value: new THREE.Color(0) }, // hustota a barva zvířeného kalu
};

export const GLSL = /* glsl */`
uniform float uT; uniform sampler2D uC; uniform vec3 uSun; uniform mat4 uShip; uniform float uIn, uSilt; uniform vec3 uSiltC, uExt, uSunK, uDeep, uShal, uGlow, uBox[4]; uniform float uDk;
#define EXT uExt
float inBox(vec3 q, vec3 a, vec3 b){ vec3 d=min(q-a,b-q); return smoothstep(-.1,.7,min(d.x,min(d.y,d.z))); }
float inShip(vec3 p){ vec3 q=(uShip*vec4(p,1.)).xyz;
  return max(inBox(q,uBox[0],uBox[1]), inBox(q,uBox[2],uBox[3])); }
float caus(vec3 p, float s){ vec2 q=(p.xz-uSun.xz/uSun.y*p.y)*s;
  return min(texture2D(uC,q).r, texture2D(uC,q.yx*1.37+vec2(.31,.17)).r*1.25); }
vec3 sunAtt(float d){ return exp(-max(d,0.)*uSunK); }
vec3 waterCol(vec3 rd, float d){
  float g=exp(-max(d,0.)*uDk), up=clamp(rd.y*.5+.5,0.,1.);
  vec3 c=mix(uDeep, uShal, g*(.10+.90*pow(up,2.1)));
  float s=max(dot(rd,uSun),0.);
  return c + g*(pow(s,5.)*uGlow+pow(s,40.)*vec3(.22,.34,.28));
}
vec3 inWater(vec3 col, vec3 wp, vec3 cam){
  vec3 v=wp-cam; float l=length(v); vec3 T=exp(-l*EXT);
  vec3 W=waterCol(v/max(l,.001),-cam.y);
  vec3 o = col*T + W*(1.-T)*mix(1., .10+.8*smoothstep(4.,20.,l), uIn);
  return mix(uSiltC, o, exp(-l*uSilt));
}`;

const C = THREE.ShaderChunk;
C.fog_pars_vertex = 'varying vec3 vWP;';
C.fog_vertex = 'vWP = transpose(mat3(viewMatrix))*mvPosition.xyz + cameraPosition;';
C.fog_pars_fragment = 'varying vec3 vWP;' + GLSL;
C.fog_fragment = 'gl_FragColor.rgb = inWater(gl_FragColor.rgb, vWP, cameraPosition);';
// Slunce v hloubce slábne (nejdřív červená), pod palubou je tma; svítilna vrací barvy zpět.
C.lights_fragment_begin = C.lights_fragment_begin
  .replace('getDirectionalLightInfo( directionalLight, directLight );',
    `getDirectionalLightInfo( directionalLight, directLight );
     directLight.color *= sunAtt(-vWP.y)*(.45+2.6*caus(vWP,.115)*exp(vWP.y*.022));`)
  .replace('vec3 irradiance = getAmbientLightIrradiance( ambientLightColor );',
    `float dark = inShip(vWP);
     #ifdef DOUBLE_SIDED
       #ifdef HULL
         if(!gl_FrontFacing) dark=1.;
       #endif
     #endif
     vec3 wetA = sunAtt(-vWP.y*.9)*(1.-.90*dark);
     vec3 irradiance = getAmbientLightIrradiance( ambientLightColor );`)
  .replace('#if defined( RE_IndirectSpecular )', 'irradiance *= wetA;\n#if defined( RE_IndirectSpecular )');

// Materiál „pod vodou“. sway: vlnění rostlin, wag: ohýbání těla ryb.
export function mat(o = {}, x = {}) {
  const Type = x.basic ? THREE.MeshBasicMaterial : THREE.MeshStandardMaterial;
  const m = new Type(x.basic ? o : { roughness: .85, metalness: 0, ...o });
  m.onBeforeCompile = s => {
    Object.assign(s.uniforms, U);
    if (x.hull) s.fragmentShader = '#define HULL\n' + s.fragmentShader;
    let v = '';
    const ph = '\n#ifdef USE_INSTANCING\n float ph=instanceMatrix[3].x*1.7+instanceMatrix[3].z*1.3;\n#else\n float ph=0.;\n#endif\n';
    if (x.sway) v = ph + `float sw=pow(max(position.y,0.),1.5)*${x.sway.toFixed(3)};
      transformed.x+=sin(uT*1.1+ph*.35+position.y*.8)*sw; transformed.z+=cos(uT*.83+ph*.5+position.y*.6)*sw*.7;`;
    if (x.wag) v = ph + `float wg=smoothstep(${x.wag.a.toFixed(2)},${x.wag.b.toFixed(2)},position.z);
      transformed.x+=sin(uT*${x.wag.s.toFixed(2)}+ph*4.-position.z*${x.wag.k.toFixed(2)})*wg*wg*${x.wag.m.toFixed(3)};`;
    if (x.flap) v = `float fl=abs(position.x); transformed.y+=sin(uT*1.7-fl*1.1+position.z*.8)*fl*fl*${x.flap.toFixed(3)};`;
    if (v) s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nuniform float uT;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\n' + v);
  };
  m.customProgramCacheKey = () => JSON.stringify(x);
  return m;
}
export const shader = (vertexShader, fragmentShader, o = {}, uniforms = {}) =>
  new THREE.ShaderMaterial({ vertexShader, fragmentShader: GLSL + fragmentShader, uniforms: { ...U, ...uniforms }, ...o });

const VWP = `varying vec3 vP; void main(){ vec4 w=modelMatrix*vec4(position,1.); vP=w.xyz; gl_Position=projectionMatrix*viewMatrix*w; }`;

export function makeWater(scene) {
  const back = new THREE.Mesh(new THREE.SphereGeometry(280, 32, 24),
    shader(VWP, `varying vec3 vP; void main(){ gl_FragColor=vec4(mix(uSiltC,waterCol(normalize(vP-cameraPosition),-cameraPosition.y)*mix(1.,.6,uIn),exp(-uSilt*40.)),1.); }`,
      { side: THREE.BackSide, depthWrite: false }));
  back.renderOrder = -10; back.frustumCulled = false;
  const top = new THREE.Mesh(new THREE.PlaneGeometry(540, 540).rotateX(Math.PI / 2),
    shader(VWP, `varying vec3 vP;
    vec2 wv(vec2 p){ vec2 g=vec2(0.); float a=.055,f=.55; mat2 r=mat2(.8,.6,-.6,.8); vec2 d=vec2(1.,.2);
      for(int i=0;i<6;i++){ float ph=dot(p,d)*f+uT*(1.1+.45*float(i)); g+=d*cos(ph+sin(ph*.5+float(i)))*a; d=r*d; f*=1.75; a*=.86; } return g; }
    void main(){ vec3 rd=normalize(vP-cameraPosition); float l=length(vP-cameraPosition);
      vec2 g=wv(vP.xz)*mix(1.,.35,smoothstep(20.,90.,l)); vec3 n=normalize(vec3(g.x,-1.,g.y));
      float c=-dot(rd,n), k=1.-1.777*(1.-c*c); vec3 rf=reflect(rd,n);
      vec3 col=waterCol(rf,2.)*.75;
      if(k>0.){ vec3 t=normalize(1.333*rd+(1.333*c-sqrt(k))*n); float s=max(dot(t,uSun),0.);
        vec3 sky=mix(vec3(.75,.93,.95),vec3(.25,.60,.80),pow(max(t.y,0.),.6))*1.35;
        sky+=pow(s,18.)*vec3(1.1,1.,.75)+pow(s,350.)*vec3(16.,15.,12.);
        float f=pow(1.-sqrt(k),4.); col=mix(sky,col,clamp(f,0.,1.)); }
      gl_FragColor=vec4(inWater(col,vP,cameraPosition),1.); }`, { side: THREE.DoubleSide }));
  scene.add(back, top);
  return { back, top };
}

// ---------- vykreslovací řetězec ----------
export class Pipeline {
  constructor(r, light) {
    this.r = r; this.light = light;
    this.cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-1, -1, 0, 3, -1, 0, -1, 3, 0]), 3));
    this.quad = new THREE.Mesh(g); this.quad.frustumCulled = false;
    this.sc = new THREE.Scene(); this.sc.add(this.quad);
    const V = 'varying vec2 uv0; void main(){ uv0=position.xy*.5+.5; gl_Position=vec4(position.xy,0.,1.); }';
    const M = (f, u) => new THREE.ShaderMaterial({ vertexShader: V, fragmentShader: 'varying vec2 uv0;\n' + f, uniforms: u, depthTest: false, depthWrite: false });
    this.caus = new THREE.WebGLRenderTarget(256, 256, { wrapS: 1000, wrapT: 1000, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter, depthBuffer: false, type: THREE.HalfFloatType });
    U.uC.value = this.caus.texture;
    // dlaždicová kaustika (iterovaná interference vln)
    this.mC = M(`uniform float uT; void main(){ vec2 p=mod(uv0*12.566,6.2832)-250., i=p; float c=1.;
      for(int n=0;n<5;n++){ float t=uT*.55*(1.-3.5/float(n+1)); i=p+vec2(cos(t-i.x)+sin(t+i.y),sin(t-i.y)+cos(t+i.x)); c+=1./length(vec2(p.x/(sin(i.x+t)/.005),p.y/(cos(i.y+t)/.005))); }
      c=1.17-pow(c/5.,1.4); gl_FragColor=vec4(vec3(clamp(pow(abs(c),8.),0.,1.6)),1.); }`, { uT: U.uT });
    const u = this.u = {
      tS: { value: null }, tD: { value: null }, tR: { value: null }, b1: { value: null }, b2: { value: null }, b3: { value: null },
      iP: { value: new THREE.Matrix4() }, iV: { value: new THREE.Matrix4() }, cam: { value: new THREE.Vector3() },
      sM: { value: null }, sV: { value: new THREE.Matrix4() }, hasS: { value: 0 },
      tP: { value: new THREE.Vector3() }, tDir: { value: new THREE.Vector3() }, tOn: { value: 0 },
      hurt: { value: 0 }, narc: { value: 0 }, fade: { value: 1 }, asp: { value: 1 }, ...U,
    };
    // paprsky: pochod podél pohledu, světlo se bere z kaustiky a stínové mapy, k tomu kužel svítilny
    this.mR = M(`#include <packing>\n${GLSL}
      uniform sampler2D tD,sM; uniform mat4 iP,iV,sV; uniform vec3 cam,tP,tDir; uniform float tOn,hasS;
      void main(){ float z=texture2D(tD,uv0).r; vec4 q=iP*vec4(uv0*2.-1.,z*2.-1.,1.); q/=q.w; float D=min(length(q.xyz),34.);
        vec3 rd=normalize(mat3(iV)*q.xyz); const float N=${LOW ? '12.' : '20.'}; float st=D/N;
        float t=st*fract(52.9829*fract(dot(gl_FragCoord.xy,vec2(.06711,.00584))));
        vec3 a=vec3(0.); float ph=.30+1.1*pow(max(dot(rd,uSun),0.),3.);
        for(float i=0.;i<N;i++,t+=st){ vec3 p=cam+rd*t; if(p.y>0.) break; float sh=1.;
          if(hasS>.5){ vec4 s=sV*vec4(p,1.); s.xyz/=s.w; if(s.x>0.&&s.x<1.&&s.y>0.&&s.y<1.&&s.z<1.) sh=step(s.z-.002,unpackRGBAToDepth(texture2D(sM,s.xy))); }
          float c=caus(p,.030); vec3 T=exp(-t*EXT);
          a+=T*sunAtt(-p.y)*sh*smoothstep(.10,.85,c)*ph*vec3(.55,.95,.90)*st*.115;
          if(tOn>0.){ vec3 e=p-tP; float l=length(e); float k=smoothstep(.90,.985,dot(e/max(l,.01),tDir)); a+=T*k*tOn*vec3(1.,.93,.78)*st*.09/(1.+l*l*.10); }
        } gl_FragColor=vec4(a*exp(-uSilt*2.2),1.); }`, u);
    this.mB = M(`uniform sampler2D tS; uniform vec2 px; uniform float th; void main(){ vec3 c=vec3(0.); 
      for(int y=-1;y<=1;y++) for(int x=-1;x<=1;x++){ float w=(2.-abs(float(x)))*(2.-abs(float(y))); c+=w*min(texture2D(tS,uv0+vec2(x,y)*px).rgb,vec3(12.)); }
      c/=16.; float l=max(c.r,max(c.g,c.b)); gl_FragColor=vec4(c*(th>0.?max(l-th,0.)/max(l,.001):1.),1.); }`,
      { tS: { value: null }, px: { value: new THREE.Vector2() }, th: { value: 0 } });
    this.mF = M(`uniform sampler2D tS,tR,b1,b2,b3; uniform float uT,hurt,narc,fade,asp;
      vec3 aces(vec3 x){ return clamp((x*(2.51*x+.03))/(x*(2.43*x+.59)+.14),0.,1.); }
      void main(){ vec2 c=uv0-.5, uv=uv0;
        uv+=narc*.006*vec2(sin(uv0.y*9.+uT*1.3),cos(uv0.x*8.+uT*1.1));
        float r2=dot(c*vec2(min(asp,1.6),1.),c*vec2(min(asp,1.6),1.)); vec2 ca=c*r2*(.006+.02*narc);
        vec3 s=vec3(texture2D(tS,uv+ca).r,texture2D(tS,uv).g,texture2D(tS,uv-ca).b);
        s+=texture2D(tR,uv).rgb; s+=texture2D(b1,uv).rgb*.30+texture2D(b2,uv).rgb*.28+texture2D(b3,uv).rgb*.25;
        s=aces(s*1.30); float g=dot(s,vec3(.3,.6,.1)); s=mix(vec3(g),s,1.12-.25*narc);
        s*=1.-smoothstep(.18,.95,r2)*.72; s=mix(s,vec3(.55,.03,.02)*(.4+g),hurt*smoothstep(.05,.5,r2));
        s*=fade; s=pow(s,vec3(1./2.2)); s+=(fract(sin(dot(gl_FragCoord.xy,vec2(12.98,78.23))+uT)*43758.5)-.5)*.014;
        gl_FragColor=vec4(s,1.); }`, u);
  }
  size(w, h) {
    [this.rt, this.rr, this.r1, this.r2, this.r3].forEach(t => { t?.depthTexture?.dispose(); t?.dispose(); });
    const H = THREE.HalfFloatType, T = d => new THREE.WebGLRenderTarget(Math.max(2, w / d | 0), Math.max(2, h / d | 0), { type: H, depthBuffer: false });
    this.rt = new THREE.WebGLRenderTarget(w, h, { type: H, samples: LOW ? 2 : 4 });
    this.rt.depthTexture = new THREE.DepthTexture(w, h, THREE.UnsignedIntType);
    this.rr = T(2); this.r1 = T(4); this.r2 = T(8); this.r3 = T(16);
    const u = this.u; u.tS.value = this.rt.texture; u.tD.value = this.rt.depthTexture; u.tR.value = this.rr.texture;
    u.b1.value = this.r1.texture; u.b2.value = this.r2.texture; u.b3.value = this.r3.texture; u.asp.value = w / h;
  }
  pass(m, t) { this.quad.material = m; this.r.setRenderTarget(t); this.r.render(this.sc, this.cam); }
  render(scene, cam) {
    const u = this.u, r = this.r;
    this.pass(this.mC, this.caus);
    r.setRenderTarget(this.rt); r.render(scene, cam);
    u.iP.value.copy(cam.projectionMatrixInverse); u.iV.value.copy(cam.matrixWorld); u.cam.value.copy(cam.position);
    const s = this.light.shadow; u.hasS.value = s.map ? 1 : 0; u.sM.value = s.map?.texture ?? null; u.sV.value = s.matrix;
    this.pass(this.mR, this.rr);
    const b = this.mB.uniforms;
    for (const [a, t, th] of [[this.rt, this.r1, .75], [this.r1, this.r2, 0], [this.r2, this.r3, 0]]) {
      b.tS.value = a.texture; b.px.value.set(1.5 / a.width, 1.5 / a.height); b.th.value = th; this.pass(this.mB, t);
    }
    this.pass(this.mF, null);
  }
}
