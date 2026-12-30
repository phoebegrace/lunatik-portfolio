// The muscle fibre material used on every page. One small WebGL shader, no library.
// Fibre(canvas, { gap, word, onFail }) returns an object whose points can be moved each frame.
window.Fibre = (cv, o = {}) => {
  const gl = cv.getContext('webgl', { alpha: true, premultipliedAlpha: true, antialias: false, powerPreference: 'low-power' });
  if (!gl) { o.onFail && o.onFail(); return null; }
  const vs = 'attribute vec2 a;void main(){gl_Position=vec4(a,0.,1.);}';
  const fs = `precision highp float;
uniform vec2 R;uniform float q,t,gap,word,ry;uniform vec4 K[6];uniform vec4 P;uniform vec2 D;uniform vec4 C[5];uniform vec4 M[8];uniform vec4 H;uniform vec2 Hs;uniform float cool;uniform sampler2D T;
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
 for(int i=0;i<6;i++){vec4 k=K[i];vec2 d=(s-k.xy)*vec2(1.,ry);float r2=dot(d,d)/(k.z*k.z);if(r2<7.){float g=exp(-r2*1.25);float a=k.w*2.5*g;d=mat2(cos(a),-sin(a),sin(a),cos(a))*d;d.y*=1.+.7*abs(k.w)*g;s=k.xy+d/vec2(1.,ry);heat+=abs(k.w)*exp(-r2*1.05);slope+=(p-k.xy)/k.z*g*k.w*.9;}}
 float a=1.;if(word>.5){a=texture2D(T,(p+s)*.5/R).a;if(a<.004){gl_FragColor=vec4(0.);return;}}
 float warm=0.;if(H.w>.01){vec2 d=p-H.xy;float b=box(d,Hs,26.);warm=H.w*smoothstep(150.,-40.,b);}
 float v=s.y+7.*sin(s.x*.0042+s.y*.013+t*.6)+2.6*sin(s.x*.0107-s.y*.008+t*.42)+gap*.34*sin(s.y*.037)+gap*.2*sin(s.y*.091+1.3);
 float u=v/gap,id=floor(u),w=(u-id)*2.-1.;float r=h1(id+3.);
 float fine=n2(vec2(s.x*.012+r*40.,v*.95)),hair=n2(vec2(s.x*.035+r*9.,v*2.6));
 float body=sqrt(max(0.,1.-w*w*.93));
 vec3 N=normalize(vec3(-slope.x*.9,-w*1.05-slope.y*.9+(fine-.5)*.5,body+.35));
 vec3 L=normalize(vec3(-.35,-.75,.62));float df=max(dot(N,L),0.);
 float sp=pow(max(dot(N,normalize(L+vec3(0.,0.,1.))),0.),34.);sp*=.35+.9*n1(s.x*.006+r*30.+t*.12);
 heat=clamp(heat,0.,1.);
 vec3 c0=mix(vec3(.075,.225,.275),vec3(.155,.41,.485),r),hot=mix(vec3(.80,.19,.10),vec3(.98,.45,.19),r),gold=mix(vec3(.86,.50,.10),vec3(.98,.74,.27),r);
 vec3 c=mix(c0,hot,heat*.96);c=mix(c,gold,warm*.92);
 c*=(word>.5?.52+.86*df:.34+1.02*df)*(.86+.26*fine)*(.93+.12*hair);
 c+=mix(vec3(.50,.72,.76),vec3(1.,.86,.66),max(heat,warm))*sp*.34;
 c*=mix(word>.5?.62:.42,1.,smoothstep(0.,.5,body));c*=1.-.22*dent;c*=1.-sh*.8;
 for(int i=0;i<5;i++){vec4 k=C[i];if(k.z>0.&&k.w>.01){vec2 d=(p-k.xy)/k.z;float l=length(d);if(l<1.12){float on=smoothstep(0.,.35,k.w);
   float rim=exp(-pow((l-.965)*26.,2.)),rim2=exp(-pow((l-.87)*34.,2.)),wall=smoothstep(.35,.95,l)*step(l,.99);
   float an=atan(d.y,d.x);float arc=exp(-pow((l-.74)*17.,2.))*smoothstep(.55,1.,cos(an+2.25));float arc2=exp(-pow((l-.80)*24.,2.))*smoothstep(.82,1.,cos(an-.75));
   float glint=exp(-dot(d-vec2(-.30,-.36),d-vec2(-.30,-.36))*46.);
   c=mix(c,c*.62+vec3(.10,.15,.17),wall*.42*on);c+=(rim*vec3(.72,.82,.84)*(.45+.5*cos(an+2.2))+rim2*vec3(.20,.26,.28)+arc*vec3(.92)+arc2*vec3(.42)+glint*vec3(.75))*on;
   float kn=length(d);vec3 cap=h1(k.x)>.5?vec3(.96,.70,.18):vec3(.82,.20,.17);float b=smoothstep(.135,.12,kn);vec3 cc=cap*(.62+.55*(1.-kn*6.)-.9*d.y);cc+=vec3(.8)*exp(-dot(d-vec2(-.035,-.05),d-vec2(-.035,-.05))*1500.);
   float col=smoothstep(.20,.18,kn)*(1.-b);c=mix(c,vec3(.74,.80,.81)*(.75-.9*d.y),col*.85*on);c=mix(c,cc,b*on);}}}
 if(word<.5){float vg=smoothstep(1.25,.25,length((p/R-.5)*vec2(1.,.9)));c*=.66+.42*vg;}
 gl_FragColor=vec4(c*a,a);}`;
  const sh = (t, s) => { const x = gl.createShader(t); gl.shaderSource(x, s); gl.compileShader(x); if (!gl.getShaderParameter(x, gl.COMPILE_STATUS)) throw Error(gl.getShaderInfoLog(x)); return x; };
  let pr; try { pr = gl.createProgram(); gl.attachShader(pr, sh(gl.VERTEX_SHADER, vs)); gl.attachShader(pr, sh(gl.FRAGMENT_SHADER, fs)); gl.linkProgram(pr); if (!gl.getProgramParameter(pr, gl.LINK_STATUS)) throw Error(gl.getProgramInfoLog(pr)); } catch (e) { console.warn('fibre', e.message); o.onFail && o.onFail(); return null; }
  gl.useProgram(pr); gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
  const a = gl.getAttribLocation(pr, 'a'); gl.enableVertexAttribArray(a); gl.vertexAttribPointer(a, 2, gl.FLOAT, false, 0, 0);
  const U = {}, u = n => U[n] || (U[n] = gl.getUniformLocation(pr, n)), calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const F = { W: 0, H: 0, calm, knots: [], cups: [], marks: [], press: { x: 0, y: 0, r: 150, k: 0, dx: 0, dy: 0 }, pad: { x: 0, y: 0, k: 0, w: 120, h: 80 }, time: 0 };
  let q = Math.min(devicePixelRatio || 1, 1.5), seen = false, raf = 0, last = 0, slow = 0, n = 0, dead = false;
  const flat = (list, len, get) => { const f = new Float32Array(len * 4); for (let i = 0; i < len; i++) f.set(list[i] ? get(list[i]) : [-9999, -9999, 1, 0], i * 4); return f; };
  F.draw = () => {
    if (dead || !F.W) return; const P = F.press, B = F.pad;
    gl.viewport(0, 0, cv.width, cv.height); gl.uniform2f(u('R'), F.W, F.H); gl.uniform1f(u('q'), cv.width / F.W); gl.uniform1f(u('t'), F.time); gl.uniform1f(u('gap'), typeof o.gap === 'function' ? o.gap(F) : o.gap || 24); gl.uniform1f(u('word'), o.word ? 1 : 0); gl.uniform1f(u('ry'), o.ry || 1.25);
    gl.uniform4fv(u('K'), flat(F.knots, 6, k => [k.x, k.y, k.r, k.t])); gl.uniform4f(u('P'), P.x, P.y, P.r, P.k); gl.uniform2f(u('D'), P.dx, P.dy);
    gl.uniform4fv(u('C'), flat(F.cups, 5, c => [c.x, c.y, c.r, c.k])); gl.uniform4fv(u('M'), flat(F.marks, 8, m => [m.x, m.y, m.r, m.k])); gl.uniform4f(u('H'), B.x, B.y, 0, B.k); gl.uniform2f(u('Hs'), B.w, B.h);
    gl.drawArrays(gl.TRIANGLES, 0, 3); F.drawn = true;
  };
  const tex = gl.createTexture();
  F.mask = () => { if (!o.word) return; const c = document.createElement('canvas'); c.width = cv.width; c.height = cv.height; const x = c.getContext('2d'); x.scale(cv.width / F.W, cv.height / F.H); o.word(x, F); gl.bindTexture(gl.TEXTURE_2D, tex); gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, c); for (const [k, v] of [[gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE], [gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR]]) gl.texParameteri(gl.TEXTURE_2D, k, v); };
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
