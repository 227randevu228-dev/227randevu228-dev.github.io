/* Постобработка: кадр рисуется в HDR-текстуру с глубиной, затем
   1) объёмный туман: луч идёт сквозь сцену шагами, на каждом шаге берётся плотность из 3D-шума,
      тень от солнца (отсюда лучи света) и свет фонарей;
   2) motion blur: скорость каждого пикселя от движения камеры и отдельно от движения предметов;
   3) bloom: яркое размывается пирамидой из уменьшенных копий;
   4) сведение: экспозиция, ACES, виньетка, сглаживание краёв. */
window.makePost = function (THREE, R, noise3) {
  'use strict';
  const HF = THREE.HalfFloatType, V2 = (x, y) => new THREE.Vector2(x, y);
  const rt = (w, h, o = {}) => new THREE.WebGLRenderTarget(Math.max(1, w), Math.max(1, h), { type: HF, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, depthBuffer: false, ...o });
  const cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1), sc = new THREE.Scene(), tri = new THREE.Mesh(new THREE.BufferGeometry()); tri.geometry.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-1, -1, 0, 3, -1, 0, -1, 3, 0]), 3)); tri.frustumCulled = false; sc.add(tri);
  const VS = 'in vec3 position; out vec2 v; void main(){ v=position.xy*.5+.5; gl_Position=vec4(position.xy,0.,1.); }', HD = 'precision highp float; precision highp int; precision highp sampler2D; precision highp sampler3D; in vec2 v; out vec4 O;\n';
  const mat = (u, f, d = {}) => new THREE.RawShaderMaterial({ glslVersion: THREE.GLSL3, vertexShader: VS, fragmentShader: HD + f, uniforms: u, defines: d, depthTest: false, depthWrite: false });
  const pass = (m, t) => { tri.material = m; R.setRenderTarget(t); R.render(sc, cam) };
  const un = v => ({ value: v }), M4 = () => un(new THREE.Matrix4()), V = () => un(new THREE.Vector3());

  /* --- объёмный туман --- */
  const fogU = { tD: un(null), tS: un(null), tN: un(noise3), iVP: M4(), shM: M4(), cp: V(), sd: V(), sc: V(), ac: V(), fc: V(), dens: un(.02), base: un(0), fall: un(.3), hor: un(.004), g: un(.6), far: un(60), t: un(0), wind: V(), hasS: un(0), pl: un([0, 1, 2, 3].map(() => new THREE.Vector4())), pc: un([0, 1, 2, 3].map(() => new THREE.Vector3())), fr: un(0), res: un(V2(1, 1)) };
  const FOG = `uniform sampler2D tD,tS; uniform sampler3D tN; uniform mat4 iVP,shM; uniform vec3 cp,sd,sc,ac,fc,wind; uniform float dens,base,fall,hor,g,far,t,hasS,fr; uniform vec4 pl[4]; uniform vec3 pc[4]; uniform vec2 res;
float unp(vec4 q){ return dot(q,vec4(255./256.)/vec4(256.*256.*256.,256.*256.,256.,1.)); }
void main(){ float z=texture(tD,v).r; vec4 h=iVP*vec4(v*2.-1.,z*2.-1.,1.); vec3 p=h.xyz/h.w,d=p-cp; float L=length(d); d/=L; bool sky=z>.99999; float e=min(L,far); vec3 S=vec3(0.); float T=1.;
 float mu=dot(d,sd),ph=(1.-g*g)/(12.566*pow(1.+g*g-2.*g*mu,1.5))*3.; vec3 amb=ac+fc*.5;
#if N>0
 float st=2.5,dt=(e-st)/float(N); if(dt>0.){ float j=fract(52.9829189*fract(dot(gl_FragCoord.xy+fr*5.588,vec2(.06711056,.00583715))));
  for(int i=0;i<N;i++){ float a=st+(float(i)+j)*dt; vec3 q=cp+d*a; float n=texture(tN,q*.034+wind*t).a,n2=texture(tN,q*.11-wind*t*1.6).a; float D=dens*exp(-max(q.y-base,0.)*fall)*max(0.,n*1.9+n2*.7-.75); if(D<1e-5) continue;
   float sh=1.; if(hasS>.5){ vec4 s=shM*vec4(q,1.); s.xyz/=s.w; if(s.x>0.&&s.x<1.&&s.y>0.&&s.y<1.&&s.z<1.) sh=step(s.z-.0025,unp(texture(tS,s.xy))); }
   vec3 li=amb+sc*sh*ph; for(int k=0;k<4;k++){ if(pl[k].w<=0.) continue; float r=distance(q,pl[k].xyz)/pl[k].w; li+=pc[k]*pow(max(0.,1.-r),2.)/(1.+r*r*8.); }
   float ex=exp(-D*dt); S+=T*(1.-ex)*li; T*=ex; if(T<.02) break; } }
#endif
 /* дальняя дымка считается формулой */
 float ld=(sky?far*1.35:L); float yy=max(cp.y+d.y*ld*.5-base,0.); float A=1.-exp(-pow(ld*hor,1.4)*exp(-yy*.02)); if(sky) A*=smoothstep(.2,-.05,d.y); vec3 hz=fc*(1.+sc*.25*pow(max(mu,0.),6.)); S+=T*A*hz; T*=1.-A; O=vec4(S,T); }`;
  let fogM = null, fogN = -1; const blurU = { tF: un(null), tD: un(null), px: un(V2(1, 1)) };
  const lin = 'uniform float zn,zf; float lz(float z){ return zn*zf/(zf-z*(zf-zn)); }\n', zn = un(.1), zf = un(300); blurU.zn = zn; blurU.zf = zf;
  const fogB = mat(blurU, lin + `uniform sampler2D tF,tD; uniform vec2 px; void main(){ float z=lz(texture(tD,v).r),w=0.; vec4 s=vec4(0.); for(int y=-1;y<=2;y++) for(int x=-1;x<=2;x++){ vec2 o=(vec2(x,y)-.5)*px; vec4 f=texture(tF,v+o); float q=lz(texture(tD,v+o).r),k=1./(.02*z+abs(q-z)); s+=f*k; w+=k; } O=s/w; }`);
  const compU = { tC: un(null), tF: un(null), tD: un(null), tA: un(null), hasA: un(0), px: un(V2(1, 1)), pa: un(V2(1, 1)), zn, zf };
  const comp = mat(compU, lin + `uniform sampler2D tC,tF,tD,tA; uniform vec2 px,pa; uniform float hasA; void main(){ float z=lz(texture(tD,v).r),w=0.; vec4 s=vec4(0.); for(int i=0;i<4;i++){ vec2 o=(vec2(float(i&1),float(i>>1))-.5)*px; float q=lz(texture(tD,v+o).r),k=1./(.02*z+abs(q-z)); s+=texture(tF,v+o)*k; w+=k; } s/=w; vec3 c=texture(tC,v).rgb; if(hasA>.5&&z<75.){ float A=0.,W=0.; for(int y=-1;y<=2;y++) for(int x=-1;x<=2;x++){ vec2 o=(vec2(x,y)-.5)*pa; float q=lz(texture(tD,v+o).r),k=1./(.015*z+abs(q-z)); A+=texture(tA,v+o).r*k; W+=k; } A/=W; float l=dot(c,vec3(.3,.59,.11)); A=mix(A,1.,smoothstep(.9,2.6,l)); c*=mix(vec3(A),vec3(1.),vec3(.0,.03,.08)*(1.-A)); } O=vec4(min(c*s.a+s.rgb,vec3(60.)),1.); }`);

  /* --- затенение в углах и у земли (SSAO по буферу глубины) --- */
  const aoU = { tD: un(null), iP: M4(), px: un(V2(1, 1)), pr: un(1), asp: un(1), fr: un(0) }; let aoM = null, aoN = -1;
  const AO = `uniform sampler2D tD; uniform mat4 iP; uniform vec2 px; uniform float pr,asp,fr;
vec3 P(vec2 u){ vec4 h=iP*vec4(u*2.-1.,texture(tD,u).r*2.-1.,1.); return h.xyz/h.w; }
void main(){ vec3 p=P(v); if(-p.z>75.){ O=vec4(1.); return; } vec3 l=P(v-vec2(px.x,0.)),r=P(v+vec2(px.x,0.)),d=P(v-vec2(0.,px.y)),u=P(v+vec2(0.,px.y)); vec3 dx=abs(l.z-p.z)<abs(r.z-p.z)?p-l:r-p,dy=abs(d.z-p.z)<abs(u.z-p.z)?p-d:u-p; vec3 n=normalize(cross(dx,dy));
 const float R=1.15; float s=clamp(R*pr/-p.z,4.*px.y,.16),a=fract(52.9829189*fract(dot(gl_FragCoord.xy+fr*5.588,vec2(.06711056,.00583715))))*6.2831853,o=0.;
 for(int i=0;i<N;i++){ float k=(float(i)+.6)/float(N),t=a+float(i)*2.39996; vec3 q=P(v+vec2(cos(t)/asp,sin(t))*s*k)-p; float m=dot(q,q),c=dot(q,n)-.018-.0012*-p.z,f=max(R*R-m,0.)/(R*R); o+=f*f*max(c,0.)/sqrt(m+.01); }
 O=vec4(clamp(1.-o*3.1/float(N),0.,1.)); }`;

  /* --- motion blur --- */
  const velM = new THREE.ShaderMaterial({ uniforms: { pm: M4(), pVP: M4(), cVP: M4(), tD: un(null), res: un(V2(1, 1)) }, side: THREE.DoubleSide, vertexShader: 'uniform mat4 pm,pVP,cVP; varying vec4 a,b; void main(){ vec4 p=vec4(position,1.); a=cVP*modelMatrix*p; b=pVP*pm*p; gl_Position=a; }', fragmentShader: 'uniform sampler2D tD; uniform vec2 res; varying vec4 a,b; void main(){ if(gl_FragCoord.z>texture2D(tD,gl_FragCoord.xy/res).r+.0004) discard; vec2 k=(a.xy/a.w-b.xy/b.w)*.5; gl_FragColor=vec4(k,0.,1.); }' });
  const mbU = { tC: un(null), tD: un(null), tV: un(null), iVP: M4(), pVP: M4(), k: un(.5), res: un(V2(1, 1)), obj: un(0), fr: un(0) };
  let mbM = null, mbN = -1; const MB = `uniform sampler2D tC,tD,tV; uniform mat4 iVP,pVP; uniform float k,obj,fr; uniform vec2 res;
vec2 vel(vec2 u){ if(obj>.5){ vec4 q=texture(tV,u); if(q.a>.5) return q.xy; } vec4 h=iVP*vec4(u*2.-1.,texture(tD,u).r*2.-1.,1.); vec4 p=pVP*vec4(h.xyz/h.w,1.); return (u*2.-1.-p.xy/p.w)*.5; }
void main(){ vec2 w=vel(v); if(obj>.5) for(int i=0;i<4;i++){ vec2 q=vel(v+vec2(i<2?float(i)*2.-1.:0.,i<2?0.:float(i)*2.-5.)*9./res); if(dot(q,q)>dot(w,w)*1.5) w=mix(w,q,.75); } w*=k; float l=length(w*res); float mx=res.y*.045; if(l>mx) w*=mx/l; if(l<.6){ O=texture(tC,v); return; }
 float j=fract(52.9829189*fract(dot(gl_FragCoord.xy+fr*3.3,vec2(.06711056,.00583715))))-.5; vec3 s=vec3(0.); for(int i=0;i<N;i++) s+=min(texture(tC,v+w*((float(i)+.5+j)/float(N)-.5)).rgb,vec3(12.)); O=vec4(s/float(N),1.); }`;

  /* --- bloom --- */
  const dnU = { t: un(null), px: un(V2(1, 1)), th: un(-1) }, dn = mat(dnU, `uniform sampler2D t; uniform vec2 px; uniform float th; vec3 s(float x,float y){ return min(texture(t,v+vec2(x,y)*px).rgb,vec3(24.)); }
void main(){ vec3 a=s(-1.,-1.)+s(1.,-1.)+s(-1.,1.)+s(1.,1.),b=s(-2.,-2.)+s(2.,-2.)+s(-2.,2.)+s(2.,2.),c=s(0.,-2.)+s(-2.,0.)+s(2.,0.)+s(0.,2.),d=s(0.,0.); vec3 o=a*.125+b*.03125+c*.0625+d*.125; if(th>=0.){ float l=max(o.r,max(o.g,o.b)),q=clamp(l-th+.5,0.,1.); q=q*q*.5; o*=max(q,l-th)/max(l,1e-4); } O=vec4(o,1.); }`);
  const upU = { t: un(null), u: un(null), px: un(V2(1, 1)), k: un(.7) }, up = mat(upU, `uniform sampler2D t,u; uniform vec2 px; uniform float k; void main(){ vec3 s=vec3(0.); for(int y=-1;y<=1;y++) for(int x=-1;x<=1;x++) s+=texture(t,v+vec2(x,y)*px).rgb*float((2-abs(x))*(2-abs(y))); O=vec4(texture(u,v).rgb+s/16.*k,1.); }`);

  /* --- сведение --- */
  const fiU = { tC: un(null), tB: un(null), bl: un(.5), ex: un(1), px: un(V2(1, 1)), lift: V(), sat: un(1.2), vg: un(.24), con: un(.36), tint: V(), t: un(0), aa: un(1) };
  const fin = mat(fiU, `uniform sampler2D tC,tB; uniform float bl,ex,sat,vg,t,aa,con; uniform vec2 px; uniform vec3 lift,tint;
vec3 tm(vec3 x){ x=mat3(.59719,.07600,.02840,.35458,.90834,.13383,.04823,.01566,.83777)*x; x=(x*(x+.0245786)-.000090537)/(x*(.983729*x+.4329510)+.238081); return clamp(mat3(1.60475,-.10208,-.00327,-.53108,1.10813,-.07276,-.07367,-.00605,1.07602)*x,0.,1.); }
vec3 g(vec2 u){ vec3 c=(texture(tC,u).rgb+texture(tB,u).rgb*bl)*ex; c=tm(c); float l=dot(c,vec3(.2126,.7152,.0722)); c=max(mix(vec3(l),c,sat),0.); c=pow(c,vec3(1./2.2)); c=mix(c,c*c*(3.-2.*c),con); float m=dot(c,vec3(.3,.59,.11)); return c+tint*(m-.45)*.5*(1.-abs(m*2.-1.)*.4); }
float lu(vec3 c){ return dot(c,vec3(.299,.587,.114)); }
void main(){ vec3 c=g(v); if(aa>.5){ vec3 a=g(v+vec2(-px.x,-px.y)),b=g(v+vec2(px.x,-px.y)),d=g(v+vec2(-px.x,px.y)),e=g(v+px); float A=lu(a),B=lu(b),D=lu(d),E=lu(e),m=lu(c),mn=min(m,min(min(A,B),min(D,E))),mx=max(m,max(max(A,B),max(D,E)));
  if(mx-mn>.05){ vec2 r=vec2(-((A+B)-(D+E)),(A+D)-(B+E)); float k=1./(min(abs(r.x),abs(r.y))+max((A+B+D+E)*.03125,.0078)); r=clamp(r*k,-8.,8.)*px; vec3 x=.5*(g(v+r*(1./3.-.5))+g(v+r*(2./3.-.5))),y=x*.5+.25*(g(v-r*.5)+g(v+r*.5)); float q=lu(y); c=q<mn||q>mx?x:y; } }
 vec2 q=v-.5; c*=1.-vg*smoothstep(.25,.95,dot(q,q)*2.4); c+=lift*(1.-c)*.5; c+=(fract(sin(dot(gl_FragCoord.xy+t,vec2(12.9898,78.233)))*43758.5453)-.5)/255.; O=vec4(c,1.); }`);

  let main_, a1, fA, fB, vl, ao, bl = [], W = 1, H = 1, Q = { fog: 24, fd: 2, mb: 9, obj: 1, bloom: 6 }, fr = 0;
  const kill = () => { for (const t of [main_, a1, fA, fB, vl, ao, ...bl]) t && t.dispose(); main_ && main_.depthTexture.dispose(); bl = []; ao = null };
  const P = {
    fogU, fiU, velM, set(q) { Q = q; P.size(W, H) },
    size(w, h) { W = Math.max(2, w | 0); H = Math.max(2, h | 0); kill(); const D = new THREE.DepthTexture(W, H, THREE.UnsignedIntType); main_ = rt(W, H, { depthBuffer: true, depthTexture: D, samples: Q.ms || 0 }); if (Q.ao) { ao = rt(W / 2 | 0, H / 2 | 0, { type: THREE.UnsignedByteType, minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter }); if (aoN !== Q.ao) { aoM && aoM.dispose(); aoM = mat(aoU, AO, { N: Q.ao }); aoN = Q.ao } } a1 = rt(W, H); const f = Q.fog ? Q.fd : 4; fA = rt(W / f | 0, H / f | 0); fB = rt(W / f | 0, H / f | 0); vl = Q.obj ? rt(W / 2 | 0, H / 2 | 0, { minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter, depthBuffer: true }) : null; let x = W, y = H; for (let i = 0; i < Q.bloom; i++) { x = x / 2 | 0; y = y / 2 | 0; if (y < 4 || x < 4) break; bl.push([rt(x, y), rt(x, y)]) } bl = bl.flat(); if (fogN !== Q.fog) { fogM && fogM.dispose(); fogM = mat(fogU, FOG, { N: Q.fog }); fogN = Q.fog } if (mbN !== Q.mb && Q.mb) { mbM && mbM.dispose(); mbM = mat(mbU, MB, { N: Q.mb }); mbN = Q.mb } },
    get target() { return main_ },
    /* s: сцена, c: камера, dyn: движущиеся предметы лежат на слое 1 */
    run(S, c, m, o) {
      fr = (fr + 1) % 64; const D = main_.depthTexture; zn.value = c.near; zf.value = c.far; R.setRenderTarget(main_); R.clear(); R.render(S, c); const obj = Q.mb && Q.obj && o.blur > 0;
      if (obj) { velM.uniforms.tD.value = D; velM.uniforms.res.value.set(vl.width, vl.height); velM.uniforms.cVP.value.copy(m.vp); velM.uniforms.pVP.value.copy(m.pvp); const cc = R.getClearColor(new THREE.Color()), ca = R.getClearAlpha(), au = R.shadowMap.autoUpdate; R.shadowMap.autoUpdate = false; R.setClearColor(0, 0); R.setRenderTarget(vl); R.clear(); S.overrideMaterial = velM; c.layers.set(1); R.render(S, c); c.layers.enableAll(); S.overrideMaterial = null; R.setClearColor(cc, ca); R.shadowMap.autoUpdate = au }
      fogU.tD.value = D; fogU.iVP.value.copy(m.ivp); fogU.cp.value.copy(c.position); fogU.fr.value = fr; fogU.res.value.set(fA.width, fA.height); pass(fogM, fA); let F = fA; if (Q.fog) { blurU.tF.value = fA.texture; blurU.tD.value = D; blurU.px.value.set(1 / fA.width, 1 / fA.height); pass(fogB, fB); F = fB }
      if (ao) { aoU.tD.value = D; aoU.iP.value.copy(c.projectionMatrixInverse); aoU.px.value.set(1 / W, 1 / H); aoU.pr.value = c.projectionMatrix.elements[5] * .5; aoU.asp.value = W / H; aoU.fr.value = 0; pass(aoM, ao); compU.tA.value = ao.texture; compU.pa.value.set(1 / ao.width, 1 / ao.height) } compU.hasA.value = ao ? 1 : 0;
      compU.tC.value = main_.texture; compU.tF.value = F.texture; compU.tD.value = D; compU.px.value.set(1 / F.width, 1 / F.height); pass(comp, a1); let cur = a1;
      if (Q.mb && o.blur > 0) { const u = mbU; u.tC.value = a1.texture; u.tD.value = D; u.tV.value = vl ? vl.texture : null; u.obj.value = obj ? 1 : 0; u.iVP.value.copy(m.ivp); u.pVP.value.copy(m.pvp); u.k.value = o.blur; u.res.value.set(W, H); u.fr.value = fr; const nd = P.mbT ||= rt(W, H); if (nd.width !== W || nd.height !== H) nd.setSize(W, H); pass(mbM, nd); cur = nd }
      if (bl.length) { let s = cur.texture, x = W, y = H; for (let i = 0; i < bl.length; i += 2) { dnU.t.value = s; dnU.px.value.set(1 / x, 1 / y); dnU.th.value = i ? -1 : o.th; pass(dn, bl[i]); s = bl[i].texture; x = bl[i].width; y = bl[i].height } let last = bl[bl.length - 2]; for (let i = bl.length - 4; i >= 0; i -= 2) { upU.t.value = last.texture; upU.u.value = bl[i].texture; upU.px.value.set(1 / last.width, 1 / last.height); upU.k.value = o.sp; pass(up, bl[i + 1]); last = bl[i + 1] } fiU.tB.value = last.texture }
      fiU.tC.value = cur.texture; fiU.bl.value = bl.length ? o.bl : 0; fiU.px.value.set(1 / W, 1 / H); fiU.t.value = fr; pass(fin, null)
    }
  };
  return P;
};
