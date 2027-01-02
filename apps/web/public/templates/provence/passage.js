/* Apres le brunch, la voiture : « Prepare ton voyage » (conducteur.js, demande de Margot, 30 dec.) arrive toute seule, petit a petit, et la page s'arrete la. La carte, les photos et la mallette s'ouvrent par-dessus ; la cle fait demarrer la voiture de cet ecran. Un glissement en arriere ramene au brunch.
   La place est reservee par HZ_TR (week-end.js). Animations reduites : la voiture est un simple ecran, sous la liste du week-end.
   Anciens ecrans (transports, ou dormir, chambre, piste de danse, dialogue) : sauvegardes/avant-menage/ */
(function(){
  const HU=1.15, FIN=1.15;   /* en hauteurs d'ecran apres le brunch ; FIN = 1.72 + HZ_TR */
  function go(){
    const s=document.getElementById('screen'), sec=document.getElementById('s-date'); if(!s||!sec||!window.ConducteurMariage) return;
    const cl=v=>Math.max(0,Math.min(1,v)), calme=matchMedia('(prefers-reduced-motion:reduce)').matches; let CO, occ=false, bas=()=>{};
    /* un objet s'ouvre par-dessus la voiture : la page ne bouge pas tant qu'il est ouvert */
    /* un toucher pendant un fondu n'est pas perdu : « Retour » pendant qu'un objet s'ouvre, un objet pendant qu'on revient a la voiture ; on y va des que le fondu est fini */
    let veut=null, vers=null; const libre=()=>{ occ=false; const n=veut; veut=null; if(n) entre(n); };
    function entre(n){ if(occ){ if((n==='hub')!==(vers==='hub')) veut=n; return; } const v=CO.volet(n); if(!v&&!CO.ouverte()) return; occ=true; vers=v?n:'hub'; bas(); s.style.overflow='hidden';
      if(n==='depart'){ CO.ouvre(n); setTimeout(libre,900); return; }   /* la voiture part d'ici, sans fondu */
      if(v) CO.passe(n,()=>CO.ouvre(n),libre); else CO.passe('hub',()=>{ CO.ouvre(null); CO.remet(); s.style.overflow=''; bas(); s.style.overflow='hidden'; },()=>{ s.style.overflow=''; libre(); }); }
    let recule=()=>{}; window.ProvenceMariage={entre,zone:()=>'hub',arriere:()=>{ if(!occ) recule(); }};
    if(calme){ const w=document.getElementById('s-weekend'), h=document.createElement('section'); h.className='ps-calme'; h.setAttribute('aria-label',Lg('Prépare ton voyage')); w.after(h); const taille=()=>{ h.style.height=s.clientHeight+'px'; }; taille(); addEventListener('resize',taille); bas=()=>{ s.scrollTop=s.scrollHeight; CO.va(1); }; recule=()=>{ s.scrollTop=w.offsetTop+w.offsetHeight-s.clientHeight; }; CO=window.ConducteurMariage(h,entre,()=>entre('hub')); CO.charge(); CO.va(1); return; }
    const hz=sec.querySelector('.hz'); if(!hz) return; sec.classList.add('ps-frise');
    CO=window.ConducteurMariage(hz.parentElement,entre,()=>entre('hub'));
    let H=0, eh=0, vol=false, mx=0, mn=9, tch=false, idle=0, raf=0, av=0;
    const ou=()=>FIN-(sec.getBoundingClientRect().bottom-s.getBoundingClientRect().bottom)/H, va=v=>{ s.scrollTop+=(v-ou())*H; };   /* ecrans parcourus depuis le brunch */
    bas=()=>{ H=s.clientHeight; va(HU); eh=mx=HU; vol=true; pas(); };
    recule=()=>{ H=s.clientHeight; va(0); vol=false; mn=0; dem(); };   /* bouton Retour : la page est deja revenue au brunch, la voiture s'efface */
    /* le doigt leve entre les deux : on finit le chemin */
    const cale=()=>{ clearTimeout(idle); idle=setTimeout(()=>{ if(tch||occ||!H) return; const r=ou(); if(r>.005&&r<HU-.01) va(vol?HU:0); },160); };
    s.addEventListener('scroll',cale,{passive:true}); s.addEventListener('touchstart',()=>{ tch=true; },{passive:true}); ['touchend','touchcancel'].forEach(n=>s.addEventListener(n,()=>{ tch=false; cale(); },{passive:true}));
    function pas(T){ raf=0; const dt=Math.min(50,T&&av?T-av:16)/1000; av=T||0; H=s.clientHeight; if(!H) return; const r=ou(); if(r>-4.28) CO.charge();
      const b=Math.min(HU,r); if(!vol&&b>.08&&b>mn+.05){ vol=true; mx=b; } else if(vol&&(b<.03||b<mx-.3)){ vol=false; mn=b; } if(vol) mx=Math.max(mx,b); else mn=Math.min(mn,b);
      const c=vol?HU:0; eh=b<-.6?0:c>eh?Math.min(c,eh+dt*HU/2.4):Math.max(c,eh-dt*HU/1.2); CO.va(cl((eh-.1)/(HU-.13))); if(eh!==c) dem(); else av=0; }
    const dem=()=>{ if(!raf) raf=requestAnimationFrame(pas); };
    s.addEventListener('scroll',dem,{passive:true}); addEventListener('resize',dem); if(window.ResizeObserver) new ResizeObserver(dem).observe(hz); pas();
  }
  if(document.readyState==='loading') document.addEventListener('DOMContentLoaded',go); else go();
})();
