/* Bande son : papier a l'ouverture, puis oiseaux, cigales et grillons la nuit, selon le defilement. Sons dans sons-donnees.js (sons.py) */
(function(){
  function go(){
    const s=document.getElementById('screen'), p=document.getElementById('s-porte'), ph=document.getElementById('phone')||document.body, AC=window.AudioContext||window.webkitAudioContext; if(!s||!p||!AC||!window.OfflineAudioContext) return;
    let on=true, ctx=null, sortie=null, B={}, G={}, ouvert=0, papierFait=false;
    try{ on=localStorage.getItem('mariage-son')!=='non'; }catch(e){}
    const bt=document.createElement('button'); bt.type='button'; bt.className='son-btn'; bt.innerHTML='<svg viewBox="0 0 32 32" aria-hidden="true"><path d="M12.3 22.3V9.2c3.8.2 7-.6 9.800-2.500v13.200M12.300 12.700c3.800.2 7-.6 9.800-2.500"/><ellipse cx="10" cy="22.700" rx="2.500" ry="1.800" transform="rotate(-20 10 22.700)"/><ellipse cx="19.800" cy="20.300" rx="2.500" ry="1.800" transform="rotate(-20 19.800 20.300)"/><path class="x" d="M6 27.500L26.500 5"/></svg>'; ph.appendChild(bt);
    const peint=()=>{ bt.setAttribute('aria-pressed',on); bt.setAttribute('aria-label',on?Lg('Couper le son'):Lg('Activer le son')); }; peint();
    /* la nuit, dans la frise, la note passe en creme */
    const teinte=()=>{ const z=document.querySelector('.hz'); bt.classList.toggle('clair',!!(z&&z.classList.contains('nuit')&&s.scrollTop>s.clientHeight*1.7)); }; s.addEventListener('scroll',()=>requestAnimationFrame(teinte),{passive:true}); let vu=0; const suit=()=>{ const z=document.querySelector('.hz'); if(z) new MutationObserver(teinte).observe(z,{attributes:true,attributeFilter:['class']}); else if(vu++<60) setTimeout(suit,500); }; suit();
    /* les sons arrivent apres la page, pour ne pas ralentir son affichage */
    const decode=()=>{ const D=window.SONS_MARIAGE; if(!D) return; window.SONS_MARIAGE=null; const O=new OfflineAudioContext(2,1,44100), L=['papier','oiseaux','hirondelles','cigales','grillons'];
      L.reduce((q,k)=>q.then(()=>new Promise(z=>{ const b=atob(D[k][1]), u=new Uint8Array(b.length); for(let i=0;i<b.length;i++) u[i]=b.charCodeAt(i); O.decodeAudioData(u.buffer,x=>{ B[k]={x,d:D[k][0]}; if(ctx){ if(k==='papier') papier(); if(B[k].d) boucle(k); } z(); },z); })),Promise.resolve()).then(chargeMusique); };
    /* musique de fond (musique.py) : demarre a l'ouverture, sur son intro */
    let MU=null, gM=null;
    const chargeMusique=()=>{ const e=document.createElement('script'); e.src='musique-donnees.js'; e.onload=()=>{ const D=window.MUSIQUE_MARIAGE; if(!D) return; window.MUSIQUE_MARIAGE=null; const b=atob(D[1]), u=new Uint8Array(b.length); for(let i=0;i<b.length;i++) u[i]=b.charCodeAt(i); new OfflineAudioContext(1,1,32000).decodeAudioData(u.buffer,x=>{ MU={x,d:D[0]}; musique(); },()=>{}); }; document.head.appendChild(e); };
    /* la musique part avec la cle de la voiture (cle.js, demande de Margot, 30 dec.) */
    const parti=()=>ouvert||p.classList.contains('demarre')||!p.classList.contains('cle');
    const musique=()=>{ if(gM||!MU||!ctx||!parti()||!on) return; const a=ctx.createBufferSource(), g=ctx.createGain(); a.buffer=MU.x; a.loop=true; a.loopStart=.15; a.loopEnd=.15+MU.d; g.gain.value=0; a.connect(g); g.connect(sortie); a.start(ctx.currentTime+.15,.33); gM=g.gain; };
    const charge=()=>{ const e=document.createElement('script'); e.src='sons-donnees.js'; e.onload=decode; document.head.appendChild(e); };
    if(document.readyState==='complete') charge(); else addEventListener('load',charge);
    const boucle=k=>{ if(G[k]||!B[k]) return; const a=ctx.createBufferSource(), g=ctx.createGain(); a.buffer=B[k].x; a.loop=true; a.loopStart=.15; a.loopEnd=.15+B[k].d; g.gain.value=0; a.connect(g); g.connect(sortie); a.start(0,k==='oiseaux'?.5:.15); G[k]={a,g:g.gain}; };
    const joue=(k,v,dec,ret)=>{ if(!ctx||!on||!B[k]||ctx.state!=='running') return false; const a=ctx.createBufferSource(), g=ctx.createGain(); a.buffer=B[k].x; g.gain.value=v; a.connect(g); g.connect(sortie); a.start(ctx.currentTime+(ret||0),dec||0); return true; };
    const papier=()=>{ if(papierFait||!ouvert||p.classList.contains('direct')) return; const e=(performance.now()-ouvert)/1000; if(e>1.6){ papierFait=true; return; } if(joue('papier',.55,e)) papierFait=true; };
    const vers=(k,v,t)=>{ if(G[k]) G[k].g.setTargetAtTime(v,ctx.currentTime,t||.7); };
    /* le telephone n'autorise le son qu'apres un geste : le tap d'ouverture sert de depart. Le mode silencieux est respecte */
    const reveil=()=>{ if(!on) return; if(!ctx){ try{ if(navigator.audioSession) navigator.audioSession.type='ambient'; }catch(e){}
        ctx=new AC(); const c=ctx.createDynamicsCompressor(); c.threshold.value=-14; c.ratio.value=4; sortie=ctx.createGain(); sortie.gain.value=.95; sortie.connect(c); /* doux meme telephone au maximum : aigus adoucis, puis volume final bas */ const d=ctx.createBiquadFilter(), v=ctx.createGain(); d.type='highshelf'; d.frequency.value=3000; d.gain.value=-5; v.gain.value=.4; c.connect(d); d.connect(v); v.connect(ctx.destination); Object.keys(B).forEach(k=>B[k].d&&boucle(k)); setInterval(mixe,120); }
      if(ctx.state!=='running'&&!document.hidden) ctx.resume().then(papier).catch(()=>{}); else papier(); };
    ['touchend','click','keydown'].forEach(e=>document.addEventListener(e,x=>{ if(!(x.target&&x.target.closest&&x.target.closest('.son-btn'))) reveil(); },{capture:true,passive:true}));
    bt.addEventListener('click',()=>{ on=!on; try{ localStorage.setItem('mariage-son',on?'oui':'non'); }catch(e){} peint(); if(on) reveil(); if(sortie){ sortie.gain.setTargetAtTime(on?.95:0,ctx.currentTime,.08); if(!on) setTimeout(()=>{ if(!on) ctx.suspend(); },400); } });
    document.addEventListener('visibilitychange',()=>{ if(!ctx) return; if(document.hidden) ctx.suspend(); else if(on) ctx.resume().catch(()=>{}); });
    const vuOuvre=()=>{ if(ouvert||!p.classList.contains('ouvre')) return; ouvert=performance.now(); papier(); setTimeout(()=>joue('hirondelles',.16),2300); }; new MutationObserver(vuOuvre).observe(p,{attributes:true,attributeFilter:['class']}); vuOuvre();
    function mixe(){ if(!on||ctx.state!=='running') return; const H=s.clientHeight, E=(window.CielFrise||{}).etat; if(!parti()){ return; } musique();
      let oi=.42, ci=.10, gr=0; const frise=E&&s.scrollTop>H*1.6;
      if(frise){ const n=E.n||0, so=E.s||0; oi=.40*(1-n)*(1-.55*so); ci=.30*(1-n)*(1-.6*so); gr=.30*Math.max(0,n*1.2-.2)+.05*so;
      }
      const am=gM?.7:1; if(gM) gM.setTargetAtTime(.6,ctx.currentTime,1.6); vers('oiseaux',oi*am); vers('cigales',ci*am); vers('grillons',gr*am); etat={oi,ci,gr,ctx:ctx.state}; }
    let etat={}; window.SonMariage=()=>({...etat,on,musique:gM?+gM.value.toFixed(2):null,prets:Object.keys(B).length,ctx:ctx&&ctx.state,papierFait});
  }
  if(document.readyState==='loading') document.addEventListener('DOMContentLoaded',go); else go();
})();
