/* Faire-part : l'enveloppe, le carton, la photo a gratter et son cachet sont poses sur le siege en cuir des l'arrivee (image de Margot, 29 dec.) ; mise en place dans faire-part.css. */
/* Photo a gratter (demande de Margot, 28 dec.) : une pellicule lavande satinee couvre la photo ; on gratte au doigt, et passe un peu plus de la moitie, le reste s'efface. Le doigt pose sur la pellicule gratte et ne fait jamais defiler la page ; on defile a cote, ou dessus une fois la photo revelee. Sans script : photo visible. */
(function(){
  const Q=[[116,24],[574,79],[501,682],[28,625]], W=617, H=736, AN=.1206;   /* coins de la photo dans fp-photo.webp, et son inclinaison */
  function go(){
    const f=document.querySelector('.fpe'), ph=f&&f.querySelector('.fpe-p1'); if(!ph) return;
    const c=document.createElement('canvas'), x=c.getContext('2d'); if(!x) return; c.width=W; c.height=H; c.className='fpe-g'; c.tabIndex=0; c.setAttribute('role','button'); c.setAttribute('aria-label','Gratter pour découvrir la photo');
    c.style.clipPath='polygon('+Q.map(p=>(p[0]/W*100).toFixed(2)+'% '+(p[1]/H*100).toFixed(2)+'%').join(',')+')';
    let sd=11, touche=false, fini=false; const R=()=>(sd=(sd*16807)%2147483647)/2147483647;
    const dessine=()=>{ if(touche) return; sd=11; x.setTransform(1,0,0,1,0,0); x.globalCompositeOperation='source-over'; x.globalAlpha=1;
      const g=x.createLinearGradient(40,40,560,700); [[0,'#CBB9CB'],[.18,'#E3D6E2'],[.34,'#BBA5BD'],[.5,'#F3EAF1'],[.66,'#C0ABC2'],[.83,'#E1D3E0'],[1,'#B39CB5']].forEach(k=>g.addColorStop(k[0],k[1])); x.fillStyle=g; x.fillRect(0,0,W,H);
      for(let i=0;i<5200;i++){ x.fillStyle=R()<.5?'rgba(255,252,255,'+(R()*.32).toFixed(2)+')':'rgba(104,78,108,'+(R()*.17).toFixed(2)+')'; const r=.7+R()*1.5; x.fillRect(R()*W,R()*H,r,r); }
      x.translate(304,352); x.rotate(AN); x.strokeStyle='rgba(104,80,108,.5)'; x.lineWidth=2; x.strokeRect(-204,-278,408,556); x.lineWidth=1; x.strokeRect(-195,-269,390,538);
      x.textAlign='center'; x.textBaseline='middle'; const t=(m,y,fo,al)=>{ x.font=fo; x.fillStyle='rgba(255,253,255,.8)'; x.fillText(m,1,y+2.5); x.fillStyle='rgba(72,50,76,'+al+')'; x.fillText(m,0,y); };
      t('Gratte ici',-46,"92px 'Pinyon Script',cursive",.95); t('pour découvrir la photo',34,"italic 600 34px 'Cormorant Garamond',serif",.9); x.setTransform(1,0,0,1,0,0); };
    dessine(); if(document.fonts&&document.fonts.load) Promise.all([document.fonts.load("92px 'Pinyon Script'",'Gratte ici'),document.fonts.load("italic 600 34px 'Cormorant Garamond'",'photo')]).then(dessine,()=>{});
    ph.after(c);
    /* photo coupee par le bas de l'ecran (retour d'Arthur, 30 dec.) : on gratte tout de suite, la page ne bouge jamais sous le doigt (retour de Margot, 31 dec.) ; la photo remonte seule une fois decouverte, ou apres une pause. BARRE : la barre du navigateur peut recouvrir le bas de la page sans que la page le sache */
    const s=document.getElementById('screen'), BARRE=60, calme=matchMedia('(prefers-reduced-motion:reduce)').matches; let va=0, att=0;
    const apres=ms=>{ clearTimeout(att); att=setTimeout(()=>{ if(c.isConnected&&!der&&coupee()) monte(); },ms); };
    const coupee=()=>{ const q=c.getBoundingClientRect(), e=s.getBoundingClientRect(); return Math.max(q.bottom-(e.bottom-BARRE),e.top-q.top)>q.height*.1; };
    const monte=()=>{ if(va) return; const q=c.getBoundingClientRect(), e=s.getBoundingClientRect(), de=s.scrollTop, d=Math.min(q.bottom-e.top-e.height*.8,q.top-e.top-e.height*.1); if(calme){ s.scrollTop=de+d; return; } let t0=0; const f=T=>{ if(!t0) t0=T; const u=Math.min(1,(T-t0)/1000); s.scrollTop=de+d*u*u*(3-2*u); va=u<1?requestAnimationFrame(f):0; }; va=requestAnimationFrame(f); };
    const arret=()=>{ clearTimeout(att); cancelAnimationFrame(va); va=0; }; s.addEventListener('wheel',arret,{passive:true}); s.addEventListener('touchstart',arret,{passive:true});
    /* « Fais defiler », a cote du carton : arrive apres l'ouverture de l'enveloppe, part des qu'on defile */
    const fp=document.getElementById('s-fp'), po=document.getElementById('s-porte'), b=document.createElement('button'); b.type='button'; b.className='fpe-dn'; b.setAttribute('aria-label','Voir la suite du faire-part'); b.innerHTML='<span>Fais<br>défiler</span><svg viewBox="0 0 20 46" aria-hidden="true"><path d="M10 2V43M2.5 34.5L10 43L17.5 34.5"/></svg>'; fp.appendChild(b);
    let mn=0, ouv=false; const cache=()=>{ clearTimeout(mn); b.classList.remove('on'); };
    const vu=()=>{ const o=po.classList.contains('ouverte'); if(o===ouv) return; ouv=o; if(!o){ cache(); return; } mn=setTimeout(()=>{ if(s.scrollTop>20) return; const e=s.getBoundingClientRect(), k=fp.querySelector('.cp-cadre'), h=k?k.querySelector('.cp-bouge').getBoundingClientRect().top-e.top-8:1e4; b.style.top=(Math.min(e.height-BARRE-6,h)-b.offsetHeight-(fp.getBoundingClientRect().top-e.top)).toFixed(0)+'px'; b.classList.add('on'); },700); };
    new MutationObserver(vu).observe(po,{attributes:true,attributeFilter:['class']}); vu(); s.addEventListener('scroll',()=>{ if(s.scrollTop>20) cache(); },{passive:true}); b.addEventListener('click',()=>{ if(c.isConnected) monte(); else s.scrollTo({top:s.scrollTop+s.clientHeight*.5,behavior:calme?'auto':'smooth'}); });
    /* part grattee : petites cases de la photo */
    const PAS=26, cases=new Map(), dans=(a,b)=>Q.every((p,i)=>{ const q=Q[(i+1)%4]; return (q[0]-p[0])*(b-p[1])-(q[1]-p[1])*(a-p[0])>=0; });
    for(let a=PAS/2;a<W;a+=PAS) for(let b=PAS/2;b<H;b+=PAS) if(dans(a,b)) cases.set(a+'|'+b,[a,b]); const total=cases.size;
    /* un passage de doigt simple : rond, lisse, bord a peine fondu (demande de Margot : ni copeaux ni bords dechires) */
    const passe=(a,b,r)=>{ const q=x.createRadialGradient(a,b,r*.78,a,b,r); q.addColorStop(0,'rgba(0,0,0,1)'); q.addColorStop(1,'rgba(0,0,0,0)'); x.globalCompositeOperation='destination-out'; x.fillStyle=q; x.beginPath(); x.arc(a,b,r,0,7); x.fill(); };
    const trait=(p,q,r)=>{ const d=Math.hypot(q[0]-p[0],q[1]-p[1]), n=Math.max(1,Math.ceil(d/(r*.15))); for(let i=1;i<=n;i++) passe(p[0]+(q[0]-p[0])*i/n,p[1]+(q[1]-p[1])*i/n,r); };
    const compte=(p,q,r)=>{ const dx=q[0]-p[0], dy=q[1]-p[1], l=dx*dx+dy*dy||1; cases.forEach((v,k)=>{ const t=Math.max(0,Math.min(1,((v[0]-p[0])*dx+(v[1]-p[1])*dy)/l)); if(Math.hypot(v[0]-p[0]-dx*t,v[1]-p[1]-dy*t)<r) cases.delete(k); }); if(cases.size<total*.45) revele(); };
    function revele(){ if(fini) return; fini=true; c.style.pointerEvents='none'; c.tabIndex=-1; c.setAttribute('aria-hidden','true'); c.classList.add('fin'); der=null; apres(450); setTimeout(()=>c.remove(),1100); }
    let der=null; const pt=e=>{ const r=c.getBoundingClientRect(); return [(e.clientX-r.left)/r.width*W,(e.clientY-r.top)/r.height*H,W/r.width]; }, ray=k=>Math.max(46,19*k);
    ['touchstart','touchmove'].forEach(n=>c.addEventListener(n,e=>{ if(!fini&&e.cancelable) e.preventDefault(); },{passive:false}));   /* sans cela, l'iPhone fait defiler la page pendant qu'on gratte */
    c.addEventListener('pointerdown',e=>{ if(fini||e.button) return; arret(); der=pt(e); { const r=ray(der[2]); touche=true; trait(der,[der[0]+.1,der[1]],r); compte(der,der,r); } try{ c.setPointerCapture(e.pointerId); }catch(_){} });
    c.addEventListener('pointermove',e=>{ if(!der||fini) return; const l=e.getCoalescedEvents?e.getCoalescedEvents():[]; (l.length?l:[e]).forEach(v=>{ if(fini) return; const p=pt(v), r=ray(p[2]); touche=true; trait(der,p,r); compte(der,p,r); der=p; }); });
    ['pointerup','pointercancel','lostpointercapture'].forEach(n=>c.addEventListener(n,()=>{ if(der&&!fini) apres(900); der=null; }));
    c.addEventListener('keydown',e=>{ if(e.key==='Enter'||e.key===' '){ e.preventDefault(); revele(); } });
  }
  if(document.readyState==='loading') document.addEventListener('DOMContentLoaded',go); else go();
})();
