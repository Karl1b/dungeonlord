// WebGL2-Darstellung: niedrige interne Auflösung, Stoffe mit eigenem Glanz, leise Konturen aus dem Tiefenpuffer.
import { textures, LAYERS, FENSTER } from './texturen.js';
import { MODELS, UNIT_MODEL, GRIFF, LEIB, bauen } from './modelle.js';
import { KOERPER } from './figuren.js';
import { FEST } from './einrichtung.js';
import { ROWS, POSE_TEXEL } from './haltung.js';
export const CHUNK = 16, WALL_H = 1.15;
export const LM = 4; // Lichtzellen je Feldkante, wie in licht.rs
const UPPER = 1000;  // Kennung der oberen Netze, wie in mesh.rs
const VEIN_STEP = 12;  // Felder, die ein Puls je Herzschlag zurücklegt
const IS = 8; // Werte je Instanz: x, z, dx, dz, y, Größe, Animation, Aufblitzen

/**
 * Verzug: Jeder Punkt im halben Feldraster ist ein Stück verschoben, dazwischen geradlinig. So stehen Wände, Kanten und
 * Böden leicht schief, ohne dass Nähte aufgehen. Rein optisch, die Simulation rechnet mit geraden Feldern.
 * `schief` rechnet dasselbe für Dinge, die an Wänden hängen.
 */
const WARP = 64, warp = (() => { let r = 88172645; return Uint8Array.from({ length: WARP * WARP * 4 }, () => { r ^= r << 13; r ^= r >>> 17; r ^= r << 5; return r >>> 24; }); })();
export function schief(x, y, z) {
  const r = Math.max(0, y) * 3 / WALL_H, i = Math.floor(r), f = r - i, out = [0, 0, 0];
  for (const [k, w] of [[i, 1 - f], [i + 1, f]]) {
    const u = x * 2 + k * 11, v = z * 2 + k * 19, a = Math.floor(u), b = Math.floor(v), p = u - a, q = v - b;
    for (const [s, t, g] of [[0, 0, (1 - p) * (1 - q)], [1, 0, p * (1 - q)], [0, 1, (1 - p) * q], [1, 1, p * q]])
      for (let c = 0; c < 3; c++) out[c] += w * g * (warp[(((b + t) & 63) * WARP + ((a + s) & 63)) * 4 + c] / 127.5 - 1);
  }
  const m = Math.min(1, r); return [x + out[0] * .07, y + (out[1] - 1) * .012 * (1 - m) + out[1] * .04 * m, z + out[2] * .07];
}
const SCHIEF = `uniform highp sampler2D uWarp;
vec3 schief(vec3 q){ float r=max(0.,q.y)*3./${WALL_H}, i=floor(r), f=r-i, m=min(1.,r); vec2 b=(q.xz*2.+.5)/64., s=vec2(11,19)/64.;
 vec3 d=mix(textureLod(uWarp,b+i*s,0.).xyz,textureLod(uWarp,b+(i+1.)*s,0.).xyz,f)*2.-1.; return q+vec3(d.x*.07,(d.y-1.)*.012*(1.-m)+d.y*.04*m,d.z*.07); }`;

const LIGHT = `
uniform sampler2D uLight, uDir, uAmbient, uTiles, uUmwelt; uniform float uTime, uFog, uN, uAmb, uHand, uMist; uniform vec3 uEye; uniform vec4 uDyn[12]; uniform vec3 uDynC[12];
float vh(vec2 i){ return fract(sin(dot(i,vec2(41.3,289.1)))*4375.85); }
float vn(vec2 p){ vec2 i=floor(p), f=p-i; f=f*f*(3.-2.*f); return mix(mix(vh(i),vh(i+vec2(1,0)),f.x),mix(vh(i+vec2(0,1)),vh(i+vec2(1,1)),f.x),f.y); }
// rauh: Schärfe des Glanzlichts. zL, zT: Lichtfarbe und Lichtrichtung des letzten Aufrufs von lit
float rauh=18.; vec3 zL=vec3(0), zT=vec3(0,1,0);
// Farbe der Lichtkarte, Schattierung nach mittlerer Lichtrichtung und Lampenhöhe
vec3 lit(vec3 c, vec3 p, vec3 n, vec3 s, float ao, float gloss){
  vec4 a=texture(uLight,s.xz/uN); vec3 l=a.rgb*a.rgb*2.5; l/=1.+1.05*max(l.r,max(l.g,l.b));
  vec2 d=(texture(uDir,s.xz/uN).rg*255.-128.)/127.; float lh=a.a*4.05, m=min(1.,length(d));
  vec3 t=normalize(vec3(d.x*1.6,(lh-p.y)*.8+.001,d.y*1.6));
  float nl=dot(n,t)*.5+.5; float sh=mix(.76,nl*nl*1.5,.4+.6*m); float dy=p.y-lh; sh/=1.+dy*dy*.42;
  // Warmes Licht flackert, kaltes nicht
  float warm=clamp((l.r-l.b)*2.,0.,1.); sh*=1.+warm*.11*sin(uTime*9.+s.x*1.3)*sin(uTime*6.7+s.z*1.7);
  l*=mix(vec3(1),vec3(1.12,.94,.76),warm);
  // Ab und zu zieht es: Dann ducken sich in einer Gegend alle Flammen
  float zug=sin(s.x*.37+uTime*.31)+sin(s.z*.33-uTime*.23)+sin((s.x-s.z)*.21+uTime*.47); sh*=1.-smoothstep(2.1,2.75,zug)*warm*(.6+.2*sin(uTime*21.));
  zL=l*min(sh,1.2); zT=t;
  // Glanz zur Lampe hin: je glatter, desto kleiner und härter
  vec3 v=normalize(uEye-p); float hart=.7+rauh*.017, sp=pow(max(0.,dot(n,normalize(t+v))),rauh)*gloss*hart*min(sh,1.);
  vec3 i=texture(uAmbient,s.xz/uN).rgb; i=i*i*2.5;
  float up=n.y>.5?1.:n.y<-.5?.6:.62+.2*abs(n.z);
  vec3 o=l*sh+i*(.55*up)*ao+vec3(.74,.9,1.13)*uAmb*up*ao, gl=vec3(0);
  float e=distance(p,uEye); vec3 h=(uEye-vec3(0,.12,0)-p)/max(e,.01);
  float g=uHand*max(0.,1.-e/6.)*(1.+.07*sin(uTime*11.)); o+=vec3(1.,.57,.26)*(g*g*(.2+.5*max(0.,dot(n,h))))*mix(1.,ao,.6);
  // Bewegte Lichter: Geschosse, Fallen, Zauber
  for(int j=0;j<12;j++){ if(uDyn[j].w<=0.) break; vec3 z=uDyn[j].xyz-p; float r=length(z), f=max(0.,1.-r/uDyn[j].w); f*=f; z/=max(r,.01); o+=uDynC[j]*f*(.35+.65*max(0.,dot(n,z))); gl+=uDynC[j]*f*pow(max(0.,dot(n,normalize(z+v))),rauh)*gloss*hart*.6; }
  return mix(vec3(.008,.011,.017),c*o+min((l*sp*(.7+.9*m)+gl)*ao,vec3(.3+.35*clamp(gloss-.8,0.,1.))),exp(-uFog*e));
}
/** Bodennebel: vier Proben auf dem Sehstrahl. Er steht in engen Gängen und über Wasser und nimmt die Farbe des Lichts an, durch das man blickt. */
vec3 dunst(vec3 c, vec3 p){
  vec2 z=vec2(uTime*.05,-uTime*.034);
  if(uMist<=0.){ vec4 u=texture(uUmwelt,p.xz/uN); float d=smoothstep(.5,-.05,p.y)*(u.b*.5+u.r*.22)*smoothstep(.36,.78,vn(p.xz*.6+z)*.6+vn(p.xz*2.1-z)*.4); vec3 l=texture(uLight,p.xz/uN).rgb; return mix(c,vec3(.05,.062,.075)+l*l*.3,d*.55); }
  vec3 d=p-uEye, sum=vec3(0); float e=length(d), T=1., j=vh(gl_FragCoord.xy*.37);
  for(int i=0;i<4;i++){ vec3 q=uEye+d*((float(i)+j)*.25); vec4 u=texture(uUmwelt,q.xz/uN);
   float a=1.-exp(-e*.05*uMist*exp(-max(0.,q.y)*2.8)*(.3+1.9*u.b+1.1*u.r)*(.35+1.3*vn(q.xz*.9+z*2.)));
   vec3 l=texture(uLight,q.xz/uN).rgb; sum+=T*a*(vec3(.022,.033,.046)+l*l*vec3(.62,.5,.4)); T*=1.-a; }
  return c*T+sum;
}`;

const VS_WORLD = `#version 300 es
precision highp float; precision highp sampler2D;
layout(location=0) in vec4 a; uniform mat4 uVP; uniform float uWall, uRise; uniform vec3 uEye; out vec3 p, pd; out float h; flat out int mat; flat out int k;
${SCHIEF}
float flach(float y){ if(y>${WALL_H}) y=${WALL_H}+(y-${WALL_H})*uRise; return y>0.?y*uWall:y; }
void main(){ int c=int(a.w); mat=c%64; k=c/64; h=a.y;
 // p: gerades Feldraster für Textur, Licht und Markierungen. pd: wie es wirklich steht, relativ zum Auge, für die Normale
 p=vec3(a.x,flach(a.y),a.z); vec3 q=schief(a.xyz); pd=q-uEye; gl_Position=uVP*vec4(q.x,p.y+(q.y-a.y)*uWall,q.z,1); }`;
const FS_WORLD = `#version 300 es
precision highp float; precision highp sampler2DArray;
in vec3 p, pd; in float h; flat in int mat; flat in int k; uniform sampler2DArray uTex, uRel; uniform float uFine; uniform int uDiag; out vec4 o;${LIGHT}
float solid(ivec2 t){ return texelFetch(uTiles,clamp(t,ivec2(0),ivec2(int(uN)-1)),0).r; }
void main(){
 vec3 n=k==0?vec3(0,1,0):k==1?vec3(1,0,0):k==2?vec3(-1,0,0):k==3?vec3(0,0,1):k==4?vec3(0,0,-1):vec3(0,-1,0);
 if(k==5){ vec3 q=cross(dFdx(p),dFdy(p)); float ql=length(q); if(ql>1e-9){ q/=ql; n=q.y>0.?-q:q; } }
 vec3 ns=cross(dFdx(pd),dFdy(pd)); float nq=length(ns); ns=nq>1e-10?ns/nq:n; if(dot(ns,n)<0.) ns=-ns;
 bool boden=k==0||k==5, seite=k>0&&k<5; vec2 uv=boden?p.xz:vec2(k<3?p.z:p.x,-h/${WALL_H});
 float weg=distance(p,uEye), fog=exp(-uFog*weg);
 vec3 tu=k==1||k==2?vec3(0,0,1):vec3(1,0,0), tv=boden?vec3(0,0,1):vec3(0,-1,0), vw=(uEye-p)/weg;
 vec2 u2=uv*.5, tx=u2*128., tw=max(fwidth(tx),1e-4), gx=dFdx(u2), gy=dFdy(u2);
 // Flach gesehen werden Fugen zu dunklen Bildzeilen, deshalb dort weicher abtasten
 float gz=smoothstep(.08,.42,abs(dot(vw,n))), soft=1.+3.*(1.-gz); gx*=soft; gy*=soft;
 // Lava: dunkle Schollen treiben auf der Glut und reißen auf
 if(mat==7){ vec2 q=p.xz*1.7+vec2(sin(uTime*.21+p.z*1.3),uTime*.09)*.35; q+=vn(q*1.6+uTime*.05)*.55; float a=vn(q*1.5), b=vn(q*3.7+9.), r=abs(a-.5)*2.+b*.35, puls=.5+.5*sin(uTime*.9+a*9.);
  float glut=smoothstep(.62,.08,r); vec3 c=mix(vec3(.05,.02,.018)*(.6+b),vec3(1.15,.26,.03),glut); c=mix(c,vec3(1.5,.92,.3),smoothstep(.74,1.,glut)*(.55+.45*puls)); o=vec4(dunst(c*fog,p),glut>.25?.15:0.); return; }
 // Tiefe im Relief: Der Blick gleitet über die Steinkante in die Fuge
 if(uMist>.5&&uFine>1.5&&weg<7.&&mat!=8&&mat<36){ float hh=textureGrad(uRel,vec3(tx/128.,float(mat)),gx,gy).a; tx+=vec2(dot(vw,tu),dot(vw,tv))/max(.4,abs(dot(vw,n)))*(hh-.8)*1.9*(1.-weg/7.); }
 // Scharfe Texel aus der Nähe, geglättet in der Ferne: Übergänge sind immer genau ein Bildpixel breit
 vec2 ta=floor(tx+.5); tx=ta+clamp((tx-ta)/tw,-.5,.5);
 vec3 c; vec4 r3; float lay=float(mat);
 // Naturstein: Ausschnitt der Textur wechselt nach Rauschen. Sonst liegen gleiche Steine nebeneinander in einer Bildzeile.
 if(mat<2||mat==3||mat==4||mat==6||mat==9||mat==10||mat==11||mat==13||mat==19||mat==22||mat==21||mat==29){
  float vi=vn((boden?p.xz:vec2(p.x+p.z+50.,h))*.6+3.)*9., fi=floor(vi), ff=vi-fi;
  vec2 oa=floor(vec2(vh(vec2(fi,3.)),vh(vec2(fi,8.)))*128.)/128., ob=floor(vec2(vh(vec2(fi+1.,3.)),vh(vec2(fi+1.,8.)))*128.)/128.;
  vec3 ca=textureGrad(uTex,vec3(tx/128.+oa,lay),gx,gy).rgb, cb=textureGrad(uTex,vec3(tx/128.+ob,lay),gx,gy).rgb;
  float w=smoothstep(.3,.7,ff+.6*dot(cb-ca,vec3(1))); c=mix(ca,cb,w);
  r3=mix(textureGrad(uRel,vec3(tx/128.+oa,lay),gx,gy),textureGrad(uRel,vec3(tx/128.+ob,lay),gx,gy),w);
 } else if(mat==8){ // Wasser: zwei Wellenzüge kreuzen sich
  vec2 a=vec2(sin(uTime*.5+p.z*2.)*.05,uTime*.03); c=textureGrad(uTex,vec3(u2+a,8.),gx,gy).rgb*1.5; r3=textureGrad(uRel,vec3(u2+a,8.),gx,gy);
  r3.rg=vec2(128./255.)+vec2(sin(p.x*9.+p.z*4.+uTime*1.7)+sin(p.x*-5.+p.z*11.+uTime*1.1),cos(p.z*10.-p.x*3.+uTime*1.4)+sin(p.z*6.+p.x*8.-uTime))*.09; r3.b=1.6;
 } else { c=textureGrad(uTex,vec3(tx/128.,lay),gx,gy).rgb; r3=textureGrad(uRel,vec3(tx/128.,lay),gx,gy); }
 float hoch=r3.a; vec3 ng=n; n=k==5?n:ns; vec2 rv=(r3.rg*255.-128.)/127.*.8*(.3+.7*gz);
 // Umgebung: r nass, g heiß, b Enge, a roher Boden
 vec4 um=texture(uUmwelt,(p+ng*(seite?.3:0.)).xz/uN); bool bild=mat==${FENSTER}||mat==${FENSTER + 1}, stein=mat!=8&&!bild&&uDiag!=4;
 vec2 wp=floor((boden?p.xz:vec2(p.x+p.z,h*.8+p.x-p.z))*24.)/24.; float g1=vn(wp*.41)*.6+vn(wp*1.3+7.)*.4, g2=vn(wp*.27+31.)*.7+vn(wp*3.1)*.3, g3=vn(wp*2.6+13.);
 // Weiche Übergänge: Erde kriecht über den Rand des Pflasters und liegt als Schmutz am Fuß jeder Mauer
 if(stein&&uFine>.5){
  float e=k==0&&(mat==0||mat>13)?smoothstep(.36,.6,um.a+(g3-.5)*.5+(.5-hoch)*.22):seite&&mat!=1&&mat!=6?smoothstep(.19,.02,h-g3*.16+hoch*.05)*.85:0.;
  if(e>.01){ vec2 q=k==0?tx/128.:vec2(tx.x/128.,p.x*.5+h*.5); vec3 er=textureGrad(uTex,vec3(q+.31,1.),gx,gy).rgb*vec3(.86,.82,.78); c=mix(c,er,e); rv*=1.-.5*e; r3.b*=1.-.7*e; hoch=mix(hoch,.5,e); } }
 if(uDiag==4){ c=vec3(.3); rv=vec2(0); r3.b=0.; }
 // Nässe steht in den Fugen, der Stein ringsum wird dunkler, satter und spiegelt. An Lava verkohlt er glasig.
 float nass=0., heiss=0.;
 if(stein&&mat!=9&&mat!=12){
  nass=smoothstep(.2,.62,um.r+(g3-.5)*.3+(.62-hoch)*.3)*step(.02,um.r); heiss=smoothstep(.16,.7,um.g+(g1-.5)*.25)*step(.02,um.g); if(seite){ nass*=smoothstep(1.15,.1,h-g3*.5); heiss*=smoothstep(1.2,.2,h); }
  float dun=max(nass,heiss*.85), L=dot(c,vec3(.3,.59,.11)); c=max(vec3(0),mix(vec3(L),c,1.+.55*dun))*mix(1.,.44,dun);
  c=mix(c,vec3(.055,.085,.035)*(.6+g1),smoothstep(.12,.34,um.r)*smoothstep(.62,.36,um.r)*smoothstep(.62,.35,hoch)*.75);
  r3.b=max(r3.b,dun*(.95+.75*smoothstep(.62,.38,hoch))); rauh=mix(18.,70.,dun); rv*=1.-.75*nass*smoothstep(.6,.3,hoch); }
 n=normalize(n*sqrt(max(.05,1.-dot(rv,rv)))+tu*rv.x+tv*rv.y);
 // Verschattung in Ecken: Abstand zu geschlossenen Nachbarfeldern
 float ao=1.; // Waagerechte Flächen lesen ihr eigenes Feld, Wände das Feld dahinter
 vec3 b=boden?p:p-ng*.02; ivec2 t=ivec2(floor(b.xz));
 if(uFine>.5&&uDiag!=6){
  bool krone=mat>8&&mat<14;
  if(boden){ vec2 f=fract(p.xz), g=1.-f; float w=.46;
   float x0=solid(t+ivec2(-1,0)),x1=solid(t+ivec2(1,0)),z0=solid(t+ivec2(0,-1)),z1=solid(t+ivec2(0,1));
   if(!krone){
    ao*=1.-.6*x0*pow(max(0.,1.-f.x/w),2.); ao*=1.-.6*x1*pow(max(0.,1.-g.x/w),2.); ao*=1.-.6*z0*pow(max(0.,1.-f.y/w),2.); ao*=1.-.6*z1*pow(max(0.,1.-g.y/w),2.);
    vec4 q=vec4(length(f),length(vec2(g.x,f.y)),length(vec2(f.x,g.y)),length(g))/w; q=max(vec4(0),1.-q); q*=q*.45;
    ao*=1.-q.x*(1.-max(x0,z0))*solid(t+ivec2(-1,-1)); ao*=1.-q.y*(1.-max(x1,z0))*solid(t+ivec2(1,-1)); ao*=1.-q.z*(1.-max(x0,z1))*solid(t+ivec2(-1,1)); ao*=1.-q.w*(1.-max(x1,z1))*solid(t+ivec2(1,1));
   } else { // Mauerkrone: Die Kante zum Raum hin ist ausgebrochen und hell gescheuert
    float d=min(min(f.x+x0*9.,g.x+x1*9.),min(f.y+z0*9.,g.y+z1*9.)); c*=1.+.85*smoothstep(.1,.02,d+(g3-.5)*.09)-.3*smoothstep(.12,.2,d)*smoothstep(.34,.2,d); }
  } else ao*=.46+.54*smoothstep(0.,.42,h);
 }
 // Großflächiger Schmutz und alte Blutflecken in Weltkoordinaten, verdeckt die Wiederholung der Textur
 c*=.52+.78*smoothstep(.2,.8,g1); r3.b*=.4+1.2*g2; if(stein) c*=mix(vec3(1.1,.99,.86),vec3(.88,1.,1.12),smoothstep(.3,.7,vn(wp*.13+71.)));
 if((mat<9||mat>35)&&uDiag!=4&&!bild){ float bl=smoothstep(.69,.78,g2)*.75; c=mix(c,c*vec3(.62,.2,.17),bl); r3.b+=bl*.35; }
 // Abgestoßene Steinkanten: Was vorsteht und nach außen kippt, ist blank
 if(stein&&mat!=1&&mat!=6&&mat!=10) c*=1.+.5*smoothstep(.7,.95,hoch)*smoothstep(.1,.45,length(rv))*g3;
 if(seite&&stein){ vec3 lw=texture(uLight,(p+ng*.3).xz/uN).rgb;
  // Ruß über den Flammen, Rinnsale aus den Fugen
  c*=1.-.6*smoothstep(.3,.85,lw.r-lw.b)*smoothstep(.72,1.12,h+g3*.12)*step(h,1.4); float rinn=smoothstep(.62,.8,vn(vec2(floor((k<3?p.z:p.x)*32.)*.33,h*.7+7.)))*smoothstep(-.1,.8,h); c*=1.-.38*rinn; r3.b+=rinn*.5; }
 // Gesims: Zahnfries unter einer glatten Kante
 if(mat==27&&seite&&h>1.06&&h<1.19){ float a=k<3?p.z:p.x; c=vec3(.34,.3,.27)*(.65+.5*g1)*(h>1.145?1.2:h>1.105?.95:.45+.5*step(.4,fract(a*7.))); n=ng; r3.b=.1; }
 vec3 v=lit(c*mix(1.,ao,.6),p,n,p+vec3(ng.x,0,ng.z)*(boden?0.:.16+max(0.,h-1.1)*.45),ao,r3.b); float em=0.;
 // Nasses spiegelt das Licht der Umgebung unter flachem Winkel
 float sp=max(nass*smoothstep(.8,.4,hoch),mat==8?1.:0.); if(sp>0.){ vec3 r=reflect(-vw,n); vec3 l=texture(uLight,(p+r*vec3(.9,0,.9)).xz/uN).rgb; v+=l*l*pow(1.-max(0.,dot(vw,n)),3.)*sp*.85*fog; }
 // Glut in den Rissen neben der Lava
 if(heiss>.2&&k==0){ float r=smoothstep(.34,.16,hoch)*smoothstep(.45,.85,um.g+(g3-.5)*.3); v+=vec3(1.25,.3,.04)*r*(.6+.4*sin(uTime*1.3+g1*20.))*fog; if(r>.4) em=.15; }
 // Kirchenfenster glimmen, als stünde dahinter ein Feuer
 if(bild){ float s=max(c.r,max(c.g,c.b)), b=smoothstep(.05,.3,s-min(c.r,min(c.g,c.b))); v+=c*c*b*(2.3+.35*sin(uTime*1.3+p.x+p.z))*fog; if(b>.5) em=.15; }
 v=dunst(v,p);
 if(uDiag==5) v=c;
 // Markierung und Grabfortschritt je Feld
 if(k<5&&h<${WALL_H}+.01){ vec4 m=texelFetch(uTiles,t,0); int mk=int(m.b*255.+.5); vec2 q=floor(fract(uv)*32.);
  if(m.a>0.){ float g=fract(sin(dot(floor(q/3.),vec2(12.9,78.2)))*43758.5); if(g<m.a*.75) v*=.4; }
  if(mk>0){ float e=min(min(q.x,q.y),min(31.-q.x,31.-q.y)); float pulse=.5+.5*sin(uTime*4.);
   bool lost=m.g>.5; vec3 mc=lost?vec3(.42,.4,.45):mk==1?vec3(1.,.34,.08):vec3(.2,.78,.82); bool hatch=mk==1?mod(q.x+q.y,8.)<2.:mod(q.x-q.y+32.,8.)<2.;
   v=mix(v,mc*(lost?.5:.55+.35*pulse),e<2.?.85:hatch?.5:.18); em=0.; } }
 o=vec4(v,em); }`;

const VS_UNIT = `#version 300 es
precision highp float; precision highp sampler2D;
layout(location=0) in vec4 a; layout(location=1) in vec3 an; layout(location=2) in vec3 ac; layout(location=3) in vec4 i0; layout(location=4) in vec4 i1; layout(location=5) in vec4 ae;
uniform mat4 uVP, uModel; uniform float uTime, uWall, uH, uCrook; uniform sampler2D uPose; uniform vec4 uGrip; uniform vec3 uBody; out vec3 p, n, c; flat out vec3 mid; flat out float fl; flat out int mt; flat out float saat; out vec3 loc; out vec4 kante;
mat2 rot(float g){ float c=cos(g), s=sin(g); return mat2(c,s,-s,c); }
vec3 rx(vec3 v, float a){ float c=cos(a), s=sin(a); return vec3(v.x,v.y*c-v.z*s,v.y*s+v.z*c); }
vec3 ry(vec3 v, float a){ float c=cos(a), s=sin(a); return vec3(v.x*c+v.z*s,v.y,-v.x*s+v.z*c); }
vec3 rz(vec3 v, float a){ float c=cos(a), s=sin(a); return vec3(v.x*c-v.y*s,v.x*s+v.y*c,v.z); }
void main(){ loc=a.xyz; kante=ae; int code=int(a.w+.5), w_=code%8; mt=(code/8)%8; float lose=float(code/64)/15.;
 saat=max(0.,length(i0.zw)-1.02); vec2 d=length(i0.zw)>.01?normalize(i0.zw):vec2(0,1); vec3 q=a.xyz; n=an;
 if(uCrook>0.&&w_<4) q+=(fract(sin(vec3(dot(a.xyz,vec3(127.1,311.7,74.7)),dot(a.xyz,vec3(269.5,183.3,246.1)),dot(a.xyz,vec3(113.5,271.9,124.6))))*43758.5453)-.5)*uCrook*vec3(1.,step(.001,a.y),1.);
 float id=float(gl_InstanceID), ph=uTime*12.+id*2.4; int an_=int(i1.z+1e-3); float H=uH, hip=uBody.x, sh=uBody.y, sx=uBody.z;
 bool hand=w_==3||w_==6, off=w_==5, legs=w_==1||w_==2; float ls=w_==1?-1.:1.;
 // k: 0 an der Hüfte, 1 an der Sohle. knie: Ausbuchtung am Knie. saum: Rock und Kutte schwingen mit
 float k=clamp(1.-q.y/hip,0.,1.), knie=sin(3.1416*k), saum=!legs&&w_==0&&mt==2?k*k:0.;
 if(w_==4){ float w=sin(uTime*11.+id*1.7+a.y*9.); q.x+=.012*w*step(.001,an.y+1.); q.y+=.012*sin(uTime*17.+id);
  // Fackeln: Animation 10 bis 22 ist die Leuchtkraft
  if(an_>=10&&an_<30){ float g=(i1.z-10.)*.1; q=mix(vec3(0,.84,.17),q,g<.03?0.:.3+.7*min(1.15,g)); } }
 if(an_>=100){ // Kopf und lose Teile: Nachhang, Nacken, abgetrennter Kopf, siehe haltung.js
  int r=an_-100; vec4 G=texelFetch(uPose,ivec2(6,r),0), K=texelFetch(uPose,ivec2(7,r),0);
  if(lose>0.){ float L=lose*lose; vec2 wi=G.xy+vec2(sin(uTime*2.3+id+a.y*7.),sin(uTime*3.1+id*1.7+a.y*6.))*.012; q=ry(q,G.z*L); n=ry(n,G.z*L); q.xz+=wi*H*L*1.25; q.y+=L*H*min(.16,length(wi)*.4); }
  if(!hand&&!off&&!legs&&sx>0.){ float hk=smoothstep(sh*1.0,sh*1.16,a.y)*smoothstep(sx*1.15,sx*.7,abs(a.x)); vec3 P=vec3(0,sh*1.04,0); vec3 g=K.xyz*hk; q=rz(ry(rx(q-P,g.x),g.z),g.y)+P; n=rz(ry(rx(n,g.x),g.z),g.y);
   if(K.w>.5&&hk>.45) q=P+(q-P)*.02; if(K.w<-.5){ if(hk<=.45) q=P; q.y-=P.y+.1*H-.35*H; } }
  else if(K.w<-.5) q=vec3(0,.25*H,0);
  if(K.w<-.5){ hand=off=legs=false; saum=0.; }
 } else if(lose>0.){ float L=lose*lose, g=an_==1||an_==9?1.:0.; q.x+=(sin(ph+a.y*4.)*.05*g+sin(uTime*1.9+id+a.y*7.)*.014)*H*L; q.z+=(-.14*g+cos(ph*2.+a.y*3.)*.035*g+sin(uTime*2.6+id*1.7+a.y*6.)*.012)*H*L; q.y+=g*.03*H*L; }
 // Schwingen
 if(w_==7){ float s=sign(a.x), g=.16*sin(uTime*2.6+id)+(an_>=100?texelFetch(uPose,ivec2(5,an_-100),0).z*sin(uTime*13.+id)*.5:0.); vec3 S=vec3(s*.03*H,.74*H,-.07*H); q=ry(q-S,s*g)+S; n=ry(n,s*g); }
 if(an_>=100){
  // Haltung aus haltung.js: ap ay bp by | op oy oz az | tw ln sd cr | z y sp tu | st br kk xx | hl hr fl ro | hx hz ht qu | kn kr kd ko
  int r=an_-100; vec4 A=texelFetch(uPose,ivec2(0,r),0), B=texelFetch(uPose,ivec2(1,r),0), C=texelFetch(uPose,ivec2(2,r),0), D=texelFetch(uPose,ivec2(3,r),0), E=texelFetch(uPose,ivec2(4,r),0), F=texelFetch(uPose,ivec2(5,r),0);
  if(w_==6&&E.w>.5) q=uGrip.xyz;
  if(hand){ vec3 S=vec3(-sx,sh,0);
   if(w_==6){ vec3 v=ry(rx(ry(q-uGrip.xyz,E.y),A.z-uGrip.w),A.w), g=ry(rx(uGrip.xyz-S,A.x),A.y)+S; q=g+v; n=ry(rx(ry(n,E.y),A.z-uGrip.w),A.w); }
   else { q=ry(rx(q-S,A.x),A.y)+S; n=ry(rx(n,A.x),A.y); }
   q.z+=B.w*H; }
  if(off){ vec3 S=vec3(sx,sh,0); q=ry(rx(q-S,B.x),B.y)+S; n=ry(rx(n,B.x),B.y); q.z+=B.z*H; }
  if(legs){ float kick=w_==1?E.z:0., lift=(w_==1?F.x:F.y); q.y*=max(.3,1.-C.w*H/hip); q.z+=(ls*E.x*.55+kick*.48)*H*k+(C.w*1.15+lift*.13)*H*knie; q.y+=(abs(kick)*.34+lift*.1)*H*k; }
  else { q.z-=E.x*saum*H*.12; q.y-=hip; q=rz(rx(ry(q,C.x),C.y),C.z); n=rz(rx(ry(n,C.x),C.y),C.z); q.y+=hip-C.w*H; }
  float qu=texelFetch(uPose,ivec2(6,r),0).w; q*=vec3(1.-qu*.45,1.+qu,1.-qu*.45);
  q.y-=.35*H; q=rz(rx(q,D.w),F.w); q.y+=.35*H; q=ry(q,D.z); n=ry(rz(rx(n,D.w),F.w),D.z);
  q.z+=D.x*H; q.y=max(.004,q.y+D.y*H);
 } else {
  if(an_==1||an_==9){ float s=sin(ph), c0=cos(ph);
   if(legs){ float lift=max(0.,ls*c0); q.z+=ls*s*.2*H*k+lift*.1*H*knie; q.y+=lift*.075*H*k; }
   else { q.z+=s*saum*.05*H; q.y+=abs(c0)*.018*H; if(sx>0.){ if(hand){ vec3 S=vec3(-sx,sh,0); q=rx(q-S,s*.32)+S; n=rx(n,s*.32); } if(off){ vec3 S=vec3(sx,sh,0); q=rx(q-S,-s*.32)+S; n=rx(n,-s*.32); } } } }
  if((an_==2||an_==3)&&hand){ float g=an_==2?sin(uTime*15.+id)*.9:sin(uTime*9.+id)*.75-.9; vec3 S=vec3(-sx,sh,0); q=rx(q-S,g)+S; n=rx(n,g); }
  if(an_==3&&!legs) q.z+=max(0.,sin(uTime*9.+id))*.05;
  if(an_==5){ float s=sin(uTime*7.+id*1.7); if((hand||off)&&sx>0.){ q.y-=sh; q.yz=rot(-1.9+.4*s)*q.yz; q.y+=sh; } q.xz=rot(s*.4)*q.xz; q.y+=abs(s)*.1*H; }
  if(an_==4){ if(sx>0.){ q=vec3(q.x,q.z*.8+.1*H+sin(uTime*2.+id)*.01,.47*H-q.y); n=vec3(an.x,an.z,-an.y); } else { if(legs){ q.y*=.3; q.z+=.12*H*k*sign(q.z); } else q.y-=hip*.72-sin(uTime*2.+id)*.008; } }
  // Wer nur dasteht, atmet
  if(an_==0&&!legs&&H<2.) q.y+=.006*H*sin(uTime*1.9+id*1.3)*smoothstep(hip,sh,q.y);
 }
 q*=i1.y; q.y*=uWall; mat2 R=mat2(d.y,-d.x,d.x,d.y);
 q.xz=R*q.xz; n.xz=R*n.xz; q+=vec3(i0.x,i1.x,i0.y); vec4 g=uModel*vec4(q,1); n=mat3(uModel)*n;
 p=g.xyz; mid=(uModel*vec4(i0.x,i1.x,i0.y,1)).xyz; c=ac; fl=i1.w; gl_Position=uVP*g; }`;
const FS_UNIT = `#version 300 es
precision highp float; in vec3 p,n,c,loc; in vec4 kante; flat in vec3 mid; flat in float fl, saat; flat in int mt; uniform float uEdge, uFig, uKlar, uEigen; uniform highp sampler2DArray uTex; uniform int uDiag; out vec4 o;${LIGHT}
float hs(vec3 v){ return fract(sin(dot(v,vec3(12.99,78.23,37.72)))*43758.5); }
float hn(vec3 v){ vec3 i=floor(v), f=v-i; f=f*f*(3.-2.*f); return mix(mix(mix(hs(i),hs(i+vec3(1,0,0)),f.x),mix(hs(i+vec3(0,1,0)),hs(i+vec3(1,1,0)),f.x),f.y),mix(mix(hs(i+vec3(0,0,1)),hs(i+vec3(1,0,1)),f.x),mix(hs(i+vec3(0,1,1)),hs(i+vec3(1,1,1)),f.x),f.y),f.z); }
// Farbkreis: Drehung um die Grauachse
vec3 dreh(vec3 c, float a){ const vec3 k=vec3(.57735); float s=sin(a), t=cos(a); return max(vec3(0),c*t+cross(k,c)*s+k*dot(k,c)*(1.-t)); }
/** Eigene Palette je Figur: Stoff am stärksten, Haut nur in der Nähe ihres Tons, Metall mit einem Anflug. Knochen, Fels und Moos bleiben, wie sie sind. */
vec3 palette(vec3 c, int m){ vec3 r=fract(saat*vec3(37.3,113.7,251.9)); if(m==7) return c; if(m==5||m==0) return c*(.86+.28*r.x); if(uEigen>.5) return c*(.9+.2*r.x);
 float l=dot(c,vec3(.32,.5,.18)); vec3 t=.5+.32*cos(6.2832*(r.y+vec3(0.,.33,.67))), b=vec3(.62,.5,.36);
 if(m==2) return mix(dreh(c,(r.x-.5)*6.2832)*.8,mix(b,t,.78)*vec3(1.,.84,1.)*(min(l,.22+.35*l)*1.8+.025),.8)*(.5+.65*r.z);
 if(m==3&&l<.07) return c*(.8+.5*r.x);
 if(m==3) return mix(dreh(c,(r.z-.5)*.8),mix(b,t.zxy,.35)*(l*1.7+.02),.5)*(.6+.65*r.x);
 if(m==4) return mix(dreh(c,(r.z-.5)*.7),mix(b,t.yzx,.4)*l*1.8,.2)*(.68+.5*r.y);
 // Haar und Fell bleiben natürlich: schwarz, braun, rot, blond, grau
 if(m==6) return mix(c,mix(mix(vec3(.1,.065,.045),vec3(.85,.6,.3),r.x*r.x),r.y>.8?vec3(.5):vec3(.75,.2,.07),r.y>.8?.75:step(.55,r.y)*.7)*(l*2.1+.12),.6)*(.7+.6*r.z);
 return mix(c,mix(b,t,.5)*l*1.9,.24)*(.75+.45*r.z); }
void main(){ float fog=exp(-uFog*distance(p,uEye)); if(max(c.r,max(c.g,c.b))>1.){ o=vec4(dunst(c*.66*fog,p),.7); return; }
 vec3 m=normalize(n), v=normalize(uEye-p), mg=m; bool figur=uFig>0.;
 // Feines Korn und grobe Flecken. Aus der Ferne ohne Korn, sonst rauscht es.
 float px=length(fwidth(loc)), nah=smoothstep(.03,.008,px); vec3 zelle=floor(loc*64.+.01); float gn=mix(.5,hs(zelle),nah), gb=hn(loc*17.+.3), gs=hn(loc*5.+.7);
 // Krümmung aus dem Bild: positiv an Graten, negativ in Kehlen
 vec3 px1=dFdx(p), py1=dFdy(p), nx1=dFdx(m), ny1=dFdy(m); float kr=clamp((dot(nx1,px1)+dot(ny1,py1))/max(1e-7,dot(px1,px1)+dot(py1,py1))*.035,-1.,1.), grat=smoothstep(.25,.8,kr), kehle=smoothstep(.2,.8,-kr);
 float rand=min(kante.z-abs(kante.x),kante.w-abs(kante.y)); grat=max(grat,step(rand,.0065)*step(.28,gn));
 vec3 cc=figur&&saat>.001?palette(c,mt):c, streu=(vec3(hs(zelle+3.),hs(zelle+7.),hs(zelle+11.))-.5)*nah; float gl=.12, spiegel=0., samt=0., fleisch=0.; rauh=14.;
 float schmutz=figur?smoothstep(.42,0.,loc.y/uFig-.16*gb+.05)*(.55+.45*gs):smoothstep(.12,0.,loc.y)*.35; schmutz=max(schmutz,kehle*.5);
 if(mt==1){ // Metall: spiegelt oben hell, unten dunkel. In Kehlen und Flecken sitzt Rost, Grate sind blank.
  float ro=clamp(smoothstep(.5,.78,gb*.6+gs*.5+kehle*.3)-grat*.8,0.,1.); vec3 kratz=vec3(hs(floor(loc*vec3(120.,14.,120.))),.5,.5)-.5; m=normalize(m+streu*.2+kratz*.22*nah);
  cc=mix(cc,vec3(.3,.13,.05)*(.45+.8*gn)*(.5+1.4*dot(cc,vec3(.4))),ro*.72); cc*=1.+1.1*grat; spiegel=1.-.8*ro; gl=1.5*(1.-.75*ro); rauh=mix(48.,9.,ro); cc*=mix(.6,1.,ro); }
 else if(mt==2){ // Tuch: Fadenlauf, ausgefranste helle Grate, stumpf
  float f=mod(floor(loc.x*96.)+floor(loc.z*96.)+2.*floor(loc.y*96.),4.); cc*=(.8+.26*gn)*(.74+.5*gb)*mix(1.,.82+.12*f,nah); cc=mix(cc,cc*1.5+.015,grat*.55); m=normalize(m+streu*.18); samt=1.; gl=.02; }
 else if(mt==3){ // Leder: Narbung, matt, an Graten hell gescheuert
  float na=hs(floor(loc*46.+vec3(gb*2.))); m=normalize(m+streu*.34+(na-.5)*.16*nah); cc*=(.7+.42*mix(.5,na,nah))*(.72+.5*gb); cc=mix(cc,cc*vec3(1.9,1.65,1.4)+.01,grat*.6); gl=.34; rauh=9.; }
 else if(mt==4){ // Haut: fleckig, Poren, feuchter Glanz, Licht dringt ein
  cc*=(.84+.2*gn)*(.76+.42*gb); cc=mix(cc,cc*vec3(1.12,.72,.66),smoothstep(.45,.8,gs)*.6); cc=mix(cc,cc*vec3(.72,.82,1.),smoothstep(.62,.5,abs(gs-.5)+.45)*.3); m=normalize(m+streu*.16); fleisch=1.; gl=.5; rauh=24.; }
 else if(mt==5){ // Bein: vergilbt, porös, dunkle Risse
  float ri=smoothstep(.05,.0,abs(hn(loc*vec3(26.,9.,26.))-.5)); cc*=(.72+.34*gn)*(.66+.62*gb); cc=mix(cc,cc*vec3(.42,.32,.22),max(ri*.75,kehle*.7)); cc=mix(cc,cc*1.4,grat*.5); fleisch=.35; gl=.24; rauh=20.; m=normalize(m+streu*.14); }
 else if(mt==6){ // Haar, Fell und Holz: Strähnen mit eigenem Glanzstreifen
  float st=figur?hs(floor(vec3(loc.x*80.,loc.y*9.,loc.z*80.))):hn(vec3(loc.x*9.,loc.y*46.,loc.z*30.)+gs*3.); cc*=(.52+.86*mix(.5,st,max(nah,.35)))*(.78+.4*gb); m=normalize(m+(st-.5)*vec3(.42,.1,.42)); if(!figur) cc=mix(cc,cc*1.5,grat*.45); samt=figur?.6:0.; gl=figur?.3:.1; rauh=12.; }
 else if(mt==7){ gl=1.9; rauh=60.; if(!figur&&mg.y>.8) cc*=.35+.5*gb; m=normalize(m+streu*.03); }
 else { cc*=(.74+.36*gn)*(.7+.56*gb); cc=mix(cc,cc*1.45,grat*.6); cc*=1.-.45*kehle; m=normalize(m+streu*.2); }
 // Schmutz zieht von den Füßen hoch und sitzt in Falten
 if(mt!=7) { cc=mix(cc,vec3(.072,.054,.038)*(.6+.8*gn),schmutz*(mt==2||mt==3?.72:.56)); gl*=1.-.7*schmutz; spiegel*=1.-.6*schmutz; }
 // Steinerne Einrichtung trägt dasselbe Mauerwerk wie die Wände
 float hi=max(c.r,max(c.g,c.b)), lo=min(c.r,min(c.g,c.b)); vec3 am=abs(m);
 if(uEdge<.5&&mt==0&&hi<.45&&hi-lo<.09&&uDiag!=4){
  vec2 su=am.y>.6?p.xz:am.x>am.z?vec2(p.z,-p.y):vec2(p.x,-p.y), sx=su*.85, sg=sx*128.;
  cc=c*(.24+dot(textureGrad(uTex,vec3((floor(sg)+.5)/128.,am.y>.6?0.:27.),dFdx(sx),dFdy(sx)).rgb,vec3(1.1)))*vec3(1.04,1.,.95)*(.7+.6*gs)*(1.+.7*grat); }
 vec4 um=texture(uUmwelt,p.xz/uN); float nass=clamp(um.r*1.3-loc.y*(figur?.9:.5),0.,1.); cc*=1.-.4*nass; gl+=nass*.7;
 // Licht nahe der Mitte des Modells lesen, sonst holen Kanten Dunkelheit aus der Wand
 if(figur) cc=pow(cc,vec3(.98))*(1.42+.34*uKlar);
 float vm=max(0.,dot(v,m)), rd=1.-max(0.,dot(v,mg));
 vec3 k=lit(cc*1.15,p,m,mix(p,mid,.55),1.,gl)+cc*(figur?.05+.09*uKlar:.05)*fog; float nl=dot(m,zT)*.5+.5;
 if(spiegel>0.){ vec3 r=reflect(-v,m), him=zL*1.5+vec3(.07,.085,.12)*(1.+uKlar*.8); float horiz=smoothstep(-.22,.12,r.y), band=smoothstep(.1,.4,r.y)*smoothstep(1.,.5,r.y); k=k*.5+cc*spiegel*(him*(horiz*.3+band*1.25)+zL*5.*pow(max(0.,dot(r,zT)),10.)+vec3(.012,.009,.008))*fog; }
 // Streulicht unter der Haut: roter Saum zwischen Licht und Schatten, Durchscheinen im Gegenlicht
 if(fleisch>0.) k+=(cc*vec3(1.25,.3,.16)*smoothstep(.16,.42,nl)*smoothstep(.78,.42,nl)*.6+cc*vec3(1.4,.42,.22)*pow(max(0.,dot(v,-zT)),2.)*rd*rd*.8)*(zL+uAmb*.25)*fleisch*fog;
 if(samt>0.) k+=(cc*1.3+.012)*pow(rd,3.)*samt*(zL*.7+uAmb*.45)*fog;
 // Gegenlicht am Umriss löst Figuren vom dunklen Boden. Nicht auf Flächen, die nach oben zeigen, sonst bleichen Füße und Schultern aus.
 if(figur) k+=(cc*.45+vec3(.045,.062,.09))*pow(rd,3.2-.8*uKlar)*(.62+.6*uKlar)*(1.-.82*smoothstep(.45,.9,mg.y))*smoothstep(0.,.25,loc.y/uFig)*fog;
 // Lack: harte Glanzlichter von oben und den Seiten, tiefes Schwarz dazwischen, heller Saum
 if(mt==7){ vec3 r=reflect(-v,m); float f=1.-vm, flach=figur?1.:mix(1.,.02,smoothstep(.8,.97,mg.y)), a=(smoothstep(.62,.8,r.y)*smoothstep(1.,.86,r.y)+.55*smoothstep(.72,.86,abs(r.x))*step(-.2,r.y))*flach; k+=(vec3(.3,.31,.36)*a+vec3(.2,.19,.25)*f*f*f)*(.35+.65*min(1.,3.*dot(k,vec3(1.))+uKlar*.5))*fog+c*vec3(.4)*step(.2,c.r)*flach; }
 // Blitze und Handlicht dürfen Figuren nicht ausbleichen
 float hk=max(k.r,max(k.g,k.b)), em=0.; k/=1.+1.5*max(0.,hk-.55);
 // fl: 0 bis 1 Treffer, 2 unterkühlt, 3 gefroren, 4 brennt, 5 unter Strom, 6 weiße Silhouette im Augenblick des Treffers
 float l0=dot(k,vec3(.4,.45,.15)), fy=figur?loc.y/uFig:loc.y;
 if(fl>5.5) k=mix(k,vec3(1.05,1.,.92),.86);
 else if(fl>4.5){ // Entladungen kriechen als Adern über den Körper
  float z=floor(uTime*19.), a=abs(hn(loc*vec3(11.,8.,11.)+z*3.7)-.5), b=smoothstep(.055,.0,a)*step(.3,fract(z*.37)); k=k*vec3(.5,.55,.95)+vec3(.05,.06,.18)*rd+vec3(.75,.85,1.7)*b; em=b; }
 else if(fl>3.5){ // Verkohlte Haut, darunter Glut, die nach oben frisst
  float a=hn(loc*vec3(13.,9.,13.)-vec3(0.,uTime*1.9,0.)), b=smoothstep(.52,.76,a+.12*sin(uTime*9.+fy*8.)); k=k*vec3(.5,.36,.3)+vec3(1.35,.42,.05)*b+vec3(.5,.13,.02)*rd*rd*(.7+.3*sin(uTime*17.)); em=b*.8; }
 else if(fl>1.5){ // Reif wächst von den Füßen, gefroren trägt die Figur gebrochene Flächen aus Eis
  float voll=step(2.5,fl), a=hs(floor(loc*vec3(15.)+gs*2.)), w=max(voll,smoothstep(.85,.1,fy-gb*.5)*.8); vec3 eis=mix(vec3(.16,.34,.52),vec3(.72,.92,1.05),a*a)*(.3+l0*2.)+vec3(.35,.5,.6)*(pow(rd,2.)*.7+step(.93,gn)*.6); k=mix(k,eis,w*(.55+.35*voll)); }
 else k=k*(1.+fl*.45)+vec3(.26,.045,.02)*fl*fog;
 k=dunst(k,p); o=vec4(k,em>.5?.7:uEdge); }`;

// Lichthof um Lampen, zur Kamera gedreht
const VS_HALO = `#version 300 es
layout(location=0) in vec4 a; layout(location=1) in vec4 c; uniform mat4 uVP; uniform vec3 uRight, uUp, uEye; uniform float uWall; out vec2 q; flat out vec3 col; flat out vec2 k;
// c.a: Dunst in der Ferne. Negativ steht dort die Deckkraft einer Rauchschwade.
void main(){ q=vec2(gl_VertexID&1,gl_VertexID>>1)*2.-1.; vec3 p=vec3(a.x,a.y*uWall,a.z); p+=normalize(uEye-p)*.12; k=vec2(max(0.,-c.a)*smoothstep(.2,1.,distance(p,uEye)),float(gl_InstanceID%7)); col=c.a<0.?c.rgb*k.x:c.rgb*exp(-c.a*distance(p,uEye)); gl_Position=uVP*vec4(p+(uRight*q.x+uUp*q.y)*a.w,1); }`;
const FS_HALO = `#version 300 es
precision mediump float; in vec2 q; flat in vec3 col; flat in vec2 k; out vec4 o; void main(){ float r=max(0.,1.-length(q)); if(k.x>0.) r=max(0.,r*(1.15+.55*sin(q.x*5.+k.y*1.9+q.y*2.)*sin(q.y*5.4-k.y*2.3+q.x))); else r*=r; o=vec4(col*r,k.x*r); }`;

// Zungen, Rauch, Frost, Schatten und Glut, zur Kamera gedreht und in Flugrichtung gestreckt
const VS_WOLKE = `#version 300 es
layout(location=0) in vec4 a; layout(location=1) in vec4 b; layout(location=2) in vec4 c; uniform mat4 uVP; uniform vec3 uRight, uUp, uEye; uniform float uWall; out vec2 q; flat out vec4 k; out float hoch;
void main(){ q=vec2(gl_VertexID&1,gl_VertexID>>1)*2.-1.; k=b; vec2 v=vec2(dot(c.xyz,uRight),dot(c.xyz,uUp)); float l=length(v); int art=int(b.x+.5);
 vec2 y=art==0?normalize(v*.6+vec2(0,.35)):art>=5&&art!=6&&l>.01?v/l:vec2(0,1), x=vec2(y.y,-y.x); float s=a.w;
 if(art==0) s*=.55+1.1*smoothstep(0.,.25,b.y)*(1.-.45*b.y); else if(art<5||art==6) s*=1.+.3*b.y;
 vec2 e=q*vec2(1.,art==0?1.55+min(.8,l*.5):art==5?1.+min(5.,l*2.2):art==7?1.+min(.9,l*.4):1.)*s; e=x*e.x+y*e.y; vec3 p=vec3(a.x,a.y*uWall,a.z); hoch=q.y; p+=normalize(uEye-p)*min(.1,s*.7);
 gl_Position=uVP*vec4(p+uRight*e.x+uUp*e.y,1); if(distance(p,uEye)<s*1.3) gl_Position=vec4(2,2,2,1); }`;
const FS_WOLKE = `#version 300 es
precision highp float; in vec2 q; flat in vec4 k; in float hoch; uniform float uTime; out vec4 o;
float h(vec2 p){ return fract(sin(dot(p,vec2(12.99,78.23)))*43758.5); }
float n(vec2 p){ vec2 i=floor(p), f=p-i; f=f*f*(3.-2.*f); return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y); }
void main(){ int art=int(k.x+.5); float f=k.y, w=k.w;
 if(art==5||art==7){ float d=1.-length(q); if(d<=0.) discard; vec3 c=art==5?mix(vec3(1.9,1.25,.5),vec3(1.1,.16,.02),f):vec3(.13,.2,.03); o=vec4(c*(art==5?1.-f*f:1.),art==5?.2:1.)*smoothstep(0.,.35,d); return; }
 if(art==0){ // Zunge: unten breit, oben ausgefranst. Das Rauschen zieht nach oben durch und frisst sie auf.
  vec2 s=vec2(q.x*(1.15+.55*q.y),q.y); float g=n(vec2(s.x*2.6+k.z,s.y*1.9-uTime*4.2-k.z))*.62+n(vec2(s.x*6.1-k.z,s.y*4.6-uTime*7.5))*.38;
  float e=(1.-length(vec2(s.x*1.15,s.y*.92+.08)))*1.5+(g-.56)*1.7-f*f*1.05, t=clamp(e*(1.25-.55*f)*w+.1*(1.-f)-.12*max(0.,q.y),0.,1.); float a=smoothstep(.0,.16,e); if(a<=0.) discard;
  vec3 c=mix(vec3(.2,.012,.0),vec3(.72,.12,.006),smoothstep(.0,.34,t)); c=mix(c,vec3(.95,.38,.045),smoothstep(.3,.68,t)); c=mix(c,vec3(1.05,.78,.32),smoothstep(.72,1.,t));
  o=vec4(c*a*(.78-.38*f),a*(.7-.35*f)); return; }
 float g=n(q*2.1+k.z+vec2(0,-uTime*.5))*.6+n(q*4.7-k.z)*.4, e=1.-length(q)+(g-.55)*.95, a=smoothstep(.05,.55,e)*w*smoothstep(0.,.1,f)*pow(1.-f,1.25); if(a<=.004) discard;
 float li=clamp(.5+.38*q.y+(g-.5)*1.1,0.,1.); vec3 c;
 if(art==1) c=mix(vec3(.022,.02,.022),vec3(.13,.115,.105),li)+vec3(.75,.2,.02)*pow(1.-f,7.)*(1.-li);
 else if(art==2) c=mix(vec3(.12,.24,.36),vec3(.62,.86,1.),li)*.75;
 else if(art==3) c=mix(vec3(.06,.05,.042),vec3(.27,.225,.175),li);
 else if(art==4) c=mix(vec3(.008,.003,.016),vec3(.06,.02,.11),li)+vec3(.55,.12,.95)*smoothstep(.32,.05,e)*.45*(1.-f);
 else c=mix(vec3(.07,.002,.003),vec3(.42,.02,.018),li);
 a*=art==2?.5:art==4?.95:art==6?.8:.72; o=vec4(c*a,a); }`;
// Zeichen am Boden: Risse, Runen, Brandflecken, Schleim, Reif, Druckringe, Spalten
const VS_MAL = `#version 300 es
layout(location=0) in vec4 a; layout(location=1) in vec4 b; layout(location=2) in vec4 c; uniform mat4 uVP; out vec2 q; flat out vec4 k; flat out vec3 col; out vec3 p;
void main(){ q=vec2(gl_VertexID&1,gl_VertexID>>1)*2.-1.; k=b; col=c.rgb; float s=sin(a.w), t=cos(a.w); vec2 e=q*a.z*(int(b.x+.5)==6?vec2(.3,1.):vec2(1)); p=vec3(a.x+e.x*t+e.y*s,c.w,a.y-e.x*s+e.y*t); gl_Position=uVP*vec4(p,1); }`;
const FS_MAL = `#version 300 es
precision highp float; in vec2 q; flat in vec4 k; flat in vec3 col; in vec3 p; uniform float uTime; uniform vec3 uEye; out vec4 o;
float h(vec2 v){ return fract(sin(dot(v,vec2(127.1,311.7)))*43758.5); }
float n(vec2 v){ vec2 i=floor(v), f=v-i; f=f*f*(3.-2.*f); return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y); }
float wabe(vec2 v){ vec2 i=floor(v), f=v-i; float a=8., b=8.; for(int y=-1;y<=1;y++) for(int x=-1;x<=1;x++){ vec2 g=vec2(x,y), r=g+vec2(h(i+g+k.z),h(i+g+k.z+7.))*.9-f; float d=dot(r,r); if(d<a){ b=a; a=d; } else b=min(b,d); } return sqrt(b)-sqrt(a); }
float glyphe(vec2 z, float id){ vec2 g=floor(z*vec2(5.,7.)); if(any(lessThan(g,vec2(0)))||g.x>4.||g.y>6.) return 0.; g.x=abs(g.x-2.); return step(.5,h(vec2(g.x+id*3.1,g.y+id*1.7)))*step(.12,fract(z.x*5.))*step(.1,fract(z.y*7.)); }
void main(){ int art=int(k.x+.5); float r=length(q), w=atan(q.x,q.y), e=k.y, f=k.w, bl=.8+.2*sin(uTime*5.+k.z); vec2 m=p.xz;
 if(art==0){ // Risse: Netz aus Bruchkanten plus Strahlen, in der Tiefe glüht es
  float g=n(m*5.+k.z)*.5, d=wabe(m*4.6+vec2(n(m*7.),n(m*7.+9.))*.5), z=floor(w*1.75+g*2.), st=abs(fract(w*1.75+g*2.)-.5)*(r+.12)*1.6+.02*smoothstep(.12,0.,r), weit=e*(.62+.38*h(vec2(z,k.z))), rand=1.-smoothstep(weit*.55,weit+.001,r+g*.2);
  float br=(.014+.05*(1.-r)*(1.-r))*rand, a, hell; if(br<.002) discard; a=max(1.-smoothstep(br*.45,br,d),(1.-smoothstep(br*.3,br*.8,st))*step(r,weit)); hell=(1.-smoothstep(br,br*2.2,d))*(1.-a)*rand; if(a+hell<.01) discard;
  vec3 c=vec3(.006,.005,.005)+col*pow(max(0.,1.-r*1.2),1.8)*(.15+.85*smoothstep(.3,.75,n(m*9.-uTime*.6)))*f*f*a*.85; float al=max(a*min(1.,f*2.),hell*.35*f); o=vec4((a>hell?c:vec3(.16,.14,.12))*al,al); return; }
 if(art==1){ // Runenkreis: zwei Reifen, gegenläufige Schrift, siebenzackiger Stern
  float z=w/6.28318*18.+uTime*.35, id=floor(z), a=0.; a+=smoothstep(.022,.0,abs(r-.94*e))+smoothstep(.014,.0,abs(r-.7*e))+.7*smoothstep(.01,.0,abs(r-.44*e));
  a+=glyphe(vec2(fract(z)*1.25-.12,(r/e-.745)/.15),id+floor(k.z))*(.55+.45*sin(uTime*4.+id*2.3)); float z2=w/6.28318*9.-uTime*.6; a+=.8*glyphe(vec2(fract(z2)*1.4-.2,(r/e-.49)/.17),floor(z2)+31.);
  float s=1.; for(int i=0;i<7;i++){ float g=float(i)*.8976-uTime*.2; s=min(s,abs(dot(q,vec2(sin(g),cos(g)))-.31*e)+step(.71*e,r)); } a+=.75*smoothstep(.014,.0,s); a+=.1*smoothstep(1.,.0,r)*step(r,.94*e);
  o=vec4(col*a*bl*f,a*.18*f); return; }
 if(art==2){ float g=n(m*6.+k.z)*.6+n(m*15.)*.4, a=smoothstep(1.05,.35,r/e+g*.55)*min(1.,f*1.5)*.86, gl=smoothstep(.62,.8,n(m*12.+uTime*.25))*smoothstep(.75,.1,r)*f*f; o=vec4(vec3(.012,.009,.008)*a+col*gl*1.3*a,a); return; }
 if(art==3){ // Schleim: gewölbter Rand, Blasen, harte Glanzlichter
  float g=n(vec2(w*2.2+k.z,3.)) , b=e*(.62+.32*g)-r, a=smoothstep(0.,.02,b); if(a<=0.) discard; float bl2=n(m*13.+vec2(uTime*.25,-uTime*.2)), ho=smoothstep(0.,.14,b);
  float w1=n(m*5.+k.z), gx=n(m*9.+vec2(.09,.0)+uTime*.1)-n(m*9.+uTime*.1); vec3 c=col*mix(.1,.42,bl2*.6+w1*.4)*(.3+.7*ho); c+=vec3(.75,.85,.6)*smoothstep(.07,.13,gx)*smoothstep(.03,.1,b)*.55+vec3(.4,.55,.2)*(1.-smoothstep(.006,.02,abs(b-.035)))*.3; float al=a*min(1.,f*1.6)*.9; o=vec4(c*al,al); return; }
 if(art==4){ // Reif: sechs Äste mit Fiedern
  float s=mod(w+k.z+(n(m*3.+k.z)-.5)*1.1,1.0472)-.5236, x=abs(sin(s))*r, y=cos(s)*r, ast=smoothstep(.022,.005,x), fi=smoothstep(.3,.1,abs(fract((y-x*.9)*9.)-.5))*step(x,(e-y)*.42+.02), g=n(m*22.); float a=(ast+fi*.62+.55*(1.-smoothstep(.1,e,r+.55*n(m*7.)))*smoothstep(.35,.7,g))*step(r,e*(.8+.2*n(vec2(w*3.,k.z))));
  a=clamp(a*(.4+.7*g),0.,1.)*min(1.,f*1.5)*.6; o=vec4(mix(vec3(.12,.3,.48),vec3(.6,.8,.95),g*g)*a*.75,a); return; }
 if(art==5){ float d=(r-e*.9)/.1, a=exp(-d*d)*(.5+.5*n(vec2(w*9.,k.z)))*(1.-e*.75)*f; o=vec4(col*a,a*.25); return; }
 float zi=(n(vec2(q.y*5.+k.z,1.))-.5)*.7+(n(vec2(q.y*17.+k.z,4.))-.5)*.3, vo=step((q.y*.5+.5),e), br=.42*sqrt(max(0.,1.-q.y*q.y))*(.6+.4*n(vec2(q.y*9.,k.z))), d=abs(q.x-zi), a, ra; if(br<.004) discard; a=(1.-smoothstep(br*.7,br,d))*vo; ra=(1.-smoothstep(br,br*1.7,d))*(1.-a)*vo; if(a+ra<.01) discard;
 vec3 c=vec3(.004)+col*pow(1.-clamp(d/br,0.,1.),1.6)*(.35+.9*n(vec2(q.x*4.,q.y*7.-uTime*.7)))*f*f; float al=max(a*min(1.,f*2.),ra*.5*f); o=vec4((a>ra?c:vec3(.17,.15,.125))*al,al); }`;

// Klingenspuren: helle Bänder hinter der Schneide
const VS_SPUR = `#version 300 es
layout(location=0) in vec3 a; layout(location=1) in vec4 c; layout(location=2) in float r; uniform mat4 uVP; out vec4 k; out float v; void main(){ k=c; v=r; gl_Position=uVP*vec4(a,1); }`;
const FS_SPUR = `#version 300 es
precision highp float; in vec4 k; in float v; out vec4 o;
// v: 0 am Griff, 1 an der Spitze. Feine Riefen entlang der Bahn, helle Kante außen
void main(){ float g=floor(v*22.), s=.35+.65*fract(sin(g*91.7)*4375.5); float e=v*v*s*.55+smoothstep(.86,1.,v)*.9; o=vec4(k.rgb*k.a*e,0); }`;

const VS_LINE = `#version 300 es
layout(location=0) in vec3 a; uniform mat4 uVP; uniform vec3 uMin,uMax; void main(){ gl_Position=uVP*vec4(mix(uMin,uMax,a),1); }`;
const FS_LINE = `#version 300 es
precision mediump float; uniform vec3 uCol; out vec4 o; void main(){ o=vec4(uCol,1); }`;

// Lebensbalken in voller Auflösung
const VS_BAR = `#version 300 es
precision highp float; layout(location=0) in vec4 a; layout(location=1) in float kind; uniform mat4 uVP; uniform vec2 uPx, uNF; uniform float uSicht; uniform highp sampler2D uDep; out vec2 q; flat out vec2 f;
float weit(float d){ return uNF.x*uNF.y/(uNF.y-d*(uNF.y-uNF.x)); }
void main(){ q=vec2(gl_VertexID&1,gl_VertexID>>1); vec4 g=uVP*vec4(a.xyz,1);
 // Aus der Sicht des Lords verdecken Wände den Balken. Geprüft wird an Kopf und Brust, damit ein Kerzenständer nicht reicht.
 if(uSicht>.5&&g.w>0.){ bool frei=false; for(int i=0;i<3;i++){ vec4 h=uVP*vec4(a.x,a.y-.12*float(i),a.z,1); vec2 s=h.xy/h.w*.5+.5; if(any(lessThan(s,vec2(0)))||any(greaterThan(s,vec2(1)))) continue; float t=texelFetch(uDep,ivec2(s*vec2(textureSize(uDep,0))),0).r; if(weit(t)>h.w-.3) frei=true; } if(!frei){ gl_Position=vec4(2,2,2,1); return; } }
 g.xy+=(q-vec2(.5,0))*vec2(34.,6.)*uPx*g.w; f=vec2(a.w,kind); gl_Position=g; }`;
const FS_BAR = `#version 300 es
precision mediump float; in vec2 q; flat in vec2 f; out vec4 o;
void main(){ bool rim=q.x<.03||q.x>.97||q.y<.17||q.y>.83; vec3 c=f.y>.5?vec3(.86,.25,.16):vec3(.5,.75,.33); o=vec4(rim?vec3(.05,.04,.05):(q.x-.03)/.94<f.x?c:vec3(.17,.13,.14),1); }`;

// Adern des Herzens. Dieselben Punkte zweimal: als Schlauch und als breiter, additiver Schein darunter.
// Wo ein Held auf Adern tritt, laufen schwarze Pulse von ihm zum Herz (uTrace, siehe World::sense).
const VS_VEIN = `#version 300 es
precision highp float; precision highp sampler2D;
layout(location=0) in vec3 c; layout(location=1) in vec3 s; layout(location=2) in vec3 u; layout(location=3) in vec3 m;
uniform mat4 uVP; uniform float uWall, uBeat, uShine, uFlow, uPanic, uN; uniform sampler2D uTrace; out vec3 p, n; out vec2 q; flat out float far; out float pulse, gift, reiz;
${SCHIEF}
void main(){ float d=m.x, w=m.y; float f=fract(uBeat-d/${VEIN_STEP}.); pulse=(exp(-f*7.)+exp(-(1.-f)*45.))*(1.+.7*uPanic); far=mix(1.,.4,clamp(d/70.,0.,1.)); far=mix(far,1.,uPanic);
 reiz=texture(uTrace,c.xz/uN).r; gift=reiz*pow(.5+.5*cos((uFlow+d/6.5)*6.2832),7.); pulse*=1.-gift*reiz;
 float up=1.-abs(m.z), ww=w*(1.+.85*pulse*far+.3*uPanic)+reiz*(.012+.075*gift); vec3 b=d>2.7?schief(c):c; if(d>2.7) b.y*=uWall;
 p=uShine>.5?b+s*m.z*(ww*2.4+.17+.06*gift)+u*.012:b+s*m.z*ww+u*up*ww*(.8+.15*pulse*far);
 n=s*m.z+u*(up+.15); q=vec2(m.z,d); gl_Position=uVP*vec4(p,1); }`;
const FS_VEIN = `#version 300 es
precision highp float; in vec3 p,n; in vec2 q; flat in float far; in float pulse, gift, reiz; uniform float uShine, uPanic; out vec4 o;${LIGHT}
void main(){ float fog=exp(-uFog*distance(p,uEye)), schwarz=smoothstep(.2,.6,gift), saum=smoothstep(.02,.2,gift)*(1.-schwarz);
 // Schein: Farbe wird addiert, Alpha dunkelt den Boden ab
 if(uShine>.5){ float e=1.-abs(q.x); e*=e; o=vec4((vec3(.62,.055,.03)*(pulse*far*mix(.17,.32,uPanic)*smoothstep(.5,4.5,q.y)+.035+.06*uPanic)*(1.-schwarz)+vec3(.045,.011,.08)*saum)*e*fog,schwarz*.7*smoothstep(0.,.45,e)); return; }
 vec2 cell=floor(vec2(q.x*4.,q.y*18.)); float g=fract(sin(dot(cell,vec2(12.9,78.2)))*43758.5), ring=.5+.5*sin(q.y*34.+q.x*2.), strand=.5+.5*sin(q.x*9.+sin(q.y*5.)*1.6);
 vec3 c=mix(vec3(.10,.018,.024),vec3(.34,.066,.056),g*.35+ring*.25+strand*.4); c=mix(c,vec3(.012,.008,.016),schwarz);
 o=vec4(lit(c,p,normalize(n),p,1.,.9)*(1.-.5*schwarz)+vec3(1.,.13,.055)*pulse*far*mix(.28,.42,uPanic)*mix(.35,1.,smoothstep(.5,4.,q.y))*(1.-schwarz)*(.4+.6*(1.-abs(q.x)))*(.25+.55*strand+.3*g)*fog+vec3(.085,.022,.135)*saum*(.5+.5*strand)*fog,pulse*far*(1.-schwarz)>.75?.15:0.); }`;
// Namensschilder der Räume: bemalte Bretter an der Wand, Beleuchtung aus der Lichtkarte
const VS_SCHILD = `#version 300 es
precision highp float;
layout(location=0) in vec3 a; layout(location=1) in vec3 t; uniform mat4 uVP; uniform float uWall; out vec2 uv; out vec3 p;
// In der Draufsicht kippt das Brett der Kamera entgegen
void main(){ uv=t.xy; float w=(1.-uWall)*2.2; p=vec3(a.x,a.y*uWall+t.z*cos(w),a.z+(.064-t.z)*sin(w)); gl_Position=uVP*vec4(p,1); }`;
const FS_SCHILD = `#version 300 es
precision highp float; in vec2 uv; in vec3 p; uniform sampler2D uBild; out vec4 o;${LIGHT}
void main(){ vec4 c=texture(uBild,uv); if(c.a<.5) discard; float fog=exp(-uFog*distance(p,uEye)); o=vec4(lit(pow(c.rgb,vec3(1.5)),p,vec3(0,.35,.94),p+vec3(0,0,.3),1.,.1)*1.25+c.rgb*c.rgb*.16*fog,.3); }`;
// Weicher Schatten unter Figuren, gibt ihnen Bodenhaftung
const VS_BLOB = `#version 300 es
layout(location=0) in vec4 a; layout(location=1) in vec4 c; uniform mat4 uVP; out vec2 q; flat out float d;
void main(){ q=vec2(gl_VertexID&1,gl_VertexID>>1)*2.-1.; d=c.w; vec2 p=c.xy*(c.z*.5+q.x*(a.w+c.z*.5))+vec2(-c.y,c.x)*q.y*a.w*(1.-.22*max(q.x,0.)*min(1.,c.z*3.)); gl_Position=uVP*vec4(a.x+p.x,a.y,a.z+p.y,1); }`;
const FS_BLOB = `#version 300 es
precision mediump float; in vec2 q; flat in float d; out vec4 o; void main(){ float r=max(0.,1.-length(q)); o=vec4(vec3(1.-d*smoothstep(0.,.75,r)),1); }`;

const VS_POST = `#version 300 es
out vec2 uv; void main(){ uv=vec2(gl_VertexID&1,gl_VertexID>>1)*2.; gl_Position=vec4(uv*2.-1.,0,1); }`;
// Heller Anteil in halber Auflösung, zweimal weichgezeichnet
const FS_BLUR = `#version 300 es
precision highp float; in vec2 uv; uniform sampler2D uCol; uniform vec2 uStep; uniform float uCut; out vec4 o;
void main(){ vec3 s=vec3(0); float w[5]=float[5](.227,.195,.122,.054,.016);
 // Leuchtendes trägt im Alphawert eine Kennung und strahlt immer, alles andere erst ab uCut
 for(int i=-4;i<=4;i++){ vec4 t=texture(uCol,uv+uStep*float(i)); vec3 c=t.rgb; if(uCut>0.){ float m=max(c.r,max(c.g,c.b)), e=t.a>.55&&t.a<.85||t.a>.1&&t.a<.2?.95:0.; c*=max(e,smoothstep(uCut,1.,m)); } s+=c*w[abs(i)]; } o=vec4(s,1); }`;
const FS_POST = `#version 300 es
precision highp float; in vec2 uv; uniform sampler2D uCol,uDep,uGlow,uWeit,uNoise; uniform vec2 uNF; uniform float uLines,uBloom,uEnge,uZeit; uniform vec4 uWelle[6]; uniform int uDiag; out vec4 o;
// Der Tiefenwert selbst ist auf ebenen Flächen linear im Bild. Nur echte Kanten ergeben eine zweite Ableitung.
float dep(ivec2 q){ return texelFetch(uDep,clamp(q,ivec2(0),textureSize(uDep,0)-1),0).r; }
void main(){ ivec2 q=ivec2(gl_FragCoord.xy), gr=textureSize(uCol,0); vec2 off=vec2(0), asp=vec2(float(gr.x)/float(gr.y),1); float spalt=0.;
 // Verzerrung: Druckwellen (w größer null) laufen als Ring nach außen, Hitze (w kleiner null) flimmert
 for(int i=0;i<6;i++){ vec4 w=uWelle[i]; if(w.w==0.) break; vec2 d=(uv-w.xy)*asp; float l=length(d);
  if(w.w>0.){ float b=.035+w.z*.22, a=(l-w.z)/b; a=exp(-a*a)*w.w*.55; off-=d/max(l,.001)*a/asp; spalt+=a; }
  else { float a=smoothstep(w.z,0.,l)*-w.w; off+=vec2(sin(uv.y*95.-uZeit*13.)+sin(uv.y*41.-uZeit*8.),sin(uv.x*70.+uZeit*9.))*a; } }
 ivec2 q0=q; q=clamp(q+ivec2(floor(off*vec2(gr)+.5)),ivec2(0),gr-1); vec4 s=texelFetch(uCol,q,0); vec3 c=s.rgb;
 if(spalt>.002){ ivec2 e=ivec2(floor(off*vec2(gr)*.16+.5)); c.r=texelFetch(uCol,clamp(q+e,ivec2(0),gr-1),0).r; c.b=texelFetch(uCol,clamp(q-e,ivec2(0),gr-1),0).b; }
 if(uLines>.5){ float d=dep(q), k=(uNF.y-uNF.x)/(uNF.y*uNF.x), z=1./max(1e-5,1./uNF.x-d*k);
  float line=0.;
  for(int i=0;i<4;i++){ ivec2 v=i==0?ivec2(1,0):i==1?ivec2(-1,0):i==2?ivec2(0,1):ivec2(0,-1);
   float a=dep(q+v), b=dep(q-v); float g=(2.*d-a-b)*k*z*z; // größer null: Nachbar liegt vor diesem Punkt
   if(a<b&&g>.05+.02*z){ float u=texelFetch(uCol,clamp(q+v,ivec2(0),gr-1),0).a; if(u>.5) line=max(line,.5*smoothstep(.05+.02*z,.12+.05*z,g)); } }
  c*=1.-line; }
 if(uBloom>0.){ vec3 a=texture(uGlow,uv+off).rgb, b=texture(uWeit,uv+off).rgb; c+=(a*.5+b*.75)*uBloom*mix(vec3(1),vec3(1.1,.95,.82),.6); }
 if(any(isnan(c))||any(isinf(c))) c=vec3(0);
 // Enge: Der Rand sinkt ins Schwarze, unregelmäßig wie verrußtes Glas
 vec2 v=uv-.5; float ecke=dot(v*vec2(1.,1.12),v*vec2(1.,1.12)), russ=.5+.25*sin(uv.x*7.+sin(uv.y*5.)*2.)+.25*sin(uv.y*9.-uv.x*3.);
 c*=1.7*(1.-smoothstep(.05,.68,ecke*(1.+.35*russ))*mix(.74,.94,uEnge)); c=max(c,0.); c/=1.+max(vec3(0),c-.7)*.7;
 // Farbstimmung: Schatten kippen ins Kalte, Licht ins Bernsteinfarbene, dazwischen entsättigter Schmutz
 float L=dot(c,vec3(.3,.59,.11)), w=smoothstep(.03,.4,L); vec3 ton=mix(vec3(.83,.96,1.12),vec3(1.12,.98,.82),w); c=mix(vec3(L)*ton,c*mix(vec3(.93,1.,1.08),vec3(1.04,1.,.94),w),.6+.2*w);
 c=pow(max(c-.002,0.),vec3(.95))+vec3(.007,.0085,.0125);
 float ko=texelFetch(uNoise,(q0+ivec2(int(uZeit*13.)*17,int(uZeit*13.)*29))&63,0).r-.5; c*=1.+ko*.1*(1.-w);
 // Begrenzte Palette. Blaues Rauschen statt festem Muster, sonst entstehen in dunklen Flächen Zeilen.
 if(uDiag!=2) c=floor(c*48.+texelFetch(uNoise,q0&63,0).r)/48.;
 o=vec4(c,1); }`;
// Vergrößern: jeder interne Punkt wird genau uScale x uScale Gerätepixel groß, von oben gezählt
const FS_UP = `#version 300 es
precision highp float; uniform sampler2D uCol; uniform int uScale, uH; out vec4 o;
void main(){ ivec2 g=ivec2(gl_FragCoord.xy), q=ivec2(g.x,uH-1-g.y)/uScale; o=vec4(texelFetch(uCol,ivec2(q.x,textureSize(uCol,0).y-1-q.y),0).rgb,1); }`;

/** Rauschen ohne tiefe Frequenzen, 64 x 64, kachelbar */
function blueNoise() {
  const n = 64; let r = 2463534242;
  let v = Float32Array.from({ length: n * n }, () => { r ^= r << 13; r ^= r >>> 17; r ^= r << 5; return (r >>> 0) / 4294967296; });
  for (let it = 0; it < 7; it++) {
    const b = v.map((_, i) => { const x = i % n, y = i / n | 0; let s = 0, w = 0; for (let dy = -2; dy <= 2; dy++) for (let dx = -2; dx <= 2; dx++) { const k = Math.exp(-(dx * dx + dy * dy) / 2.4); s += k * v[((y + dy) & 63) * n + ((x + dx) & 63)]; w += k; } return s / w; });
    const d = v.map((q, i) => q - b[i]), order = [...d.keys()].sort((p, q) => d[p] - d[q]);
    order.forEach((i, r) => { v[i] = r / (n * n); });
  }
  return Uint8Array.from(v, q => q * 255);
}

function program(gl, vs, fs) {
  const p = gl.createProgram();
  for (const [t, s] of [[gl.VERTEX_SHADER, vs], [gl.FRAGMENT_SHADER, fs]]) {
    const h = gl.createShader(t);
    gl.shaderSource(h, s); gl.compileShader(h);
    if (!gl.getShaderParameter(h, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(h));
    gl.attachShader(p, h);
  }
  gl.linkProgram(p);
  if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(p));
  const u = {}, n = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS);
  for (let i = 0; i < n; i++) { const { name } = gl.getActiveUniform(p, i); u[name] = gl.getUniformLocation(p, name); }
  return { p, u };
}
const IDENT = new Float32Array([1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1]);

// Diese Modelle hängen an Wänden und schrumpfen in der Draufsicht mit ihnen
const WALLY = new Set(['fackel', 'rubin', 'kette', 'webe', 'tuer', 'tuer2', 'rahmen', 'treppe', 'b_regal', 'b_fass', 'b_kessel', 'b_grill', 'b_tor', 'kapelle']);

// Hängt an der Decke und ist nur zu sehen, wenn man den Lord steuert
const OVERHEAD = new Set(['leuchter', 'stalaktit']);
// Höhe der Figurenmodelle, bestimmt die Schulter
const GRIP = Object.fromEntries(Object.entries(GRIFF).map(([k, g]) => [UNIT_MODEL[k], g.slice(0, 4)]).concat([['schankmagd', GRIFF[1].slice(0, 4)]]));
const BODY = { ...Object.fromEntries(Object.entries(LEIB).map(([k, b]) => [UNIT_MODEL[k], b])), hand: KOERPER.hand, schankmagd: KOERPER.schankmagd };
// Bauwerk bekommt zarte Konturen, Figuren und Gegenstände kräftige
const SCENERY = new Set(['scholle1', 'scholle2', 'scholle3', 'brocken1', 'brocken2', 'brocken3', 'altar', 'schutt', 'gebein', 'webe', 'kette', 'rahmen', 'treppe', 'stalaktit', 'platte', 'rost', 'leim', 'lache', 'esse', 'regal', 'staender', 'kessel', 'bank', 'kreuz', 'stuhl', 'becken', 'drache', 'spule', 'eisplatte', 'truemmer', 'leine', 'growlampe', ...FEST, 'hebelfuss', 'kandelaber', 'barrikade', 'eisenwehr', 'weihe']);

// Steht schief: Einrichtung und alles Gemauerte
const CROOKED = new Set([...SCENERY, 'zelle', 'tisch', 'fass', 'pult', 'amboss', 'puppe', 'tuer', 'tuer2', 'nest']);

// Diese Figuren behalten ihre Farben, alle anderen bekommen eine eigene Palette
const EIGEN = new Set(['engel', 'erzengel', 'einhorn', 'nachtmahr', 'zellengeist', 'morchling', 'domina', 'dunkelritter']);

/** Modell als Eckenliste. Große Körper zuerst: Aus der Ferne wird nur der vordere Teil gezeichnet. */
/**
 * Eigenschatten backen: Das Modell wird in ein grobes Gitter eingetragen, dann tastet jeder Punkt vor sich, ob dort etwas im Weg ist.
 * Kehlen, Achseln und Falten werden dunkel, freie Kanten bleiben hell.
 */
function backen(v, n) {
  const G = 36, lo = [1e9, 1e9, 1e9], hi = [-1e9, -1e9, -1e9]; for (let i = 0; i < v.length; i += 14) for (let k = 0; k < 3; k++) { lo[k] = Math.min(lo[k], v[i + k]); hi[k] = Math.max(hi[k], v[i + k]); }
  const s = Math.max(hi[0] - lo[0], hi[1] - lo[1], hi[2] - lo[2]) / G || 1, g = new Uint8Array((G + 1) ** 3), zelle = (x, y, z) => { x = (x - lo[0]) / s | 0; y = (y - lo[1]) / s | 0; z = (z - lo[2]) / s | 0; return x < 0 || y < 0 || z < 0 || x > G || y > G || z > G ? -1 : (z * (G + 1) + y) * (G + 1) + x; };
  for (let f = 0; f < n; f++) { const o = f * 56, schein = Math.max(v[o + 7], v[o + 8], v[o + 9]) > 1; if (schein) continue;
    const p = k => [0, 1, 2].map(c => v[o + k * 14 + c]), [a, b, c, d] = [p(0), p(1), p(2), p(3)], m = Math.min(24, Math.ceil(Math.max(Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]), Math.hypot(d[0] - a[0], d[1] - a[1], d[2] - a[2])) / s) + 1);
    for (let i = 0; i <= m; i++) for (let j = 0; j <= m; j++) { const e = i / m, h = j / m, q = zelle(...[0, 1, 2].map(k => (a[k] * (1 - e) + b[k] * e) * (1 - h) + (d[k] * (1 - e) + c[k] * e) * h)); if (q >= 0) g[q] = 1; } }
  const R = [[0, 0, 0], [.75, 0, 0], [-.75, 0, 0], [0, .75, 0], [0, -.75, 0], [0, 0, .75], [0, 0, -.75]];
  for (let i = 0; i < v.length; i += 14) {
    if (Math.max(v[i + 7], v[i + 8], v[i + 9]) > 1) continue; let w = 0, z = 0;
    for (const r of R) { const x = v[i + 4] + r[0], y = v[i + 5] + r[1], q = v[i + 6] + r[2], l = Math.hypot(x, y, q) || 1; if ((x * v[i + 4] + y * v[i + 5] + q * v[i + 6]) / l < .45) continue; z++;
      for (const d of [2, 3.4, 5.4]) { const c = zelle(v[i] + x / l * d * s, v[i + 1] + y / l * d * s, v[i + 2] + q / l * d * s); if (c >= 0 && g[c]) { w += d < 3 ? 1 : d < 5 ? .7 : .4; break; } } }
    const k = 1 - .62 * Math.min(1, w / Math.max(1, z)); v[i + 7] *= k; v[i + 8] *= k; v[i + 9] *= k; }
}
/** grob: höchstens so viele Flächen aus der Ferne. Leuchtendes steht vorn, damit es nie wegfällt */
function netz(teile, grob = 1e9) {
  const v = []; let n = 0, far = 0;
  const list = bauen(teile).map(b => { const p = b.q.flat(), d = [0, 1, 2].map(k => { let a = 1e9, z = -1e9; for (const e of p) { a = Math.min(a, e[k]); z = Math.max(z, e[k]); } return z - a; }); return [b.t === 4 ? 9 : Math.hypot(...d), b]; }).sort((a, b) => b[0] - a[0]), all = list.reduce((s, l) => s + l[1].q.length, 0);
  for (const [size, { q, t, m }] of list) { if (all < 90 || t === 4 || size > .17 && n < grob) far = n + q.length; for (const f of q) { n++; for (const e of f) v.push(e[0], e[1], e[2], t + 8 * m + 64 * Math.round((e[13] ?? 0) * 15), ...e.slice(3, 13)); } }
  const w = new Float32Array(v); if (all > 24) backen(w, n);
  return { v: w, n, far };
}
// Texturen und Netze bleiben im Speicher, damit nach einem Ausfall der Grafikkarte sofort neu aufgebaut werden kann
let bilder = null;
const NETZE = {};
export const LICHTER = 12;
export class Renderer {
  constructor(canvas, gl) {
    this.gl = gl;
    this.canvas = canvas; this.grade = 2; this.stat = { calls: 0, tris: 0, chunks: 0 };
    const dbg = gl.getExtension('WEBGL_debug_renderer_info');
    this.gpu = gl.getParameter(dbg ? dbg.UNMASKED_RENDERER_WEBGL : gl.RENDERER);
    this.world = program(gl, VS_WORLD, FS_WORLD);
    this.unit = program(gl, VS_UNIT, FS_UNIT);
    this.line = program(gl, VS_LINE, FS_LINE);
    this.bar = program(gl, VS_BAR, FS_BAR);
    this.halo = program(gl, VS_HALO, FS_HALO);
    this.spur = program(gl, VS_SPUR, FS_SPUR); this.wolke = program(gl, VS_WOLKE, FS_WOLKE); this.mal = program(gl, VS_MAL, FS_MAL);
    this.pose = this.tex2d(gl.RGBA32F, POSE_TEXEL, ROWS, gl.RGBA, gl.FLOAT, gl.NEAREST);
    this.spuren = { vao: gl.createVertexArray(), buf: gl.createBuffer(), n: 0 };
    gl.bindVertexArray(this.spuren.vao); gl.bindBuffer(gl.ARRAY_BUFFER, this.spuren.buf);
    gl.enableVertexAttribArray(0); [[3, 0], [4, 12], [1, 28]].forEach(([n, o], i) => { gl.enableVertexAttribArray(i); gl.vertexAttribPointer(i, n, gl.FLOAT, false, 32, o); });
    gl.bindVertexArray(null);
    this.blur = program(gl, VS_POST, FS_BLUR);
    this.vein = program(gl, VS_VEIN, FS_VEIN);
    this.blob = program(gl, VS_BLOB, FS_BLOB); this.brett = program(gl, VS_SCHILD, FS_SCHILD); this.schild = { vao: gl.createVertexArray(), buf: gl.createBuffer(), tex: gl.createTexture(), n: 0 };
    gl.bindVertexArray(this.schild.vao); gl.bindBuffer(gl.ARRAY_BUFFER, this.schild.buf); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 24, 0); gl.enableVertexAttribArray(1); gl.vertexAttribPointer(1, 3, gl.FLOAT, false, 24, 12);
    this.up = program(gl, VS_POST, FS_UP);
    this.diag = 0;
    this.post = program(gl, VS_POST, FS_POST);
    gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1);
    gl.enable(gl.CULL_FACE);

    const t = bilder ??= textures(), aniso = gl.getExtension('EXT_texture_filter_anisotropic');
    // Verkleinert wird geglättet, vergrößert hält der Shader die Pixel hart.
    const array = data => {
      const x = gl.createTexture();
      gl.bindTexture(gl.TEXTURE_2D_ARRAY, x);
      gl.texImage3D(gl.TEXTURE_2D_ARRAY, 0, gl.RGBA8, t.size, t.size, LAYERS, 0, gl.RGBA, gl.UNSIGNED_BYTE, data);
      gl.generateMipmap(gl.TEXTURE_2D_ARRAY);
      gl.texParameteri(gl.TEXTURE_2D_ARRAY, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
      gl.texParameteri(gl.TEXTURE_2D_ARRAY, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
      if (aniso) gl.texParameterf(gl.TEXTURE_2D_ARRAY, aniso.TEXTURE_MAX_ANISOTROPY_EXT, Math.min(8, gl.getParameter(aniso.MAX_TEXTURE_MAX_ANISOTROPY_EXT)));
      return x;
    };
    this.tex = array(t.data); this.rel = array(t.relief);
    this.warp = this.tex2d(gl.RGBA8, WARP, WARP, gl.RGBA, gl.UNSIGNED_BYTE, gl.LINEAR);
    gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, WARP, WARP, gl.RGBA, gl.UNSIGNED_BYTE, warp);
    for (const k of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T]) gl.texParameteri(gl.TEXTURE_2D, k, gl.REPEAT);
    this.noise = this.tex2d(gl.R8, 64, 64, gl.RED, gl.UNSIGNED_BYTE, gl.NEAREST);
    gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, 64, 64, gl.RED, gl.UNSIGNED_BYTE, blueNoise());

    [this.fbo, this.outFbo, this.glowA, this.glowB, this.weitA, this.weitB] = [0, 0, 0, 0, 0, 0].map(() => gl.createFramebuffer());
    this.resize(640, 360, 360);

    const Q = 16383, quads = new Uint16Array(Q * 6);
    for (let i = 0; i < Q; i++) quads.set([0, 1, 2, 0, 2, 3].map(k => i * 4 + k), i * 6);
    this.quads = gl.createBuffer();
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, this.quads);
    gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, quads, gl.STATIC_DRAW);
    this.chunks = [];
    this.upper = [];
    this.models = {};
    for (const k in MODELS) { NETZE[k] ??= netz(MODELS[k], BODY[k] ? 620 : undefined); this.models[k] = this.model(NETZE[k]); }
    // Erst danach leeren: Manche Namen teilen sich eine Liste
    for (const k in MODELS) MODELS[k].length = 0;

    this.box = gl.createVertexArray();
    gl.bindVertexArray(this.box);
    const e = [];
    for (let a = 0; a < 8; a++) for (const b of [1, 2, 4]) if (!(a & b)) for (const c of [a, a | b]) e.push(c & 1, c >> 1 & 1, c >> 2 & 1);
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(e), gl.STATIC_DRAW);
    gl.enableVertexAttribArray(0);
    gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 0, 0);

    this.bars = { vao: gl.createVertexArray(), buf: gl.createBuffer(), n: 0 };
    gl.bindVertexArray(this.bars.vao);
    gl.bindBuffer(gl.ARRAY_BUFFER, this.bars.buf);
    [[4, 0], [1, 16]].forEach(([n, o], i) => { gl.enableVertexAttribArray(i); gl.vertexAttribPointer(i, n, gl.FLOAT, false, 20, o); gl.vertexAttribDivisor(i, 1); });
    [this.schwaden, this.male] = [0, 1].map(() => {
      const o = { vao: gl.createVertexArray(), buf: gl.createBuffer(), n: 0 }; gl.bindVertexArray(o.vao); gl.bindBuffer(gl.ARRAY_BUFFER, o.buf);
      for (let i = 0; i < 3; i++) { gl.enableVertexAttribArray(i); gl.vertexAttribPointer(i, 4, gl.FLOAT, false, 48, i * 16); gl.vertexAttribDivisor(i, 1); }
      return o;
    });
    this.halos = { vao: gl.createVertexArray(), buf: gl.createBuffer(), n: 0 };
    gl.bindVertexArray(this.halos.vao);
    gl.bindBuffer(gl.ARRAY_BUFFER, this.halos.buf);
    for (const i of [0, 1]) { gl.enableVertexAttribArray(i); gl.vertexAttribPointer(i, 4, gl.FLOAT, false, 32, i * 16); gl.vertexAttribDivisor(i, 1); }
    this.blobs = { vao: gl.createVertexArray(), buf: gl.createBuffer(), n: 0 };
    gl.bindVertexArray(this.blobs.vao);
    gl.bindBuffer(gl.ARRAY_BUFFER, this.blobs.buf);
    for (const i of [0, 1]) { gl.enableVertexAttribArray(i); gl.vertexAttribPointer(i, 4, gl.FLOAT, false, 32, i * 16); gl.vertexAttribDivisor(i, 1); }
    this.veins = { vao: gl.createVertexArray(), buf: gl.createBuffer(), idx: gl.createBuffer(), cap: 0, n: 0 };
    gl.bindVertexArray(this.veins.vao);
    gl.bindBuffer(gl.ARRAY_BUFFER, this.veins.buf);
    for (const i of [0, 1, 2, 3]) { gl.enableVertexAttribArray(i); gl.vertexAttribPointer(i, 3, gl.FLOAT, false, 48, i * 12); }
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, this.veins.idx);
    this.empty = gl.createVertexArray();
    gl.bindVertexArray(null);
  }

  tex2d(fmt, w, h, format, type, filter) {
    const gl = this.gl, t = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, t);
    gl.texImage2D(gl.TEXTURE_2D, 0, fmt, w, h, 0, format, type, null);
    for (const k of [gl.TEXTURE_MIN_FILTER, gl.TEXTURE_MAG_FILTER]) gl.texParameteri(gl.TEXTURE_2D, k, filter);
    for (const k of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T]) gl.texParameteri(gl.TEXTURE_2D, k, gl.CLAMP_TO_EDGE);
    return t;
  }

  /**
   * Bildgröße setzen. W, H: Ausgabe in Gerätepixeln, want: gewünschte Zeilenzahl intern.
   * Die Vergrößerung ist immer ganzzahlig, damit alle Pixelzeilen gleich hoch sind.
   */
  resize(W, H, want) {
    const gl = this.gl, raw = Math.max(1, H / want), lo = Math.floor(raw);
    const s = this.scale = raw > Math.sqrt(lo * (lo + 1)) ? lo + 1 : lo;
    const w = Math.ceil(W / s), h = Math.ceil(H / s);
    // Jede Zuweisung legt den Bildspeicher neu an, auch bei gleichem Wert
    if (this.canvas.width !== W) this.canvas.width = W;
    if (this.canvas.height !== H) this.canvas.height = H;
    if (this.w === w && this.h === h) return;
    this.w = w; this.h = h;
    for (const t of this.targets ?? []) gl.deleteTexture(t);
    const col = (a, b, f) => this.tex2d(gl.RGBA8, a, b, gl.RGBA, gl.UNSIGNED_BYTE, f), hw = Math.ceil(w / 2), hh = Math.ceil(h / 2);
    this.col = col(w, h, gl.NEAREST); this.dep = this.tex2d(gl.DEPTH_COMPONENT24, w, h, gl.DEPTH_COMPONENT, gl.UNSIGNED_INT, gl.NEAREST);
    this.out = col(w, h, gl.NEAREST); this.glow1 = col(hw, hh, gl.LINEAR); this.glow2 = col(hw, hh, gl.LINEAR); this.weit1 = col(Math.ceil(w / 8), Math.ceil(h / 8), gl.LINEAR); this.weit2 = col(Math.ceil(w / 8), Math.ceil(h / 8), gl.LINEAR);
    this.targets = [this.col, this.dep, this.out, this.glow1, this.glow2, this.weit1, this.weit2];
    for (const [f, c, d] of [[this.fbo, this.col, this.dep], [this.outFbo, this.out], [this.glowA, this.glow1], [this.glowB, this.glow2], [this.weitA, this.weit1], [this.weitB, this.weit2]]) {
      gl.bindFramebuffer(gl.FRAMEBUFFER, f);
      gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, c, 0);
      if (d) gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.TEXTURE_2D, d, 0);
      if (gl.checkFramebufferStatus(gl.FRAMEBUFFER) !== gl.FRAMEBUFFER_COMPLETE) throw new Error('Framebuffer unvollständig');
    }
  }

  chunk() {
    const gl = this.gl, vao = gl.createVertexArray(), buf = gl.createBuffer();
    gl.bindVertexArray(vao);
    gl.bindBuffer(gl.ARRAY_BUFFER, buf);
    gl.enableVertexAttribArray(0);
    gl.vertexAttribPointer(0, 4, gl.FLOAT, false, 0, 0);
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, this.quads);
    gl.bindVertexArray(null);
    return { vao, buf, count: 0 };
  }

  /** Neue Karte: Chunks, Lichtkarte und Feldtextur passend zur Größe anlegen. */
  setMap(n) {
    const gl = this.gl, per = n / CHUNK, U = gl.UNSIGNED_BYTE;
    this.n = n; this.per = per;
    for (const t of [this.light, this.dir, this.ambient, this.tiles, this.trace, this.umwelt]) if (t) gl.deleteTexture(t);
    this.light = this.tex2d(gl.RGBA8, n * LM, n * LM, gl.RGBA, U, gl.LINEAR);
    this.dir = this.tex2d(gl.RG8, n * LM, n * LM, gl.RG, U, gl.LINEAR);
    this.ambient = this.tex2d(gl.RGBA8, n, n, gl.RGBA, U, gl.LINEAR);
    this.tiles = this.tex2d(gl.RGBA8, n, n, gl.RGBA, U, gl.NEAREST);
    this.trace = this.tex2d(gl.R8, n, n, gl.RED, U, gl.LINEAR);
    this.umwelt = this.tex2d(gl.RGBA8, n, n, gl.RGBA, U, gl.LINEAR);
    this.veins.n = 0;
    for (const l of [this.chunks, this.upper]) { while (l.length < per * per) l.push(this.chunk()); l.forEach(c => c.count = 0); }
  }

  model({ v, n, far }) {
    const gl = this.gl;
    const vao = gl.createVertexArray();
    gl.bindVertexArray(vao);
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ARRAY_BUFFER, v, gl.STATIC_DRAW);
    [[0, 4, 0], [1, 3, 16], [2, 3, 28], [5, 4, 40]].forEach(([i, k, o]) => { gl.enableVertexAttribArray(i); gl.vertexAttribPointer(i, k, gl.FLOAT, false, 56, o); });
    const ibuf = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, ibuf);
    for (const i of [0, 1]) { gl.enableVertexAttribArray(3 + i); gl.vertexAttribPointer(3 + i, 4, gl.FLOAT, false, IS * 4, i * 16); gl.vertexAttribDivisor(3 + i, 1); }
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, this.quads);
    gl.bindVertexArray(null);
    return { vao, ibuf, idx: n * 6, far: far * 6, n: 0, cap: 0 };
  }

  /** Instanzen eines Modells setzen. data: flache Liste mit 8 Werten je Instanz. */
  set(name, data) {
    const gl = this.gl, m = this.models[name], n = data.length / IS;
    m.n = n;
    if (!n) return;
    gl.bindBuffer(gl.ARRAY_BUFFER, m.ibuf);
    const f = data instanceof Float32Array ? data : new Float32Array(data);
    if (n > m.cap) { m.cap = Math.max(16, n * 2); gl.bufferData(gl.ARRAY_BUFFER, m.cap * IS * 4, gl.DYNAMIC_DRAW); }
    gl.bufferSubData(gl.ARRAY_BUFFER, 0, f);
  }
  /** Kampfhaltungen: rows Zeilen zu je acht Texeln, siehe haltung.js */
  setPoses(data, rows) {
    const gl = this.gl;
    if (!rows) return;
    gl.bindTexture(gl.TEXTURE_2D, this.pose);
    gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, POSE_TEXEL, rows, gl.RGBA, gl.FLOAT, data, 0);
  }
  /** Klingenspuren: Dreiecke mit x, y, z, r, g, b, Deckkraft, Lage auf der Klinge */
  setSpuren(data) {
    const gl = this.gl;
    this.spuren.n = data.length / 8;
    if (!data.length) return;
    this.strom(this.spuren, data);
  }
  /** Puffer, der jedes Bild neu gefüllt wird: wächst nur bei Bedarf, sonst wird überschrieben */
  strom(o, data) {
    const gl = this.gl, f = data instanceof Float32Array ? data : new Float32Array(data);
    gl.bindBuffer(gl.ARRAY_BUFFER, o.buf);
    if (f.length > (o.cap ?? 0)) { o.cap = Math.max(256, f.length * 2); gl.bufferData(gl.ARRAY_BUFFER, o.cap * 4, gl.DYNAMIC_DRAW); }
    if (f.length) gl.bufferSubData(gl.ARRAY_BUFFER, 0, f);
  }
  setBars(data) {
    const gl = this.gl;
    this.bars.n = data.length / 5;
    this.strom(this.bars, data);
  }
  sub(tex, x, y, w, h, fmt, data) {
    const gl = this.gl;
    gl.bindTexture(gl.TEXTURE_2D, tex);
    gl.texSubImage2D(gl.TEXTURE_2D, 0, x, y, w, h, fmt, gl.UNSIGNED_BYTE, data);
  }
  setTiles(data) { this.sub(this.tiles, 0, 0, this.n, this.n, this.gl.RGBA, data); }
  /** Umgebung je Feld für den Shader: r Nähe zu Wasser, g zu Lava, b Enge, a roher Boden */
  setUmwelt(map, T) {
    const n = this.n, d = new Uint8Array(n * n * 4), offen = t => t >= T.FLOOR, R = 3;
    for (let z = 0; z < n; z++) for (let x = 0; x < n; x++) {
      let w = 0, l = 0, frei = 0, zahl = 0;
      for (let b = -R; b <= R; b++) for (let a = -R; a <= R; a++) {
        const i = x + a, j = z + b; if (i < 0 || j < 0 || i >= n || j >= n) continue;
        const t = map[j * n + i], q = Math.max(0, 1 - Math.hypot(a, b) / 3.4); if (t === T.WATER) w = Math.max(w, q); else if (t === T.LAVA) l = Math.max(l, q);
        if (Math.abs(a) < 3 && Math.abs(b) < 3) { zahl++; if (offen(t)) frei++; }
      }
      const o = (z * n + x) * 4, t = map[z * n + x];
      d[o] = w * 255; d[o + 1] = l * 255; d[o + 2] = offen(t) ? 255 * Math.max(0, Math.min(1, 1.35 - frei / zahl * 2)) : 0; d[o + 3] = t < T.WALL || t === T.FLOOR || t === T.PORTAL || t === T.STAIRS || t === T.LAVA || t === T.WATER ? 255 : 0;
    }
    this.sub(this.umwelt, 0, 0, n, n, this.gl.RGBA, d);
  }
  /** Reiz in den Adern je Feld */
  setTrace(data) { this.sub(this.trace, 0, 0, this.n, this.n, this.gl.RED, data); }
  setAmbient(data) { this.sub(this.ambient, 0, 0, this.n, this.n, this.gl.RGBA, data); }
  /** Ein neu berechneter Block der Lichtkarte, je Chunk einer. */
  setBlock(i, rgba, dir) {
    const k = CHUNK * LM, x = i % this.per * k, y = (i / this.per | 0) * k;
    this.sub(this.light, x, y, k, k, this.gl.RGBA, rgba);
    this.sub(this.dir, x, y, k, k, this.gl.RG, dir);
  }
  /** Adernetz: 12 Werte je Punkt, je vier Punkte ein Viereck, siehe adern.rs */
  setVeins(data) {
    const gl = this.gl, v = this.veins, quads = data.length / 48;
    gl.bindBuffer(gl.ARRAY_BUFFER, v.buf);
    gl.bufferData(gl.ARRAY_BUFFER, data, gl.DYNAMIC_DRAW);
    if (quads > v.cap) {
      v.cap = Math.ceil(quads * 1.5);
      const i = new Uint32Array(v.cap * 6);
      for (let k = 0; k < v.cap; k++) i.set([0, 1, 2, 0, 2, 3].map(q => q + k * 4), k * 6);
      gl.bindVertexArray(v.vao);
      gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, i, gl.DYNAMIC_DRAW);
      gl.bindVertexArray(null);
    }
    v.n = quads * 6;
  }
  /** Schilder: Mitte x, y, z und Text. Alle Bretter liegen untereinander in einer Textur. */
  setSchilder(l) {
    const gl = this.gl, W = 512, H = 64, k = Math.min(32, l.length), b = document.createElement('canvas'), d = [];
    this.schild.n = k * 6; if (!k) return;
    b.width = W; b.height = H * 32; const g = b.getContext('2d');
    for (let i = 0; i < k; i++) {
      const { x, y, z, text } = l[i], o = i * H, breit = Math.min(1.7, .5 + text.length * .042), bp = Math.min(W, breit / 1.7 * W), x0 = (W - bp) / 2;
      // Bretter mit Maserung, Nägeln und eingebrannter Schrift
      for (let q = 0; q < 3; q++) { g.fillStyle = ['#6b4728', '#7a5230', '#62401f'][(q + i) % 3]; g.fillRect(x0 + 3 + (q * 5 + i * 3) % 7, o + 3 + q * 19, bp - 8 - (q * 7) % 9, 18); g.fillStyle = 'rgba(20,10,4,.22)'; for (let m = 0; m < 9; m++) g.fillRect(x0 + 8 + (m * 71 + q * 37 + i * 13) % (bp - 60), o + 6 + q * 19 + m * 5 % 13, 26 + m * 7 % 24, 1); }
      g.fillStyle = '#c9b48a'; for (const [u, v] of [[10, 10], [10, 50], [bp - 14, 10], [bp - 14, 50]]) g.fillRect(x0 + u, o + v, 4, 4);
      g.textAlign = 'center'; g.textBaseline = 'middle'; let px = 34; do g.font = `700 ${px--}px Georgia, 'Times New Roman', serif`; while (px > 14 && g.measureText(text).width > bp - 36);
      g.fillStyle = 'rgba(10,5,2,.75)'; g.fillText(text, W / 2 + 2, o + 34); g.fillStyle = '#f0dca6'; g.fillText(text, W / 2, o + 32);
      const h = 1.7 * H / W / 2, u0 = 0, u1 = 1, v0 = o / b.height, v1 = (o + H) / b.height, e = [[-.85, h, u0, v0], [-.85, -h, u0, v1], [.85, -h, u1, v1], [.85, h, u1, v0]];
      for (const j of [0, 1, 2, 0, 2, 3]) d.push(x + e[j][0], y, z, e[j][2], e[j][3], e[j][1]);
    }
    gl.bindBuffer(gl.ARRAY_BUFFER, this.schild.buf); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(d), gl.STATIC_DRAW);
    gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, this.schild.tex); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE, b); gl.generateMipmap(gl.TEXTURE_2D);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
  }
  /** Schatten unter Figuren: x, y, z, Radius, Richtung x, z, Länge, Stärke */
  setBlobs(data) {
    const gl = this.gl;
    this.blobs.n = data.length / 8;
    this.strom(this.blobs, data);
  }
  /** Flammen, Rauch und Frost sowie Bodenzeichen: je zwölf Zahlen, siehe flammen.js */
  setSchwaden(data) { this.schwaden.n = data.length / 12; this.strom(this.schwaden, data); }
  setMale(data) { this.male.n = data.length / 12; this.strom(this.male, data); }
  /** Lichthöfe: x, y, z, Radius, Farbe, Nebel */
  setHalos(data) {
    const gl = this.gl;
    this.halos.n = data.length / 8;
    this.strom(this.halos, data);
  }
  fill(c, verts) {
    const gl = this.gl;
    gl.bindBuffer(gl.ARRAY_BUFFER, c.buf);
    gl.bufferData(gl.ARRAY_BUFFER, verts, gl.STATIC_DRAW);
    c.count = verts.length / 16 * 6;
  }
  setChunk(i, verts) { this.fill(i >= UPPER ? this.upper[i - UPPER] : this.chunks[i], verts); }

  draw({ vp, eye, near, far, fog, amb, time, cursor, bars, wall = 1, hand = 0, rise = 0, right, up, dyn = [], beat = 0, flow = 0, panic = 0, fern = false, klar = 0, sicht = false, enge = 0, wellen = [] }) {
    const gl = this.gl, stat = this.stat = { calls: 0, tris: 0, chunks: 0 };
    const elements = (count, n = 0) => {
      if (n) gl.drawElementsInstanced(gl.TRIANGLES, count, gl.UNSIGNED_SHORT, 0, n);
      else gl.drawElements(gl.TRIANGLES, count, gl.UNSIGNED_SHORT, 0);
      stat.calls++; stat.tris += count / 3 * (n || 1);
    };
    const dynP = new Float32Array(LICHTER * 4), dynC = new Float32Array(LICHTER * 3);
    dyn.slice(0, [5, 8, LICHTER][this.grade ?? 2]).forEach(([x, y, z, r, c], i) => { dynP.set([x, y, z, r], i * 4); dynC.set(c, i * 3); });
    const use = P => {
      const u = P.u;
      gl.useProgram(P.p);
      gl.uniformMatrix4fv(u.uVP, false, vp);
      gl.uniform1i(u.uLight, 0); gl.uniform1i(u.uDir, 2); gl.uniform1i(u.uAmbient, 3); gl.uniform1i(u.uTiles, 4); gl.uniform1i(u.uWarp, 7); gl.uniform1i(u.uUmwelt, 9); gl.uniform1f(u.uMist, this.grade > 0 ? rise : 0);
      gl.uniform1f(u.uTime, time); gl.uniform1f(u.uFog, fog); gl.uniform1f(u.uN, this.n); gl.uniform1f(u.uAmb, amb); gl.uniform1f(u.uHand, hand); gl.uniform3fv(u.uEye, eye);
      gl.uniform4fv(u['uDyn[0]'], dynP); gl.uniform3fv(u['uDynC[0]'], dynC);
    };
    gl.bindFramebuffer(gl.FRAMEBUFFER, this.fbo);
    gl.viewport(0, 0, this.w, this.h);
    gl.enable(gl.DEPTH_TEST);
    gl.clearColor(0, 0, 0, 0);
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    gl.activeTexture(gl.TEXTURE7); gl.bindTexture(gl.TEXTURE_2D, this.warp); gl.activeTexture(gl.TEXTURE8); gl.bindTexture(gl.TEXTURE_2D, this.trace); gl.activeTexture(gl.TEXTURE9); gl.bindTexture(gl.TEXTURE_2D, this.umwelt);
    gl.activeTexture(gl.TEXTURE5); gl.bindTexture(gl.TEXTURE_2D_ARRAY, this.rel);
    gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D_ARRAY, this.tex);
    [this.light, null, this.dir, this.ambient, this.tiles].forEach((t, i) => { if (t) { gl.activeTexture(gl.TEXTURE0 + i); gl.bindTexture(gl.TEXTURE_2D, t); } });
    gl.activeTexture(gl.TEXTURE0);

    use(this.world);
    gl.uniform1i(this.world.u.uTex, 1); gl.uniform1i(this.world.u.uRel, 5); gl.uniform1i(this.world.u.uDiag, this.diag); gl.uniform1f(this.world.u.uWall, wall); gl.uniform1f(this.world.u.uRise, rise); gl.uniform1f(this.world.u.uFine, this.grade);
    for (let i = 0; i < this.per * this.per; i++) {
      const c = this.chunks[i], x = i % this.per * CHUNK, z = (i / this.per | 0) * CHUNK;
      if (!c.count || !visible(vp, x, z)) continue;
      gl.bindVertexArray(c.vao);
      elements(c.count); stat.chunks++;
      const t = this.upper[i];
      if (rise > 0 && t.count) { gl.bindVertexArray(t.vao); elements(t.count); }
    }

    // Adern: erst der Schein auf dem Boden, dann der Schlauch
    const V = this.veins, tubes = shine => {
      use(this.vein);
      gl.uniform1f(this.vein.u.uWall, wall); gl.uniform1f(this.vein.u.uBeat, beat); gl.uniform1f(this.vein.u.uShine, shine); gl.uniform1f(this.vein.u.uFlow, flow); gl.uniform1f(this.vein.u.uPanic, panic); gl.uniform1i(this.vein.u.uTrace, 8);
      gl.disable(gl.CULL_FACE); gl.bindVertexArray(V.vao);
      if (shine) { gl.enable(gl.BLEND); gl.blendFuncSeparate(gl.ONE, gl.ONE_MINUS_SRC_ALPHA, gl.ZERO, gl.ONE); gl.depthMask(false); }
      gl.drawElements(gl.TRIANGLES, V.n, gl.UNSIGNED_INT, 0); stat.calls++; stat.tris += V.n / 3;
      if (shine) { gl.disable(gl.BLEND); gl.depthMask(true); }
      gl.enable(gl.CULL_FACE);
    };
    if (V.n) { if (this.grade > 0) tubes(1); tubes(0); }
    if (this.blobs.n) {
      gl.useProgram(this.blob.p); gl.uniformMatrix4fv(this.blob.u.uVP, false, vp);
      gl.enable(gl.BLEND); gl.blendFunc(gl.ZERO, gl.SRC_COLOR); gl.depthMask(false); gl.disable(gl.CULL_FACE);
      gl.bindVertexArray(this.blobs.vao); gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, this.blobs.n); stat.calls++;
      gl.disable(gl.BLEND); gl.depthMask(true); gl.enable(gl.CULL_FACE);
    }

    const flach = (P, o) => {
      gl.useProgram(P.p); gl.uniformMatrix4fv(P.u.uVP, false, vp); gl.uniform1f(P.u.uTime, time % 1000); gl.uniform3fv(P.u.uEye, eye); gl.uniform3fv(P.u.uRight, right); gl.uniform3fv(P.u.uUp, up); gl.uniform1f(P.u.uWall, wall);
      gl.enable(gl.BLEND); gl.blendFuncSeparate(gl.ONE, gl.ONE_MINUS_SRC_ALPHA, gl.ZERO, gl.ONE); gl.depthMask(false); gl.disable(gl.CULL_FACE);
      gl.bindVertexArray(o.vao); gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, o.n); stat.calls++; stat.tris += o.n * 2;
      gl.disable(gl.BLEND); gl.depthMask(true); gl.enable(gl.CULL_FACE);
    };
    if (this.male.n) flach(this.mal, this.male);

    use(this.unit);
    const u = this.unit.u;
    gl.uniformMatrix4fv(u.uModel, false, IDENT); gl.uniform1i(u.uTex, 1); gl.uniform1i(u.uDiag, this.diag);
    gl.activeTexture(gl.TEXTURE6); gl.bindTexture(gl.TEXTURE_2D, this.pose); gl.uniform1i(u.uPose, 6); gl.activeTexture(gl.TEXTURE0);
    for (const name in this.models) {
      const m = this.models[name];
      if (!m.n || (rise < .35 && OVERHEAD.has(name))) continue;
      gl.uniform1f(u.uEdge, SCENERY.has(name) ? .3 : 1);
      gl.uniform1f(u.uWall, WALLY.has(name) ? wall : 1); gl.uniform1f(u.uCrook, name === 'altar' ? .06 : CROOKED.has(name) ? .035 : 0); gl.uniform4fv(u.uGrip, GRIP[name] ?? GRIP.lord);
      const b = BODY[name] ?? BODY.lord; gl.uniform1f(u.uH, b.h); gl.uniform3f(u.uBody, b.hip, b.sh, b.sx); gl.uniform1f(u.uFig, BODY[name] ? b.h : 0); gl.uniform1f(u.uKlar, klar); gl.uniform1f(u.uEigen, EIGEN.has(name) ? 1 : 0);
      gl.bindVertexArray(m.vao);
      elements(fern && name !== 'hand' ? m.far : m.idx, m.n);
    }

    if (this.schild.n) {
      use(this.brett); gl.uniform1f(this.brett.u.uWall, wall); gl.uniform1i(this.brett.u.uBild, 6);
      gl.activeTexture(gl.TEXTURE6); gl.bindTexture(gl.TEXTURE_2D, this.schild.tex); gl.activeTexture(gl.TEXTURE0);
      gl.disable(gl.CULL_FACE); gl.bindVertexArray(this.schild.vao); gl.drawArrays(gl.TRIANGLES, 0, this.schild.n); stat.calls++; stat.tris += this.schild.n / 3; gl.enable(gl.CULL_FACE);
    }

    if (this.schwaden.n) flach(this.wolke, this.schwaden);

    if (this.spuren.n) {
      gl.useProgram(this.spur.p); gl.uniformMatrix4fv(this.spur.u.uVP, false, vp);
      gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE); gl.depthMask(false); gl.disable(gl.CULL_FACE);
      gl.bindVertexArray(this.spuren.vao); gl.drawArrays(gl.TRIANGLES, 0, this.spuren.n); stat.calls++; stat.tris += this.spuren.n / 3;
      gl.disable(gl.BLEND); gl.depthMask(true); gl.enable(gl.CULL_FACE);
    }

    if (this.halos.n) {
      const P = this.halo;
      gl.useProgram(P.p);
      gl.uniformMatrix4fv(P.u.uVP, false, vp);
      gl.uniform3fv(P.u.uRight, right); gl.uniform3fv(P.u.uUp, up); gl.uniform3fv(P.u.uEye, eye); gl.uniform1f(P.u.uWall, wall);
      gl.enable(gl.BLEND); gl.blendFuncSeparate(gl.ONE, gl.ONE_MINUS_SRC_ALPHA, gl.ZERO, gl.ONE); gl.depthMask(false); gl.disable(gl.CULL_FACE);
      gl.bindVertexArray(this.halos.vao);
      gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, this.halos.n); stat.calls++; stat.tris += this.halos.n * 2;
      gl.disable(gl.BLEND); gl.depthMask(true); gl.enable(gl.CULL_FACE);
    }

    if (cursor) {
      gl.useProgram(this.line.p);
      gl.uniformMatrix4fv(this.line.u.uVP, false, vp);
      gl.uniform3fv(this.line.u.uMin, cursor.min); gl.uniform3fv(this.line.u.uMax, cursor.max); gl.uniform3fv(this.line.u.uCol, cursor.col);
      gl.bindVertexArray(this.box);
      gl.depthMask(false);
      gl.drawArrays(gl.LINES, 0, 24); stat.calls++;
      gl.depthMask(true);
    }

    gl.disable(gl.DEPTH_TEST);
    gl.bindVertexArray(this.empty);
    const full = (fbo, w, h) => { gl.bindFramebuffer(gl.FRAMEBUFFER, fbo); gl.viewport(0, 0, w, h); gl.drawArrays(gl.TRIANGLES, 0, 3); stat.calls++; };
    const bind = (i, t) => { gl.activeTexture(gl.TEXTURE0 + i); gl.bindTexture(gl.TEXTURE_2D, t); };
    if (this.grade > 1) {
      const hw = Math.ceil(this.w / 2), hh = Math.ceil(this.h / 2), b = this.blur.u;
      gl.useProgram(this.blur.p); gl.uniform1i(b.uCol, 0);
      bind(0, this.col); gl.uniform1f(b.uCut, .8); gl.uniform2f(b.uStep, 1.5 / hw, 0); full(this.glowA, hw, hh);
      bind(0, this.glow1); gl.uniform1f(b.uCut, 0); gl.uniform2f(b.uStep, 0, 1.5 / hh); full(this.glowB, hw, hh);
      // Zweiter, weiter Schein in Achtelauflösung
      const ww = Math.ceil(this.w / 8), wh = Math.ceil(this.h / 8);
      bind(0, this.glow2); gl.uniform2f(b.uStep, 1.4 / ww, 0); full(this.weitA, ww, wh); bind(0, this.weit1); gl.uniform2f(b.uStep, 0, 1.4 / wh); full(this.weitB, ww, wh);
    }
    gl.useProgram(this.post.p);
    gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D_ARRAY, null);
    bind(1, this.dep); bind(2, this.glow2); bind(3, this.noise); bind(4, this.weit2); bind(0, this.col);
    const q = this.post.u;
    gl.uniform1i(q.uCol, 0); gl.uniform1i(q.uDep, 1); gl.uniform1i(q.uGlow, 2); gl.uniform1i(q.uNoise, 3); gl.uniform1i(q.uWeit, 4); gl.uniform1f(q.uEnge, enge); gl.uniform1f(q.uZeit, time % 1000);
    const wl = new Float32Array(24); if (this.grade > 0) wellen.slice(0, 6).forEach((w, i) => wl.set(w, i * 4)); gl.uniform4fv(q['uWelle[0]'], wl); gl.uniform1i(q.uDiag, this.diag); gl.uniform2f(q.uNF, near, far);
    gl.uniform1f(q.uLines, this.grade > 0 && this.diag !== 1 ? 1 : 0); gl.uniform1f(q.uBloom, this.grade > 1 && this.diag !== 3 ? 1 : 0);
    full(this.outFbo, this.w, this.h);
    // Ganzzahlig vergrößern, oben links ausgerichtet
    const W = this.w * this.scale, H = this.h * this.scale, y0 = this.canvas.height - H;
    // Eigener Durchgang statt blitFramebuffer: Dessen Verhalten am Bildrand ist je nach Treiber verschieden
    gl.useProgram(this.up.p);
    gl.uniform1i(this.up.u.uCol, 0); gl.uniform1i(this.up.u.uScale, this.scale); gl.uniform1i(this.up.u.uH, this.canvas.height);
    bind(0, this.out); full(null, this.canvas.width, this.canvas.height);
    gl.viewport(0, y0, W, H);
    if (bars && this.bars.n) {
      gl.useProgram(this.bar.p);
      gl.uniformMatrix4fv(this.bar.u.uVP, false, vp);
      gl.uniform2f(this.bar.u.uPx, 2 / W * bars, 2 / H * bars);
      gl.uniform1f(this.bar.u.uSicht, sicht ? 1 : 0); gl.uniform2f(this.bar.u.uNF, near, far); gl.uniform1i(this.bar.u.uDep, 1); bind(1, this.dep);
      gl.bindVertexArray(this.bars.vao);
      gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, this.bars.n); stat.calls++;
    }
    gl.bindVertexArray(null);
    // Tiefentextur lösen, sonst Feedback-Schleife im nächsten Bild
    for (const i of [3, 2, 1, 0]) bind(i, null);
  }
}

function visible(m, x, z) {
  // Ein Chunk ist unsichtbar, wenn alle Ecken außerhalb derselben Clip-Ebene liegen
  let all = 63;
  for (let i = 0; i < 8; i++) {
    const a = x + (i & 1) * CHUNK, b = i & 2 ? 5 : -.15, c = z + (i >> 2) * CHUNK;
    const X = m[0] * a + m[4] * b + m[8] * c + m[12], Y = m[1] * a + m[5] * b + m[9] * c + m[13];
    const Z = m[2] * a + m[6] * b + m[10] * c + m[14], W = m[3] * a + m[7] * b + m[11] * c + m[15];
    all &= (X < -W) | (X > W) << 1 | (Y < -W) << 2 | (Y > W) << 3 | (Z < -W) << 4 | (Z > W) << 5;
  }
  return !all;
}

const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const norm = a => { const l = Math.hypot(...a); return a.map(v => v / l); };

export function camera(eye, dir, fov, aspect, near, far, roll = 0) {
  const f = norm(dir), r0 = norm(cross(f, [0, 1, 0])), u0 = cross(r0, f), cr = Math.cos(roll), sr = Math.sin(roll), r = r0.map((v, i) => v * cr + u0[i] * sr), u = u0.map((v, i) => v * cr - r0[i] * sr), t = 1 / Math.tan(fov / 2);
  const V = [r[0], u[0], -f[0], 0, r[1], u[1], -f[1], 0, r[2], u[2], -f[2], 0, -dot(r, eye), -dot(u, eye), dot(f, eye), 1];
  const P = [t / aspect, 0, 0, 0, 0, t, 0, 0, 0, 0, (far + near) / (near - far), -1, 0, 0, 2 * far * near / (near - far), 0];
  const vp = new Float32Array(16);
  for (let c = 0; c < 4; c++) for (let k = 0; k < 4; k++) for (let i = 0; i < 4; i++) vp[c * 4 + k] += P[i * 4 + k] * V[c * 4 + i];
  // Sehstrahl für Bildschirmkoordinaten von -1 bis 1
  const ray = (x, y) => norm(f.map((v, i) => v + r[i] * x * aspect / t + u[i] * y / t));
  // Bildschirmlage eines Weltpunkts, null hinter der Kamera
  const project = (x, y, z) => {
    const w = vp[3] * x + vp[7] * y + vp[11] * z + vp[15];
    return w <= 0 ? null : [(vp[0] * x + vp[4] * y + vp[8] * z + vp[12]) / w, (vp[1] * x + vp[5] * y + vp[9] * z + vp[13]) / w];
  };
  return { vp, eye, near, far, right: r, up: u, ray, project };
}
