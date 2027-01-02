// Shaders. Light values are linear and on the same scale as the path-traced stills; the film look comes last.
const head = `precision highp float; precision highp int; precision highp sampler2D; precision highp sampler3D;
`;
const common = `
uniform mat4 uVP; uniform vec3 uCam; uniform float uTime; uniform vec4 uW; uniform float uNear; uniform sampler2D uDetail;
uniform vec3 uKeyP, uKeyD, uKeyC, uRimP, uRimC; uniform float uKeyOn, uKeyTop; uniform mat4 uSVP; uniform sampler2D uShadow; uniform float uSoft;
uniform vec3 uColA, uColB, uColK; uniform sampler2D uWall; uniform vec4 uWallBox; uniform float uWallE, uShowKind, uAisle;
uniform vec4 uRing[4], uBall; uniform vec3 uHaloC; uniform float uDots;       // kind 3 only: rings (y, height, radius, half width of the light), mirror ball, strength of the spots it throws
const float PI = 3.14159265;
float hash(vec2 p){ p = fract(p*vec2(123.34, 456.21)); p += dot(p, p+45.32); return fract(p.x*p.y); }
vec3 dec(vec3 c){ return c*c*sqrt(c); }
float vnoise(vec3 p){ // smooth noise from the tile texture, two slices
  float z = floor(p.z), f = smoothstep(0.,1.,p.z-z); vec2 a = p.xy*.031 + z*vec2(.371,.713), b = p.xy*.031 + (z+1.)*vec2(.371,.713);
  return mix(textureLod(uDetail,a,1.).g, textureLod(uDetail,b,1.).g, f); }
float dawn(){ return .5-.5*cos(uTime*.0873); }                   // the last ring: a slow sunrise, 72 seconds there and back
float pulse(float y){ return 1.+.22*sin(uTime*.5-y*.3)*smoothstep(0.,4.,uTime); }      // Parallane: a slow wave of light that runs down the lamps over the two long arms; still at the first moment and with less motion
vec3 dots(vec3 P, vec3 N, float k){                                      // small soft spots of a slowly turning mirror ball, one for each cell of latitude and longitude
  k *= uDots; if (k <= 0.) return vec3(0.); vec3 d = P-uBall.xyz; float r = length(d); d /= r; float nl = dot(N,-d); if (nl <= 0. || r < uBall.w*1.2) return vec3(0.);
  float v = asin(clamp(d.z,-1.,1.))*8.9127, i = floor(v), n = max(3.,floor(56.*cos((i+.5)/8.9127))), u = (atan(d.y,d.x)+uTime*.045)/6.2831853*n, j = mod(floor(u),n); vec2 id = vec2(i+31.,j);
  vec2 o = vec2(fract(u),fract(v))-.5-.62*(vec2(hash(id+.37),hash(id*1.7+9.1))-.5); float s = 1.-smoothstep(.125,.18,length(o)), h = hash(id+77.7);
  return mix(vec3(1.,.78,.48),vec3(.42,.62,1.),step(.78,h))*(s*pow(hash(id*2.3+3.3),1.8)*k*nl/(r*r)); }
`, lit = common + `
float shadow(vec3 P, vec3 N){
  if (uKeyOn < .001) return 1.;
  vec4 q = uSVP*vec4(P + N*.035, 1.); vec3 s = q.xyz/q.w*.5+.5; if (any(lessThan(s,vec3(0.)))||any(greaterThan(s,vec3(1.)))) return 1.;
  float a = hash(gl_FragCoord.xy)*6.283, ca = cos(a), sa = sin(a), o = 0.; vec2 px = uSoft/vec2(textureSize(uShadow,0));
  for (int i=0;i<8;i++){ float r = sqrt((float(i)+.5)/8.), t = float(i)*2.39996; vec2 d = r*vec2(cos(t),sin(t)); d = vec2(d.x*ca-d.y*sa, d.x*sa+d.y*ca);
    o += step(s.z-.00035, texture(uShadow, s.xy + d*px).r); }
  return o/8.; }
// soft light over the chosen section: colour in x, highlights added through spec
vec3 keyLight(vec3 P, vec3 N, vec3 V, float gloss, float spec, out vec3 hi){
  hi = vec3(0.); if (uKeyOn < .001) return vec3(0.);
  vec3 L = uKeyP-P; float d = length(L); L /= d; float c = smoothstep(.80,.93,dot(-L,uKeyD)), nl = max(0.,dot(N,L)), s = shadow(P,N);
  vec3 e = uKeyC*uKeyOn*c*1700./(d*d)*mix(.22,1.,1.-smoothstep(uKeyTop-.3,uKeyTop+.7,P.z)); vec3 H = normalize(L+V); hi = e*s*nl*spec*pow(max(0.,dot(N,H)),gloss)*(gloss+8.)/25.;
  vec3 R = uRimP-P; float dr = length(R); R /= dr; vec3 er = uRimC*uKeyOn*1500./(dr*dr); vec3 H2 = normalize(R+V); float nr = max(0.,dot(N,R)); hi += er*nr*spec*pow(max(0.,dot(N,H2)),gloss)*(gloss+8.)/25.;
  return e*nl*s + er*nr; }
vec3 ringsAt(vec3 P, vec3 R, float lod){ // the glowing rings, the round wall in the last one and the two screens beside them
  if (R.y < .02) return vec3(0.); vec3 c = vec3(0.); float s = .06+.05*lod;
  for (int i=0;i<4;i++) { float t = (uRing[i].x-P.y)/R.y; if (t < 0.) continue; vec3 h = P+R*t; float r = length(vec2(h.x,h.z-uRing[i].y)), a = smoothstep(uRing[i].w+s,uRing[i].w,abs(r-uRing[i].z))*step(1.5,h.z); c += uHaloC*a;
    if (i == 3) c += textureLod(uWall,vec2(.5,.4),5.).rgb*uWallE*smoothstep(uRing[i].z-.1+s,uRing[i].z-.1-s,r)*step(1.5,h.z);
    if (i == 0) { vec2 q = vec2((abs(h.x)-13.2)/5.43+.5, (h.z-6.2)/8.96), e = smoothstep(vec2(-.03),vec2(.03),q)*smoothstep(vec2(1.03),vec2(.97),q); if (h.x < 0.) q.x = 1.-q.x; c += textureLod(uWall,vec2(q.x*.25+(h.x > 0. ? .75 : 0.),q.y),lod).rgb*uWallE*e.x*e.y; } }
  return c; }
float band(float x, float a, float b, float s){ return smoothstep(-s,s,x-a)-smoothstep(-s,s,x-b); }
vec3 slabsAt(vec3 P, vec3 R, float lod, float rough, float gap){ // Sablemere: four slabs of different height and the lit gap between them, softer the further the mirrored ray has to go
  if (R.y < .02) return vec3(0.); float t = (uWallBox.w-P.y)/R.y; if (t < 0.) return vec3(0.); vec3 h = P+R*t; float s = .04+rough*t, v = s*(1.+1.2*(1.-R.y)), top = uWallBox.y+(h.x < -8.3 ? 8.2 : h.x < 0. ? 13.2 : h.x < 7. ? 10.2 : 6.6);
  return textureLod(uWall, vec2(h.x/uWallBox.x*.5+.5, (h.z-uWallBox.y)/uWallBox.z), lod).rgb*uWallE*band(h.x,-14.7,14.7,s)*band(h.z,uWallBox.y,top,v) + gap*uHaloC*band(h.x,-.62,.62,s)*band(h.z,uWallBox.y,18.2,v); }
vec3 screenAt(vec3 P, vec3 R, float lod){ // the lit screen as seen in a glossy surface
  if (abs(uShowKind-3.) < .5) return ringsAt(P,R,lod); if (uShowKind > 4.5) return slabsAt(P,R,lod,.05,0.);
  if (R.y < .02) return vec3(0.); float t = (uWallBox.w-P.y)/R.y; if (t < 0.) return vec3(0.); vec3 h = P+R*t; vec2 uv = vec2(h.x/uWallBox.x*.5+.5, (h.z-uWallBox.y)/uWallBox.z);
  vec2 e = smoothstep(vec2(-.02),vec2(.02),uv)*smoothstep(vec2(1.02),vec2(.98),uv); return textureLod(uWall, uv, lod).rgb*e.x*e.y*uWallE; }
`;
const nearCut = `if (uNear > 0.) { float dn = distance(vP,uCam); if (dn < uNear && hash(floor(gl_FragCoord.xy)+.5) > smoothstep(uNear*.93,uNear,dn)) discard; }`;

const slabCut = nearCut.replaceAll('uNear', '(uNear*(vM == 43 ? 1. : 1.35))');

// the back of the one suite whose lounge is drawn. uCutA: middle of its glass, direction to the floor; uCutB: half width, on or off
const suiteCut = `if (uCutB.y > .5) { vec2 cd = vP.xy-uCutA.xy; float cy = dot(cd,uCutA.zw), cx = abs(dot(cd,vec2(uCutA.w,-uCutA.z))); if (cy > -4.7 && vP.z > 11.37 && ((cy < .10 && vP.z < 14.7 && cx < uCutB.x-(cy > -.4 && vP.z < 12.89 ? .20 : -.02)) || (uCutB.z > .5 && cy < 1.74 && vP.z > 12.85 && vP.z < 13.79 && cx < uCutB.x-.02))) discard; }`;

// light per corner. Sablemere's steps are narrower than a pixel from afar, so it is read inside the face (centroid), or they break into black and white dots
const side = q => `#ifdef WET\ncentroid ${q} vec3 vL;\n#else\n${q} vec3 vL;\n#endif\n`;
export const staticVS = head + common + `
in vec3 position; in vec3 normal; in vec4 aA; in vec4 aB; uniform vec2 uLS; uniform float uRise, uFade, uFocal; uniform int uPart;
${side('out')}out vec3 vP, vN; flat out int vM; flat out float vThin;
void main(){ vec3 p = position*60.; vN = normal; vM = int(aA.a*255.+.5);
  if (uPart == 0 || uPart == 1) p.z = min(p.z, mix(vM == 9 ? 26.02 : 25.99, 60., uRise)); if (uPart == 4 && p.z > 25.5) p.z -= 1.15*(1.-uRise);
  vP = p; vL = dec(aA.rgb)*uLS.x*uW.x + dec(aB.rgb)*uLS.y*uW.y; vec3 q = uCam-p; vThin = 1.;
  if (uShowKind > 4.5 && uPart == 5 && (vM == 65 || vM == 30)) { float w = vM == 30 ? .034 : abs(normal.z) < .4 ? .007 : .018, a = max(w,.8*length(q)/uFocal), l = length(normal.xy); vec2 d = normal.xy/l; bool seen = dot(q.xy,d)+max(0.,q.z)*(vM == 30 ? 1.35 : .58) > 0.; if (seen) p += vec3(d*sign(l-.6),sign(normal.z))*(a-w)*.5+normalize(q)*(a-w)*2.5; vThin = seen ? pow(w/a,.8)*(w < .01 ? .6 : 1.) : 0.; }      // Sablemere's thin lines: never thinner than a pixel, then paler instead and drawn in front of the step they belong to, or they break into dashes; from behind and low, the edge of the stone hides them. What the corners carry: thinlines() in build/export_geo.py
  if (vM == 10 || vM == 11 || vM == 30 || vM == 36 || vM == 37 || vM == 45 || vM == 46 || vM == 65) p += q*(vM < 40 ? .0014 : .0004);     // thin things on a step or a floor: a hair closer to the eye, or they flicker from afar
  gl_Position = uVP*vec4(p,1.); }`;

export const staticFS = head + lit + `
${side('in')}in vec3 vP, vN; flat in int vM; flat in float vThin; uniform vec4 uCutA, uCutB; uniform vec4 uAlb[68]; uniform vec4 uEmi[68]; uniform float uPool; uniform vec4 uRib; uniform float uFade, uAmp; uniform int uPart; uniform sampler2D uFloor; uniform float uFloorE; out vec4 o;
// Parallane: twelve hard-edged pools of light on each long arm of the walkway, from lamps straight above (places and power as in build/stage.py)
float pools(vec3 P, vec3 N){ if (P.z > 3. || N.z < .1) return 0.; float y = P.y+7.6, i = clamp(floor(y/2.3636+.5),0.,11.), h = 20.55-P.z, r = length(vec2(abs(P.x)-7.3, y-i*2.3636)), R = h*.059; return smoothstep(R,R-max(.13*R,fwidth(r)),r)*N.z*374.4/(h*h)*uPool*pulse(i*2.3636-7.6); }
#ifdef WET
uniform vec4 uSpotP[16], uSpotD[16]; uniform float uSpotE;
// Sablemere: shine of the hard lamps (place and strength; direction, 1 = emerald) on honed black stone, roughness .38
vec3 shine(vec3 P, vec3 N, vec3 V){ vec3 c = vec3(0.); float nv = max(.02,dot(N,V)), a2 = .0209; for (int i=0;i<16;i++){ vec3 L = uSpotP[i].xyz-P; float d2 = dot(L,L); L /= sqrt(d2); float k = smoothstep(.99255,.99365,-dot(L,uSpotD[i].xyz)), nl = dot(N,L); if (k <= 0. || nl <= 0.) continue;
  vec3 H = normalize(L+V); float h = dot(N,H), q = h*h*(a2-1.)+1.; k *= uSpotP[i].w*nl*a2/(PI*q*q)*(.04+.96*pow(1.-max(0.,dot(V,H)),5.))*.5/(nl*sqrt(nv*nv*(1.-a2)+a2)+nv*sqrt(nl*nl*(1.-a2)+a2))/d2; c += k*mix(uColK,uColB,uSpotD[i].w); } return c*uSpotE; }
#endif
void main(){
  if (uPart != 5) { ${suiteCut} }
  vec4 m = uAlb[vM], e = uEmi[vM]; vec3 V = uCam-vP; float D = length(V); V /= D; vec3 N = normalize(vN); if (dot(N,V) < 0. && uPart != 0) N = -N;
  if (uFade < 1. && hash(floor(gl_FragCoord.xy)+.5) > uFade) discard;
#ifdef WET
  if (vP.z > 5.4) { ${slabCut} }      // the steps lie low and hide no seat; slabs and their steel step aside as a whole
#else
  if (uPart == 5) { ${nearCut} }
#endif
  if (uW.x > .5 && uPart == 0 && vM != 9 && vM != 36 && vM != 37 && dot(vN,V) < 0.) discard;       // from above nobody sees the outside of the building
  vec3 a = abs(N); vec2 uv = a.z > .6 ? vP.xy : (a.x > a.y ? vP.yz : vP.xz); vec4 d1 = texture(uDetail, uv*.42), d2 = texture(uDetail, uv.yx*.057+.31);
  vec3 alb = m.rgb; float gl = m.a; vec3 em = vec3(0.); if (uPart == 0 && (vM == 9)) alb *= 1.-.72*uW.x;   // the outside of the building gets no light from the hall
  float grit = (d1.r-.5)*2., blot = (d2.g-.5)*2.;
  if (vM <= 1 || vM == 21) { alb *= (1.+grit*.42)*(1.+blot*(vM == 21 && uShowKind > 3.5 ? .05 : .20)); gl *= 1.+blot*.3; }
  else if (vM == 10) { float w = smoothstep(-.35,.5,blot+grit*.8+.35); alb = mix(vec3(.09,.085,.075), alb, .35+.65*w); alb = mix(alb, m.rgb*.92, smoothstep(.2,1.,uW.x)); }
  else if (vM < 22) alb *= 1.+blot*.16+grit*.06;
  // the game: painted wood, floor tiles, padded boards
  if (vM == 45) { alb = texture(uFloor, vec2((vP.x+10.4)/20.8, (vP.y+17.2)/34.4)).rgb*(1.+grit*.03+blot*.05); gl = .3; }
  else if (vM == 46) { vec2 t = vP.xy/1.2, q = floor(t), g = abs(fract(t)-.5); alb = mix(vec3(.040,.033,.034), vec3(.062,.050,.050), hash(q+3.)); float w = fwidth(t.x)+fwidth(t.y); alb = mix(alb, vec3(.095,.085,.085), smoothstep(.4965-w,.4975,max(g.x,g.y))*min(1.,.012/max(w,.012))); }
  else if (vM == 59) { vec2 q = vec2((vP.x+14.)/28., (vP.y+12.)/42.); alb = texture(uFloor, q).rgb*(1.+grit*.02); }
  else if (vM == 63) alb = texture(uFloor, vec2((vP.x+15.)/30., (vP.y+12.)/42.)).rgb*(1.+grit*.025);      // pale boards with a fine ruler and one orange line
  else if (vM == 43) alb *= 1.+blot*.5+grit*.25;
  else if (vM == 39 || vM == 35 || vM == 38) alb *= 1.+blot*.10+grit*.10;
#ifdef WET
  if (vM == 65 || vM == 30) { o = vec4(e.rgb*vThin,1.); return; }
#endif
  int k = int(e.a+.5);
  if (k == 1) em = e.rgb;
  else if (k == 2) { // ribbon content, always moving, never text
    vec3 q = vP*vec3(1.,1.,2.)*.62; q.z += uTime*.12; q.xy += uTime*vec2(.21,.13); float n = vnoise(q)*.72 + vnoise(q*2.3+7.)*.28; n = .55+(n-.5)*1.3;
    vec3 c0 = .10*uColB, c1 = .45*uColA, c2 = .6*uColA+.4*uColK; em = (n < .52 ? mix(c0,c1,smoothstep(.34,.52,n)) : mix(c1,c2,smoothstep(.52,.70,n))); em = mix(em, uRib.rgb*(1.+(n-.55)*.25), uRib.a)*e.r;
    vec2 g = abs(fract(vec2((a.x>a.y?vP.y:vP.x)*1.04, vP.z*2.2))-.5); float f = fwidth(vP.x)+fwidth(vP.y); em *= mix(1., .72+.28*step(max(g.x,g.y),.488), clamp(.05/f-.4,0.,1.)); }
  else if (k == 3) { vec2 q = vec2((vP.x+12.)/24., (vP.y+12.)/42.); q += .006*vec2(sin(q.y*21.+uTime*.55), cos(q.x*17.-uTime*.45)); vec3 c = texture(uFloor, q).rgb; c = pow(c, vec3(1.15));
    em = c*uFloorE*(1.+.14*sin(uTime*.7+q.y*9.)); }
  float nv = max(0.,dot(N,V)), fr = pow(1.-nv,5.);
  vec3 hi, kl = keyLight(vP,N,V,mix(90.,12.,gl),vM==8||vM==23?.9:.12*(1.-gl)+.02,hi);
  vec3 L = vL + kl*.318 + dots(vP,N,uPart == 5 || vM == 21 ? .46*uW.x+uW.y : uW.y*(1.-uKeyOn)); if (vM == 36 || vM == 37) L = max(L, vec3(.8)*uW.x); if (uPool > 0. && uPart == 5) L += uColK*pools(vP,N); if (uPart == 0 && vM == 9) L = vec3(.32,.33,.36)*uW.x; vec3 c = alb*L + hi*(vM==8?.5:.35);
  if (uShowKind > 3.5 && uPart == 5 && (vM == 32 || vM == 23 || vM == 34)) c *= 1.-.6*uW.x; if (uAisle > 0.) L += uAisle*vec3(1.,.93,.86)*(.25+.75*max(0.,N.z))/(1.+D*D*.06)*step(D,14.), c = alb*L + hi*(vM==8?.5:.35);
  c += vL*fr*(1.-gl)*.35;                                          // grazing sheen of sealed surfaces
  if (vM == 8 || vM == 25 || vM == 34 || vM == 32 || vM == 60 || vM == 61 || vM == 66) { vec3 R = reflect(-V,N); c += alb*vL*(.35+1.5*smoothstep(-.1,.9,R.z)); }
  if (N.z > .5 && (vM == 29 || vM == 33 || vM == 21 || vM == 63 && uShowKind < 4.5)) { vec3 R = reflect(-V,N); R.xy += (d1.ba-.5)*.02; float F = (.04+.96*fr)*(vM == 33 ? 1. : vM == 29 ? .8 : vM == 63 ? .45 : .25); c += screenAt(vP,normalize(R),vM == 21 ? 6. : vM == 63 ? 5. : 3.5)*F; }
#ifdef WET
  if (vM == 63 && N.z > .5) { vec3 R = reflect(-V,N); R.xy += (d1.ba-.5)*.03; c += slabsAt(vP,normalize(R),4.5,.085,1.)*(.03+.9*fr)*(1.+blot*.35); c += shine(vP,N,V); }      // honed black stone under the gap
#endif
  if (vM == 59 && N.z > .5) { vec3 R = reflect(-V,N); R.xy += (d1.ba-.5)*.012; c += ringsAt(vP,normalize(R),1.5)*(.045+.9*fr); }
  else if (vM == 60) c = c*.24 + alb*ringsAt(vP,reflect(-V,N),5.)*.35;            // metal shows its surroundings, hardly the light that falls on it
  else if (vM == 61) c *= .34;
  else if (vM == 62) c = c*(.45+1.25*uW.x) + vL*pow(1.-nv,3.)*.06;
  if (vM == 45 || vM == 46) { // the rows of court lamps, drawn long and soft in the lacquer
    vec3 R = reflect(-V,N); R.xy += (d1.ba-.5)*.012; R = normalize(R); if (R.z > .05) { vec2 h = abs(vP.xy + R.xy*(23.4-vP.z)/R.z); vec2 g = vec2((h.x-19.2)/1.5, (h.y-23.)/1.5);
    float s = exp(-g.x*g.x)*smoothstep(20.,17.,h.y)*(.55+.45*cos(h.y*1.142+3.14159*.0)) + exp(-g.y*g.y)*smoothstep(14.,11.,h.x); c += vec3(1.,.985,.96)*s*(.04+.96*fr)*(vM == 45 ? 3.2 : 1.1)*uW.y; } }
  if (vM == 2 && abs(vP.y) > 50.5 && vP.z > 19.5) c *= mix(1., N.z > .5 ? .2 : .16+.84*smoothstep(-.1,.5,dot(N.xy,normalize(-vP.xy))), uW.x);
  if (vM == 0) c *= 1.-.22*uW.x; if (vM == 21 && abs(uShowKind-2.) > .5) c *= 1.-(uShowKind > 4.5 ? .54 : .3)*uW.x; if (vM == 21 && uShowKind > 4.5 && uCam.z < 3.) c *= .55; if (uPart == 0) c *= 1.-.62*smoothstep(.4,1.,uW.x)*max(max(smoothstep(46.5,48.,abs(vP.x)),smoothstep(54.2,55.5,abs(vP.y))),smoothstep(82.5,85.,abs(vP.x)+abs(vP.y))); if (vM == 11) em *= 1.-.7*uW.x; if (vM == 14 || vM == 15) em *= 1.-uW.x;
  o = vec4(c+em, 1.); }`;

export const glassFS = head + lit + `
in vec3 vP, vN, vL; flat in int vM; uniform vec4 uCutA, uCutB; uniform float uFade, uAmp; out vec4 o;
void main(){ ${suiteCut} vec3 V = uCam-vP; float D = length(V); V /= D; float f = .03+.5*pow(1.-abs(dot(normalize(vN),V)),4.); if (D < .6) discard; o = vec4(vL*f*.55, f*.35); }`;

export const wallVS = head + common + `in vec3 position; in vec2 uv; out vec2 vU; out vec3 vP; void main(){ vU = uv; vP = position*60.; gl_Position = uVP*vec4(vP,1.); }`;
export const wallFS = head + lit + `in vec2 vU; in vec3 vP; uniform vec2 uCab; out vec4 o;
void main(){ ${nearCut.replaceAll('uNear', '(uNear*(uShowKind > 4.5 ? 1.35 : 1.))')}
  vec3 dx = dFdx(vP), dy = dFdy(vP); vec3 N = normalize(cross(dx,dy)); vec2 q = vU; float t = uTime;
  if (uShowKind > 4.5) { // wet rock on four slabs: a still picture over which the light glides very slowly; its foot stands in dark water that hardly moves
    float on = smoothstep(0.,6.,t), w = smoothstep(.17,.03,vU.y)*on; q += w*vec2(.0030*sin(vU.y*64.+t*.5)+.0016*sin(vU.y*151.-t*.33), .0035*sin(vU.x*41.-t*.37+vU.y*17.)); vec3 c = textureGrad(uWall, q, dFdx(vU), dFdy(vU)).rgb*(1.+on*(.16*sin(t*.13+vU.x*7.-vU.y*3.)+.05*sin(t*.31-vU.x*17.)));
    vec2 g = vU*uCab, f = fwidth(g), e = abs(fract(g)-.5); float vis = clamp(.35-max(f.x,f.y)*3.,0.,1.); c *= .985+.015*(hash(floor(g))*2.-1.); c *= 1.-.2*vis*step(.485,max(e.x,e.y)); o = vec4(c*uWallE, 1.); return; }
  if (uShowKind > 3.5) { // one picture on 17 blades: its slats turn a little and come back, very slowly; the line of numbers stands still. A faint wave of light goes from blade to blade
    q.x += .035*sin(t*.11)*step(.062,vU.y); vec3 c = textureGrad(uWall, q, dFdx(vU), dFdy(vU)).rgb*(1.+.07*sin(t*.45-floor(vU.x*17.)*.5)*smoothstep(0.,4.,t));
    vec2 g = vU*uCab, f = fwidth(g), e = abs(fract(g)-.5); float vis = clamp(.35-max(f.x,f.y)*3.,0.,1.); c *= .985+.015*(hash(floor(g))*2.-1.); c *= 1.-.2*vis*step(.485,max(e.x,e.y)); o = vec4(c*uWallE, 1.); return; }
  if (uShowKind > 2.5) { // two still pictures that breathe, and between them the round wall where the day begins: brighter and wider, very slowly
    float k = dawn(), mid = step(.2501,vU.x)*step(vU.x,.7499); if (mid > .5) q = vec2(.5,.25)+(vU-vec2(.5,.25))*(1.-.35*k); q.x = mid > .5 ? q.x : vU.x; vec3 c = textureGrad(uWall, q, dFdx(vU), dFdy(vU)).rgb*(mid > .5 ? 1.+.38*k : 1.+.05*sin(t*.5+vU.x*9.+vU.y*2.));
    vec2 g = vU*uCab, f = fwidth(g), e = abs(fract(g)-.5); float vis = clamp(.35-max(f.x,f.y)*3.,0.,1.); c *= .985+.015*(hash(floor(g))*2.-1.); c *= 1.-.2*vis*step(.485,max(e.x,e.y)); o = vec4(c*uWallE, 1.); return; }
  if (uShowKind > 1.5) { // scoreboard below, running boards above; u counts how often the strip repeats
    vec2 a = dFdx(vU), b = dFdy(vU); bool run = vU.y > .5; q = run ? vec2(fract(vU.x*4.+t*.02), .5+clamp((vU.y-.5)*2.,.02,.98)*.5) : vec2(vU.x, min(vU.y,.4985)); if (run) { a.x *= 4.; b.x *= 4.; } o = vec4(textureGrad(uWall, q, a, b).rgb*uWallE*(run ? .85 : 1.), 1.); return; }
  if (uShowKind < .5) { float w = smoothstep(.34,.0,vU.y); q.x += w*.0045*sin(vU.y*95.+t*1.25)+w*.006*sin(vU.y*33.-t*.8+vU.x*20.); q.y += w*.006*sin(vU.x*46.+t*.9); float s = 1.-w; q.x += s*.0022*sin(vU.y*7.+t*.35)*smoothstep(.10,.2,abs(vU.x-.5)); q.y += s*.006*sin(vU.x*11.+t*.42)*smoothstep(.10,.2,abs(vU.x-.5)); }
  else { q += .0055*vec2(sin(vU.y*8.+t*.55+vU.x*5.), cos(vU.x*12.-t*.48)); }
  vec3 c = texture(uWall, q).rgb;
  if (uShowKind < .5) { vec2 p = (vU-vec2(.5,.655))*vec2(4.5,1.); float r = length(p), a = atan(p.y,p.x); c *= 1.+.22*smoothstep(1.1,.3,r)*sin(a*9.+t*.5)*sin(a*4.-t*.33); }
  else c *= 1.+.16*sin(vU.x*9.+vU.y*6.-t*.6);
  vec2 g = vU*uCab, f = fwidth(g); vec2 e = abs(fract(g)-.5); float vis = clamp(.35-max(f.x,f.y)*3.,0.,1.); c *= .965+.035*(hash(floor(g))*2.-1.); c *= 1.-.2*vis*step(.485,max(e.x,e.y));
  o = vec4(c*uWallE + .006*vec3(1.)*uW.y*.05, 1.); }`;

// ---- instances: place = x,y,z,turn ; light = three colours (front, up, back) for each of the two light states
const inst = `
uniform sampler2D uPlace, uLight0, uLight1, uState; uniform vec2 uLS;
ivec2 at(int i){ return ivec2(i & 255, i >> 8); }
void lobes(int i, out vec3 f, out vec3 u, out vec3 r){ ivec2 a = ivec2((i%340)*3, i/340);
  f = dec(texelFetch(uLight0,a,0).rgb)*uLS.x*uW.x + dec(texelFetch(uLight1,a,0).rgb)*uLS.y*uW.y; a.x++;
  u = dec(texelFetch(uLight0,a,0).rgb)*uLS.x*uW.x + dec(texelFetch(uLight1,a,0).rgb)*uLS.y*uW.y; a.x++;
  r = dec(texelFetch(uLight0,a,0).rgb)*uLS.x*uW.x + dec(texelFetch(uLight1,a,0).rgb)*uLS.y*uW.y; }
vec3 lobe(vec3 n, vec3 f, vec3 u, vec3 r){ vec3 q = n*n; vec3 s = (f+r)*.5; return q.y*(n.y>0.?f:r) + q.z*(n.z>0.?u:s*.35) + q.x*s; }`;

export const seatVS = head + common + inst + `
in vec3 position; in vec3 normal; in float aM; in vec2 aO; in float sid; uniform int uSuite; uniform float uTint;
out vec3 vP, vN, vQ, vF, vU, vR, vn; out vec2 vO; flat out int vM; flat out vec4 vS; flat out float vH;
void main(){ int i = int(sid+.5); vec4 pl = texelFetch(uPlace,at(i),0), st = texelFetch(uState,at(i),0); int kd = int(floor((pl.w+50.)*.01)); pl.w -= float(kd)*100.; int m = int(aM+.5);
  vec3 p = position*1.638375, n = normal; vM = m & 7;
  if ((m & 16) != 0 && (kd == 1 || fract(st.a*127.5+.01) < .4)) p = vec3(0.,-.1,.2);   // extra arm only on the first seat of a row
  float fold = st.r + (fract(float(i)*.7548)-.5)*.05*step(.5,st.r); if (kd != 1) fold *= 1.-smoothstep(.12,.5,uW.x)*(1.-uKeyOn);   // from above every pan is down, as in the stills
  if ((m & 8) != 0) { float a = 1.39626*fold, c = cos(a), s = sin(a); vec3 q = p-vec3(0.,-.045,.435); p = vec3(q.x, q.y*c-q.z*s, q.y*s+q.z*c)+vec3(0.,-.045,.435); n = vec3(n.x, n.y*c-n.z*s, n.y*s+n.z*c); }
  float cy = cos(pl.w), sy = sin(pl.w); mat3 R = mat3(cy,sy,0., -sy,cy,0., 0.,0.,1.);
  lobes(i, vF, vU, vR); vP = pl.xyz + R*p; vn = n; vN = R*n; vQ = p; vO = vec2(mix(aO.x,aO.y,clamp(fold,0.,1.)), float(kd)); vS = st; vH = fract(sin(float(i)*12.9898)*43758.5453);
  gl_Position = uVP*vec4(vP,1.); }`;
export const seatFS = head + lit + inst + `
in vec3 vP, vN, vQ, vF, vU, vR, vn; in vec2 vO; flat in int vM; flat in vec4 vS; flat in float vH; uniform vec3 uMine; uniform float uTint, uFree, uCrowd; out vec4 o;
void main(){ vec3 V = uCam-vP; float D = length(V); V /= D; vec3 N = normalize(vN), n = normalize(vn); if (!gl_FrontFacing) { N = -N; n = -n; }
  float near = smoothstep(16.,5.,D); vec4 d = texture(uDetail, (abs(n.y) > .5 ? vQ.xz : vQ.xy)*3.6); vec4 w = texture(uDetail, vQ.xy*.9+vQ.z*.7+vH*7.);
  float wear = smoothstep(.45,.8,w.g); vec3 alb; float gloss, spec, rough = 0.;
  int kd = int(vO.y+.5); bool su = kd == 1 && uFree > 0. && vM < 2; if (su) kd = 0;       // from above a free suite wears the red of the sections; from the front its chairs are their own blue and the plate says the state
  if (vM == 0) { alb = kd == 0 ? vec3(.1441,.0048,.0144) : kd == 1 ? vec3(.0103,.0252,.1119) : kd == 2 ? vec3(.0630,.0040,.0097) : vec3(.402,.456,.624); N = normalize(N + near*.30*vec3((d.ba-.5)*2.,0.)); alb *= mix(1.,.72+.56*d.r,near*.8); gloss = 8.; spec = .035; }
  else if (vM == 1) { alb = kd == 0 ? vec3(.1022,.0040,.0116) : kd == 2 ? vec3(.0704,.0612,.0561) : vec3(.0103,.0252,.1119); gloss = 26.; spec = .05; }
  else if (vM == 2) { alb = kd == 2 ? vec3(.055,.048,.045) : kd == 3 ? vec3(.0103,.0252,.1119) : mix(vec3(.016,.016,.018), vec3(.085,.007,.012), kd == 0 ? .7*uW.x : 0.); gloss = 30.; spec = .055; }
  else if (vM == 3) { alb = vec3(.07); gloss = 34.; spec = .25; }
  else { alb = vec3(.5); gloss = 20.; spec = .05; }
  if (kd > 1 && vM < 3) alb = mix(alb, vM == 0 ? vec3(.1441,.0048,.0144) : vM == 1 ? vec3(.1022,.0040,.0116) : mix(vec3(.016,.016,.018), vec3(.085,.007,.012), .7*uW.x), 1.-uCrowd);      // on the map the floor stands wear the red of the sections, in the hall their own dark and pale
  if (su) alb = mix(vec3(.0103,.0252,.1119), alb, uFree); alb *= .88+.24*vH; alb = mix(alb, vec3(.30,.28,.26), wear*max(0.,n.z)*(vM==0?.07:.14)*(1.-.7*uW.x));
  float dk = vS.g; alb = mix(alb, vM==0||vM==1 ? vec3(.022,.021,.025)*mix(1.,.3,uFree) : alb*mix(.8,.3,uFree), dk*.97);
  alb = mix(alb, uMine, vS.b*.92*(vM==0||vM==1?1.:.25));
  float ao = vO.x*1.35; ao = ao/(1.+max(0.,ao-.7)*.55);
  vec3 L = (lobe(n,vF,vU,vR)+vec3(.016,.018,.024)*uW.y*(uShowKind > 4.5 ? .35 : 1.))*ao; vec3 hi, kl = keyLight(vP,N,V,gloss,spec,hi);
  L += dots(vP,N,uW.y*(1.-uKeyOn)*min(1.,ao)) + uAisle*vec3(1.,.93,.86)*(.25+.75*max(0.,N.z))*min(1.,ao)/(1.+D*D*.06)*step(D,14.); float fr = pow(1.-max(0.,dot(N,V)),4.); L += kl*.318*mix(.55,1.,min(1.,ao));
  vec3 c = alb*L + hi + (vF+vU)*.5*ao*fr*(vM==0?.05:vM==2?.13:.10) + (vM==0 ? alb*L*fr*.8 : vec3(0.));
  vec3 up = reflect(-V,N); c += vU*spec*.9*ao*pow(max(0.,up.z),3.);
  c += uMine*vS.b*(vM==0||vM==1?.30:.03); float hv = floor(vS.a*255.*.5+.01)/127.; c += (alb*.55+vec3(.01))*hv*(vM==0||vM==1?1.:.15);
  o = vec4(c,1.); }`;

// ---- people. pp0 = x,y,z,turn ; pp1 = width, height, light row, phase
const crowd = `
uniform sampler2D uPeople; uniform float uCrowd, uClearR, uSway, uAud, uSit, uNV, uShade, uStand; uniform vec3 uClear;
vec4 pa(int i){ return texelFetch(uPeople, ivec2((i & 127)*2, i >> 7), 0); } vec4 pb(int i){ return texelFetch(uPeople, ivec2((i & 127)*2+1, i >> 7), 0); }
float shown(int i, vec4 a, vec4 b){ if (b.x < 0.) return 1.; float h = fract(b.w*3.77); if (b.x > 2. && uStand < .5) return smoothstep(h*.8,h*.8+.2,uCrowd);      // the crowd of the floor stands gives way only to a visitor who sits there
  return smoothstep(h*.8,h*.8+.2,uCrowd)*smoothstep(uClearR-.3,uClearR+.2,distance(a.xyz,uClear)); }
vec3 sway(vec3 p, float ph, vec3 at){ float s = sin(uTime*2.05+ph*1.4+at.x*.16+at.y*.11)*uSway, h = p.z/1.7; p.x += s*.055*h*h; p.z += .012*abs(cos(uTime*2.05+ph))*uSway*h; return p; }
`;
export const bodyVS = head + common + inst + crowd + `
in vec3 position; in vec3 normal; in vec3 aC; in float sid; out vec3 vP, vN, vn, vF, vU, vR, vC; out float vz;
void main(){ int i = int(sid+.5); vec4 a = pa(i), b = pb(i); float k = shown(i,a,b), s = b.x > 2. ? b.x-4. : abs(b.x); vec3 p = sway(position*2.184467, b.w*6.283, a.xyz)*vec3(s,s,b.y); vz = p.z; p *= mix(.0,1.,step(.01,k))*mix(.9,1.,k);
  float cy = cos(a.w), sy = sin(a.w); mat3 R = mat3(cy,sy,0.,-sy,cy,0.,0.,0.,1.); vP = a.xyz+R*p; vn = normal; vN = R*normal; vC = aC*aC; if (uShowKind > 3.5) vC.b = min(vC.b, max(vC.r,vC.g)*1.03); vC *= (b.x<0.?mix(1.,uShowKind > 4.5 ? 1.15 : .55,uW.x*step(3.5,uShowKind)):uAud)*mix(1.,.16+.84*smoothstep(3.,11.,distance(a.xy,uCam.xy)),uShade); lobes(int(b.z+.5),vR,vU,vF); vF = max(vF, (vU+vR)*.5*uSit);   // backs seen against the bright court keep a little light
  vF *= k; vU *= k; vR *= k; gl_Position = uVP*vec4(vP,1.); }`;
export const bodyFS = head + lit + inst + `in vec3 vP, vN, vn, vF, vU, vR, vC; in float vz; uniform float uSit; out vec4 o;
void main(){ vec3 V = normalize(uCam-vP), n = normalize(vn), N = normalize(vN); float ao = mix(.06+.6*smoothstep(.3,1.8,vz), .22+.62*smoothstep(.25,1.05,vz), uSit); vec3 L = lobe(vec3(n.x,n.y,n.z),vF,vU,vR)*ao+dots(vP,N,uW.y); float fr = pow(1.-max(0.,dot(N,V)),3.);
  vec3 hi, kl = keyLight(vP,N,V,14.,.03,hi); vec3 S = screenAt(vP+vec3(0.,0.,1.),normalize(vec3(-vP.x*.03,1.,.12)),7.); L += S*.10*max(0.,N.y)*uW.y; o = vec4(vC*(L+kl*.318)+(vU*.5+vR*.5+S*.05)*fr*.045*ao, 1.); }`;
export const cardVS = head + common + inst + crowd + `
in vec3 position; in float sid; in float aV; out vec2 vT; out vec3 vF, vU, vR, vP; flat out vec2 vCS; flat out float vK; out float vz;
void main(){ int i = int(sid+.5); vec4 a = pa(i), b = pb(i); float k = shown(i,a,b), s = b.x > 2. ? b.x-4. : abs(b.x); float cy = cos(a.w), sy = sin(a.w);
  vec3 to = uCam-(a.xyz+vec3(0.,0.,1.)); float az = atan(to.y,to.x)-a.w, el = atan(to.z,length(to.xy)); float c = mod(floor(az/.785398+.5),8.), e = el > .52 ? 1. : 0.;
  vec3 D = normalize(to), rt = normalize(vec3(-D.y,D.x,0.)), up = cross(D,rt); float q = step(.01,k);
  float ss = sin(uTime*2.05+b.w*8.796+a.x*.16+a.y*.11)*uSway; vec2 cp = position.xy; vec3 p = a.xyz + vec3(0.,0.,1.*b.y) + (rt*(cp.x*.62*s + ss*.05*max(0.,cp.y)*(cos(az+1.57))) + up*cp.y*1.12*b.y)*q; vP = p; vz = 1.+cp.y;
  vT = (vec2(aV, c+8.*e) + vec2(cp.x*.5+.5, cp.y*.5+.5))/vec2(uNV,16.); lobes(int(b.z+.5),vR,vU,vF); vF *= k; vU *= k; vR *= k; vK = b.x < 0. ? 1. : uAud; vCS = vec2(cy,sy); gl_Position = uVP*vec4(p,1.); }`;
export const cardFS = head + lit + inst + `in vec2 vT; in vec3 vF, vU, vR, vP; flat in vec2 vCS; flat in float vK; in float vz; uniform sampler2D uCardC, uCardN; uniform float uSit; out vec4 o;
void main(){ vec4 t = texture(uCardC,vT); if (t.a < .42) discard; vec3 c = t.rgb/max(t.a,.01); c = c*c*vK; if (uShowKind > 3.5) c = vec3(c.rg,min(c.b,max(c.r,c.g)*1.03))*(1.+(uShowKind > 4.5 ? .15 : -.45)*uW.x); vec3 n = normalize(texture(uCardN,vT).xyz/max(t.a,.01)*2.-1.); vec3 N = vec3(n.x*vCS.x-n.y*vCS.y, n.x*vCS.y+n.y*vCS.x, n.z), V = normalize(uCam-vP);
  float ao = mix(.06+.6*smoothstep(.3,1.8,vz), .22+.62*smoothstep(.25,1.05,vz), uSit); vec3 L = lobe(n,vF,vU,vR)*ao+dots(vP,N,uW.y); float fr = pow(1.-max(0.,dot(N,V)),3.); vec3 S = screenAt(vP,normalize(vec3(-vP.x*.03,1.,.12)),7.); L += S*.10*max(0.,N.y)*uW.y; o = vec4(c*L+(vU*.5+vR*.5+S*.05)*fr*.045*ao, 1.); }`;
// one figure into the card sheet
export const sheetVS = head + `in vec3 position; in vec3 normal; in vec3 aC; uniform float uAz, uEl; uniform vec4 uCell; out vec3 vn, vC; out float vd;
void main(){ vec3 p = position*2.184467; vec3 D = vec3(cos(uAz)*cos(uEl), sin(uAz)*cos(uEl), sin(uEl)), r = normalize(vec3(-D.y,D.x,0.)), u = cross(D,r); p.z -= 1.; vn = normal; vC = aC; vec2 q = vec2(dot(p,r)/.62, dot(p,u)/1.12); gl_Position = vec4(q*uCell.zw+uCell.xy, -dot(p,D)*.3, 1.); }`;
export const sheetFS = head + `in vec3 vn, vC; uniform float uPass; out vec4 o; void main(){ o = uPass < .5 ? vec4(vC,1.) : vec4(normalize(vn)*.5+.5,1.); }`;

// ---- lamps, lightsticks and phones as points of light
export const stickVS = head + common + crowd + `
in float sid; in float aKind; uniform float uFocal, uMaxPt, uStickE; uniform vec3 uStick, uStickA; out vec3 vC; out float vR; flat out float vL;
void main(){ int i = int(sid+.5); vec4 a = pa(i), b = pb(i); float k = shown(i,a,b), s = abs(b.x); vec3 l = aKind < 1.5 ? vec3(-.15,-.145,2.055) : vec3(0.,-.36,1.60); vec3 p = sway(l,b.w*6.283,a.xyz)*vec3(s,s,b.y); float cy = cos(a.w), sy = sin(a.w); p = a.xyz+vec3(p.x*cy-p.y*sy, p.x*sy+p.y*cy, p.z);
  vec3 to = uCam-p; float d = length(to); p += to/d*.05; gl_Position = uVP*vec4(p,1.); float r = (aKind < 1.5 ? .052 : .05)*uFocal/d, m = 1.; if (r < 1.) { m = pow(r,1.5+.5*uW.x); r = 1.; } vR = r;
  float tw = .82+.18*sin(uTime*2.05+b.w*6.283+a.x*.16+a.y*.11); vC = (aKind < 1.5 ? mix(uStick, uStickA, uW.x)*uStickE*tw : vec3(.75,.85,1.)*1.6)*m*k; if (d < .5) vC = vec3(0.); vL = aKind < 1.5 ? r*3.6*smoothstep(.55,1.1,r*m)*(1.-abs(to.z)/d) : 0.; gl_PointSize = min(uMaxPt, 2.*max(r,vL)+1.5); if (k < .01) gl_Position = vec4(2.,2.,2.,1.); }`;
export const stickFS = head + `in vec3 vC; in float vR; flat in float vL; out vec4 o; void main(){ vec2 q = (gl_PointCoord-.5)*(2.*max(vR,vL)+1.5); float r = length(q), a = clamp(vR+.5-r,0.,1.); if (vL > 0. && q.y > 0. && q.y < vL) a = max(a, clamp(vR*.16+.5-abs(q.x),0.,1.)*min(.9,vR*.22+.22)); a *= min(1., 20.*max(vC.r,max(vC.g,vC.b))); if (a <= .001) discard; float c = 1.-.35*min(1.,(r/vR)*(r/vR)); o = vec4(vC*c*a, a); }`;
export const lampVS = head + common + `
in vec4 aP; in vec4 aD; uniform float uFocal, uMaxPt, uLampE, uLampR; out vec3 vC; out float vR; flat out float vL;
void main(){ vL = 0.; vec3 to = uCam-aP.xyz; float d = length(to), f = abs(dot(to/d, aD.xyz)); int k = int(aD.w+.5); vec3 c = k==0?uColA:k==1?uColB:uColK; gl_Position = uVP*vec4(aP.xyz+to/d*.12,1.); float r = uLampR*sqrt(max(.12,f))*uFocal/d, m = 1.; if (r < .85) { m = r*r/(.85*.85); r = .85; } vR = r; vC = c*uLampE*m; gl_PointSize = min(uMaxPt, 2.*r+1.5); vC *= smoothstep(uNear*.95,uNear*1.05+.01,d); if (uLampR > .2) vC *= smoothstep(.0,.25,-dot(to/d, -aD.xyz)); if (uShowKind > 4.5) vC *= smoothstep(-.05,.15,dot(to/d, aD.xyz))*step(uNear*1.35,d); }`;
export const beamVS = head + common + `
in vec3 position; in vec4 aP; in vec4 aD; uniform float uBeam; out vec3 vN, vP, vC; out float vV;
void main(){ float v = position.z, k4 = step(3.5,uShowKind), r = mix(.10,.68,v)*(1.-.38*k4), ph = aP.x*1.7+aP.y*.9; vec3 d = aD.xyz, u = normalize(cross(d,vec3(.13,.31,1.))), w = cross(d,u); if (k4 < .5) d = normalize(d+u*.085*sin(uTime*.42+ph)+w*.06*sin(uTime*.31+ph*1.7)); u = normalize(cross(d,vec3(.13,.31,1.))); w = cross(d,u);
  vec3 n = u*position.x+w*position.y; float s = aP.w; vP = aP.xyz + d*(.26+26.*v)*s + n*r; vN = n; vV = v; int k = int(aD.w+.5); vC = k==0?uColA:k==1?uColB*1.25:uColK*.8; if (k4 > .5) vC *= abs(aP.x) < 7.5 && aP.z > 20. ? pulse(aP.y) : 1.; gl_Position = uVP*vec4(vP,1.); }`;      // Parallane: slimmer beams that stay parallel
export const beamFS = head + lit + `in vec3 vN, vP, vC; in float vV; uniform float uBeam; out vec4 o;
void main(){ vec3 V = uCam-vP; float D = length(V); V /= D; float f = pow(abs(dot(normalize(vN),V)),2.2); float fall = pow(1.-vV,1.6)/(.10+vV*3.2); vec3 q = vP*.9+vec3(uTime*.16,uTime*.05,-uTime*.10); float h = vnoise(q*2.2)*.6+vnoise(q*6.1+3.)*.4; h = pow(clamp(h,0.,1.),2.4)*4.6;
  o = vec4(vC*(f*fall*h*uBeam*smoothstep(max(.3,uNear*.95),max(3.5,uNear*1.3),D)), 0.); }`;

// ---- finish
export const fsqVS = head + `in vec3 position; out vec2 v; void main(){ v = position.xy*.5+.5; gl_Position = vec4(position.xy,0.,1.); }`;
export const downFS = head + `in vec2 v; uniform sampler2D uT; uniform vec2 uPx; uniform float uFirst; out vec4 o;
vec3 g(vec2 d){ vec3 c = textureLod(uT, v+d*uPx, 0.).rgb; return uFirst > .5 ? min(c, vec3(40.)) : c; }
void main(){ vec3 c = g(vec2(0.))*.25; c += (g(vec2(-1.,-1.))+g(vec2(1.,-1.))+g(vec2(-1.,1.))+g(vec2(1.,1.)))*.125; c += (g(vec2(-2.,0.))+g(vec2(2.,0.))+g(vec2(0.,2.))+g(vec2(0.,-2.)))*.0625; o = vec4(max(c,vec3(0.)),1.); }`;
export const upFS = head + `in vec2 v; uniform sampler2D uT, uU; uniform vec2 uPx; uniform float uA, uB; out vec4 o;
void main(){ vec3 c = vec3(0.); for (int y=-1;y<=1;y++) for (int x=-1;x<=1;x++) { float w = float((2-abs(x))*(2-abs(y))); c += textureLod(uU, v+vec2(x,y)*uPx, 0.).rgb*w; } o = vec4(textureLod(uT,v,0.).rgb*uA + c/16.*uB, 1.); }`;
export const filmFS = head + `in vec2 v; uniform sampler2D uT, uG; uniform sampler3D uLut; uniform float uExp, uGlow, uVig; uniform vec3 uGrade; out vec4 o;
void main(){ vec3 c = textureLod(uT,v,0.).rgb*(1.-uGlow) + textureLod(uG,v,0.).rgb; vec2 q = v-.5; float rr = dot(q,q)*2.; c *= max(0.,1.-uVig*rr*rr*4.); c = mix(vec3(dot(c,vec3(.2126,.7152,.0722))), c, uGrade.z); c = max(c,vec3(0.))*uExp;
  vec3 l = clamp((log2(max(c,vec3(1e-6))/.18)+12.5)/18., 0., 1.); vec3 r = texture(uLut, l*(32./33.)+.5/33.).rgb; r = max(vec3(0.),(r-uGrade.y)/(1.-uGrade.y)); float hl = .5*(max(r.r,max(r.g,r.b))+min(r.r,min(r.g,r.b))); r = clamp(hl+(r-hl)*uGrade.x, 0., 1.); o = vec4(r, dot(r,vec3(.299,.587,.114))); }`;
// smooths stair-steps that are left after the film look, then adds fine grain
export const edgeFS = head + `in vec2 v; uniform sampler2D uT; uniform vec2 uPx; uniform float uGrain, uSeed; out vec4 o;
float h(vec2 p){ p = fract(p*vec2(443.897,441.423)); p += dot(p,p.yx+19.19); return fract((p.x+p.y)*p.x); }
void main(){ vec4 m = textureLod(uT,v,0.); float a = textureLod(uT,v+vec2(-.5,-.5)*uPx,0.).a, b = textureLod(uT,v+vec2(.5,-.5)*uPx,0.).a, c = textureLod(uT,v+vec2(-.5,.5)*uPx,0.).a, d = textureLod(uT,v+vec2(.5,.5)*uPx,0.).a;
  float lo = min(m.a,min(min(a,b),min(c,d))), hi = max(m.a,max(max(a,b),max(c,d))); vec3 r = m.rgb;
  if (hi-lo > max(.035,hi*.10)) { vec2 g = vec2(-((a+b)-(c+d)), (a+c)-(b+d)); float k = max((a+b+c+d)*.03, .0078); g = clamp(g/(min(abs(g.x),abs(g.y))+k), vec2(-8.), vec2(8.))*uPx;
    vec4 A = .5*(textureLod(uT,v+g*(1./3.-.5),0.)+textureLod(uT,v+g*(2./3.-.5),0.)), B = A*.5+.25*(textureLod(uT,v-g*.5,0.)+textureLod(uT,v+g*.5,0.)); r = B.a < lo || B.a > hi ? A.rgb : B.rgb; }
  float n = h(gl_FragCoord.xy+uSeed)+h(gl_FragCoord.xy+uSeed+17.3)-1.; float L = dot(r,vec3(.333)); r += n*uGrain*sqrt(max(L,0.))*(1.-L) + n*.0025; o = vec4(r, 1.); }`;

// performers: colour per vertex, light baked, a slow shift of weight
export const perfVS = head + common + `in vec3 position; in vec3 normal; in vec3 aC; in vec4 aA; in vec4 aB; uniform vec2 uLS; uniform float uSway; uniform vec4 uGone; out vec3 vP, vN, vL, vC;
void main(){ vec3 p = position*60.; if (min(distance(p.xy,uGone.xy),distance(p.xy,uGone.zw)) < .85) { gl_Position = vec4(2.,2.,2.,1.); return; } float i = aA.a*255., h = max(0.,p.z-2.1); p.x += uSway*.05*h*sin(uTime*1.6+i*1.9); p.y += uSway*.03*h*sin(uTime*1.1+i*2.7); vP = p; vN = normal; vC = aC*aC; vL = dec(aA.rgb)*uLS.x*uW.x + dec(aB.rgb)*uLS.y*uW.y; gl_Position = uVP*vec4(p,1.); }`;
export const perfFS = head + lit + `in vec3 vP, vN, vL, vC; out vec4 o; void main(){ vec3 V = normalize(uCam-vP), N = normalize(vN); float fr = pow(1.-max(0.,dot(N,V)),3.); o = vec4(vC*vL + vL*fr*.06, 1.); }`;

// ---- Sablemere: low fog. One sheet with baked light, drawn at three heights; the page moves only the pattern
export const fogVS = head + common + `
in vec3 position; in float aF; in vec4 aA; in vec4 aB; uniform vec2 uLS; out vec3 vP, vL; out float vF; flat out float vK;
void main(){ int k = gl_InstanceID; vK = float(k); vec3 p = position*60.; p.z += k == 0 ? -.095 : k == 1 ? 0. : .125; vP = p; vF = aF; vL = dec(aA.rgb)*uLS.x*uW.x + dec(aB.rgb)*uLS.y*uW.y; gl_Position = uVP*vec4(p,1.); }`;
export const fogFS = head + common + `
in vec3 vP, vL; in float vF; flat in float vK; uniform float uFog; out vec4 o;
void main(){ vec3 q = vec3(vP.x*.42+vK*7.3, vP.y*.76+vK*3.1, vK*1.7+vP.z*.5)*1.25+uTime*vec3(.018,-.030,.022); float n = vnoise(q)*.58+vnoise(q*2.1+5.)*.28+vnoise(q*4.4+9.)*.14, a = smoothstep(.37,.74,n)*vF*uFog*smoothstep(.4,2.5,distance(vP,uCam));
  if (a < .003) discard; o = vec4(vL*vec3(.80,.84,.83)*.62*a, a); }`;

// ---- NUIT: round lamps as points (centre, radius); mirror balls made of single flat glasses that turn and show what stands around them
export const bulbVS = head + common + `
in vec4 aP; uniform float uFocal, uMaxPt; uniform vec3 uBulbC; out vec3 vC; out float vR; flat out float vL;
void main(){ vL = 0.; vec3 to = uCam-aP.xyz; float d = length(to), r = aP.w*uFocal/d, m = 1.; gl_Position = uVP*vec4(aP.xyz+to/d*aP.w,1.); if (r < .9) { m = pow(r/.9,1.6); r = .9; } vR = r; vC = uBulbC*m*smoothstep(uNear*.95,uNear*1.05+.01,d); gl_PointSize = min(uMaxPt, 2.*r+1.5); }`;
export const mirrorVS = head + common + `
in vec3 position; in vec3 normal; in vec4 aP; in vec3 aG; out vec3 vP; flat out vec3 vN, vG;
void main(){ float a = uTime*.11*aG.z, c = cos(a), s = sin(a); mat3 R = mat3(c,s,0.,-s,c,0.,0.,0.,1.); vP = aP.xyz+R*position*aP.w; vN = R*normal; vG = aG; gl_Position = uVP*vec4(vP,1.); }`;
export const mirrorFS = head + lit + `in vec3 vP; flat in vec3 vN, vG; uniform vec3 uBulbC; out vec4 o;
vec3 around(vec3 P, vec3 R){ // the hall in a mirror: rings, lamps above, marble, crowd with light sticks, the bright band of the bowl
  vec3 c = ringsAt(P,R,2.)*.8; float warm = uW.y+.3*uW.x;
  if (R.z < -.04) { float t = (1.6-P.z)/R.z; vec3 h = P+R*t; vec2 q = h.xy-uBall.xy; bool m = length(q) < 6.2 || (abs(h.x) < 2. && h.y > uBall.y) || (h.y > 19.5 && h.y < 28. && abs(h.x) < 13.);
    if (m) c += (.05+.55*mod(floor(h.x/.86)+floor(h.y/.86),2.))*vec3(.55,.42,.30)*(uW.y*1.3+uW.x*.25);
    else { vec2 g = h.xy*1.6; c += vec3(.030,.024,.020)*warm + uColA*2.*step(.86,hash(floor(g)))*smoothstep(.32,.18,length(fract(g)-.5))*uW.y; if (abs(h.x) > 17. || abs(h.y) > 30.) c += vec3(.030,.010,.010)*uW.y + vec3(.05,.018,.018)*uW.x; } }
  else { vec2 k = vec2(atan(R.y,R.x)*9., R.z*22.), i = floor(k); float s = smoothstep(.30,.10,length(fract(k)-.5)); c += mix(uColK,uColB*.4,step(.8,hash(i+5.)))*step(.84,hash(i))*s*14.*uW.y*smoothstep(.7,.3,R.z); c += vec3(.012,.013,.018); c += vec3(.02,.019,.018)*uW.x;
    c += uColK*.55*smoothstep(.045,.02,abs(R.z-.17))*uW.y; if (P.z < 21. && R.z > .02) { vec2 h = (P+R*(21.4-P.z)/R.z).xy-uBall.xy; float a = atan(h.y,h.x)*7.639, l = length(vec2((fract(a)-.5)*.602,length(h)-4.6)); c += uBulbC*smoothstep(.16,.08,l); } }
  return c; }
void main(){ ${nearCut} if (vG.x < 0.) { o = vec4(vec3(.004), 1.); return; }
  vec3 V = uCam-vP; float D = length(V); V /= D; vec3 R = reflect(-V,vN), c = around(vP,R)*vec3(.86,.87,.88);
  for (int i=0;i<4;i++) { float a = i < 2 ? .9 : 2.3; if ((i&1) == 0) a = -a; vec3 l = normalize(vec3(9.*sin(a),-9.*cos(a),-1.5)); float g = max(0.,dot(R,l)); c += (i < 2 ? uColK : uColB*.4)*(pow(g,130.)*24.+pow(g,20.)*.45)*(uW.y+.25*uW.x)*(vG.z > .99 ? 1. : .3); }
  float tw = pow(.5+.5*sin(uTime*1.1*vG.z+vG.y*44.),60.); c += mix(vec3(1.,.86,.62)*4.,vec3(.45,.66,1.)*3.,step(.7,fract(vG.y*7.3)))*smoothstep(.35,.8,tw)*(uW.y+.6*uW.x);
  o = vec4(c, 1.); }`;

// ---- Premier Suites: a coloured field in front of each one for the view from above (part 0), its number plate on the rail (1), a breath of its colour on the glass (2)
export const suiteVS = head + common + `
in vec3 position; in vec4 aP; in vec4 aS; in float aN; uniform float uBand, uPlate; out vec2 vU, vZ; flat out int vK; flat out vec4 vS; flat out float vI; out vec3 vP;
void main(){ vK = int(position.z+.5); vS = aS; vI = aN; vec2 q = position.xy; vec3 r = vec3(aP.w,-aP.z,0.), f = vec3(aP.z,aP.w,0.), c = vec3(aP.xy,0.), p; float w = aS.w;
  if (vK == 0) { vZ = vec2(w-.36,1.24); p = c + r*q.x*vZ.x*.5 + f*(1.22+q.y*vZ.y*.5) + vec3(0.,0.,14.9); }
  else if (vK == 1) { vZ = vec2(1.62,.45); p = c - r*q.x*vZ.x*.5 + f*(.74) + vec3(0.,0.,11.43+q.y*vZ.y*.5); }
  else { vZ = vec2(w-.5,1.4); p = c + r*q.x*vZ.x*.5 + f*(-1.17) + vec3(0.,0.,12.05+q.y*vZ.y*.5); }
  vU = q; vP = p; gl_Position = uVP*vec4(p,1.); if (vK == 0) { vec4 g = uVP*vec4(p+normalize(uCam-p)*7.*uBand,1.); gl_Position.z = g.z/g.w*gl_Position.w; }   // from above no railing cuts into the ring, as in the still picture
  if ((vK == 0 ? uBand : uPlate) < .003 || aS.x > 4.5) gl_Position = vec4(2.,2.,2.,1.); }`;
export const suiteFS = head + common + `
in vec2 vU, vZ; flat in int vK; flat in vec4 vS; flat in float vI; in vec3 vP; uniform float uBand, uPlate, uSuE; uniform sampler2D uPlates; uniform vec3 uMine; out vec4 o;
void main(){ vec2 h = vZ*.5, q = abs(vU*h)-h; float r = vK == 0 ? .22 : vK == 1 ? .07 : .05, d = length(max(q+r,0.))-r, fw = max(fwidth(d),.0005), a = clamp(.5-d/fw,0.,1.); int k = int(vS.x+.5);   // 0 free, 1 taken, 2 yours, 3 pending, 4 resale
  vec3 c; if (vK == 1) { vec2 t = vec2(vU.x*.5+.5, .5-vU.y*.5), cell = vec2(mod(vI,6.), floor(vI/6.)); c = texture(uPlates, (cell+clamp(t,.01,.99))/vec2(6.,9.)).rgb; c = c*c*sqrt(sqrt(c))*uSuE*(1.+.45*vS.y); a *= uPlate; }
  else { c = k == 2 ? vec3(.11,.40,.95) : k == 1 || k == 3 ? vec3(.006,.006,.008) : vec3(.17,.0075,.017); if (vK == 0) { if (k == 3 || k == 4) c = mix(c, vec3(.42), step(abs(vU.y),.13)*step(abs(vU.x),.34)); c *= uSuE*(k == 2 ? .9 : 1.35)*(1.+.7*vS.y); a *= uBand*.94; } else { c *= uSuE*(k == 0 || k == 4 ? .55 : .8)*(1.+vS.y); a *= uPlate*(k == 1 || k == 3 ? .55 : .86)*(1.-vS.z); } }
  if (a < .004) discard; o = vec4(c*a, a); }`;

// ---- the lounge, one model for all suites: baked lamp light, plain colours with a pattern each, a little of the hall through the glass
export const roomVS = head + common + `
in vec3 position; in vec3 normal; in vec3 aL; in float aM; uniform vec4 uCutA; uniform vec4 uRoom; uniform float uRoomL; out vec3 vP, vN, vL, vQ; flat out int vM;
void main(){ vec3 p = position*8.; p.x *= uRoom.y; vQ = p; vec3 n = normal; float x = p.x*uRoom.x; n.x *= uRoom.x; vec2 f = uCutA.zw, r = vec2(f.y,-f.x); vP = vec3(uCutA.xy + r*x + f*p.y, 11.7+p.z); vN = vec3(r*n.x+f*n.y, n.z); vL = dec(aL)*uRoomL; vM = int(aM+.5); gl_Position = uVP*vec4(vP,1.); }`;
export const roomFS = head + common + `
in vec3 vP, vN, vL, vQ; flat in int vM; uniform vec4 uMat[24]; uniform float uPat[24]; uniform vec4 uLamp[8]; uniform vec4 uRoom, uCutA, uCutB; uniform vec3 uHall; out vec4 o;
void main(){ if (uCutB.z < .5 && vQ.y > .07) discard;       // seen from the hall the balcony stays as it is in every other suite
  vec4 m = uMat[vM]; int k = int(uPat[vM]+.5); if (k == 9) { o = vec4(m.rgb,1.); return; }
  vec3 V = uCam-vP; float D = length(V); V /= D; vec3 N = normalize(vN); if (dot(N,V) < 0.) N = -N; vec3 a = abs(N), q = vQ; float gl = m.a, nv = max(0.,dot(N,V)), fr = pow(1.-nv,5.), nf = clamp(1.6-D*.28,0.,1.);
  vec2 f = uCutA.zw, r = vec2(f.y,-f.x)*uRoom.x; vec3 n = vec3(dot(N.xy,r),dot(N.xy,f),N.z), v = vec3(dot(V.xy,r),dot(V.xy,f),V.z), b = abs(n); vec3 c = m.rgb;
  vec2 uv = b.z > .6 ? q.xy : b.x > b.y ? q.yz : q.xz;
  if (k == 1) { float u = b.x > .5 ? q.y : q.x, i = floor((u+.31)/.78); vec2 w = vec2(u*.9+i*.37, q.z*.045+i*.21); float g = texture(uDetail,w).g, h = texture(uDetail,w*vec2(5.,1.6)).r; c *= .84+.72*smoothstep(.15,.85,g)*(.7+.6*h); }
  else if (k == 2) { float i = floor(q.x/.19), e = abs(fract(q.x/.19)-.5); vec2 w = vec2(q.x*1.1+i*.31, q.y*.06+i*.47); float g = texture(uDetail,w).g, h = texture(uDetail,w*vec2(6.,2.)).r; c *= (.7+.6*fract(i*.618))*(.72+.5*g+.22*(h-.5)); c *= 1.-.5*smoothstep(.485,.5,e)*nf; }
  else if (k == 3) { vec2 w = uv*.17+vec2(.13,.41); float s = texture(uDetail,w*.6).r; w += (vec2(s, texture(uDetail,w*.7+.5).g)-.5)*.22; float g = textureLod(uDetail,w,2.5).g, l = abs(g-.52), g2 = textureLod(uDetail,w*1.7+.3,2.).r, l2 = abs(g2-.5); float ve = smoothstep(.020,.004,l)+.45*smoothstep(.012,.002,l2); c = mix(c*(.7+.8*s), vec3(.52,.43,.32), clamp(ve,0.,1.)*.62); }
  else if (k == 4) { float g = texture(uDetail,uv*5.7).r, h = texture(uDetail,uv.yx*.8).g; c *= (.93+.14*h)*mix(1.,.70+.6*g,nf); }
  vec3 L = vL; float open = max(0.,n.y)*.8+max(0.,n.z)*.35+.10; L += uHall*open/(1.+.35*q.y*q.y); vec3 s = vec3(0.);
  float e2 = mix(260.,10.,gl); for (int i=0;i<8;i++) { vec3 T = vec3(uLamp[i].x*uRoom.y,uLamp[i].yz)-q; float d = length(T); T /= d; float nl = max(0.,dot(n,T)); if (uLamp[i].w > .5) nl *= smoothstep(.72,.9,T.z); s += vec3(1.,.72,.45)*nl*pow(max(0.,dot(n,normalize(T+v))),e2)*(e2+8.)/25.*(1.-gl)/(d*d+.15); }
  vec3 R = reflect(-v,n); float win = smoothstep(.05,.5,R.y)*smoothstep(-.05,.25,q.z+R.z*max(0.,-q.y)/max(R.y,.05)-.5); s += (vL*.22*(1.-gl) + uHall*win*(1.-gl)*(k == 2 || k == 3 ? 1.6 : .3))*(.05+.95*fr)/.6;
  if (k == 5) { o = vec4(vL*(.035+.75*pow(1.-nv,2.5)) + s*.5, 1.); return; }      // glasses: a dark middle and a bright rim
  c = c*L + s*(.04+.5*fr); if (k == 4) c += m.rgb*vL*pow(1.-nv,3.)*.35; o = vec4(c,1.); }`;
export const paneFS = head + common + `in vec3 vP, vN, vL, vQ; uniform vec4 uCutA; out vec4 o; void main(){ vec3 V = normalize(uCam-vP); float f = .02+.55*pow(1.-abs(dot(vec3(uCutA.zw,0.),V)),4.); o = vec4(vec3(.16,.105,.062)*f*uW.y, f*.5+.012); }`;
