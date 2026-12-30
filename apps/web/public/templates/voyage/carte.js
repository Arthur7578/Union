/* Du faire-part au domaine (demande de Margot, 29 dec.) : la photo du domaine est posee sur le siege, sous la photo a gratter ; elle se balance comme l'enveloppe. Rien ne s'ouvre au defilement : on la touche, on zoome dedans et on fond sur l'ecran du domaine. En remontant depuis le domaine, le mouvement inverse ramene au siege.
   Tant qu'elle est fermee, la page s'arrete sous la photo (classe cp-clos : la suite existe, avec ses vraies mesures, mais elle est coupee). Ancienne version au defilement : sauvegardes/domaine-au-defilement/ */
(function(){
  function go(){
    const s=document.getElementById('screen'), ph=document.getElementById('phone'), sec=document.getElementById('s-date'), fp=document.getElementById('s-fp'), hz=sec&&sec.querySelector('.hz'), land=hz&&hz.querySelector('.hz-land'); if(!s||!ph||!fp||!land||matchMedia('(prefers-reduced-motion:reduce)').matches) return;
    const cl=v=>Math.max(0,Math.min(1,v)), ez=x=>x*x*(3-2*x), mk=(c,p,t)=>{ const x=document.createElement(t||'i'); x.className=c; if(p) p.appendChild(x); return x; };
    /* la carte postale : une copie legere du paysage */
    const cadre=mk('cp-cadre',fp,'div'), bouge=mk('cp-bouge',cadre,'div'), bord=mk('cp-bord',bouge), vue=mk('cp-vue',bouge), mot=mk('cp-mot',bouge), L=mk('cp-land',vue), C=mk('cp-car',vue,'img'), D=mk('cp-dev',vue), tape=mk('cp-tape',bouge,'button'), car=hz.querySelector('.hz-car');
    C.alt=''; C.src='car-side.webp'; FRISE_DEC.t.slice(0,3).forEach((t,i)=>{ const m=mk('',L,'img'); m.alt=''; m.src='fr-'+(i+1)+'.webp'; m.style.cssText='left:'+t.x/27.06+'%;width:'+t.w/27.06+'%'; }); [bord,vue].forEach(x=>x.setAttribute('aria-hidden','true')); mot.textContent='Appuie sur la photo'; mot.setAttribute('aria-hidden','true'); tape.type='button'; tape.setAttribute('aria-label','Découvrir le domaine'); fp.insertBefore(cadre,fp.querySelector('.fpe'));
    const scene=mk('cp-scene',ph,'div'), fond=mk('cp-fond',scene); scene.setAttribute('aria-hidden','true');
    const cuir=fp.querySelector('.fps'); let ouvert=false, bouge0=0, raf=0, m={}; sec.classList.add('cp');
    /* la suite est coupee par une enveloppe (cp-coupe) : le bloc garde sa vraie hauteur, donc ses scripts ne se croient pas deja a la fin */
    const coupe=document.createElement('div'); coupe.className='cp-coupe'; sec.before(coupe); coupe.appendChild(sec);
    const REP={x:-.045,r:-3.2,e:.74};   /* carte au repos : decalage (en largeur d'ecran), inclinaison, echelle */
    /* photo a peine floue au repos, pour que le mot se lise (demande de Margot, 30 dec.) : une copie floutee posee dessus, qui s'efface pendant le zoom */
    const flou=mk('cp-flou'); flou.setAttribute('aria-hidden','true'); const net=vue.cloneNode(true); net.className='cp-vue2'; flou.appendChild(net); mot.before(flou); const L2=net.querySelector('.cp-land'), C2=net.querySelector('.cp-car'), D2=net.querySelector('.cp-dev');
    function mesure(){ const H=s.clientHeight, W=s.clientWidth, lt=land.offsetHeight; if(!H||!lt||raf) return; const r=car.getBoundingClientRect(), z=land.getBoundingClientRect(), haut=sec.offsetTop-fp.offsetTop+lt*.37-H*.052-lt/2, fin=haut+lt*(.5+.37)+W*.02+Math.max(46,H*.075);
      m={H,W,lt,haut}; cadre.style.top=haut.toFixed(1)+'px'; cadre.style.height=lt+'px'; [L,D,L2,D2].forEach(x=>x.style.width=land.offsetWidth+'px'); if(r.width) C.style.cssText=C2.style.cssText='left:'+(r.left-z.left)+'px;top:'+(r.top-z.top)+'px;width:'+r.width+'px';
      fp.style.setProperty('--bout',fin.toFixed(0)+'px'); coupe.style.setProperty('--clos',Math.max(1,fin-(sec.offsetTop-fp.offsetTop)).toFixed(0)+'px'); }
    const pose=(q)=>{ const k=1-q; return 'rotate('+(REP.r*q).toFixed(3)+'deg) scale('+Math.pow(REP.e,q).toFixed(4)+')'; };
    function etat(o){ ouvert=o; s.classList.toggle('cp-clos',!o); sec.classList.toggle('cp-pose',o); ['--si'].forEach(v=>{ cuir&&cuir.style.setProperty(v,o?'0':'1'); sec.style.setProperty(v,o?'0':'1'); }); fp.classList.toggle('cp-parti',o); }
    const textes=o=>{ sec.classList.toggle('cp-t',o); sec.classList.toggle('cp-la',o); };
    const bas=()=>s.scrollHeight-s.clientHeight;
    /* un seul zoom, puis un fondu. u : 0 = posee sur le siege, 1 = a la place du paysage. La page derriere (siege, carton, photo) grandit exactement avec la carte */
    function joue(de,a,T,y,fini){ const W=m.W, H=m.H, lt=m.lt, cy0=m.haut+fp.offsetTop-y+lt/2, cy1=H-lt/2, x0=REP.x*W; scene.style.display='block'; scene.appendChild(cadre); cadre.classList.add('vole'); cadre.style.top=(H-lt)+'px'; s.style.transformOrigin=(W/2+x0).toFixed(1)+'px '+cy0.toFixed(1)+'px'; let t0=0;
      const f=t=>{ if(!t0) t0=t; const u=cl((t-t0)/T), v=de+(a-de)*u, k=ez(v), q=1-k, X=x0*q, Y=(cy0-cy1)*q, e=Math.pow(REP.e,q);
        cadre.style.transform='translate3d('+X.toFixed(2)+'px,'+Y.toFixed(2)+'px,0) rotate('+(REP.r*q).toFixed(3)+'deg) scale('+e.toFixed(4)+')'; s.style.transform='translate3d('+(X-x0).toFixed(2)+'px,'+(cy1+Y-cy0).toFixed(2)+'px,0) rotate('+(-REP.r*k).toFixed(3)+'deg) scale('+(e/REP.e).toFixed(4)+')';
        fond.style.opacity=ez(cl((v-.3)/.5)).toFixed(3); bord.style.opacity=(1-ez(cl((v-.35)/.45))).toFixed(3); mot.style.opacity=(1-cl(v/.22)).toFixed(3); flou.style.opacity=(1-ez(cl(v/.45))).toFixed(3);
        if(u<1) raf=requestAnimationFrame(f); else { s.style.transform=s.style.transformOrigin=''; fini(); } }; raf=requestAnimationFrame(f); }
    const repos=()=>{ fp.insertBefore(cadre,fp.querySelector('.fpe')); cadre.classList.remove('vole'); cadre.style.transform=''; bord.style.opacity=mot.style.opacity=flou.style.opacity=''; scene.style.display=scene.style.opacity=scene.style.transition=''; s.style.overflow=''; raf=0; mesure(); };
    function ouvre(vite){ if(ouvert||raf) return; mesure(); s.style.overflow='hidden'; const va=()=>{ etat(true); dispatchEvent(new Event('resize')); s.scrollTop=sec.offsetTop; y0=s.scrollTop; }; if(vite===true){ va(); textes(true); repos(); return; }
      joue(0,1,1150,s.scrollTop,()=>{ va(); requestAnimationFrame(()=>{ scene.style.transition='opacity .4s ease'; scene.style.opacity='0'; textes(true); setTimeout(repos,430); }); }); }
    function ferme(){ if(!ouvert||raf) return; s.style.overflow='hidden'; textes(false); etat(false); const y=bas(); s.scrollTop=y; y0=y; joue(1,0,900,s.scrollTop,repos); }
    let y0=0, insiste=0, ty=null, tr=0;
    tape.addEventListener('click',()=>ouvre());
    s.addEventListener('scroll',()=>{ const y=s.scrollTop; if(ouvert&&!raf&&y<y0&&y<sec.offsetTop-24) ferme(); y0=y; },{passive:true});
    /* personne ne reste bloque : si l'on insiste vers le bas une fois arrive au bout, la photo se balance plus fort, et s'ouvre au troisieme geste */
    const pousse=()=>{ if(ouvert||raf||s.scrollTop<bas()-6||!document.querySelector('.porte.ouverte')) return; if(++insiste>2){ insiste=0; ouvre(); return; } bouge.classList.remove('appel'); void bouge.offsetWidth; bouge.classList.add('appel'); };
    s.addEventListener('touchstart',e=>{ ty=s.scrollTop>=bas()-3&&!(e.target.closest&&e.target.closest('.fpe-g'))?e.touches[0].clientY:null; },{passive:true}); s.addEventListener('touchend',e=>{ if(ty!==null&&ty-e.changedTouches[0].clientY>46) pousse(); ty=null; },{passive:true});
    s.addEventListener('wheel',e=>{ const n=performance.now(); if(e.deltaY>4&&s.scrollTop>=bas()-3&&n-tr>650) pousse(); if(e.deltaY>4) tr=n; },{passive:true}); bouge.addEventListener('animationend',e=>{ if(e.target===bouge) bouge.classList.remove('appel'); });
    etat(false); mesure(); addEventListener('resize',mesure); if(window.ResizeObserver) new ResizeObserver(mesure).observe(land); window.OuvreDomaine=()=>ouvre(true);
  }
  if(document.readyState==='loading') document.addEventListener('DOMContentLoaded',go); else go();
})();
