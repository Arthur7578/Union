/* Du faire-part au domaine (demande de Margot, 29 dec.) : le domaine est au dos de la photo a gratter (retour d'Arthur, 1er janv. 2027 ; avant, une photo posee plus bas sur le siege : sauvegardes/photo-au-defilement/). On la touche, on zoome dedans et on fond sur l'ecran du domaine. Bouton Retour, ou defiler vers le haut : le mouvement inverse ramene a la photo.
   Tant qu'elle est fermee, rien ne defile (classe cp-clos : la suite existe, avec ses vraies mesures, mais elle est coupee). Ancienne version au defilement : sauvegardes/domaine-au-defilement/ */
(function(){
  function go(){
    const s=document.getElementById('screen'), ph=document.getElementById('phone'), sec=document.getElementById('s-date'), fp=document.getElementById('s-fp'), hz=sec&&sec.querySelector('.hz'), land=hz&&hz.querySelector('.hz-land'); if(!s||!ph||!fp||!land||matchMedia('(prefers-reduced-motion:reduce)').matches) return;
    const cl=v=>Math.max(0,Math.min(1,v)), ez=x=>x*x*(3-2*x), mk=(c,p,t)=>{ const x=document.createElement(t||'i'); x.className=c; if(p) p.appendChild(x); return x; };
    /* la carte postale : une copie legere du paysage */
    const cadre=mk('cp-cadre',fp,'div'), bouge=mk('cp-bouge',cadre,'div'), bord=mk('cp-bord',bouge), vue=mk('cp-vue',bouge), mot=mk('cp-mot',bouge), L=mk('cp-land',vue), C=mk('cp-car',vue,'img'), D=mk('cp-dev',vue), tape=mk('cp-tape',bouge,'button'), car=hz.querySelector('.hz-car');
    C.alt=''; C.src='car-side.webp'; C.style.opacity=0; FRISE_DEC.t.slice(0,3).forEach((t,i)=>{ const m=mk('',L,'img'); m.alt=''; m.src='fr-'+(i+1)+'.webp'; m.style.cssText='left:'+t.x/27.06+'%;width:'+t.w/27.06+'%'; }); [bord,vue].forEach(x=>x.setAttribute('aria-hidden','true')); mot.textContent=Lg('Appuie sur la photo');  mot.setAttribute('aria-hidden','true'); tape.type='button'; tape.setAttribute('aria-label',Lg('Découvrir le domaine')); fp.insertBefore(cadre,fp.querySelector('.fpe'));
    const scene=mk('cp-scene',ph,'div'), fond=mk('cp-fond',scene); scene.setAttribute('aria-hidden','true');
    const cuir=fp.querySelector('.fps'); let ouvert=false, veut=false, bouge0=0, raf=0, m={}; sec.classList.add('cp');
    /* la suite est coupee par une enveloppe (cp-coupe) : le bloc garde sa vraie hauteur, donc ses scripts ne se croient pas deja a la fin */
    const coupe=document.createElement('div'); coupe.className='cp-coupe'; sec.before(coupe); coupe.appendChild(sec);
    const REP={x:0,r:-3.2,e:.74};   /* carte au dos de la photo : decalage (en largeur d'ecran), inclinaison, echelle ; calcules par mesure() */
    let dosVu=false, dosGx=1, dosLeve=0;
    /* photo a peine floue au repos, pour que le mot se lise (demande de Margot, 30 dec.) : une copie floutee posee dessus, qui s'efface pendant le zoom */
    const flou=mk('cp-flou'); flou.setAttribute('aria-hidden','true'); const net=vue.cloneNode(true); net.className='cp-vue2'; flou.appendChild(net); mot.before(flou); const L2=net.querySelector('.cp-land'), D2=net.querySelector('.cp-dev');
    function mesure(){ const H=s.clientHeight, W=s.clientWidth, lt=land.offsetHeight; if(!H||!lt||raf||!window.PhotoFairePart) return; const c=PhotoFairePart.cible(), e=c.l/(W+20), sup=Math.max(0,c.h/e-20-lt), a=c.r*Math.PI/180, haut=c.y+Math.cos(a)*e*sup/2-lt/2; REP.r=c.r; REP.e=e; REP.x=(c.x-Math.sin(a)*e*sup/2-W/2)/W; cadre.style.setProperty('--sup',sup.toFixed(1)+'px');
      m={H,W,lt,haut}; cadre.style.top=haut.toFixed(1)+'px'; cadre.style.height=lt+'px'; [L,D,L2,D2].forEach(x=>x.style.width=land.offsetWidth+'px'); 
      fp.style.height=H+'px'; fp.style.setProperty('--bout',H+'px'); coupe.style.setProperty('--clos','0px'); dosPose(); }
    /* le dos de la photo, pendant qu'elle se retourne (faire-part.js) */
    const dosPose=()=>{ if(raf||!m.W) return; const l=1+.05*dosLeve; cadre.style.visibility=dosVu?'visible':'hidden'; cadre.classList.toggle('dos',dosVu); cadre.style.transform='translateX('+(REP.x*m.W).toFixed(2)+'px) rotate('+REP.r+'deg) scale('+(REP.e*dosGx*l).toFixed(4)+','+(REP.e*l).toFixed(4)+')'; };
    window.DosPhoto=(v,gx,leve)=>{ dosVu=v; dosGx=gx===undefined?1:gx; dosLeve=leve||0; if(!m.W) mesure(); dosPose(); };
    function etat(o){ ouvert=o; s.classList.toggle('cp-clos',!o); sec.classList.toggle('cp-pose',o); ['--si'].forEach(v=>{ cuir&&cuir.style.setProperty(v,o?'0':'1'); sec.style.setProperty(v,o?'0':'1'); }); fp.classList.toggle('cp-parti',o); }
    const textes=o=>{ sec.classList.toggle('cp-t',o); sec.classList.toggle('cp-la',o); sec.classList.toggle('cp-auto',o); };   /* cp-auto : la voiture entre par la gauche ; elle n'est ni au dos de la photo, ni dans le zoom */
    /* un seul zoom, puis un fondu. u : 0 = posee sur le siege, 1 = a la place du paysage. La page derriere (siege, carton, photo) grandit exactement avec la carte */
    function joue(de,a,T,y,fini){ const W=m.W, H=m.H, lt=m.lt, cy0=m.haut+fp.offsetTop-y+lt/2, cy1=H-lt/2, x0=REP.x*W; scene.style.display='block'; scene.appendChild(cadre); cadre.classList.add('vole'); cadre.style.top=(H-lt)+'px'; s.style.transformOrigin=(W/2+x0).toFixed(1)+'px '+cy0.toFixed(1)+'px'; let t0=0;
      const f=t=>{ if(!t0) t0=t; const u=cl((t-t0)/T), v=de+(a-de)*u, k=ez(v), q=1-k, X=x0*q, Y=(cy0-cy1)*q, e=Math.pow(REP.e,q);
        cadre.style.transform='translate3d('+X.toFixed(2)+'px,'+Y.toFixed(2)+'px,0) rotate('+(REP.r*q).toFixed(3)+'deg) scale('+e.toFixed(4)+')'; s.style.transform='translate3d('+(X-x0).toFixed(2)+'px,'+(cy1+Y-cy0).toFixed(2)+'px,0) rotate('+(-REP.r*k).toFixed(3)+'deg) scale('+(e/REP.e).toFixed(4)+')';
        fond.style.opacity=ez(cl((v-.3)/.5)).toFixed(3); bord.style.opacity=(1-ez(cl((v-.35)/.45))).toFixed(3); mot.style.opacity=(1-cl(v/.22)).toFixed(3); C.style.opacity=a?0:cl((v-.62)/.38).toFixed(3); flou.style.opacity=(1-ez(cl(v/.45))).toFixed(3);
        if(u<1) raf=requestAnimationFrame(f); else { s.style.transform=s.style.transformOrigin=''; fini(); } }; raf=requestAnimationFrame(f); }
    const repos=()=>{ fp.insertBefore(cadre,fp.querySelector('.fpe')); cadre.classList.remove('vole'); bord.style.opacity=mot.style.opacity=flou.style.opacity=''; scene.style.display=scene.style.opacity=scene.style.transition=''; s.style.overflow=''; raf=0; C.style.opacity=0; mesure(); if(veut){ veut=false; if(ouvert) requestAnimationFrame(ferme); } };   /* veut : « Retour » touche avant la fin du zoom */
    function ouvre(vite){ if(ouvert||raf) return; if(window.PhotoFairePart) PhotoFairePart.retournee(); mesure(); s.style.overflow='hidden'; const va=()=>{ etat(true); dispatchEvent(new Event('resize')); s.scrollTop=sec.offsetTop; y0=s.scrollTop; }; if(vite===true){ va(); textes(true); repos(); return; }
      joue(0,1,1150,s.scrollTop,()=>{ va(); requestAnimationFrame(()=>{ scene.style.transition='opacity .4s ease'; scene.style.opacity='0'; textes(true); setTimeout(repos,430); }); }); }
    function ferme(){ if(!ouvert||raf) return; { const r=car.getBoundingClientRect(), z=ph.getBoundingClientRect(); C.style.cssText='left:'+(r.left-z.left).toFixed(1)+'px;top:'+(r.top-z.top-(m.H-m.lt)).toFixed(1)+'px;width:'+r.width.toFixed(1)+'px'; } /* au retour, la voiture s'efface au debut du mouvement */ s.style.overflow='hidden'; textes(false); etat(false); s.scrollTop=0; y0=0; joue(1,0,900,s.scrollTop,repos); }
    let y0=0, insiste=0, ty=null, tr=0;
    tape.addEventListener('click',()=>ouvre());
    s.addEventListener('scroll',()=>{ const y=s.scrollTop; if(ouvert&&!raf&&y<y0&&y<sec.offsetTop-24) ferme(); y0=y; },{passive:true});
    /* personne ne reste bloque : si l'on insiste vers le bas une fois arrive au bout, la photo se balance plus fort, et s'ouvre au troisieme geste */
    const pousse=()=>{ if(ouvert||raf||!document.querySelector('.porte.ouverte')) return; if(!dosVu){ PhotoFairePart.prend(); return; } if(++insiste>2){ insiste=0; ouvre(); return; } bouge.classList.remove('appel'); void bouge.offsetWidth; bouge.classList.add('appel'); };
    s.addEventListener('touchstart',e=>{ ty=!ouvert&&!(e.target.closest&&e.target.closest('.fpe-g'))?e.touches[0].clientY:null; },{passive:true}); s.addEventListener('touchend',e=>{ if(ty!==null&&ty-e.changedTouches[0].clientY>46) pousse(); ty=null; },{passive:true});
    s.addEventListener('wheel',e=>{ const n=performance.now(); if(e.deltaY>4&&!ouvert&&n-tr>650) pousse(); if(e.deltaY>4) tr=n; },{passive:true}); bouge.addEventListener('animationend',e=>{ if(e.target===bouge) bouge.classList.remove('appel'); });
    /* « Retour », comme sur les autres ecrans (retour d'Arthur, 1er janv. 2027 : « je ne peux plus revenir en arriere ») */
    const re=mk('fp-ret dm-ret',sec.querySelector('.in-stage'),'button'); re.type='button'; re.setAttribute('aria-label',Lg('Retour au faire-part')); re.innerHTML=Lg('<svg viewBox="0 0 34 34" aria-hidden="true"><path d="M27 17H7.5M14.5 9.5L7 17l7.5 7.5"/></svg><span>Retour</span>'); re.addEventListener('click',()=>{ if(raf&&ouvert) veut=true; else ferme(); });
    const revoir=()=>re.classList.toggle('on',ouvert&&s.scrollTop<sec.offsetTop+s.clientHeight*.3); s.addEventListener('scroll',revoir,{passive:true}); new MutationObserver(revoir).observe(s,{attributes:true,attributeFilter:['class']});
    etat(false); mesure(); addEventListener('resize',mesure); if(window.ResizeObserver) new ResizeObserver(mesure).observe(land); window.MesureDos=mesure; window.OuvreDomaine=()=>ouvre(true);
  }
  if(document.readyState==='loading') document.addEventListener('DOMContentLoaded',go); else go();
})();
