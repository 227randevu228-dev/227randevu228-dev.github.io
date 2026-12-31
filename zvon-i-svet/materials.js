/* Процедурные PBR-материалы.
   Каждый материал описан функцией mat(uv) на GLSL: высота, цвет, шероховатость, металл, затенение.
   Видеокарта один раз запекает из неё три карты: albedo (sRGB), normal, ORM (AO / roughness / metalness).
   Файлов-картинок нет, все карты бесшовные. */
window.makePBR = function (THREE, renderer, size) {
  'use strict';
  const LIB = `
precision highp float; precision highp int;
in vec2 vUv; out vec4 outC;
uniform int pass; uniform float px, bump, k; uniform vec3 cA, cB, cC;
struct M { float h; vec3 c; float r; float m; float ao; };
uint ih(uvec3 p){ p*=uvec3(1597334677u,3812015801u,2798796415u); uint n=(p.x^p.y^p.z)*1597334677u; n^=n>>16; n*=2246822519u; n^=n>>13; return n; }
int wr(int a,int b){ return ((a%b)+b)%b; }
float hs(ivec2 p,ivec2 per,int s){ return float(ih(uvec3(wr(p.x,per.x),wr(p.y,per.y),s)))/4294967295.; }
float vn(vec2 p,ivec2 per,int s){ vec2 i=floor(p),f=p-i; f=f*f*f*(f*(f*6.-15.)+10.); ivec2 I=ivec2(i);
  return mix(mix(hs(I,per,s),hs(I+ivec2(1,0),per,s),f.x),mix(hs(I+ivec2(0,1),per,s),hs(I+ivec2(1,1),per,s),f.x),f.y); }
float fbm(vec2 u,ivec2 per,int oct,int s){ float a=.5,v=0.,n=0.; for(int i=0;i<oct;i++){ v+=a*vn(u*vec2(per),per,s+i); n+=a; per*=2; a*=.5; } return v/n; }
float fbm(vec2 u,int per,int oct,int s){ return fbm(u,ivec2(per),oct,s); }
vec3 wor(vec2 u,int per,int s){ vec2 p=u*float(per),i=floor(p),f=p-i; vec3 r=vec3(9.,9.,0.);
  for(int y=-1;y<=1;y++) for(int x=-1;x<=1;x++){ ivec2 q=ivec2(i)+ivec2(x,y); vec2 o=vec2(hs(q,ivec2(per),s),hs(q,ivec2(per),s+50)); float d=length(vec2(x,y)+o-f);
    if(d<r.x){ r.y=r.x; r.x=d; r.z=hs(q,ivec2(per),s+90); } else if(d<r.y) r.y=d; } return r; }
/* кладка: xy - место внутри кирпича, z - номер, w - маска кирпича (0 в шве) */
vec4 brick(vec2 u,vec2 n,float gap,int s){ vec2 p=u*n; float row=floor(p.y); p.x+=mod(row,2.)*.5; vec2 i=floor(p),f=p-i,e=min(f,1.-f)/n*n.x; e.y*=n.x/n.y; e=min(f,1.-f)*vec2(1.,n.x/n.y);
  return vec4(f,hs(ivec2(i),ivec2(n),s),smoothstep(gap*.4,gap,min(e.x,e.y))); }
`;
  const END = `
void main(){ M a=mat(vUv);
  if(pass==0) outC=vec4(max(a.c,0.),1.);
  else if(pass==1){ float e=1./px; float x=mat(vUv+vec2(e,0.)).h-mat(vUv-vec2(e,0.)).h, y=mat(vUv+vec2(0.,e)).h-mat(vUv-vec2(0.,e)).h; vec3 n=normalize(vec3(-vec2(x,y)*bump*px/512.*22.,1.)); outC=vec4(n*.5+.5,1.); }
  else outC=vec4(clamp(vec3(a.ao,a.r,a.m),0.,1.),1.); }`;

  const SRC = {
    /* береговой сланец: крупные плиты, трещины, лишайник */
    rock: `M mat(vec2 u){ M m; vec2 w=u+.13*(vec2(fbm(u,3,5,11),fbm(u,3,5,17))-.5); vec3 v=wor(w,3,3),v2=wor(w+.05*fbm(u,9,3,2),9,9);
      float e=smoothstep(.0,.13,v.y-v.x),e2=smoothstep(0.,.1,v2.y-v2.x),b=fbm(w,3,6,1),f=fbm(u,22,4,5),s=fbm(vec2(w.x+.1*b,w.y),ivec2(2,16),4,40),rg=1.-abs(2.*fbm(w,6,4,13)-1.),l=smoothstep(.55,.72,fbm(u,5,5,31)),ms=smoothstep(.42,.6,fbm(u,4,4,77)); e=mix(1.,e,ms); e2=mix(1.,e2,1.-ms);
      m.h=.4*b+.26*s+.16*rg+.16*f+.16*e*(.5+.5*v.z)+.05*e2; vec3 a=mix(cA,cB,clamp(b*.75+s*.55+v.z*.22-.3,0.,1.)); a*=.78+.44*f; a=mix(a*.6,a,e); a=mix(a*.8,a,e2); a=mix(a,cC*(.75+.5*f),l*.6*e);
      m.c=a; m.r=mix(.95,.6,(1.-l)*smoothstep(.5,.75,s)); m.m=0.; m.ao=mix(.55,1.,e)*mix(.5,1.,smoothstep(.2,.55,m.h)); return m; }`,
    /* сырая пещерная порода: натёки, во впадинах блестит вода */
    wet: `M mat(vec2 u){ M m; vec2 w=u+.09*(vec2(fbm(u,3,4,21),fbm(u,3,4,27))-.5); float a=1.-abs(2.*fbm(w,4,5,2)-1.),b=fbm(w*vec2(1.,1.),6,5,8),f=fbm(u,28,3,4),d=fbm(u,ivec2(14,3),4,15); vec3 v=wor(w,6,3);
      m.h=.4*a*a+.3*b+.1*f+.18*d+.12*smoothstep(0.,.2,v.y-v.x); float p=smoothstep(.62,.42,m.h);
      m.c=mix(cA,cB,smoothstep(.35,.95,m.h))*(.8+.4*f); m.c=mix(m.c,cC,smoothstep(.62,.8,fbm(u,5,4,41))*.4); m.c*=mix(1.,.55,p); m.r=mix(.7,.12,p); m.m=0.; m.ao=smoothstep(.15,.6,m.h)*.7+.3; return m; }`,
    /* мох и дёрн: пучки стебельков */
    moss: `M mat(vec2 u){ M m; vec2 w=u+.02*(vec2(fbm(u,9,3,1),fbm(u,9,3,6))-.5); vec3 v=wor(w,16,3),v2=wor(w,38,7); float b=fbm(u,4,4,2),f=fbm(u,64,2,9);
      m.h=.5*(1.-v.x)+.32*(1.-v2.x)+.18*f+.2*b; float t=clamp(m.h*1.1-.25+.35*(b-.5),0.,1.); m.c=mix(cA,cB,smoothstep(.1,.75,t)); m.c=mix(m.c,cC,smoothstep(.72,1.,t)*.6*v2.z); m.r=.93; m.m=0.; m.ao=smoothstep(.1,.7,m.h); return m; }`,
    /* кирпич: k=0 садовая терракота со сколами, k=1 глазурь маяка */
    brick: `M mat(vec2 u){ M m; vec2 w=u+.006*(vec2(fbm(u,16,3,1),fbm(u,16,3,5))-.5); vec4 b=brick(w,vec2(4.,10.),.075,3); float f=fbm(u,30,4,7),c=fbm(u,8,4,12),ch=smoothstep(.62,.72,fbm(u,14,4,33))*(1.-k*.7);
      float br=b.w*(1.-ch*.75); m.h=br*(.55+.22*b.z)+.16*f*(1.-k*.5)+.12*c; vec3 a=mix(cA,cB,b.z*.75+c*.4-.1)*(.82+.34*f); a=mix(a,a*1.35+.02,ch*b.w*.5);
      m.c=mix(cC*(.7+.5*f),a,b.w); m.r=mix(.95,mix(.86,.3+.3*c,k),b.w*(1.-ch)); m.m=0.; m.ao=mix(.45,1.,b.w)*mix(1.,.8,ch); return m; }`,
    /* доски: волокно, сучки, щели */
    wood: `M mat(vec2 u){ M m; float n=3.,p=u.y*n,r=floor(p),fy=p-r,id=hs(ivec2(0,int(r)),ivec2(1,3),7); vec2 q=vec2(u.x+id,u.y); float gp=smoothstep(0.,.06,fy)*smoothstep(1.,.94,fy);
      vec2 kc=vec2(fract(q.x*2.)-.5,(fy-.5)*.5); float kn=exp(-dot(kc,kc)*42.)*step(.4,hs(ivec2(int(floor(q.x*2.)),int(r)),ivec2(2,3),9)); float warp=fbm(q,ivec2(3,6),3,4)*.9+kn*1.6;
      float ring=.5+.5*sin((q.y*n*7.+warp*5.)*3.14159*2.),fi=fbm(q,ivec2(6,90),3,14); m.h=gp*(.55+.14*ring+.28*fi)-kn*.12;
      m.c=mix(cA,cB,clamp(.3+.45*ring*.6+.45*fi+.35*(id-.5),0.,1.)); m.c=mix(m.c,cC,kn*.8); m.c*=mix(.3,1.,gp); m.r=.55+.3*fi; m.m=0.; m.ao=mix(.3,1.,gp); return m; }`,
    /* кованая бронза с патиной: металл там, где патины нет */
    bronze: `M mat(vec2 u){ M m; vec3 v=wor(u,11,3); float f=fbm(u,24,4,5),b=fbm(u,3,5,2),p=smoothstep(.5,.62,b+.16*(f-.5)+.1*v.x-k); m.h=.45*v.x*v.x+.2*f*p+.12*p;
      m.c=mix(mix(cA,cB,.35+.65*f),mix(cC,cC*1.5,f),p); m.r=mix(.24+.22*f+.1*v.z,.88,p); m.m=1.-p*.97; m.ao=1.-.25*p*(1.-f); return m; }`,
    /* штукатурка */
    plaster: `M mat(vec2 u){ M m; float b=fbm(u,4,5,2),f=fbm(u,40,3,6); vec3 v=wor(u+.06*(vec2(fbm(u,6,3,9),b)-.5),5,3); float c=smoothstep(0.,.025,v.y-v.x),s=fbm(u,ivec2(18,3),4,8);
      m.h=.35*b+.3*f+.12*c; m.c=mix(cA,cB,smoothstep(.4,.75,s)*.8)*(.9+.2*f); m.c=mix(cC,m.c,mix(.72,1.,c)); m.r=.88; m.m=0.; m.ao=mix(.7,1.,c); return m; }`,
    /* пушок: ворсинки, k - тёмные полоски поперёк */
    fuzz: `M mat(vec2 u){ M m; float a=fbm(u+vec2(.03*fbm(u,8,3,3),0.),ivec2(54,12),3,2),b=fbm(u,7,3,5); m.h=.8*a+.2*b; vec3 c=mix(cB,cA,smoothstep(.2,.7,a)); float s=smoothstep(.35,.6,sin(u.y*6.2832*5.+a*1.6)); m.c=mix(c,cC*(.7+.6*a),s*k); m.r=.96; m.m=0.; m.ao=.55+.45*a; return m; }`,
    /* крыло: u - вдоль дуги, v - от корня к краю; жилки и глазок */
    wing: `M mat(vec2 u){ M m; float f=fbm(u,ivec2(40,26),3,3),ve=pow(abs(sin((u.x*7.+.12*sin(u.y*9.))*3.14159)),14.)*(1.-u.y*.6),b=fbm(u,6,3,8); vec3 c=mix(cA,cB,smoothstep(.05,.8,u.y+.2*(b-.5)));
      float ed=smoothstep(.84,.93,u.y+.05*sin(u.x*42.)); c=mix(c,cC,ed*.85); vec2 q=(u-vec2(.52,.6))*vec2(1.9,1.); float d=length(q)+.02*(f-.5); c=mix(c,vec3(.98,.78,.5),smoothstep(.27,.24,d)); c=mix(c,cC,smoothstep(.17,.145,d)); c=mix(c,vec3(.05,.35,.4),smoothstep(.1,.08,d)); c=mix(c,vec3(1.),smoothstep(.035,.02,length(q-vec2(.03,.04))));
      c=mix(c,cC,ve*.45*step(.24,d)); m.c=c*(.8+.4*f); m.h=.5*f+.55*ve; m.r=.7-.25*smoothstep(.25,.1,d); m.m=0.; m.ao=1.; return m; }`,
    /* кристалл: крупные грани */
    crystal: `M mat(vec2 u){ M m; vec3 v=wor(u,5,3),w=wor(u,13,8); float f=fbm(u,5,4,4); m.h=.7*v.x+.12*w.x; m.c=mix(cA,cB,v.z*.7+.4*f); m.c=mix(m.c,cC,smoothstep(.09,0.,v.y-v.x)*.8); m.r=.1+.16*w.z; m.m=0.; m.ao=.8+.2*v.x; return m; }`,
    /* чернила Тишины */
    ink: `M mat(vec2 u){ M m; vec2 w=u+.16*(vec2(fbm(u,3,4,1),fbm(u,3,4,7))-.5); float a=fbm(w,5,5,3),s=.5+.5*sin(a*26.); m.h=.6*a+.16*s; m.c=mix(cA,cB,smoothstep(.45,.8,a)); m.c=mix(m.c,cC,smoothstep(.86,1.,s)*.25); m.r=.16+.3*s*a; m.m=0.; m.ao=1.; return m; }`,
    /* кора и шипы */
    bark: `M mat(vec2 u){ M m; float a=fbm(u+vec2(0.,.05*fbm(u,6,3,2)),ivec2(18,4),5,3),r=1.-abs(2.*a-1.),f=fbm(u,40,2,8); m.h=.8*r*r+.2*f; m.c=mix(cA,cB,r*.8+f*.25); m.r=.8-.25*r; m.m=0.; m.ao=.4+.6*r; return m; }`,
    /* гладкая органика: лепестки, шляпки, кожа */
    skin: `M mat(vec2 u){ M m; float f=fbm(u,30,3,3),v=pow(abs(sin(u.x*3.14159*9.)),10.),b=fbm(u,4,3,6); vec3 w=wor(u,24,5); m.h=.3*f+.3*v*(1.-k)+.4*k*w.x; m.c=mix(cA,cB,clamp(u.y+.5*(b-.5),0.,1.)); m.c=mix(m.c,cC,v*.25*(1.-k)); m.c*=.86+.28*f; m.r=.52+.2*f; m.m=0.; m.ao=1.-.3*k*w.x; return m; }`,
    /* рябь на воде */
    water: `M mat(vec2 u){ M m; float a=fbm(u+.05*vec2(fbm(u,5,3,1),0.),ivec2(5,9),4,2),b=1.-abs(2.*fbm(u,ivec2(9,14),4,9)-1.); m.h=.6*a+.4*b*b; m.c=mix(cA,cB,m.h); m.r=.07; m.m=0.; m.ao=1.; return m; }`
  };
  const cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1), scn = new THREE.Scene(), quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2));
  quad.frustumCulled = false; scn.add(quad);
  const VS = `in vec3 position; in vec2 uv; out vec2 vUv; void main(){ vUv=uv; gl_Position=vec4(position.xy,0.,1.); }`;
  const aniso = Math.min(8, renderer.capabilities.getMaxAnisotropy()), cache = {}, api = { gen: 0, keep: 0 };
  const lin = h => new THREE.Color(h);
  function shoot(mat, w, h, srgb, rep, mip = true) {
    const rt = new THREE.WebGLRenderTarget(w, h, { depthBuffer: false, generateMipmaps: mip, minFilter: mip ? THREE.LinearMipmapLinearFilter : THREE.LinearFilter, magFilter: THREE.LinearFilter, wrapS: rep, wrapT: rep, anisotropy: aniso, colorSpace: srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace });
    quad.material = mat; const o = renderer.getRenderTarget(); renderer.setRenderTarget(rt); renderer.render(scn, cam); renderer.setRenderTarget(o); rt.texture.userData = { rt }; return rt.texture;
  }
  function bake(name, c, o = {}) {
    const id = name + c + JSON.stringify(o); if (cache[id]) { cache[id].gen = api.gen; if (api.keep) cache[id].keep = 1; return cache[id] }
    const s = o.hq ? 512 : size < 1024 && o.size ? 256 : o.size || size, m = new THREE.RawShaderMaterial({ glslVersion: THREE.GLSL3, vertexShader: VS, fragmentShader: LIB + SRC[name] + END, depthTest: false, depthWrite: false,
      uniforms: { pass: { value: 0 }, px: { value: s }, bump: { value: o.bump ?? 1 }, k: { value: o.k || 0 }, cA: { value: lin(c[0]) }, cB: { value: lin(c[1]) }, cC: { value: lin(c[2]) } } });
    const out = {}; ['map', 'normalMap', 'orm'].forEach((n, i) => { m.uniforms.pass.value = i; m.uniformsNeedUpdate = true; out[n] = shoot(m, s, s, i === 0, THREE.RepeatWrapping) }); m.dispose();
    out.gen = api.gen; out.keep = api.keep; return cache[id] = out;
  }
  const all = [];
  /* текстуры прошлых глав освобождаем: на телефоне мало видеопамяти */
  function purge() { const dead = new Set(); for (const k in cache) { const o = cache[k]; if (o.keep || o.gen === api.gen) continue; for (const n of ['map', 'normalMap', 'orm']) { dead.add(o[n]); o[n].userData.rt.dispose() } delete cache[k] } for (let i = all.length - 1; i >= 0; i--)if (all[i].map && dead.has(all[i].map)) { all[i].dispose(); all.splice(i, 1) } }
  /* готовый MeshStandard/Physical-материал со всеми картами */
  function mat(name, colors, o = {}, extra = {}) {
    const t = bake(name, colors, o), phys = extra.clearcoat || extra.sheen || extra.iridescence;
    const m = new THREE[phys ? 'MeshPhysicalMaterial' : 'MeshStandardMaterial']({ map: t.map, normalMap: t.normalMap, roughnessMap: t.orm, metalnessMap: t.orm, aoMap: t.orm, roughness: 1, metalness: 1, ...extra });
    if (o.ns) m.normalScale.setScalar(o.ns); m.userData.env = extra.envMapIntensity ?? 1; all.push(m); return m;
  }
  /* небо-задник: градиент, солнце или луна, облака, звёзды */
  function sky(p) {
    const m = new THREE.RawShaderMaterial({ glslVersion: THREE.GLSL3, vertexShader: VS, depthTest: false, depthWrite: false, fragmentShader: LIB + `
uniform vec3 top,mid,hor,cl1,cl2; uniform vec4 sun; uniform float cloud,star,moon,asp;
void main(){ vec2 u=vUv; vec3 c=mix(hor,mid,smoothstep(0.,.42,u.y)); c=mix(c,top,smoothstep(.3,1.,u.y)); vec2 q=(u-sun.xy)*vec2(asp,1.);
 if(star>0.){ vec3 w=wor(u*vec2(asp,1.)*.25,64,3); float s=smoothstep(.075*w.z,.0,w.x)*smoothstep(.15,.5,u.y); c+=s*star*vec3(1.,.95,.8); }
 float d=length(q); c+=vec3(1.,.8,.5)*exp(-d*7.)*sun.w*.45; float disc=smoothstep(sun.z,sun.z*.965,d); if(moon>0.) disc*=smoothstep(sun.z*.86,sun.z*.92,length(q-vec2(sun.z*.42,sun.z*.18))); c=mix(c,vec3(1.,.93,.76),disc*sun.w);
 vec2 w=u*vec2(asp*.45,1.); float n=0.; for(int i=0;i<3;i++){ float fi=float(i),y=.34+fi*.19; vec2 z=vec2(w.x+fi*.37,(w.y-y)*2.6+.5); float b=fbm(vec2(z.x,z.y*.6+fi*.3),ivec2(5,4),6,3+i*9); float band=exp(-pow((w.y-y)*9.,2.)); float a=smoothstep(.6-.16*band,.68-.1*band,b)*band*cloud; float li=smoothstep(-.02,.07,b-fbm(vec2(z.x-.012,z.y*.6+fi*.3+.02),ivec2(5,4),6,3+i*9)); c=mix(c,mix(cl2,cl1,li),a*.85); }
 c+=(hs(ivec2(u*4096.),ivec2(4096),1)-.5)/255.; outC=vec4(c,1.); }`,
      uniforms: { pass: { value: 0 }, px: { value: 1 }, bump: { value: 1 }, k: { value: 0 }, cA: { value: lin('#000') }, cB: { value: lin('#000') }, cC: { value: lin('#000') }, top: { value: lin(p.top) }, mid: { value: lin(p.mid) }, hor: { value: lin(p.hor) }, cl1: { value: lin(p.c1 || '#fff') }, cl2: { value: lin(p.c2 || '#ccc') }, sun: { value: new THREE.Vector4(...(p.sun || [0, 0, .01, 0])) }, cloud: { value: p.cloud || 0 }, star: { value: p.star || 0 }, moon: { value: p.moon || 0 }, asp: { value: p.asp || 2 } } });
    const t = shoot(m, 2048, 1024, true, THREE.ClampToEdgeWrapping, false); m.dispose(); return t;
  }
  return Object.assign(api, { bake, mat, sky, all, purge, names: Object.keys(SRC) });
};
