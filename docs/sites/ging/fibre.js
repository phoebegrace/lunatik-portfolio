// The soft satin material used on every page: puffy rolls that twist where it is tight and relax when pressed. One small WebGL shader, no library.
// Fibre(canvas, { gap, word, onFail }) returns an object whose points can be moved each frame.
window.Fibre = (cv, o = {}) => {
  const gl = cv.getContext('webgl', { alpha: true, premultipliedAlpha: true, antialias: false, powerPreference: 'low-power' });
  if (!gl) { o.onFail && o.onFail(); return null; }
  const vs = 'attribute vec2 a;void main(){gl_Position=vec4(a,0.,1.);}';
  const fs = `precision highp float;
uniform vec2 R;uniform float q,t,gap,word,ry;uniform vec4 K[6];uniform vec4 P;uniform vec2 D;uniform vec4 C[5];uniform vec4 M[8];uniform vec4 H;uniform vec2 Hs;uniform float puff,go;uniform sampler2D T,B;
float h1(float n){return fract(sin(n*127.1)*43758.5453);}
float n1(float x){float i=floor(x),f=fract(x);f=f*f*(3.-2.*f);return mix(h1(i),h1(i+1.),f);}
float n2(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);float n=i.x+i.y*57.;return mix(mix(h1(n),h1(n+1.),f.x),mix(h1(n+57.),h1(n+58.),f.x),f.y);}
float box(vec2 p,vec2 b,float r){vec2 d=abs(p)-b+r;return length(max(d,0.))+min(max(d.x,d.y),0.)-r;}
void main(){
 vec2 p=vec2(gl_FragCoord.x,R.y*q-gl_FragCoord.y)/q,s=p;float heat=0.,dent=0.,sh=0.;vec2 slope=vec2(0.);
 for(int i=0;i<5;i++){vec4 c=C[i];if(c.z>0.&&c.w>.01){vec2 d=p-c.xy;float l=length(d)/c.z;float g=exp(-l*l*1.1);float in_=smoothstep(1.,.86,l);
   s-=d*(.42*in_*(1.-l*l)+.16*g)*c.w;heat+=c.w*(.62*in_*(1.-.45*l)+.12*g);slope+=d/c.z*in_*c.w*1.3;sh+=c.w*.5*smoothstep(1.22,1.,l)*(1.-in_);}}
 for(int i=0;i<8;i++){vec4 m=M[i];if(m.w>.01){vec2 d=p-m.xy;float l=length(d)/m.z;heat+=m.w*(.42*smoothstep(1.,.93,l)+.3*exp(-pow((l-.93)*13.,2.)));}}
 {vec2 d=p-P.xy;float l=length(d)/P.z;float g=exp(-l*l*1.6);s-=(d*.34*P.w+D)*g;dent+=g*P.w;slope-=d/P.z*g*P.w*1.5;heat+=g*P.w*.34;}
 for(int i=0;i<6;i++){vec4 k=K[i];vec2 d=(s-k.xy)*vec2(1.,ry);float r2=dot(d,d)/(k.z*k.z);if(r2<7.){float g=exp(-r2*1.25);float a=k.w*2.05*g;d=mat2(cos(a),-sin(a),sin(a),cos(a))*d;d.y*=1.+.7*abs(k.w)*g;s=k.xy+d/vec2(1.,ry);heat+=abs(k.w)*exp(-r2*1.05);slope+=(p-k.xy)/k.z*g*k.w*.9;}}
 float a=1.;if(word>.5){float u=clamp((go-p.x/R.x)*3.2,0.,1.);u=1.-(1.-u)*(1.-u)*(1.-u);float pf=puff*u;s.y-=(1.-u)*gap*3.;vec2 z=vec2((p.x+s.x)*.5,(p.y+s.y)*.5-(1.-u)*gap*1.5)/R;a=texture2D(T,z).a*u;vec3 n=texture2D(B,z).rgb;float sd=texture2D(B,(p-vec2(0.,gap*1.25))/R).b;sd=smoothstep(.12,.95,sd)*.26*min(pf,1.);if(a<.004&&sd<.004){gl_FragColor=vec4(0.);return;}
  vec2 gr=(n.rg-.5)*2.;heat=clamp(heat,0.,1.);float fw=sin(s.y/gap*1.5+sin(s.x/gap*.33+t*.35)*1.3+t*.25)*.075+sin((s.y*.8+s.x*.35)/gap*2.1-t*.2)*.04;
  vec3 N=normalize(vec3(-gr.x*2.3*pf-slope.x*.8,-gr.y*2.3*pf-slope.y*.8+fw,1.));vec3 L=normalize(vec3(-.38,-.72,.75));float df=dot(N,L)*.5+.5;
  vec3 b=mix(vec3(.225,.50,.555),vec3(.94,.60,.44),heat*.85);vec3 c=b*(.38+.86*df*df);
  c+=vec3(.86,.95,.95)*(pow(max(dot(N,normalize(L+vec3(0.,0.,1.))),0.),26.)*.30+pow(max(dot(N,normalize(vec3(-.25,-.9,.6))),0.),5.)*.10);
  c+=vec3(.70,.90,.90)*max(N.y,0.)*(1.-N.z)*.42;c*=1.-.10*dent;
  gl_FragColor=vec4(c*a+vec3(.13,.30,.33)*sd*(1.-a),a+sd*(1.-a));return;}
 float warm=0.;if(H.w>.01){vec2 d=p-H.xy;float b=box(d,Hs,26.);warm=H.w*smoothstep(150.,-40.,b);}
 float v=s.y+7.*sin(s.x*.0042+s.y*.013+t*.6)+2.6*sin(s.x*.0107-s.y*.008+t*.42)+gap*.3*sin(s.y*.021);
 float u=v/gap,id=floor(u),w=(u-id)*2.-1.;float r=h1(id+3.);
 float fine=n2(vec2(s.x*.004+r*40.,v*.05));
 float body=sqrt(max(0.,1.-w*w*.93));
 vec3 N=normalize(vec3(-slope.x*.9,-w*.66-slope.y*.9+(fine-.5)*.22,body*.8+.62));
 vec3 L=normalize(vec3(-.35,-.75,.62));float df=max(dot(N,L),0.);
 float sp=pow(max(dot(N,normalize(L+vec3(0.,0.,1.))),0.),16.);sp*=.45+.7*n1(s.x*.0032+r*30.+t*.08);
 heat=clamp(heat,0.,1.);
 vec3 c0=mix(vec3(.215,.475,.525),vec3(.255,.54,.585),r),hot=mix(vec3(.90,.53,.41),vec3(.96,.66,.50),r),gold=mix(vec3(.95,.72,.38),vec3(.98,.81,.52),r);
 vec3 c=mix(c0,hot,smoothstep(.04,.8,heat));c=mix(c,gold,warm*.92);
 c*=.70+.47*df;
 c+=mix(vec3(.50,.72,.76),vec3(1.,.86,.66),max(heat,warm))*sp*.22;
 c*=mix(.84,1.,smoothstep(0.,.75,body));c*=1.-.22*dent;c*=1.-sh*.8;
 for(int i=0;i<5;i++){vec4 k=C[i];if(k.z>0.&&k.w>.01){vec2 d=(p-k.xy)/k.z;float l=length(d);if(l<1.12){float on=smoothstep(0.,.35,k.w);
   float rim=exp(-pow((l-.965)*26.,2.)),rim2=exp(-pow((l-.87)*34.,2.)),wall=smoothstep(.35,.95,l)*step(l,.99);
   float an=atan(d.y,d.x);float arc=exp(-pow((l-.74)*17.,2.))*smoothstep(.55,1.,cos(an+2.25));float arc2=exp(-pow((l-.80)*24.,2.))*smoothstep(.82,1.,cos(an-.75));
   float glint=exp(-dot(d-vec2(-.30,-.36),d-vec2(-.30,-.36))*46.);
   c=mix(c,c*.62+vec3(.10,.15,.17),wall*.42*on);c+=(rim*vec3(.72,.82,.84)*(.45+.5*cos(an+2.2))+rim2*vec3(.20,.26,.28)+arc*vec3(.92)+arc2*vec3(.42)+glint*vec3(.75))*on;
   float kn=length(d);vec3 cap=h1(k.x)>.5?vec3(.96,.70,.18):vec3(.82,.20,.17);float b=smoothstep(.135,.12,kn);vec3 cc=cap*(.62+.55*(1.-kn*6.)-.9*d.y);cc+=vec3(.8)*exp(-dot(d-vec2(-.035,-.05),d-vec2(-.035,-.05))*1500.);
   float col=smoothstep(.20,.18,kn)*(1.-b);c=mix(c,vec3(.74,.80,.81)*(.75-.9*d.y),col*.85*on);c=mix(c,cc,b*on);}}}
 if(word<.5){float vg=smoothstep(1.25,.25,length((p/R-.5)*vec2(1.,.9)));c*=.86+.16*vg;}
 gl_FragColor=vec4(c*a,a);}`;
  const sh = (t, s) => { const x = gl.createShader(t); gl.shaderSource(x, s); gl.compileShader(x); if (!gl.getShaderParameter(x, gl.COMPILE_STATUS)) throw Error(gl.getShaderInfoLog(x)); return x; };
  let pr; try { pr = gl.createProgram(); gl.attachShader(pr, sh(gl.VERTEX_SHADER, vs)); gl.attachShader(pr, sh(gl.FRAGMENT_SHADER, fs)); gl.linkProgram(pr); if (!gl.getProgramParameter(pr, gl.LINK_STATUS)) throw Error(gl.getProgramInfoLog(pr)); } catch (e) { console.warn('fibre', e.message); o.onFail && o.onFail(); return null; }
  gl.useProgram(pr); gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
  const a = gl.getAttribLocation(pr, 'a'); gl.enableVertexAttribArray(a); gl.vertexAttribPointer(a, 2, gl.FLOAT, false, 0, 0);
  const U = {}, u = n => U[n] || (U[n] = gl.getUniformLocation(pr, n)), calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const F = { W: 0, H: 0, calm, knots: [], cups: [], marks: [], press: { x: 0, y: 0, r: 150, k: 0, dx: 0, dy: 0 }, pad: { x: 0, y: 0, k: 0, w: 120, h: 80 }, time: 0, puff: 1, go: 2 };
  let q = Math.min(devicePixelRatio || 1, 1.5), seen = false, raf = 0, last = 0, slow = 0, n = 0, dead = false;
  const flat = (list, len, get) => { const f = new Float32Array(len * 4); for (let i = 0; i < len; i++) f.set(list[i] ? get(list[i]) : [-9999, -9999, 1, 0], i * 4); return f; };
  F.draw = () => {
    if (dead || !F.W) return; const P = F.press, B = F.pad;
    gl.viewport(0, 0, cv.width, cv.height); gl.uniform2f(u('R'), F.W, F.H); gl.uniform1f(u('q'), cv.width / F.W); gl.uniform1f(u('t'), F.time); gl.uniform1f(u('gap'), typeof o.gap === 'function' ? o.gap(F) : o.gap || 24); gl.uniform1f(u('word'), o.word ? 1 : 0); gl.uniform1f(u('ry'), o.ry || 1.25); gl.uniform1f(u('puff'), F.puff); gl.uniform1f(u('go'), F.go); if (o.word) { gl.uniform1i(u('T'), 0); gl.uniform1i(u('B'), 1); gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, soft); gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, tex); }
    gl.uniform4fv(u('K'), flat(F.knots, 6, k => [k.x, k.y, k.r, k.t])); gl.uniform4f(u('P'), P.x, P.y, P.r, P.k); gl.uniform2f(u('D'), P.dx, P.dy);
    gl.uniform4fv(u('C'), flat(F.cups, 5, c => [c.x, c.y, c.r, c.k])); gl.uniform4fv(u('M'), flat(F.marks, 8, m => [m.x, m.y, m.r, m.k])); gl.uniform4f(u('H'), B.x, B.y, 0, B.k); gl.uniform2f(u('Hs'), B.w, B.h);
    gl.drawArrays(gl.TRIANGLES, 0, 3); F.drawn = true;
  };
  const tex = gl.createTexture(), soft = gl.createTexture();
  const load = (t, unit, ...src) => { gl.activeTexture(gl.TEXTURE0 + unit); gl.bindTexture(gl.TEXTURE_2D, t); gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1); gl.texImage2D(gl.TEXTURE_2D, 0, ...src); for (const [k, v] of [[gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE], [gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR]]) gl.texParameteri(gl.TEXTURE_2D, k, v); };
  const blur = (a, w, h, r) => { const b = new Float32Array(a.length), n = 2 * r + 1; for (let y = 0; y < h; y++) { let s = 0; const o = y * w; for (let x = -r; x < w; x++) { s += (x + r < w ? a[o + x + r] : 0) - (x - r - 1 >= 0 ? a[o + x - r - 1] : 0); if (x >= 0) b[o + x] = s / n; } } const c = new Float32Array(a.length); for (let x = 0; x < w; x++) { let s = 0; for (let y = -r; y < h; y++) { s += (y + r < h ? b[(y + r) * w + x] : 0) - (y - r - 1 >= 0 ? b[(y - r - 1) * w + x] : 0); if (y >= 0) c[y * w + x] = s / n; } } return c; };
  F.mask = () => {
    if (!o.word) return; const put = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; const x = c.getContext('2d'); x.scale(w / F.W, h / F.H); o.word(x, F); return [c, x]; };
    load(tex, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, put(cv.width, cv.height)[0]);
    // how puffy the word is: a soft height map, stored as its slope
    const w = Math.min(900, Math.round(F.W * .75)), h = Math.round(w * F.H / F.W), d = put(w, h)[1].getImageData(0, 0, w, h).data, k = w / F.W, em = (o.em ? o.em(F) : 200) * k;
    let a = new Float32Array(w * h); for (let i = 0; i < a.length; i++) a[i] = d[i * 4 + 3] / 255; const many = (r, z) => { r = Math.max(1, Math.round(r)); for (let i = 0; i < 3; i++) z = blur(z, w, h, r); return z; };
    const A = many(em * .016, a), B2 = many(em * .042, a), H = A.map((v, i) => Math.pow(Math.max(0, v * .4 + B2[i] * .6), .8)), px = new Uint8Array(w * h * 4), g = em * .11, c8 = v => Math.max(0, Math.min(255, Math.round(v * 255)));
    for (let y = 1; y < h - 1; y++) for (let x = 1; x < w - 1; x++) { const q = y * w + x, z = q * 4; px[z] = c8(.5 + (H[q + 1] - H[q - 1]) * g * .5); px[z + 1] = c8(.5 + (H[q + w] - H[q - w]) * g * .5); px[z + 2] = c8(B2[q]); px[z + 3] = 255; }
    load(soft, 1, gl.RGBA, w, h, 0, gl.RGBA, gl.UNSIGNED_BYTE, px); gl.activeTexture(gl.TEXTURE0);
  };
  F.size = () => { const w = cv.clientWidth, h = cv.clientHeight; if (!w || !h) return; F.W = w; F.H = h; cv.width = Math.round(w * q); cv.height = Math.round(h * q); o.layout && o.layout(F); F.mask(); F.draw(); };
  const tick = t => {
    raf = 0; const real = Math.min(.25, (t - last) / 1000 || .016), dt = Math.min(.033, real); last = t; if (!calm) F.time += dt;
    o.step && o.step(F, dt, real); F.draw();
    // slower phone: draw fewer pixels, so it stays smooth
    if (++n > 12 && q > .8) { slow = slow * .9 + real * .1; if (slow > .027) { q = Math.max(.8, q * .8); slow = 0; n = 0; F.size(); } }
    if (seen && !document.hidden) raf = requestAnimationFrame(tick);
  };
  const go = () => { if (seen && !raf && !document.hidden) { last = performance.now(); raf = requestAnimationFrame(tick); } };
  new ResizeObserver(F.size).observe(cv); new IntersectionObserver(([e]) => { seen = e.isIntersecting; go(); }).observe(cv); document.addEventListener('visibilitychange', go);
  cv.addEventListener('webglcontextlost', () => { dead = true; o.onFail && o.onFail(); });
  F.size(); return F;
};
