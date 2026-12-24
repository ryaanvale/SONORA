import { GAIN, HARMONICS, PHASES } from "@/lib/music/wave";
import { SHEET_UNITS, STANZA_GAP, STANZAS } from "./poses";

const f = (n: number) => (Number.isInteger(n) ? `${n}.` : String(n));
const list = (a: readonly number[]) => a.map(f).join(",");
const stanzaOf = STANZAS.flatMap((n, i) => Array.from({ length: n }, () => i));

/**
 * Tudo é calculado em pixels de tela, com a origem no centro do palco e y para
 * baixo, para que a cena case com o HTML sem conversão. `s` é o artista (0 ou 1;
 * 2 é a linha da fusão) e `h`, a dimensão do DNA, que também é o harmônico.
 */
export const VERTEX = `#version 300 es
precision highp float;
precision highp int;
in vec2 a_v;
uniform int u_kind, u_from, u_to;
uniform float u_k, u_seg, u_phase, u_spin, u_wa, u_D, u_R, u_L, u_turns, u_px, u_intro;
uniform vec2 u_half, u_hc;
uniform mat3 u_rot;
uniform float u_a[10];
uniform float u_b[10];
uniform vec4 u_rows, u_sum, u_sheet, u_cover;
out vec4 v_c;
out float v_d, v_w, v_e, v_u, v_words;
out vec2 v_p;
flat out float v_n;
const float TAU = 6.28318530718;
const float HM[10] = float[10](${list(HARMONICS)});
const float PS[10] = float[10](${list(PHASES)});
const float GN[10] = float[10](${list(GAIN)});
const float ST[20] = float[20](${list(stanzaOf)});
const vec3 CA = vec3(.576,.396,1.);
const vec3 CB = vec3(.95,.42,.80);
const vec3 CF = vec3(.941,.933,.961);
const vec3 CL = vec3(.804,.733,1.);

float val(int s, int h){ return s==0 ? u_a[h] : u_b[h]; }
float sn(int h, float u){ return sin(HM[h]*TAU*u + PS[h] + u_phase*(.25+float(h)*.05)); }
float env(float u){ return pow(max(sin(TAU*.5*clamp(u,0.,1.)),0.),.7); }
float upto(int s, int k, float u){ float y=0.; for(int j=0;j<=k;j++) y += val(s,j)*GN[j]*sn(j,u); return y/2.6; }

vec3 strand(float u, int s, float q, float lift){
  float th = TAU*u_turns*(u-.5) + float(s)*2.55 + u_spin;
  float r = u_R + lift;
  vec3 p = vec3((u-.5)*u_L + q*u_L/u_turns*.115, r*cos(th), r*sin(th));
  return u_rot*p + vec3(u_hc,0.);
}
vec3 helix(float u, int s, int h){
  if(s==2) return u_rot*vec3((u-.5)*u_L,0.,0.) + vec3(u_hc,0.);
  return strand(u,s,(float(h)-4.5)/4.5, val(s,h)*GN[h]*sn(h,u*2.)*u_R*.16);
}
vec3 rows(float u, int s, int h){
  float gap = u_rows.w/10.;
  if(s==2) return vec3(u_rows.x+u*u_rows.z, u_rows.y+u_rows.w*.5, 0.);
  return vec3(u_rows.x+u*u_rows.z, u_rows.y+(float(h)+.5)*gap - val(s,h)*sn(h,u)*gap*.40, 0.);
}
vec3 sums(float u, int s, int h){
  float y;
  if(s==2) y = u_wa*upto(0,9,u)+(1.-u_wa)*upto(1,9,u);
  else y = (s==0?u_wa:1.-u_wa)*upto(s,h,u);
  return vec3(u_sum.x+u*u_sum.z, u_sum.y+u_sum.w*(.5 - y*env(u)*.62), 0.);
}
float lineOf(int s, int h){ return float(h*2+s); }
vec3 sheet(float u, int s, int h){
  if(s==2) return vec3(u_sheet.x+u*u_sheet.z*.46, u_sheet.y-u_sheet.w/${f(SHEET_UNITS)}*2.1, 0.);
  float n = lineOf(s,h);
  float len = .62+.38*fract(sin(n*12.9898+4.1)*43758.5453);
  float y = (n+ST[int(n)]*${f(STANZA_GAP)}+.5)/${f(SHEET_UNITS)};
  return vec3(u_sheet.x+u*u_sheet.z*len, u_sheet.y+y*u_sheet.w + sn(h,u)*.9, 0.);
}
vec3 rings(float u, int s, int h){
  float n = s==2 ? 7. : lineOf(s,h);
  float side = u_cover.z/400.;
  float w = u_wa*upto(0,9,u)+(1.-u_wa)*upto(1,9,u);
  float r = (18.+n*12.6 + (s==2?6.3:0.) + w*pow(max(sin(TAU*.5*clamp(u,0.,1.)),0.),.5)*(5.+n*1.75))*side;
  float a = u*TAU+2.2;
  return vec3(u_cover.xy+u_cover.zw*.5+vec2(cos(a),sin(a))*r, 0.);
}
vec3 pose(int st, float u, int s, int h){
  if(st==0) return helix(u,s,h);
  if(st==1) return rows(u,s,h);
  if(st==2) return sums(u,s,h);
  if(st==3) return sheet(u,s,h);
  return rings(u,s,h);
}
// cor, opacidade, espessura
void look(int st, int s, int h, out vec3 c, out float a, out float w){
  c = s==0?CA:s==1?CB:CF; a=.9; w=1.5;
  float q = float(h)/9.;
  if(st==0){ w=1.55; a = s==2?0.:s==0?.80:.64; }
  else if(st==1){ w=1.9; a = s==2?0.:.95; }
  else if(st==2){ if(s==2){ w=3.4; a=1.; } else { w=mix(1.,2.3,q*q); a=mix(.10,.95,q*q*q); } }
  else if(st==3){
    if(s==2){ w=8.; a=.95; }
    else { float g=ST[int(lineOf(s,h))]; bool refrao=g==3.||g==6.; c = refrao?CL:mix(c,CL,.18); w=u_sheet.w/${f(SHEET_UNITS)}*.30; a=refrao?.95:.62; }
  } else {
    float side=u_cover.z/400.; int n=int(lineOf(s,h));
    c = n%5==1?CL:n%7==4?CB:CA; w=(n%5==1?5.:2.6)*side; a=1.;
    if(s==2){ c=CF; w=2.4*side; a=.0; }
  }
}
float ease(float x){ return x*x*x*(x*(x*6.-15.)+10.); }
float local(float u, float ord){ return ease(clamp(u_k*1.7-.7*(ord*.7+clamp(u,0.,1.)*.3),0.,1.)); }
vec2 proj(vec3 p, out float q){ q = u_D/max(u_D-p.z, u_D*.16); return u_hc+(p.xy-u_hc)*q; }

void main(){
  float u=a_v.x, side=a_v.y, q0, q1, w, a, e=0.;
  vec3 c; vec2 p, dir; float z;
  v_words=0.; v_n=0.;
  if(u_kind==1){
    // ligações: mais claras onde os dois DNAs concordam
    float k=(float(gl_InstanceID)+.5)/130.; int h=gl_InstanceID%10;
    vec3 A=strand(k,0,0.,0.), B=strand(k,1,0.,0.);
    vec3 P=mix(A,B,u);
    float qa,qb; vec2 pa=proj(A,qa), pb=proj(B,qb);
    p=proj(P,q0); dir=pb-pa; z=P.z;
    c=mix(CA,CB,smoothstep(.46,.54,u)); w=1.15*q0;
    a=(.05+.42*pow(1.-abs(u_a[h]-u_b[h]),2.5))*(1.-smoothstep(0.,.38,u_k))*float(u_from==0)*sin(TAU*.5*(.08+.84*u));
    a*=smoothstep(0.,.10,k)*smoothstep(1.,.90,k);
  } else {
    int id=gl_InstanceID; int s=id==20?2:id/10; int h=id==20?9:id%10;
    float ord = s==2?.5:lineOf(s,h)/19.;
    float du=.5/u_seg, ua=u-du, ub=u+du;
    float ka=local(ua,ord), kb=local(ub,ord), k=local(u,ord);
    vec3 A=mix(pose(u_from,ua,s,h),pose(u_to,ua,s,h),ka);
    vec3 B=mix(pose(u_from,ub,s,h),pose(u_to,ub,s,h),kb);
    vec2 pa=proj(A,q0), pb=proj(B,q1);
    p=(pa+pb)*.5; dir=pb-pa; z=(A.z+B.z)*.5;
    vec3 c0,c1; float a0,a1,w0,w1;
    look(u_from,s,h,c0,a0,w0); look(u_to,s,h,c1,a1,w1);
    if(u_from==0) a0*=smoothstep(0.,.10,u)*smoothstep(1.,.90,u);
    c=mix(c0,c1,k); a=mix(a0,a1,k); w=mix(w0,w1,k)*(q0+q1)*.5;
    v_words = float(u_from==3)*(1.-smoothstep(0.,.45,k)) + float(u_to==3 && u_from!=3)*smoothstep(.55,1.,k);
    v_n = s==2?31.:lineOf(s,h);
    // onde a corda dobra sobre si mesma, os trechos se somariam num ponto branco
    if(u_from==0) a *= mix(smoothstep(.02,.26,length(dir)*u_seg/u_L),1.,k);
  }
  // profundidade de campo: longe do plano de foco a corda abre e perde luz
  float off = abs(z+u_D*.02)/u_D;
  e = max(0.,off-.09)*30.;
  float far = smoothstep(-1.05,-.02,z/u_D);
  a *= mix(.20,1.,far);
  a *= smoothstep(.86,.55,z/u_D);
  float soft = e*2.;
  a *= (w+.6)/(w+.6+soft*1.25);
  vec2 nrm = normalize(vec2(-dir.y,dir.x)+vec2(1e-6,0.));
  float reach = w*.5+soft+1.5;
  p += nrm*side*reach;
  v_d=side*reach; v_w=w; v_e=soft; v_u=u; v_p=p; v_c=vec4(c,a*u_intro);
  gl_Position=vec4(p.x/u_half.x,-p.y/u_half.y,0.,1.);
}`;

export const FRAGMENT = `#version 300 es
precision highp float;
in vec4 v_c;
in float v_d, v_w, v_e, v_u, v_words;
in vec2 v_p;
flat in float v_n;
uniform float u_px, u_clip, u_top;
uniform vec4 u_cover, u_box0, u_box1;
uniform vec2 u_half, u_hush;
out vec4 o;
float quiet(vec4 b, float hush){
  if(b.z<=0.) return 1.;
  vec2 d=abs(v_p-b.xy)-b.zw; float s=length(max(d,0.))+min(max(d.x,d.y),0.);
  return mix(1.-hush*.93,1.,smoothstep(-6.,96.,s));
}
void main(){
  float e=max(v_e,.55*u_px);
  float a=1.-smoothstep(max(0.,v_w*.5-e*.6),v_w*.5+e,abs(v_d));
  if(v_words>0.){
    float m=4.+mod(v_n,4.); float x=v_u+.045*sin(3.14159*v_u)*sin(v_u*7.+v_n*1.7);
    float c=fract(min(x,.9999)*m); float g=.105;
    float word=smoothstep(0.,.02,c)*smoothstep(1.-g,1.-g-.02,c);
    if(v_n>30.) word=1.;
    a*=mix(1.,word,v_words);
  }
  if(u_clip>0.){
    vec2 d=abs(v_p-(u_cover.xy+u_cover.zw*.5))-u_cover.zw*.5;
    a*=mix(1.,step(max(d.x,d.y),0.),u_clip);
  }
  a*=min(quiet(u_box0,u_hush.x),quiet(u_box1,u_hush.y));
  a*=mix(.12,1.,smoothstep(0.,1.,(v_p.y+u_half.y-u_top)/70.));
  o=vec4(v_c.rgb*v_c.a*a,1.);
}`;
