/* Частицы на видеокарте. Положения, скорости и цвета лежат в трёх текстурах; каждый кадр шейдер
   считает для всех сразу: гравитацию, вихревой ветер, отскок от рельефа, притяжение к фонарю
   и ударную волну от звона. Процессор только присылает заявки «вспышка здесь, столько-то штук». */
window.makeParticles = function (THREE, R, side, noise3) {
  'use strict';
  const N = side * side, float = !!R.getContext().getExtension('EXT_color_buffer_float'), type = float ? THREE.FloatType : THREE.HalfFloatType, E = 12;
  const mk = () => { const t = new THREE.WebGLMultipleRenderTargets(side, side, 3, { type, format: THREE.RGBAFormat, minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter, depthBuffer: false }); t.texture.forEach(q => { q.generateMipmaps = false }); return t };
  let a = mk(), b = mk(), head = 0, first = true;
  const v4 = n => Array.from({ length: n }, () => new THREE.Vector4());
  const U = { tP: { value: null }, tV: { value: null }, tC: { value: null }, tN: { value: noise3 }, tH: { value: null }, hs: { value: new THREE.Vector2(1, 1) }, dt: { value: 0 }, t: { value: 0 }, amb: { value: .5 }, th: { value: 0 }, cen: { value: new THREE.Vector3() }, box: { value: new THREE.Vector3(16, 8, 16) }, init: { value: 1 }, lamp: { value: new THREE.Vector4() }, ring: { value: new THREE.Vector4(0, 0, 0, 99) }, n: { value: 0 }, eA: { value: v4(E) }, eB: { value: v4(E) }, eC: { value: v4(E) } };
  const sim = new THREE.RawShaderMaterial({ glslVersion: THREE.GLSL3, depthTest: false, depthWrite: false, uniforms: U, vertexShader: 'in vec3 position; void main(){ gl_Position=vec4(position.xy,0.,1.); }', fragmentShader: `
precision highp float; precision highp int; precision highp sampler3D;
layout(location=0) out vec4 oP; layout(location=1) out vec4 oV; layout(location=2) out vec4 oC;
uniform sampler2D tP,tV,tC,tH; uniform sampler3D tN; uniform vec2 hs; uniform float dt,t,amb,init; uniform int th,n; uniform vec3 cen,box; uniform vec4 lamp,ring,eA[${E}],eB[${E}],eC[${E}];
uint u; float r(){ u=u*747796405u+2891336453u; uint w=((u>>((u>>28)+4u))^u)*277803737u; w=(w>>22)^w; return float(w)/4294967295.; }
vec3 dir(){ float z=r()*2.-1.,a=r()*6.2832,s=sqrt(1.-z*z); return vec3(s*cos(a),z,s*sin(a)); }
vec3 curl(vec3 p){ vec3 e=vec3(.09,0.,0.); vec3 a=texture(tN,p+e.xyy).xyz-texture(tN,p-e.xyy).xyz,b=texture(tN,p+e.yxy).xyz-texture(tN,p-e.yxy).xyz,c=texture(tN,p+e.yyx).xyz-texture(tN,p-e.yyx).xyz; return vec3(b.z-c.y,c.x-a.z,a.y-b.x)*3.; }
float ground(vec2 p){ if(p.x<0.||p.y<0.||p.x>=hs.x||p.y>=hs.y) return -50.; return texelFetch(tH,ivec2(p),0).r; }
void main(){ ivec2 q=ivec2(gl_FragCoord.xy); int id=q.y*${side}+q.x; u=uint(id)*1973u+uint(t*997.)*9277u+26699u; r(); r();
 vec4 P=texelFetch(tP,q,0),V=texelFetch(tV,q,0),C=texelFetch(tC,q,0); int NA=int(amb*float(${N}));
 if(init>.5){ P=vec4(0.,-99.,0.,0.); V=vec4(0.); C=vec4(0.); }
 if(id<NA){ /* фоновые: пыльца, светлячки, лепестки, искры свечей */
  vec3 d=P.xyz-cen; if((P.w<=0.&&(P.w>-.9||r()<.01))||init>.5||abs(d.x)>box.x||abs(d.z)>box.z){ P.xyz=cen+vec3((r()*2.-1.)*box.x,(r()*1.3-.35)*box.y,(r()*2.-1.)*box.z); P.w=2.+r()*6.; if(init>.5) P.w*=r(); V=vec4(0.); float k=r(),g=ground(P.xz);
   if(th==0){ if(k<.45){ C=vec4(1.2,.72,.36,.014+.014*r()); V.w=10.; } else P.w=-1.; }
   else if(th==1){ if(k<.35){ C=vec4(.3,1.3,.95,.028+.02*r()); V.w=11.; } else if(k<.5){ C=vec4(1.9,.62,.4,.04+.03*r()); V.w=11.; if(g>-1.) P.y=g+r()*1.5; } else { C=vec4(.35,.62,.6,.018); V.w=10.; } }
   else if(th==2){ if(k<.2){ vec3 c=r()<.5?vec3(1.,.42,.36):vec3(1.,.9,.72); C=vec4(c,.045+.035*r()); V.w=6.; P.y=cen.y+box.y*r(); } else { C=vec4(1.,.95,.62,.024); V.w=10.; } }
   else if(th==3){ if(k<.13){ C=vec4(2.6,1.15,.35,.02+.016*r()); V.w=7.; if(g>0.&&g<6.) P.y=g+.2+r(); else P.w=.01; } else { C=vec4(.9,.72,.55,.018); V.w=10.; } }
   else { if(k<.4){ C=vec4(1.7,1.4,.55,.045+.03*r()); V.w=11.; } else { C=vec4(.7,.85,1.,.02); V.w=10.; } } } }
 for(int i=0;i<n;i++){ int s=int(eA[i].w),c=int(eB[i].x),k=id-s; if(k<0) k+=${N}-NA; if(id>=NA&&k>=0&&k<c){ vec3 d=dir(); int ty=int(eB[i].y); float sp=eB[i].z*(.35+r()*.9); P.xyz=eA[i].xyz+d*.12; V.xyz=d*sp; V.y+=eB[i].w*(.4+r()); V.w=float(ty); C.rgb=eC[i].rgb*(.75+.5*r());
   if(ty==1){ P.w=.5+r()*.7; C.a=.035+r()*.04; C.rgb*=2.6; } else if(ty==2){ P.w=.35+r()*.45; C.a=.16+r()*.16; } else if(ty==3){ P.w=.6+r()*.5; C.a=.04+r()*.06; } else if(ty==4){ P.w=.7+r()*1.1; C.a=.03+r()*.04; C.rgb*=2.; } else if(ty==5){ P.w=1.4+r()*1.6; C.a=.06+r()*.09; C.rgb*=1.1; } else if(ty==6){ P.w=1.+r()*.7; C.a=.03+r()*.04; } else { P.w=.5+r()*.8; C.a=.12+r()*.2; } } }
 if(P.w>0.){ int ty=int(V.w+.5); vec3 w=curl(P.xyz*.045+vec3(0.,t*.015,0.)); float gr=0.,dr=1.,fl=0.;
  if(ty==1){ gr=9.; dr=1.2; fl=2.; } else if(ty==2){ gr=-1.; dr=3.5; fl=2.; } else if(ty==3){ gr=16.; dr=.6; } else if(ty==4){ gr=-.6; dr=2.2; fl=9.; } else if(ty==5){ gr=17.; dr=.35; } else if(ty==6){ gr=1.4; dr=1.5; fl=6.; } else if(ty==7){ gr=-1.6; dr=1.5; fl=5.; } else if(ty==8){ gr=.6; dr=2.6; fl=5.; } else if(ty==10){ fl=1.6; dr=1.; } else if(ty==11){ fl=3.2; dr=1.4; }
  V.xyz+=w*fl*dt; V.y-=gr*dt; if(th==2&&(ty==6||ty==10)) V.xz+=vec2(1.3,.5)*dt; V.xyz*=exp(-dr*dt);
  if(lamp.w>.05&&(ty==4||ty==10||ty==11)){ vec3 l=lamp.xyz-P.xyz; float d=length(l); if(d<4.6){ V.xyz+=(normalize(l)*3.4+cross(normalize(l),vec3(0.,1.,0.))*4.5)*lamp.w*smoothstep(4.6,1.,d)*smoothstep(.2,.9,d)*dt*2.; } }
  { vec3 l=P.xyz-ring.xyz; float d=length(l); float k=smoothstep(1.,0.,abs(d-ring.w)); V.xyz+=l/max(d,.1)*k*dt*(ty>=10?90.:55.); }
  P.xyz+=V.xyz*dt; P.w-=dt; float g=ground(P.xz); if(g>-40.&&P.y<g+.03&&P.y>g-.8){ P.y=g+.03; if(ty==5||ty==1||ty==3){ V.y=abs(V.y)*.42; V.xz*=.65; } else V.y=max(V.y,.05); } if(ty==3&&P.y<-.2) P.w=0.; }
 oP=P; oV=V; oC=C; }` });
  const cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1), sc = new THREE.Scene(), tri = new THREE.Mesh(new THREE.BufferGeometry(), sim); tri.geometry.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-1, -1, 0, 3, -1, 0, -1, 3, 0]), 3)); tri.frustumCulled = false; sc.add(tri);
  const g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0]), 3)); g.setIndex([0, 1, 2, 0, 2, 3]); g.instanceCount = N;
  const D = { tP: { value: null }, tV: { value: null }, tC: { value: null }, sun: { value: new THREE.Vector3(1, 1, 1) } };
  const mesh = new THREE.Mesh(g, new THREE.ShaderMaterial({ glslVersion: THREE.GLSL3, uniforms: D, transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, vertexShader: `
uniform highp sampler2D tP,tV,tC; out vec2 q; out vec4 c; flat out int ty;
void main(){ ivec2 i=ivec2(gl_InstanceID%${side},gl_InstanceID/${side}); vec4 P=texelFetch(tP,i,0),V=texelFetch(tV,i,0),C=texelFetch(tC,i,0); ty=int(V.w+.5); q=position.xy; if(P.w<=0.||C.a<=0.){ gl_Position=vec4(2.,2.,2.,1.); c=vec4(0.); return; }
 float f=smoothstep(0.,.35,P.w); if(ty>=10||ty==6) f*=smoothstep(8.,7.2,P.w); vec4 m=viewMatrix*vec4(P.xyz,1.); if(ty>=10||ty==6) f*=smoothstep(5.,11.,-m.z); float s=(ty>=10||ty==6?.72:1.)*C.a*(ty==2||ty==8?2.-f:.35+.65*f); vec2 o=position.xy*s;
 if(ty==1||ty==3||ty==7){ vec2 v=(viewMatrix*vec4(V.xyz,0.)).xy; float l=length(v); if(l>.3){ v/=l; o=v*position.x*s*(1.+min(l*.55,5.))+vec2(-v.y,v.x)*position.y*s*.7; } } else if(ty==5||ty==6){ float a=float(gl_InstanceID)*2.4+P.w*(ty==5?9.:2.5),k=ty==6?.35+.65*abs(sin(P.w*3.+a)):1.; o=mat2(cos(a),sin(a),-sin(a),cos(a))*(o*vec2(1.,k*.7)); }
 m.xy+=o; gl_Position=projectionMatrix*m; c=vec4(C.rgb,f); if(ty==11) c.rgb*=.35+.9*pow(.5+.5*sin(P.w*5.+float(gl_InstanceID)),3.); }`, fragmentShader: `
in vec2 q; in vec4 c; flat in int ty; uniform vec3 sun; layout(location=0) out highp vec4 O;
void main(){ float d=dot(q,q); if(ty==5){ if(abs(q.x)+abs(q.y)>1.) discard; float k=.45+.55*step(0.,q.x*.6+q.y); O=vec4(c.rgb*k*(.4+sun),1.)*c.a; return; } if(d>1.) discard; if(ty==6){ O=vec4(c.rgb*(.35+.5*sun),1.)*smoothstep(1.,.8,d)*c.a; return; }
 float a=(1.-d); if(ty==2){ O=vec4(c.rgb*(.25+.35*sun),1.)*a*a*.28*c.a; return; } if(ty==8){ O=vec4(c.rgb*.35,1.)*a*.75*c.a; return; } if(ty==3){ O=vec4(c.rgb*(.4+.5*sun),1.)*a*.8*c.a; return; }
 a*=a; O=vec4(c.rgb*a*c.a,a*.12*c.a); }` })); mesh.frustumCulled = false; mesh.renderOrder = 6;
  const col = new THREE.Color();
  function emit(list) { let k = 0; const NA = Math.floor(U.amb.value * N), M = N - NA, sc_ = N / 9216; for (const e of list) { if (k >= E) break; const n = Math.min(M, Math.max(1, Math.round(e.n * Math.min(2.4, Math.max(.6, sc_))))); U.eA.value[k].set(e.x, e.y, e.z, NA + head); U.eB.value[k].set(n, e.type, e.sp, e.up); col.set(e.c); U.eC.value[k].set(col.r, col.g, col.b, 1); head = (head + n) % M; k++ } U.n.value = k; list.splice(0, k) }
  return { mesh, U, D, float, count: N, reset() { first = true }, dispose() { a.dispose(); b.dispose(); g.dispose(); sim.dispose(); mesh.material.dispose() },
    step(dt, t, list) { U.init.value = first ? 1 : 0; first = false; U.dt.value = Math.min(dt, .05); U.t.value = t; emit(list); U.tP.value = a.texture[0]; U.tV.value = a.texture[1]; U.tC.value = a.texture[2]; const o = R.getRenderTarget(); R.setRenderTarget(b); R.render(sc, cam); R.setRenderTarget(o); [a, b] = [b, a]; D.tP.value = a.texture[0]; D.tV.value = a.texture[1]; D.tC.value = a.texture[2] } };
};
