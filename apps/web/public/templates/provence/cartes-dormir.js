/* « Ou dormir ? » : les quatre cartes de Margot, empilees sur le tableau de bord devant le pare-brise (dessins et demandes de Margot, 30 dec.). On les fait defiler en glissant ou avec les fleches ; la premiere bouge un peu toute seule tant qu'on n'a rien touche, pour montrer qu'elle glisse. « En savoir plus » retourne la carte, le texte est au dos. Decor : dessin de Margot du 31 dec., vu de plus pres (dormir-decor.py ; avant : sauvegardes/cartes-dormir-pare-brise/). Images des cartes : cartes-dormir.py. Ouverte par conducteur.js. */
(function(){
  const RES=Lg('<p>Nous y avons réservé des chambres, à quelques minutes du domaine.</p><p>Tu peux réserver directement à l’hôtel, ou nous demander une chambre que tu nous régleras ensuite.</p>');
  const C=[
    ['venturi',Lg('Hôtel Mount Ventùri'),RES],
    ['arc',Lg('Hôtel Vallée de l’Arc'),RES],
    ['logement',Lg('Un Airbnb'),Lg('<p>Tu peux aussi choisir un Airbnb ou un gîte. Préviens-nous, pour libérer une chambre à l’hôtel.</p><p>Reste près du domaine si tu souhaites profiter des éventuelles navettes.</p>')],
    ['domaine',Lg('Au domaine'),Lg('<p>Certaines personnes logeront directement au domaine.</p><p>Une fois toutes les réponses reçues, nous informerons les personnes concernées.</p>')]];
  const FL='<svg viewBox="0 0 64 20" aria-hidden="true"><path d="M2 10H61M52.5 2.5L61 10L52.5 17.5"/></svg>';
  window.CartesDormir=function(o){
    const mk=(t,c,p)=>{ const e=document.createElement(t); if(c) e.className=c; p.appendChild(e); return e; }, m=mk('div','cd',o); m.setAttribute('role','dialog'); m.setAttribute('aria-label',Lg('Où dormir ?'));
    const de=mk('img','cd-de',m); de.alt=''; de.dataset.u='cd-decor.webp'; const ti=mk('h2','cd-t',m); ti.textContent=Lg('Où dormir\u202f?'); const pile=mk('div','cd-pile',m);
    const L=C.map(([n,t,x])=>{ const e=mk('div','cd-c cd-'+n,pile); e.innerHTML='<div class="cd-i"><div class="cd-r"><img alt="'+t+'" data-u="cd-'+n+Lg('.webp" decoding="async"><button type="button" class="cd-b" aria-label="En savoir plus : ')+t+'"></button></div><div class="cd-v"><img alt="" data-u="cd-dos.webp" decoding="async"><div class="cd-x"><h3>'+t+'</h3>'+x+'</div></div></div>'; const u=((window.ContenuProvence||{}).dormir||{})[n]; if(u){ const d=e.querySelector('.cd-x'); ParagraphesProvence(d,u); d.insertAdjacentHTML('afterbegin','<h3>'+t+'</h3>'); d.classList.add('ecrit'); TientProvence(d,()=>d.clientHeight); } return e; });   /* le texte du couple, s'il a ecrit sur ce lieu dans Union (contenu.js) */
    const nav=mk('div','cd-n',m); nav.innerHTML=Lg('<button type="button" class="g" aria-label="Carte précédente">')+FL+Lg('</button><span>Faire défiler les cartes</span><button type="button" aria-label="Carte suivante">')+FL+'</button>'; const pts=mk('div','cd-pt',m); pts.setAttribute('aria-hidden','true'); pts.innerHTML='<i></i>'.repeat(C.length);
    /* le decor (941 x 1672) remplit l'ecran ; tout le reste se pose a la meme hauteur que dans le dessin. Ecran court : on rogne un peu le haut du pare-brise */
    const place=()=>{ const W=m.clientWidth, H=m.clientHeight; if(!W||!H) return; const e=Math.max(W/941,H/1672), y0=Math.max(0,Math.min(110,1440-H/e)); de.style.width=(941*e).toFixed(1)+'px'; de.style.left=((W-941*e)/2).toFixed(1)+'px'; de.style.top=(-y0*e).toFixed(1)+'px'; m.style.setProperty('--e',e.toFixed(5)+'px'); m.style.setProperty('--y0',y0.toFixed(1)); }; new ResizeObserver(place).observe(m);
    let R=C.map((_,i)=>i), occ=false, ch=false;   /* R : ordre de la pile, la premiere est devant */
    const dos=(e,v)=>{ e.classList.toggle('dos',v); e.querySelector('.cd-r').inert=v||R[0]!==L.indexOf(e); e.querySelector('.cd-v').inert=!v; };
    const pose=()=>{ pts.querySelectorAll('i').forEach((q,i)=>q.classList.toggle('on',i===R[0])); R.forEach((k,i)=>{ const e=L[k]; e.dataset.p=i; e.style.transform=''; e.style.zIndex=C.length-i; if(i) dos(e,false); else dos(e,e.classList.contains('dos')); }); };
    /* la carte de devant sort sur le cote, puis se range derriere ; en arriere, la derniere fait le chemin inverse */
    function suivante(s){ if(occ) return; occ=true; const e=L[R[0]]; e.classList.remove('dos'); e.style.transform='translate('+(s*108)+'%,-6%) rotate('+(s*9-3)+'deg)'; setTimeout(()=>{ R=[...R.slice(1),R[0]]; pose(); setTimeout(()=>{ occ=false; },430); },270); }
    function avant(){ if(occ) return; occ=true; const e=L[R[R.length-1]]; L[R[0]].classList.remove('dos'); e.style.transform='translate(-108%,-30%) rotate(-12.5deg)'; setTimeout(()=>{ R=[R[R.length-1],...R.slice(0,-1)]; pose(); setTimeout(()=>{ occ=false; },430); },270); }
    const B=nav.querySelectorAll('button'); B[0].addEventListener('click',avant); B[1].addEventListener('click',()=>suivante(-1));
    /* le doigt (ou la souris) emmene la carte de devant */
    let x0=0, y0=0, dx=0, t0=0, tient=false, bouge=false, id=null; const devant=()=>L[R[0]];
    pile.addEventListener('pointerdown',e=>{ if(occ||e.button) return; tient=true; bouge=false; id=e.pointerId; x0=e.clientX; y0=e.clientY; dx=0; t0=e.timeStamp; });
    /* vers la gauche, la carte de devant part ; vers la droite, la precedente revient par la gauche en suivant le doigt (retour d'Arthur, 31 dec. : les fleches et les points l'annoncaient, le doigt ne le faisait pas) */
    let sens=0; const der=()=>L[R[R.length-1]], LOIN=1.16, net=(c,f)=>{ c.classList.add('main'); f(); void c.offsetWidth; c.classList.remove('main'); };
    const cache=()=>{ const c=der(); net(c,()=>{ c.style.zIndex=1; c.style.transform=''; }); };
    pile.addEventListener('pointermove',e=>{ if(!tient||e.pointerId!==id) return; dx=e.clientX-x0; if(!bouge){ if(Math.abs(dx)<8) return; bouge=true; try{ pile.setPointerCapture(id); }catch(_){} }
      const s=dx>0?1:-1, dy=(e.clientY-y0)*.15; if(s!==sens){ if(sens===1) cache(); else if(sens===-1){ devant().classList.remove('main'); devant().style.transform=''; } sens=s; }
      const c=s>0?der():devant(), w=pile.offsetWidth; c.classList.add('main'); if(s>0){ const q=Math.min(1,dx/(w*.8)); c.style.zIndex=C.length+1; c.style.transform='translate('+(-LOIN*w*(1-q)).toFixed(1)+'px,'+dy.toFixed(1)+'px) rotate('+(-3-7*(1-q)).toFixed(2)+'deg)'; } else c.style.transform='translate('+dx.toFixed(1)+'px,'+dy.toFixed(1)+'px) rotate('+(dx*.03-3).toFixed(2)+'deg)'; });
    const lache=e=>{ if(!tient||e.pointerId!==id) return; tient=false; if(!bouge) return; const s=sens, c=s>0?der():devant(), v=Math.abs(dx)/Math.max(1,e.timeStamp-t0), ok=e.type==='pointerup'&&(Math.abs(dx)>pile.offsetWidth*.2||(v>.45&&Math.abs(dx)>24)); sens=0; c.classList.remove('main');
      if(s<0){ if(ok) suivante(-1); else c.style.transform=''; return; }
      occ=true; if(ok){ devant().classList.remove('dos'); R=[R[R.length-1],...R.slice(0,-1)]; pose(); setTimeout(()=>{ occ=false; },430); } else { c.style.transform='translate('+(-LOIN*100)+'%,0) rotate(-10deg)'; setTimeout(()=>{ cache(); occ=false; },430); } };
    ['pointerup','pointercancel'].forEach(n=>pile.addEventListener(n,lache));
    pile.addEventListener('click',e=>{ if(bouge){ bouge=false; return; } if(occ) return; const c=e.target.closest('.cd-c'); if(!c) return; const p=+c.dataset.p; if(p){ occ=true; const k=L.indexOf(c); L[R[0]].classList.remove('dos'); R=[k,...R.filter(q=>q!==k)]; pose(); setTimeout(()=>{ occ=false; },430); } else { const v=!c.classList.contains('dos'); dos(c,v); } });
    [m].forEach(n=>n.addEventListener('scroll',()=>{ n.scrollTop=n.scrollLeft=0; }));   /* un appui ne doit pas decaler l'ecran */
    const fini=()=>m.classList.remove('invite'); ['pointerdown','keydown'].forEach(n=>m.addEventListener(n,fini,true));
    ['touchstart','touchmove','mousedown','wheel'].forEach(n=>m.addEventListener(n,e=>e.stopPropagation(),{passive:true}));   /* la page ne bouge pas derriere */
    m.addEventListener('dragstart',e=>e.preventDefault()); addEventListener('keydown',e=>{ if(!m.classList.contains('la')) return; if(e.key==='ArrowRight') suivante(-1); else if(e.key==='ArrowLeft') avant(); });
    pose();
    return { charge(){ if(ch) return; ch=true; m.querySelectorAll('img').forEach(i=>{ i.src=Im(i.dataset.u); }); }, montre(v){ if(v){ R=C.map((_,i)=>i); L.forEach(e=>e.classList.remove('dos')); pose(); place(); } m.classList.toggle('la',v); m.classList.toggle('invite',v); } };
  };
})();
