/* Faire-part : l'enveloppe, le carton, la photo a gratter et son cachet sont poses sur le siege en cuir des l'arrivee (image de Margot, 29 dec.) ; mise en place dans faire-part.css. */
/* Photo a gratter (demande de Margot, 28 dec.) : une pellicule lavande satinee couvre la photo ; on gratte au doigt, et passe un peu plus de la moitie, le reste s'efface. Le doigt pose sur la pellicule gratte et ne fait jamais defiler la page ; on defile a cote, ou dessus une fois la photo revelee. Sans script : photo visible. */
(function(){
  const Q=[[116,24],[574,79],[501,682],[28,625]], W=617, H=736, AN=.1206;   /* coins de la photo dans fp-photo.webp, et son inclinaison */
  function go(){
    const f=document.querySelector('.fpe'), ph=f&&f.querySelector('.fpe-p1'); if(!ph) return;
    const c=document.createElement('canvas'), x=c.getContext('2d'); if(!x) return; c.width=W; c.height=H; c.className='fpe-g'; c.tabIndex=0; c.setAttribute('role','button'); c.setAttribute('aria-label',matchMedia('(prefers-reduced-motion:reduce)').matches?Lg('Gratter pour découvrir la photo'):Lg('Prendre la photo à gratter'));
    c.style.clipPath='polygon('+Q.map(p=>(p[0]/W*100).toFixed(2)+'% '+(p[1]/H*100).toFixed(2)+'%').join(',')+')';
    let sd=11, touche=false, fini=false, etat=0, der=null; const R=()=>(sd=(sd*16807)%2147483647)/2147483647;
    const dessine=()=>{ if(touche) return; sd=11; x.setTransform(1,0,0,1,0,0); x.globalCompositeOperation='source-over'; x.globalAlpha=1;
      const g=x.createLinearGradient(40,40,560,700); [[0,'#CBB9CB'],[.18,'#E3D6E2'],[.34,'#BBA5BD'],[.5,'#F3EAF1'],[.66,'#C0ABC2'],[.83,'#E1D3E0'],[1,'#B39CB5']].forEach(k=>g.addColorStop(k[0],k[1])); x.fillStyle=g; x.fillRect(0,0,W,H);
      for(let i=0;i<5200;i++){ x.fillStyle=R()<.5?'rgba(255,252,255,'+(R()*.32).toFixed(2)+')':'rgba(104,78,108,'+(R()*.17).toFixed(2)+')'; const r=.7+R()*1.5; x.fillRect(R()*W,R()*H,r,r); }
      x.translate(304,352); x.rotate(AN); x.strokeStyle='rgba(104,80,108,.5)'; x.lineWidth=2; x.strokeRect(-204,-278,408,556); x.lineWidth=1; x.strokeRect(-195,-269,390,538);
      x.textAlign='center'; x.textBaseline='middle'; const t=(m,y,fo,al)=>{ x.font=fo; x.fillStyle='rgba(255,253,255,.8)'; x.fillText(m,1,y+2.5); x.fillStyle='rgba(72,50,76,'+al+')'; x.fillText(m,0,y); };
      t(Lg('Gratte ici'),-46,(LangueProvence==='en'?74:92)+"px 'Pinyon Script',cursive",.95); t(Lg('pour découvrir la photo'),34,"italic 600 34px 'Cormorant Garamond',serif",.9); x.setTransform(1,0,0,1,0,0); };
    dessine(); if(document.fonts&&document.fonts.load) Promise.all([document.fonts.load("92px 'Pinyon Script'",Lg('Gratte ici')),document.fonts.load("italic 600 34px 'Cormorant Garamond'",'photo')]).then(dessine,()=>{});
    ph.after(c);
    /* photo coupee par le bas de l'ecran (retour d'Arthur, 30 dec.) : on gratte tout de suite, la page ne bouge jamais sous le doigt (retour de Margot, 31 dec.) ; la photo remonte seule une fois decouverte, ou apres une pause. BARRE : la barre du navigateur peut recouvrir le bas de la page sans que la page le sache */
    /* seulement si les animations sont reduites : ailleurs, tout tient sur l'ecran et la photo vient en grand (plus bas) */
    const s=document.getElementById('screen'), BARRE=60, calme=matchMedia('(prefers-reduced-motion:reduce)').matches; let va=0, att=0;
    const apres=ms=>{ if(!calme) return; clearTimeout(att); att=setTimeout(()=>{ if(c.isConnected&&!der&&coupee()) monte(); },ms); };
    const coupee=()=>{ const q=c.getBoundingClientRect(), e=s.getBoundingClientRect(); return Math.max(q.bottom-(e.bottom-BARRE),e.top-q.top)>q.height*.1; };
    const monte=()=>{ if(va) return; const q=c.getBoundingClientRect(), e=s.getBoundingClientRect(), de=s.scrollTop, d=Math.min(q.bottom-e.top-e.height*.8,q.top-e.top-e.height*.1); if(calme){ s.scrollTop=de+d; return; } let t0=0; const f=T=>{ if(!t0) t0=T; const u=Math.min(1,(T-t0)/1000); s.scrollTop=de+d*u*u*(3-2*u); va=u<1?requestAnimationFrame(f):0; }; va=requestAnimationFrame(f); };
    const arret=()=>{ clearTimeout(att); cancelAnimationFrame(va); va=0; }; s.addEventListener('wheel',arret,{passive:true}); s.addEventListener('touchstart',arret,{passive:true});
    /* « Fais defiler », a cote du carton : arrive apres l'ouverture de l'enveloppe, part des qu'on defile */
    const fp=document.getElementById('s-fp'), po=document.getElementById('s-porte'), b=document.createElement('button'); b.type='button'; b.className='fpe-dn'; b.setAttribute('aria-label',Lg('Voir la suite du faire-part')); b.innerHTML=Lg('<span>Fais<br>défiler</span><svg viewBox="0 0 20 46" aria-hidden="true"><path d="M10 2V43M2.5 34.5L10 43L17.5 34.5"/></svg>'); fp.appendChild(b);
    let mn=0, ouv=false; const cache=()=>{ clearTimeout(mn); b.classList.remove('on'); };
    const vu=()=>{ const o=po.classList.contains('ouverte'); if(o===ouv) return; ouv=o; if(!calme){ f.classList.toggle('appel',o&&!etat); if(o) repos(); return; } if(!o){ cache(); return; } mn=setTimeout(()=>{ if(s.scrollTop>20) return; const e=s.getBoundingClientRect(), k=fp.querySelector('.cp-cadre'), h=k?k.querySelector('.cp-bouge').getBoundingClientRect().top-e.top-8:1e4; b.style.top=(Math.min(e.height-BARRE-6,h)-b.offsetHeight-(fp.getBoundingClientRect().top-e.top)).toFixed(0)+'px'; b.classList.add('on'); },700); };
    new MutationObserver(vu).observe(po,{attributes:true,attributeFilter:['class']}); vu(); s.addEventListener('scroll',()=>{ if(s.scrollTop>20) cache(); },{passive:true}); b.addEventListener('click',()=>{ if(c.isConnected) monte(); else s.scrollTo({top:s.scrollTop+s.clientHeight*.5,behavior:calme?'auto':'smooth'}); });
    /* --- La photo en grand (retours d'Arthur, 1er janv. 2027 : photo coupee, trop petite, seul ecran a defiler ; son idee : la gratter, puis la retourner).
       etat : 0 posee sur le faire-part, 1 en grand : on la gratte, puis on la pousse vers le haut et le domaine monte derriere (carte.js ; idee d'Arthur, 2 janv. 2027. Avant, elle se retournait : sauvegardes/domaine-au-dos-de-la-photo/). Une fois grattee, il ne reste qu'elle sur le papier (classe papier) : le meme que l'ecran suivant, donc aucune ligne entre les deux. */
    const se=f.querySelector('.fpe-s'), voile=document.createElement('div'); voile.className='fpe-v0'; ph.before(voile);
    const io=u=>u*u*(3-2*u), CX=301.5/W, CY=351.5/H, LP=482, HP=634; let mvt=0, tour=0;   /* centre, largeur et hauteur de la photo, cadre blanc compris */
    const po2=document.createElement('p'); po2.className='fpe-po'; po2.setAttribute('aria-hidden','true'); po2.innerHTML=Lg('<svg viewBox="0 0 20 34"><path d="M10 32V3M2.5 11.5L10 3L17.5 11.5"/></svg><span>Pousse la photo vers le haut</span>'); fp.appendChild(po2);
    /* la place de la photo en grand : centre, inclinaison, largeur, hauteur ; dessous, la place du mot */
    const cible=()=>{ const w=s.clientWidth, h=s.clientHeight, l=Math.min(w*.84,(h-154)*LP/HP,420), hp=l*HP/LP; return {x:w/2,y:Math.min(h*.5+10,h-88-hp/2),r:-3.2,l,h:hp}; };
    /* k : 0 posee, 1 en grand */
    const photo=k=>{ const B=ph.offsetWidth, x0=f.offsetLeft+ph.offsetLeft+B*CX, y0=f.offsetTop+ph.offsetTop+ph.offsetHeight*CY, t=cible(), e=Math.pow(t.l/(LP/W*B),k), an=AN*180/Math.PI;
      [ph,c,se].forEach(q=>{ q.style.transformOrigin=(x0-f.offsetLeft-q.offsetLeft).toFixed(2)+'px '+(y0-f.offsetTop-q.offsetTop).toFixed(2)+'px'; q.style.transform=k?'translate('+((t.x-x0)*k).toFixed(2)+'px,'+((t.y-y0)*k).toFixed(2)+'px) rotate('+(an+(t.r-an)*k).toFixed(3)+'deg) scale('+e.toFixed(4)+') rotate('+(-an).toFixed(3)+'deg)':''; }); if(k===1) po2.style.top=(t.y+t.h/2+16).toFixed(1)+'px'; };
    const anime=(T,pas,fin)=>{ cancelAnimationFrame(mvt); let t0=0; const g=n=>{ if(!t0) t0=n; const u=Math.min(1,(n-t0)/T); pas(u); mvt=u<1?requestAnimationFrame(g):0; if(u===1&&fin) fin(); }; mvt=requestAnimationFrame(g); };
    const marque=n=>{ etat=n; f.classList.toggle('grand',n>0); fp.classList.toggle('papier',n>0&&fini); f.classList.toggle('appel',!n&&ouv); c.setAttribute('aria-label',!n?(fini?Lg('Reprendre la photo'):Lg('Prendre la photo à gratter')):fini?Lg('Découvrir le domaine'):Lg('Gratter pour découvrir la photo')); };
    const repos=()=>{ cancelAnimationFrame(mvt); mvt=0; clearTimeout(tour); marque(0); photo(0); voile.style.opacity=''; fp.classList.remove('papier-t'); };
    const mot=o=>{ clearTimeout(tour); f.classList.remove('monte'); po2.classList.remove('on'); if(o) tour=setTimeout(()=>{ if(etat===1&&fini){ f.classList.add('monte'); po2.classList.add('on'); } },o); };   /* « Pousse la photo vers le haut », une fois qu'on a eu le temps de la regarder */
    function prend(){ if(etat||mvt) return; fp.classList.add('papier-t'); marque(1); anime(650,u=>{ const v=io(u); photo(v); voile.style.opacity=v.toFixed(3); },()=>{ if(fini) mot(500); }); }
    function pousse(){ if(etat===1&&!mvt&&fini&&window.PousseDomaine) PousseDomaine(); }
    function repose(){ if(!etat||mvt) return; mot(0); der=null; marque(0); anime(520,u=>{ const v=1-io(u); photo(v); voile.style.opacity=v.toFixed(3); },repos); }
    window.PhotoFairePart={cible, prend, etat:()=>etat, prete:()=>etat===1&&fini&&!mvt&&performance.now()-quand>500, grande(){ if(calme) return; cancelAnimationFrame(mvt); mvt=0; fp.classList.add('papier-t'); marque(1); photo(1); voile.style.opacity=1; if(fini) mot(1); }, recale(){ if(calme||mvt) return; if(etat) photo(1); else if(ouv) photo(0); }};
    if(!calme){ voile.addEventListener('click',()=>{ if(etat===1&&fini){ if(performance.now()-quand>1100) pousse(); } else if(etat===1) repose(); }); addEventListener('resize',()=>requestAnimationFrame(PhotoFairePart.recale));
      /* le bouton Retour repose d'abord la photo, puis ramene a la voiture */
      document.addEventListener('click',e=>{ if(!etat&&!mvt||!ouv||!(e.target.closest&&e.target.closest('#s-fp .fp-ret'))) return; e.stopImmediatePropagation(); e.preventDefault(); repose(); },true); }
    /* part grattee : petites cases de la photo */
    const PAS=26, cases=new Map(), dans=(a,b)=>Q.every((p,i)=>{ const q=Q[(i+1)%4]; return (q[0]-p[0])*(b-p[1])-(q[1]-p[1])*(a-p[0])>=0; });
    for(let a=PAS/2;a<W;a+=PAS) for(let b=PAS/2;b<H;b+=PAS) if(dans(a,b)) cases.set(a+'|'+b,[a,b]); const total=cases.size;
    /* un passage de doigt simple : rond, lisse, bord a peine fondu (demande de Margot : ni copeaux ni bords dechires) */
    const passe=(a,b,r)=>{ const q=x.createRadialGradient(a,b,r*.78,a,b,r); q.addColorStop(0,'rgba(0,0,0,1)'); q.addColorStop(1,'rgba(0,0,0,0)'); x.globalCompositeOperation='destination-out'; x.fillStyle=q; x.beginPath(); x.arc(a,b,r,0,7); x.fill(); };
    const trait=(p,q,r)=>{ const d=Math.hypot(q[0]-p[0],q[1]-p[1]), n=Math.max(1,Math.ceil(d/(r*.15))); for(let i=1;i<=n;i++) passe(p[0]+(q[0]-p[0])*i/n,p[1]+(q[1]-p[1])*i/n,r); };
    const compte=(p,q,r)=>{ const dx=q[0]-p[0], dy=q[1]-p[1], l=dx*dx+dy*dy||1; cases.forEach((v,k)=>{ const t=Math.max(0,Math.min(1,((v[0]-p[0])*dx+(v[1]-p[1])*dy)/l)); if(Math.hypot(v[0]-p[0]-dx*t,v[1]-p[1]-dy*t)<r) cases.delete(k); }); if(cases.size<total*.45) revele(); };
    function revele(){ if(fini) return; fini=true; quand=performance.now(); c.classList.add('fin'); der=null; if(calme){ c.style.pointerEvents='none'; c.tabIndex=-1; c.setAttribute('aria-hidden','true'); apres(450); setTimeout(()=>c.remove(),1100); } else { marque(1); mot(1500); } }
    let mene=false, der0=null, quand=0; const pt=e=>{ const r=c.getBoundingClientRect(), B=ph.offsetWidth, t=etat?cible():null, q=t?W/B*(LP/W*B)/t.l:W/B, a=t?t.r*Math.PI/180-AN:0; if(!t) return [(e.clientX-r.left)*q,(e.clientY-r.top)*q,q]; const g=s.getBoundingClientRect(), dx=e.clientX-g.left-t.x, dy=e.clientY-g.top-t.y; return [CX*W+(dx*Math.cos(a)+dy*Math.sin(a))*q,CY*H+(dy*Math.cos(a)-dx*Math.sin(a))*q,q]; }, ray=k=>Math.max(46,19*k);
    ['touchstart','touchmove'].forEach(n=>c.addEventListener(n,e=>{ if(!fini&&e.cancelable) e.preventDefault(); },{passive:false}));   /* sans cela, l'iPhone fait defiler la page pendant qu'on gratte */
    c.addEventListener('pointerdown',e=>{ if(e.button) return; if(!calme){ mene=false; if(mvt) return; if(!etat){ mene=true; prend(); try{ c.setPointerCapture(e.pointerId); }catch(_){} return; } if(fini){ der0=[e.clientX,e.clientY]; return; } } if(fini) return; arret(); der=pt(e); { const r=ray(der[2]); touche=true; trait(der,[der[0]+.1,der[1]],r); compte(der,der,r); } try{ c.setPointerCapture(e.pointerId); }catch(_){} });
    c.addEventListener('pointermove',e=>{ if(mene&&!mvt&&!der&&etat===1&&!fini) der=pt(e); /* le doigt n'a pas quitte la photo pendant qu'elle venait */ if(!der||fini) return; const l=e.getCoalescedEvents?e.getCoalescedEvents():[]; (l.length?l:[e]).forEach(v=>{ if(fini) return; const p=pt(v), r=ray(p[2]); touche=true; trait(der,p,r); compte(der,p,r); der=p; }); });
    ['pointerup','pointercancel','lostpointercapture'].forEach(n=>c.addEventListener(n,()=>{ if(der&&!fini) apres(900); der=null; mene=false; }));
    /* un vrai toucher la fait monter ; finir son geste de grattage, non */
    c.addEventListener('pointerup',e=>{ if(der0&&fini&&etat===1&&performance.now()-quand>1100&&Math.hypot(e.clientX-der0[0],e.clientY-der0[1])<10) pousse(); der0=null; });
    c.addEventListener('keydown',e=>{ if(e.key==='Enter'||e.key===' '){ e.preventDefault(); if(calme) revele(); else if(!etat) prend(); else if(!fini) revele(); else pousse(); } });
  }
  if(document.readyState==='loading') document.addEventListener('DOMContentLoaded',go); else go();
})();
