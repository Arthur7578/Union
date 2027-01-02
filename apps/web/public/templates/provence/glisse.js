/* Avancer en glissant sur le cote (demande de Margot, 29 dec.) : du domaine jusqu'a la fin, un glissement horizontal fait avancer la page, le paysage suit le doigt. Le defilement vertical marche toujours. Sur l'ecran du domaine, « Fais glisser » et une fleche montrent le geste ; on peut aussi toucher la fleche. */
(function(){
  function go(){
    const s=document.getElementById('screen'), sec=document.getElementById('s-date'), scene=sec&&sec.querySelector('.in-stage'); if(!s||!scene||matchMedia('(prefers-reduced-motion:reduce)').matches) return;
    const libre=()=>sec.classList.contains('cp-pose')&&!s.classList.contains('cp-clos')&&s.style.overflow!=='hidden', cl=(a,v,b)=>Math.max(a,Math.min(b,v)), ez=x=>x*x*(3-2*x), H=()=>s.clientHeight, debut=()=>sec.offsetTop, fin=()=>s.scrollHeight-s.clientHeight, bout=()=>[debut(),fin()];
    let pos=0, anim=0; const stop=()=>{ cancelAnimationFrame(anim); anim=0; };
    /* px de page pour 1 px de doigt : 2,2 pour que le paysage suive le doigt ; bien plus sur l'ecran du domaine, ou la page attend un ecran entier avant de partir */
    const pas=d=>{ const t=(pos-debut())/H(); const b=bout(); pos=cl(Math.max(debut(),b[0]),pos+d*(t<1.05&&t>-.01?6:2.2),Math.min(fin(),b[1])); s.scrollTop=pos; };
    let x0=0, y0=0, x=0, T=0, v=0, etat=0, sens=1;   /* etat : 0 rien, 1 doigt pose, 2 glisse sur le cote */
    const pose=(X,Y,t)=>{ stop(); x0=x=X; y0=Y; T=t; v=0; etat=libre()?1:0; };
    const bouge=(X,Y,t)=>{ if(!etat) return false; if(etat===1){ const dx=X-x0, dy=Y-y0; if(Math.abs(dy)>9&&Math.abs(dy)>=Math.abs(dx)){ etat=0; return false; } if(Math.abs(dx)<7) return false; etat=2; x=X; T=t; pos=s.scrollTop; sens=pos<debut()+8&&dx>0?-1:1; /* au tout debut, les deux sens font avancer : la fleche pointe a droite, le doigt peut suivre */ return true; }
      if(!libre()){ etat=0; return false; } const d=(x-X)*sens, dt=Math.max(1,t-T); v=v*.6+d/dt*.4; x=X; T=t; pas(d); return true; };
    const lache=t=>{ if(etat!==2){ etat=0; return; } etat=0; if(t-T>90) v=0; v=cl(-2.6,v,2.6); let p=0; const f=n=>{ if(!p) p=n; const dt=Math.min(40,n-p); p=n; pas(v*dt); v*=Math.exp(-dt/330); anim=Math.abs(v)>.012&&libre()?requestAnimationFrame(f):0; }; if(Math.abs(v)>.05) anim=requestAnimationFrame(f); };
    const saisie=e=>e.target.closest&&e.target.closest('textarea,input,.ta');
    s.addEventListener('touchstart',e=>{ if(e.touches.length>1||saisie(e)){ etat=0; stop(); return; } const p=e.touches[0]; pose(p.clientX,p.clientY,e.timeStamp); },{passive:true});
    s.addEventListener('touchmove',e=>{ const p=e.touches[0]; if(bouge(p.clientX,p.clientY,e.timeStamp)&&e.cancelable) e.preventDefault(); },{passive:false});
    ['touchend','touchcancel'].forEach(n=>s.addEventListener(n,e=>lache(e.timeStamp),{passive:true}));
    /* ordinateur : souris, pave tactile, fleches du clavier */
    let glisse=false; s.addEventListener('mousedown',e=>{ glisse=false; if(!e.button&&!saisie(e)) pose(e.clientX,e.clientY,e.timeStamp); }); addEventListener('mousemove',e=>{ if(etat&&!e.buttons){ etat=0; return; } if(bouge(e.clientX,e.clientY,e.timeStamp)){ glisse=true; e.preventDefault(); } }); addEventListener('mouseup',e=>lache(e.timeStamp)); s.addEventListener('click',e=>{ if(glisse){ glisse=false; e.stopPropagation(); e.preventDefault(); } },true); s.addEventListener('dragstart',e=>e.preventDefault());
    s.addEventListener('wheel',e=>{ stop(); if(Math.abs(e.deltaX)<=Math.abs(e.deltaY)||!libre()) return; e.preventDefault(); pos=s.scrollTop; pas(e.deltaX*.7); },{passive:false});
    const va=(a,ms)=>{ stop(); const de=s.scrollTop, d=a-de; let t0=0; const f=n=>{ if(!t0) t0=n; const u=cl(0,(n-t0)/ms,1); s.scrollTop=de+d*ez(u); anim=u<1&&libre()?requestAnimationFrame(f):0; }; anim=requestAnimationFrame(f); };
    addEventListener('keydown',e=>{ if(!/^Arrow(Left|Right)$/.test(e.key)||saisie(e)||!libre()) return; e.preventDefault(); va(cl(debut(),s.scrollTop+(e.key==='ArrowRight'?.8:-.8)*H(),fin()),700); });
    /* l'indication, entre le texte et la maison */
    const b=document.createElement('button'); b.type='button'; b.className='gl-ind'; b.setAttribute('aria-label',Lg('Avancer vers le déroulé du week-end')); b.innerHTML=Lg('<span>Fais glisser, on t’emmène&nbsp;!</span><svg viewBox="0 0 64 20" aria-hidden="true"><path d="M2 10H61M52.5 2.5L61 10L52.5 17.5"/></svg>'); scene.appendChild(b);
    const txt=sec.querySelector('.dm-txt'), land=sec.querySelector('.hz-land'); let mn=0, vu=false;
    const place=()=>{ const o=scene.getBoundingClientRect().top; b.style.top=((txt.getBoundingClientRect().bottom+land.getBoundingClientRect().top)/2-o+H()*.012).toFixed(0)+'px'; };
    const voir=()=>{ const on=libre()&&sec.classList.contains('cp-la')&&Math.abs(s.scrollTop-debut())<H()*.05; if(on===vu) return; vu=on; clearTimeout(mn); if(on) mn=setTimeout(()=>{ place(); b.classList.add('on'); },1150)   /* quand la voiture est presque arrivee : « on », c'est les maries qu'on voit dedans (retour d'Arthur, 1er janv. 2027). Avant, 200 ms : presque en meme temps que le titre (demande de Margot, 31 dec. : a 1,5 s, on ne savait pas quoi faire) */; else b.classList.remove('on'); };
    new MutationObserver(voir).observe(sec,{attributes:true,attributeFilter:['class']}); new MutationObserver(voir).observe(s,{attributes:true,attributeFilter:['class','style']}); s.addEventListener('scroll',voir,{passive:true}); addEventListener('resize',()=>{ if(vu) place(); });
    b.addEventListener('click',()=>va(debut()+H()*cl(2.6,2.6+(H()/s.clientWidth-1.77)*1.6,2.85),2700));
  }
  if(document.readyState==='loading') document.addEventListener('DOMContentLoaded',go); else go();
})();
