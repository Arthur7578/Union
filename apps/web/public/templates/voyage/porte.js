/* Ouverture : assis dans la voiture, l'enveloppe sur le siege (image de Margot, 29 dec.). On touche (ou on balaie), on plonge vers le siege et on fond sur le faire-part pose sur le cuir (image de Margot ; siege.py, faire-part.css), puis la page defile normalement. Images : ouverture-voiture.py. Anciens battants : sauvegardes/porte-battants/ */
(function(){
  function go(){
    const s=document.getElementById('screen'), p=document.getElementById('s-porte'); if(!s||!p) return; const b=p.querySelector('.po-btn'); let t=0;
    const calme=matchMedia('(prefers-reduced-motion:reduce)').matches, vo=b.querySelector('.ov-v');
    /* Le dessin de l'allee (910 x 1730, prolonge jusqu'a 2050) couvre l'ecran. k : taille d'un de ses pixels ; t : pixels de ciel laisses hors champ.
       La voiture (898 x 837, prise a y=915 dans l'image de Margot) est posee devant, a l'echelle 1,0109 et 156,5 plus bas : le paysage est exactement le meme et ne bouge jamais. --dv : de combien elle remonte pour que l'enveloppe soit entiere. */
    const pose=()=>{ const W=p.clientWidth, H=s.clientHeight; if(!W||!H) return;
      const u=W/798, k=Math.max(W/906,H/1730), t=Math.max(0,735-.3413*H/k), cy=(650-t)*k+400*u, q=p.style, D=devicePixelRatio||1; q.setProperty('--u',u.toFixed(4)+'px'); q.setProperty('--W',W+'px'); q.setProperty('--k',k.toFixed(4)+'px'); q.setProperty('--t',(-t*k).toFixed(2)+'px'); q.setProperty('--h',H+'px'); q.height=H+'px'; /* le faire-part, pose sur le siege, commence au meme endroit : la voiture est devant, puis elle s'efface */ { const f=document.getElementById('s-fp').style; f.setProperty('--ov',H+'px'); f.setProperty('--W',W+'px'); } q.setProperty('--cx',(Math.round(W/2*D)/D).toFixed(4)+'px'); q.setProperty('--cy',cy.toFixed(1)+'px');
      q.setProperty('--dv',Math.min(0,H-12-(1884-t)*k).toFixed(1)+'px'); };
    const fini=()=>{ p.classList.remove('fermee'); p.classList.add('ouverte'); s.classList.remove('porte-bloque'); };
    let pret=calme; const img=vo.querySelector('img'); (img.decode?img.decode():Promise.resolve()).catch(()=>0).then(()=>{ pret=true; p.classList.add('prete'); if(attend||window.__touche) ouvre(); });
    let attend=0; const ouvre=vite=>{ if(p.classList.contains('revient')) return; if(p.classList.contains('cle')&&window.CleMariage){ if(vite!==true){ window.CleMariage.part(); return; } window.CleMariage.fini(); }   /* d'abord la cle : cle.js */
      if(p.classList.contains('ouvre')){ if(vite===true) fini(); return; }
      /* touche pendant le chargement : on retient le geste, on part des que la voiture est la (2,5 s au plus) */
      if(vite!==true&&!pret){ if(!attend) attend=setTimeout(()=>{ pret=true; ouvre(); },2500); return; } clearTimeout(attend); p.classList.add('ouvre'); if(vite===true) p.classList.add('direct'); clearTimeout(t); if(vite===true) fini(); else t=setTimeout(fini,calme?500:1500); };
    /* petite fleche en haut du faire-part : on revient dans la voiture par le mouvement inverse (demande de Margot, 29 dec.) */
    const fp=document.getElementById('s-fp'), re=document.createElement('button'); re.type='button'; re.className='fp-ret'; re.setAttribute('aria-label','Retour à la voiture'); re.innerHTML='<svg viewBox="0 0 34 34" aria-hidden="true"><path d="M27 17H7.5M14.5 9.5L7 17l7.5 7.5"/></svg><span>Retour</span>';
    re.addEventListener('click',()=>{ if(!p.classList.contains('ouverte')) return; clearTimeout(t); s.scrollTop=0; s.classList.add('porte-bloque'); p.classList.remove('ouverte','ouvre','direct'); p.classList.add('revient','fermee'); setTimeout(()=>{ p.classList.remove('revient'); b.focus({preventScroll:true}); },calme?300:1150); }); if(fp) fp.appendChild(re);
    pose(); addEventListener('resize',pose); if(window.ResizeObserver) new ResizeObserver(pose).observe(p);
    if(s.scrollTop>40) ouvre(true); else s.classList.add('porte-bloque');
    b.addEventListener('click',e=>{ if(!e.detail) ouvre(); });   /* clavier et lecteurs d'ecran */ if(window.__touche) ouvre();
    /* seule l'enveloppe ouvre (demande de Margot, 30 dec.) ; un doigt pose ailleurs la fait se balancer */
    const en=p.querySelector('.ov-e'); en.addEventListener('animationend',()=>en.classList.remove('appel'));
    document.addEventListener('click',e=>{ if(!e.detail||p.classList.contains('cle')||(e.target.closest&&e.target.closest('.cl'))||!p.classList.contains('fermee')||p.classList.contains('ouvre')||!(e.target.closest&&e.target.closest('#s-porte'))) return; const r=en.getBoundingClientRect(); if(e.clientX>r.left-14&&e.clientX<r.right+14&&e.clientY>r.top-14&&e.clientY<r.bottom+14) ouvre(); else { en.classList.remove('appel'); void en.offsetWidth; en.classList.add('appel'); } },true); p.addEventListener('wheel',e=>{ if(Math.abs(e.deltaY)>4) ouvre(); },{passive:true});
    let y=null; p.addEventListener('touchstart',e=>{ y=e.touches[0].clientY; },{passive:true}); p.addEventListener('touchmove',e=>{ if(y!==null&&Math.abs(e.touches[0].clientY-y)>14){ y=null; ouvre(); } },{passive:true});
    s.addEventListener('scroll',()=>{ if(s.scrollTop>40) ouvre(true); },{passive:true});
  }
  if(document.readyState==='loading') document.addEventListener('DOMContentLoaded',go); else go();
})();
