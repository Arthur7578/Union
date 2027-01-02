/* Decor du week-end (dessins de Margot, 29 dec.) : une longue route, quatre scenes (retour d'Arthur, 31 dec. ; version a huit : sauvegardes/deroule-huit-moments/) espacees par des vignes, assemblees par frise-scenes.py. La voiture reste au premier plan, le decor defile derriere, a l'echelle.
   Seul le beach-volley bouge (demande de Margot, 30 dec.) : joueurs (WebGL), ballon, reflets de la piscine. Les autres scenes sont fixes (version animee : sauvegardes/frise-animee/). Appele par index.html et ciel.js. */
(function(){
  const F=window.FRISE_DEC, H=720, BASE=2706, mk=(t,c,p)=>{ const e=document.createElement(t); if(c) e.className=c; if(p) p.appendChild(e); return e; }, cl=v=>Math.max(0,Math.min(1,v)), pc=v=>(v/F.l*100).toFixed(4)+'%', ph=v=>(v/H*100).toFixed(3)+'%';
  const X=k=>F.sc.find(s=>s.k===k);
  /* touffes de lavande devant la voiture, dans les passages de vignes : avec parcimonie */
  const TOUFFES=[1290,2180,3390,4760,7150];
  function construit(land,dv){
    const fr=mk('div','fr',land); fr.style.width=(F.l/BASE*100).toFixed(4)+'%';
    const T=F.t.map((t,i)=>{ const b=mk('div','fr-t',fr); b.style.left=pc(t.x); b.style.width=pc(t.w); const o={b,x:t.x,w:t.w,v:null,i:{}}; [['j',''],['s','-soir'],['n','-nuit']].forEach(([k,n])=>{ if(k==='j'||t[k]){ const e=mk('img','fr-'+k,b); e.alt=''; e.decoding='async'; e.draggable=false; o.i[k]=e; e.dataset.u='fr-'+(i+1)+n+'.webp'; } }); return o; });
    const d=F.d, pose=(c,x,y,w,h,q)=>{ const e=mk('i',c,q||fr); e.style.cssText='left:'+pc(x)+';top:'+ph(y)+';width:'+pc(w)+(h?';height:'+ph(h):''); return e; };
    const cv=mk('canvas','fr-vie',fr);
    const V={volley:[]};
    { const b=d.volley, e=pose('fr-ballon',b[0]-7,b[1]-7,14); e.style.setProperty('--bx',((b[2]-b[0])/14*100).toFixed(0)+'%'); e.style.setProperty('--by',((b[3]-b[1])/14*100).toFixed(0)+'%'); V.volley.push(e); const p=d.piscine; V.volley.push(pose('fr-eau',p[0],p[3],p[2]-p[0],p[1]-p[3])); }
    const tf=TOUFFES.map((x,i)=>{ const e=mk('div','fr-touffe',dv); e.style.left=(x/BASE*100).toFixed(3)+'%'; if(i%2) e.style.scale='-1 1'; return {x,e,s:mk('b','s',e),n:mk('b','n',e)}; });
    let etage=0; const charge=e=>{ if(!e.dataset.u) return; const u=e.dataset.u; delete e.dataset.u; if(e.tagName==='IMG') e.src=u; else e.style.backgroundImage='url('+u+')'; };
    /* chargement : le domaine d'abord, le reste quand on approche de la frise */
    T.slice(0,2).forEach(t=>Object.values(t.i).forEach(charge));
    const tout=()=>{ if(etage) return; etage=1; T.forEach(t=>Object.values(t.i).forEach(charge)); fr.querySelectorAll('[data-u]').forEach(charge); };
    const vie=anime(cv,T);
    let sc=null;
    /* dalles a l'ecran */
    const voir=(k,W)=>{ const a=(voir.x||0)/k, b=a+W/k, m=W*.35/k; T.forEach(t=>{ const v=t.x+t.w>a-m&&t.x<b+m; if(v!==t.v){ t.v=v; t.b.style.visibility=v?'inherit':'hidden'; } }); };
    return { charge:tout,
      /* x : decalage du sol en px, k : px par unite du dessin, W : largeur d'ecran, s et n : soir et nuit */
      va(x,k,W,s,n){ const a=x/k, b=(x+W)/k; voir.x=x; voir(k,W); T.forEach(t=>{ const v=t.v; if(v){ if(t.i.s) op(t.i.s,s); if(t.i.n) op(t.i.n,n); } });
        tf.forEach(t=>{ op(t.s,s); op(t.n,n); });
        const c=(a+b)/2; let p=null, q=1e9; F.sc.forEach(z=>{ const g=Math.abs(z.x-c); if(g<q){ q=g; p=z; } }); if(p&&!(p.b>a&&p.a<b)) p=null;
        if(p!==sc){ if(sc&&V[sc.k]) V[sc.k].forEach(e=>e.classList.remove('va')); sc=p; if(p&&V[p.k]) V[p.k].forEach(e=>e.classList.add('va')); vie.scene(p?p.k:null); } vie.teinte(s,n); } }; }
  const op=(e,v)=>{ const o=v.toFixed(3); if(e._o!==o){ e._o=o; e.style.opacity=o; } };
  /* ---- les personnages respirent, dansent, marchent : la zone de la scene est redessinee avec un leger balancement autour de chacun, pieds au sol ---- */
  const N=9, VS='attribute vec2 a;varying vec2 v;void main(){v=a;gl_Position=vec4(a.x*2.-1.,1.-a.y*2.,0.,1.);}';
  const FS='precision highp float;varying vec2 v;uniform vec2 z;uniform vec4 p['+N+'];uniform vec4 q['+N+'];uniform float t,s,n;uniform vec2 av;uniform sampler2D J,S,U;void main(){vec2 x=v*z,d=vec2(0.);for(int i=0;i<'+N+';i++){vec4 P=p[i],Q=q[i];if(P.z<1.)continue;float h=(P.y-x.y)/P.z,u=(x.x-P.x)/P.w;float g=exp(-pow(abs(u),3.)*1.1)*smoothstep(0.,.12,h)*(1.-smoothstep(.98,1.25,h));float f=t*Q.z+Q.w;'+
    'd.x+=g*(sin(f-h*.6)*Q.x*pow(clamp(h,0.,1.1),1.2)+sin(f-1.1+u*1.6)*Q.y*exp(-pow((h-.2)/.2,2.)));d.y+=g*abs(cos(f))*Q.x*.22*smoothstep(0.,.4,h);}'+
    'vec2 b=min(min(v.x,1.-v.x)*z.x,min(v.y,1.-v.y)*z.y)*vec2(1.);d*=smoothstep(0.,14.,b.x);vec2 c=(x-d)/z;vec4 k=texture2D(J,c);if(av.x>.5){vec4 e=texture2D(S,c)*s;k=k*(1.-e.a)+e;}if(av.y>.5){vec4 e=texture2D(U,c)*n;k=k*(1.-e.a)+e;}gl_FragColor=k;}';
  function anime(cv,T){ let g=null, ok=false, U={}, Z=null, raf=0, s=0, n=0, cache={}, cour=null, veut=null;
    const init=()=>{ try{ g=cv.getContext('webgl',{alpha:true,premultipliedAlpha:true,antialias:false}); }catch(e){} if(!g) return false; const sh=(k,x)=>{ const q=g.createShader(k); g.shaderSource(q,x); g.compileShader(q); return q; }, P=g.createProgram(); g.attachShader(P,sh(g.VERTEX_SHADER,VS)); g.attachShader(P,sh(g.FRAGMENT_SHADER,FS)); g.linkProgram(P); if(!g.getProgramParameter(P,g.LINK_STATUS)) return false; g.useProgram(P);
      ['z','p','q','t','s','n','av','J','S','U'].forEach(k=>U[k]=g.getUniformLocation(P,k)); g.bindBuffer(g.ARRAY_BUFFER,g.createBuffer()); g.bufferData(g.ARRAY_BUFFER,new Float32Array([0,0,1,0,0,1,1,1]),g.STATIC_DRAW); const a=g.getAttribLocation(P,'a'); g.enableVertexAttribArray(a); g.vertexAttribPointer(a,2,g.FLOAT,false,0,0); g.pixelStorei(g.UNPACK_PREMULTIPLY_ALPHA_WEBGL,true); [U.J,U.S,U.U].forEach((u,i)=>g.uniform1i(u,i)); return true; };
    cv.addEventListener('webglcontextlost',e=>{ e.preventDefault(); ok=false; cache={}; cour=null; cv.style.visibility='hidden'; }); cv.addEventListener('webglcontextrestored',()=>{ ok=init(); });
    /* textures : la zone de la scene, decoupee dans les dalles (jour, soir, nuit) ; une scene gardee a la fois */
    function prepare(k){ if(!g){ ok=init(); } if(!ok) return false; const L=F.d.gens[k]; if(!L) return false; const x0=Math.floor(Math.min(...L.map(p=>p[0]-p[3]*1.9))), x1=Math.ceil(Math.max(...L.map(p=>p[0]+p[3]*1.9))), y0=Math.floor(Math.min(...L.map(p=>p[1]-p[2]*1.3))), y1=Math.ceil(Math.max(...L.map(p=>p[1]))+16), w=x1-x0, h=y1-y0, B=T.filter(t=>t.x<x1&&t.x+t.w>x0);
      if(!B.every(t=>Object.values(t.i).every(i=>i.complete&&i.naturalWidth))) return false;
      const c=mk('canvas'); c.width=w; c.height=h; const q=c.getContext('2d'), av=[0,0]; ['j','s','n'].forEach((m,i)=>{ q.clearRect(0,0,w,h); let plein=false; B.forEach(t=>{ if(t.i[m]){ plein=true; q.drawImage(t.i[m],t.x-x0,-y0); } }); if(i) av[i-1]=plein?1:0; g.activeTexture(g.TEXTURE0+i); if(cache[i]) g.deleteTexture(cache[i]); const x=cache[i]=g.createTexture(); g.bindTexture(g.TEXTURE_2D,x); g.texImage2D(g.TEXTURE_2D,0,g.RGBA,g.RGBA,g.UNSIGNED_BYTE,c); [[g.TEXTURE_MIN_FILTER,g.LINEAR],[g.TEXTURE_MAG_FILTER,g.LINEAR],[g.TEXTURE_WRAP_S,g.CLAMP_TO_EDGE],[g.TEXTURE_WRAP_T,g.CLAMP_TO_EDGE]].forEach(r=>g.texParameteri(g.TEXTURE_2D,r[0],r[1])); });
      const p=new Float32Array(N*4), r=new Float32Array(N*4); L.slice(0,N).forEach((e,i)=>{ p.set([e[0]-x0,e[1]-y0,e[2],e[3]],i*4); r.set([e[4]*.575,e[5]*.575,e[6],e[7]],i*4); }); cv.style.cssText='left:'+pc(x0)+';top:'+ph(y0)+';width:'+pc(w)+';height:'+ph(h); const e=Math.min(1.5,Math.max(1,cv.clientHeight*(devicePixelRatio||1)/h)); cv.width=Math.round(w*e); cv.height=Math.round(h*e); g.viewport(0,0,cv.width,cv.height); g.uniform2f(U.z,w,h); g.uniform4fv(U.p,p); g.uniform4fv(U.q,r); g.uniform2f(U.av,av[0],av[1]); return true; }
    function pas(t){ raf=0; if(!veut||document.hidden) return; if(cour!==veut){ if(prepare(veut)) cour=veut; else { if(!g||ok) raf=requestAnimationFrame(pas); return; } } g.uniform1f(U.t,(t/1000)%3600); g.uniform1f(U.s,s); g.uniform1f(U.n,n); g.clearColor(0,0,0,0); g.clear(g.COLOR_BUFFER_BIT); g.drawArrays(g.TRIANGLE_STRIP,0,4); cv.style.visibility='inherit'; raf=requestAnimationFrame(pas); }
    document.addEventListener('visibilitychange',()=>{ if(veut&&!raf) raf=requestAnimationFrame(pas); });
    return { scene(k){ if(k&&!F.d.gens[k]) k=null; veut=k; if(k!==cour) cv.style.visibility='hidden'; if(k&&!raf) raf=requestAnimationFrame(pas); }, teinte(a,b){ s=a; n=b; } }; }
  window.FriseScenes={construit,x:k=>{ const s=X(k); return s?s.x:null; },larg:F.l,base:BASE};
})();
