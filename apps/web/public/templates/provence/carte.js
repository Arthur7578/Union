/* Du faire-part au domaine (idee d'Arthur, go de Margot, 2 janv. 2027) : une fois grattee, on pousse la photo vers le haut ; l'ecran du domaine monte juste derriere, depuis le bas, comme une seule feuille de papier. Le doigt mene le mouvement ; un toucher sur la photo le joue tout seul. Bouton Retour, ou defiler vers le haut : le mouvement inverse. Avant, le domaine etait au dos de la photo : sauvegardes/domaine-au-dos-de-la-photo/
   Tant que le domaine est ferme, rien ne defile (classe cp-clos : la suite existe, avec ses vraies mesures, mais elle est coupee). */
(function(){
  function go(){
    const s=document.getElementById('screen'), ph=document.getElementById('phone'), sec=document.getElementById('s-date'), fp=document.getElementById('s-fp'), land=sec&&sec.querySelector('.hz .hz-land'); if(!s||!ph||!fp||!land||matchMedia('(prefers-reduced-motion:reduce)').matches) return;
    const cl=v=>Math.max(0,Math.min(1,v)), ez=x=>x*x*(3-2*x), out=x=>1-Math.pow(1-x,3), doux=x=>1-Math.pow(1-x,2.2), cuir=fp.querySelector('.fps'), photo=()=>window.PhotoFairePart; let ouvert=false, veut=false, raf=0, y0=0; sec.classList.add('cp');
    /* la suite est coupee par une enveloppe (cp-coupe) : le bloc garde sa vraie hauteur, donc ses scripts ne se croient pas deja a la fin */
    const coupe=document.createElement('div'); coupe.className='cp-coupe'; sec.before(coupe); coupe.appendChild(sec);
    const mesure=()=>{ const H=s.clientHeight; if(!H) return; fp.style.height=H+'px'; fp.style.setProperty('--bout',H+'px'); coupe.style.setProperty('--clos','0px'); };
    function etat(o){ ouvert=o; s.classList.toggle('cp-clos',!o); sec.classList.toggle('cp-pose',o); ['--si'].forEach(v=>{ cuir&&cuir.style.setProperty(v,o?'0':'1'); sec.style.setProperty(v,o?'0':'1'); }); }
    /* arrive : la voiture entre par la gauche (cp-auto), « Fais glisser » et Retour se montrent */
    const arrive=o=>{ ['cp-t','cp-la','cp-auto'].forEach(k=>sec.classList.toggle(k,o)); fp.classList.toggle('cp-parti',o); s.style.overflow=o?'':'hidden'; revoir(); };
    /* la feuille : y, de combien elle est montee */
    const fin=()=>sec.offsetTop, feuille=y=>{ s.scrollTop=y; };
    const leve=()=>{ s.style.overflow='hidden'; mesure(); etat(true); dispatchEvent(new Event('resize')); feuille(0); fp.classList.add('cp-va'); };
    function glisse(a,T,e,suite){ cancelAnimationFrame(raf); const de=s.scrollTop; let t0=0; const f=t=>{ if(!t0) t0=t; const u=cl((t-t0)/T); feuille(de+(a-de)*e(u)); if(u<1) raf=requestAnimationFrame(f); else { raf=0; suite(); } }; raf=requestAnimationFrame(f); }
    const enHaut=()=>{ feuille(fin()); y0=s.scrollTop; arrive(true); if(veut){ veut=false; requestAnimationFrame(ferme); } };   /* veut : « Retour » touche avant la fin du mouvement */
    const enBas=()=>{ arrive(false); etat(false); feuille(0); y0=0; fp.classList.remove('cp-va'); s.style.overflow=''; mesure(); };
    function ouvre(vite){ if(ouvert||raf||tire) return; if(vite===true){ if(photo()) photo().grande(); leve(); enHaut(); return; } leve(); glisse(fin(),2000,ez,enHaut); }
    function ferme(){ if(!ouvert||raf) return; s.style.overflow='hidden'; fp.classList.remove('cp-parti'); sec.classList.remove('cp-la'); revoir(); if(photo()) photo().recale(); glisse(0,1600,ez,enBas); }
    /* le doigt : la photo le suit ; au lacher, elle finit de monter doucement (demande de Margot, 2 janv. : plus lent), ou elle se repose */
    let tire=null, lance=0; const prete=()=>photo()&&photo().prete(), pris=e=>e.target.closest&&e.target.closest('.fp-ret,.son-btn');
    fp.addEventListener('pointerdown',e=>{ if(e.button||ouvert||raf||tire||pris(e)||!prete()) return; tire={id:e.pointerId,y:e.clientY,h:e.clientY,t:performance.now(),v:0,va:false}; });
    addEventListener('pointermove',e=>{ if(!tire||e.pointerId!==tire.id) return; const d=tire.y-e.clientY, n=performance.now(); if(!tire.va){ if(d<9) return; tire.va=true; tire.y=e.clientY; tire.h=e.clientY; leve(); return; }
      const dt=Math.max(1,n-tire.t); tire.v=tire.v*.6+(tire.h-e.clientY)/dt*.4; tire.h=e.clientY; tire.t=n; feuille(Math.max(0,Math.min(fin(),tire.y-e.clientY))); });
    const lache=e=>{ if(!tire||e.pointerId!==tire.id) return; const q=tire; tire=null; if(!q.va) return; lance=performance.now(); const D=fin(), y=s.scrollTop, v=performance.now()-q.t>90?0:q.v; if(e.type==='pointerup'&&v>-.15&&(y>D*.16||v>.35)) glisse(D,Math.max(900,1900*Math.sqrt((D-y)/D)),doux,enHaut); else glisse(0,550,out,enBas); };
    ['pointerup','pointercancel'].forEach(n=>addEventListener(n,lache));
    window.PousseDomaine=()=>{ if(tire&&!tire.va) tire=null; if(performance.now()-lance>400) ouvre(); };   /* un toucher, ou le clavier (faire-part.js) */
    s.addEventListener('scroll',()=>{ if(!ouvert&&!raf&&!tire&&s.scrollTop){ s.scrollTop=0; y0=0; return; }   /* ferme : l'ecran ne bouge jamais, meme si l'iPhone le pousse un peu */
      const y=s.scrollTop; if(ouvert&&!raf&&!tire&&y<y0&&y<fin()-24) ferme(); y0=y; },{passive:true});
    /* ailleurs que sur la photo, ou a la molette, le meme geste marche : il prend la photo, puis la pousse */
    let ty=null, tr=0; const pousse=()=>{ if(ouvert||raf||tire||!document.querySelector('.porte.ouverte')) return; if(prete()) PousseDomaine(); else photo().prend(); };
    s.addEventListener('touchstart',e=>{ ty=!ouvert&&!prete()&&!(e.target.closest&&e.target.closest('.fpe-g'))?e.touches[0].clientY:null; },{passive:true}); s.addEventListener('touchend',e=>{ if(ty!==null&&ty-e.changedTouches[0].clientY>46) pousse(); ty=null; },{passive:true});
    s.addEventListener('wheel',e=>{ const n=performance.now(); if(e.deltaY>4&&!ouvert&&n-tr>650) pousse(); if(e.deltaY>4) tr=n; },{passive:true});
    /* « Retour », comme sur les autres ecrans (retour d'Arthur, 1er janv. 2027 : « je ne peux plus revenir en arriere ») */
    const re=document.createElement('button'); re.className='fp-ret dm-ret'; sec.querySelector('.in-stage').appendChild(re); re.type='button'; re.setAttribute('aria-label',Lg('Retour au faire-part')); re.innerHTML=Lg('<svg viewBox="0 0 34 34" aria-hidden="true"><path d="M27 17H7.5M14.5 9.5L7 17l7.5 7.5"/></svg><span>Retour</span>'); re.addEventListener('click',()=>{ if(raf&&ouvert) veut=true; else ferme(); });
    function revoir(){ re.classList.toggle('on',ouvert&&sec.classList.contains('cp-la')&&s.scrollTop<sec.offsetTop+s.clientHeight*.3); } s.addEventListener('scroll',revoir,{passive:true}); new MutationObserver(revoir).observe(s,{attributes:true,attributeFilter:['class']});
    etat(false); mesure(); addEventListener('resize',mesure); if(window.ResizeObserver) new ResizeObserver(mesure).observe(land); window.OuvreDomaine=()=>ouvre(true);
  }
  if(document.readyState==='loading') document.addEventListener('DOMContentLoaded',go); else go();
})();
