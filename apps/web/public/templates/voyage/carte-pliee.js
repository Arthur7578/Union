/* « Comment venir ? » : la carte est posee sur la banquette, les deux pans deja releves : ils finissent de s'ouvrir ensemble, et c'est son dessin (demande de Margot, 30 dec. : ni ruban a denouer, ni carte fermee). Images : carte-pliee.py. Ouverte par conducteur.js. Toucher pendant l'animation la termine.
   Reperes : le dessin, 894 x 1759. Plis verticaux : XG et XD. */
(function(){
  const DW=894, DH=1759, CY=862, XG=244, XD=650, H0=172, H1=1552, G0=4, G1=888, OEIL=1500, PI=Math.PI;
  const cl=v=>Math.max(0,Math.min(1,v)), ez=x=>x*x*(3-2*x), mx=(a,b,q)=>a+(b-a)*q, seg=(t,a,b)=>cl((t-a)/(b-a));
  const doux=matchMedia('(prefers-reduced-motion: reduce)');
  const PL=/*P*/{"ruban":[33.037,88.052,60.676,11.271]}/*P*/;   // place du ruban pose sous la carte (gauche, haut, largeur, hauteur en %), ecrit par carte-pliee.py
  const VH=/*V*/{"mob-train":[23.937,32.632,20.805,4.321],"mob-auto":[72.707,34.11,17.226,6.936],"mob-foulard":[85.682,34.565,6.04,1.819],"mob-avion":[9.172,56.85,15.66,4.093],"mob-fumee":[33.557,31.154,9.843,2.843],"mob-helice":[21.924,56.85,4.027,3.297]}/*V*/;   // places des vehicules, ecrites par carte-vivante.py
  const FEN={train:[200,540,414,662],auto:[640,596,853,730],avion:[14,985,250,1086]};   // la fenetre ou chacun apparait : le virage, le bord droit, le bord gauche
  const N=20, COL=[[XG,G0],[XG,XD],[XD,G1]];   // chaque volet part de son pli
  window.CarteRoutes=function(o){
    const mk=(t,c,p)=>{ const e=document.createElement(t); if(c) e.className=c; p.appendChild(e); return e; }, im=(c,p,u)=>{ const i=mk('img',c,p); i.alt=''; i.decoding='async'; i.dataset.u=u; return i; };
    const cr=mk('div','rte',o); cr.setAttribute('role','dialog'); cr.setAttribute('aria-label','Comment venir ? En voiture : parking sur place. En train : gare d’Aix-en-Provence TGV, puis 35 min en voiture. En avion : aéroport Marseille-Provence, puis 45 min en voiture. Temps de transfert indicatifs.');
    const p=mk('div','rte-p',cr); im('rte-c',p,'cv-banquette.webp'); const rf=im('rte-m',p,'cv-ruban.webp'), q=PL.ruban; rf.style.cssText='left:'+q[0]+'%;top:'+q[1]+'%;width:'+q[2]+'%;height:'+q[3]+'%'; const cv=mk('canvas','rte-cv',cr), fin=im('rte-c rte-fin',p,'cv-ouverte.webp');
    /* la voiture, le train et l'avion : ils arrivent une fois la carte ouverte, puis restent vivants. En toucher un le fait revenir */
    Object.keys(FEN).forEach(n=>{ const F=FEN[n], w=F[2]-F[0], h=F[3]-F[1], v=mk('div','rv rv-'+n,p), b=mk('div','rv-b',mk('div','rv-a',v)); v.style.cssText='left:'+F[0]/8.94+'%;top:'+F[1]/17.59+'%;width:'+w/8.94+'%;height:'+h/17.59+'%';
      const pi=(k,c)=>{ const q=VH['mob-'+k]; im('rv-i '+(c||''),b,'cv-mob-'+k+'.webp').style.cssText='left:'+((q[0]*8.94-F[0])/w*100).toFixed(3)+'%;top:'+((q[1]*17.59-F[1])/h*100).toFixed(3)+'%;width:'+(q[2]*894/w).toFixed(3)+'%;height:'+(q[3]*1759/h).toFixed(3)+'%'; };
      if(n==='train'){ pi('fumee','rv-f'); pi('fumee','rv-f rv-f2'); } if(n==='auto') pi('foulard','rv-e'); pi(n); if(n==='avion') pi('helice','rv-h');
      v.addEventListener('click',()=>{ if(doux.matches||!cr.classList.contains('finie')||v.getAnimations({subtree:true}).some(a=>a.animationName==='rvArr'+n&&a.playState==='running')) return; v.classList.add('re'); void v.offsetWidth; v.classList.remove('re'); }); });
    let at=0, ZO=1.2, der=-1, on=false, raf=0, t0=0, ch=false, X=0, Y=0, cw=1, chh=1, cam=[1,0,0], gl=null, pr=null, L=null, V=null, tex=false, f=1;
    const pos=new Float32Array((N+1)*(N+1)*5), ix=[]; for(let j=0;j<N;j++) for(let i=0;i<N;i++){ const a=j*(N+1)+i, b=a+1, c=a+N+1, d=c+1; ix.push(a,b,c,b,d,c); }
    function monte(){ if(gl) return true; gl=cv.getContext('webgl',{alpha:true,premultipliedAlpha:true,antialias:true}); if(!gl) return false;
      const S=(t,s)=>{ const x=gl.createShader(t); gl.shaderSource(x,s); gl.compileShader(x); return x; }; pr=gl.createProgram();
      gl.attachShader(pr,S(gl.VERTEX_SHADER,'attribute vec4 a;attribute float l;uniform vec2 d;uniform vec4 w;varying vec2 u;varying float s;void main(){u=a.zw;s=l;vec2 q=((a.xy+d)*w.x+w.yz)*2.;q.y/=w.w;q-=1.;gl_Position=vec4(q.x,-q.y,0.,1.);}'));
      gl.attachShader(pr,S(gl.FRAGMENT_SHADER,'precision mediump float;varying vec2 u;varying float s;uniform sampler2D c,m,v;uniform float k,o;void main(){float a=texture2D(m,u).r;vec3 r;if(o>0.){gl_FragColor=vec4(vec3(.22,.13,.07)*a*o,a*o);return;}if(k<.5)r=texture2D(c,u).rgb;else{float x=u.x*894.,b=min(texture2D(m,u-vec2(.007,0.)).r,texture2D(m,u+vec2(.007,0.)).r);r=texture2D(v,vec2(k<1.5?(244.-x)/406.:1.-(x-650.)/406.,(u.y*1759.-172.)/1380.)).rgb*(.86+.14*b);}gl_FragColor=vec4(r*s,1.)*a;}'));
      gl.linkProgram(pr); if(!gl.getProgramParameter(pr,gl.LINK_STATUS)){ gl=null; return false; } gl.useProgram(pr); gl.bindBuffer(gl.ARRAY_BUFFER,gl.createBuffer()); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,gl.createBuffer()); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER,new Uint16Array(ix),gl.STATIC_DRAW);
      const at=(n,c,q)=>{ const l=gl.getAttribLocation(pr,n); gl.enableVertexAttribArray(l); gl.vertexAttribPointer(l,c,gl.FLOAT,false,20,q); }; gl.bufferData(gl.ARRAY_BUFFER,pos.byteLength,gl.DYNAMIC_DRAW); at('a',4,0); at('l',1,16);
      L={}; 'd c m v k o w'.split(' ').forEach(n=>L[n]=gl.getUniformLocation(pr,n)); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE,gl.ONE_MINUS_SRC_ALPHA); return true; }
    function textures(){ if(tex||!monte()) return tex; if(!V.every(i=>i.complete&&i.naturalWidth)) return false; V.forEach((i,n)=>{ gl.activeTexture(gl.TEXTURE0+n); gl.bindTexture(gl.TEXTURE_2D,gl.createTexture()); [[gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE],[gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE],[gl.TEXTURE_MIN_FILTER,gl.LINEAR],[gl.TEXTURE_MAG_FILTER,gl.LINEAR]].forEach(q=>gl.texParameteri(gl.TEXTURE_2D,q[0],q[1])); gl.texImage2D(gl.TEXTURE_2D,0,gl.RGB,gl.RGB,gl.UNSIGNED_BYTE,i); gl.uniform1i(L['cmv'[n]],n); }); return tex=true; }
    /* un volet : quoi = 0 l'interieur, 1 le dos (la couverture), 2 son ombre a plat. Le papier plie un peu en route */
    function volet(c,a,quoi){ const [x0,x1]=COL[c], sg=c===0?-1:1; let n=0;
      for(let j=0;j<=N;j++) for(let i=0;i<=N;i++){ const u=i/N, y=mx(H0,H1,j/N), x=mx(x0,x1,u), q=(x-x0)*sg, w=a+Math.sin(a)*.42*u, X=c===1?x:x0+sg*q*Math.cos(w), z=c===1?0:q*Math.sin(w), e=quoi===2?1:OEIL/(OEIL-z);
        pos[n++]=447+(X-447)*e+(quoi===2?z*.2:0); pos[n++]=CY+(y-CY)*e+(quoi===2?z*.16:0); pos[n++]=x/DW; pos[n++]=y/DH; pos[n++]=c===1?1:1-(c===2?.15:.1)*Math.sin(a)*(1-.3*u)-.1*Math.sin(a)*Math.exp(-u*9); }
      gl.bufferSubData(gl.ARRAY_BUFFER,0,pos); if(quoi===2) gl.disable(gl.CULL_FACE); else { gl.enable(gl.CULL_FACE); gl.frontFace((c===0)===(quoi===0)?gl.CCW:gl.CW); } }
    const pose=(k,o,x,y)=>{ gl.uniform1f(L.k,k); gl.uniform1f(L.o,o); gl.uniform2f(L.d,x,y); gl.drawElements(gl.TRIANGLES,ix.length,gl.UNSIGNED_SHORT,0); };
    function dessine(E){ gl.viewport(0,0,cv.width,cv.height); gl.uniform4f(L.w,f*cam[0]/cw,cam[1]/cw,cam[2]/cw,chh/cw); gl.clearColor(0,0,0,0); gl.clear(gl.COLOR_BUFFER_BIT);
      const bas=(c,a)=>{ volet(c,a,2); for(let i=1;i<7;i++) pose(0,.045,(c===1?1:Math.cos(i*2.4))*i*(2+4*Math.sin(a)),i*(3+3*Math.sin(a))); };
      bas(1,0); volet(1,0,0); pose(0,0,0,0);
      [[0,E.g],[2,E.d]].forEach(v=>{ bas(v[0],v[1]); volet(v[0],v[1],0); pose(0,0,0,0); volet(v[0],v[1],1); pose(v[0]?2:1,0,0,0); });
    }
    /* la partition, en millisecondes : les deux volets ensemble, vite puis tout en douceur ; la camera recule d'un seul geste */
    const DEB=450, DUR=2000, FIN=2900, A0=1.2, si=x=>.5-.5*Math.cos(PI*cl(x)), dou=x=>{ x=cl(x); return 1-Math.pow(1-x,2.6)*(1+1.6*x); };
    function image(t){ const z=Math.pow(ZO,1-dou(seg(t,DEB,DEB+DUR))), v=ZO>1?(ZO-z)/(ZO-1):1, fx=mx(447,(cw/2-X)/f,v), fy=mx(CY,(chh/2-Y)/f,v); cam=[z,cw/2-fx*f*z,chh/2-fy*f*z]; /* jamais de vide au bord de la banquette */ if(DH*f*z>=chh) cam[2]=Math.min(0,Math.max(chh-DH*f*z,cam[2])); if(DW*f*z>=cw) cam[1]=Math.min(0,Math.max(cw-DW*f*z,cam[1])); p.style.transform='translate3d('+cam[1].toFixed(2)+'px,'+cam[2].toFixed(2)+'px,0) scale('+z.toFixed(5)+')';
      cv.style.visibility=t<FIN&&tex?'inherit':'hidden'; if(t<FIN&&tex) { const a=A0*(1-dou(seg(t,DEB,DEB+DUR))); dessine({ d:a, g:a }); }
      fin.style.opacity=si(seg(t,DEB+DUR-60,FIN-100)).toFixed(3); }
    function mesure(){ const W=o.clientWidth, H=o.clientHeight; if(!W||!H) return; f=Math.max(W/DW,H/DH); cw=W; chh=H; ZO=Math.max(1,Math.min(1.27,H/(1395*f))); const w=DW*f, h=DH*f, d=Math.min(2,window.devicePixelRatio||1); p.style.width=w.toFixed(1)+'px'; p.style.height=h.toFixed(1)+'px'; X=(W-w)/2; Y=Math.min(0,Math.max(H-h,H/2-CY*f)); const a=Math.round(W*d), b=Math.round(H*d); if(cv.width!==a||cv.height!==b){ cv.width=a; cv.height=b; } if(der>=0) image(der); }
    function pas(T){ if(!on) return; if(!t0) t0=T; let t=T-t0; if(!textures()){ if(t>4000||(ch&&!gl&&V.every(i=>i.complete))) t=FIN; else { der=0; image(0); at=at||T; raf=requestAnimationFrame(pas); return; } } else if(at){ t0=T; at=0; t=0; } der=t; image(t); cr.classList.toggle('finie',t>=FIN); if(t<FIN) raf=requestAnimationFrame(pas); }
    cr.addEventListener('click',e=>{ if(on&&t0&&!cr.classList.contains('finie')&&!e.target.closest('button')) t0=Math.min(t0,performance.now()-(FIN-350)); });
    new ResizeObserver(mesure).observe(o);
    return { charge(){ if(ch) return; ch=true; cr.querySelectorAll('img').forEach(x=>{ x.src=x.dataset.u; if(x.decode) x.decode().catch(()=>0); }); V=[fin,...['cv-masque.webp','cv-dos.webp'].map(u=>{ const i=new Image(); i.src=u; return i; })]; mesure(); /* les textures sont envoyees d'avance, au calme : pas d'a-coup au moment d'ouvrir */ Promise.all(V.map(i=>i.decode?i.decode().catch(()=>0):0)).then(()=>{ if(!on) textures(); }); },
      montre(v){ on=v; cancelAnimationFrame(raf); cr.classList.toggle('la',v); if(v){ mesure(); t0=at=0; textures(); cr.classList.remove('finie'); image(der=doux.matches?FIN:0); if(doux.matches) cr.classList.add('finie'); else raf=requestAnimationFrame(pas); } },
      _image:t=>{ on=false; cancelAnimationFrame(raf); textures(); image(der=t); } };   // _image : pour les controles
  };
})();
