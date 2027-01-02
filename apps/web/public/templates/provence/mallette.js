/* La mallette ouverte en plein ecran (deuxieme dessin de Margot, 30 dec.) : le dress code. Le couvercle se releve, les tissus se posent un par un sur le papier, puis ondulent doucement comme s'il y avait du vent, accroches a leur epingle (demandes de Margot, 30 dec.). Tout se joue a plat, sans 3D ni canvas : Safari ne les affichait pas. Images : mallette-2.py. Ouverte par conducteur.js. */
(function(){
  window.MalletteDress=function(o){
    const m=document.createElement('div'); m.className='mal'; m.setAttribute('role','dialog'); m.setAttribute('aria-label',Lg('Le dress code')); o.appendChild(m);
    m.innerHTML=Lg('<div class="mal-z"><img class="mal-f" data-m="ma2-fond.webp" alt=""><img class="mal-c" data-m="ma2-couvercle.webp" alt="Le dress code. Élégant, estival, aux couleurs de la Provence. Le blanc, on le laisse à Margot."><div class="mal-p" aria-hidden="true">')+'<i></i>'.repeat(8)+'</div></div>';
    const z=m.firstChild, T=(window.ContenuProvence||{}).tenue||{}, CO=T.couleurs; let ch=false;
    /* les couleurs du couple, de 0 a 10 (demande d'Arthur, 2 janv. 2027) ; la page ouverte seule garde les huit tissus de Margot. Jusqu'a 4, une rangee au milieu ; 5 a 8, les deux rangees du dessin ; 9 et 10, cinq par rangee, un peu plus petits */
    if(CO){ const p=z.querySelector('.mal-p'), n=CO.length, R=n<=4?[n]:[Math.ceil(n/2),Math.floor(n/2)], e=n>8?.8:n<4?1.2:1, w=17.897*e, h=7.453*e, pas=17.711*e; p.textContent=''; p.classList.add('teinte'); let k=0;
      R.forEach((q,y)=>{ for(let x=0;x<q;x++,k++){ const i=document.createElement('i'); i.style.cssText='left:'+(50.224+(x-(q-1)/2)*pas-w/2).toFixed(3)+'%;top:'+((R.length<2?34.9:y?38.745:31.01)-h/2).toFixed(3)+'%;width:'+w.toFixed(3)+'%;height:'+h.toFixed(3)+'%;--c:'+CO[k].c+';--k:'+k%4+';--l:'+(k>>2)%2+';--x:'+x+';--y:'+y; p.appendChild(i); } });
      const noms=CO.map(x=>x.n).filter(Boolean); if(noms.length){ p.removeAttribute('aria-hidden'); p.setAttribute('role','img'); p.setAttribute('aria-label',noms.join(', ')); } }
    /* les deux phrases du couvercle, quand le couple en a ecrit une autre dans Union : le meme couvercle sans ses phrases, et le texte par-dessus (contenu.js) */
    { const MOTS={code:Lg('Élégant, estival, aux couleurs de la Provence.'),note:Lg('Le blanc, on le laisse à Margot.')}, seul=!!CO&&!CO.length, x={code:T.code||MOTS.code,note:T.note||MOTS.note}; if(seul||LangueProvence!=='fr'||x.code!==MOTS.code||x.note!==MOTS.note){ const c=z.querySelector('.mal-c'), d=document.createElement('div'); c.dataset.m='ma2-couvercle-nu.webp'; c.alt=Lg('Le dress code'); d.className='mal-m'+(seul?' seul':''); ['code','note'].forEach(k=>{ const p=document.createElement('p'); p.className=k; p.textContent=x[k]; d.appendChild(p); TientProvence(p,()=>p.clientHeight); }); c.after(d); } }
    /* le dessin (894 x 1759, prolonge jusqu'a 1959) remplit la largeur ; sur un ecran court, on rogne en haut pour garder toute la mallette */
    const place=()=>{ const W=m.clientWidth, H=m.clientHeight; if(!W||!H) return; const e=Math.max(W/894,Math.min(H/1759,W/894*1.03)), y=Math.max(0,Math.min(205,1668-H/e)); z.style.width=(894*e).toFixed(1)+'px'; z.style.left=((W-894*e)/2).toFixed(1)+'px'; z.style.top=(-y*e).toFixed(1)+'px'; };
    new ResizeObserver(place).observe(m);
    [m].forEach(n=>n.addEventListener('scroll',()=>{ n.scrollTop=n.scrollLeft=0; }));   /* un appui ne doit pas decaler l'ecran */
    return { charge(){ if(ch) return; ch=true; m.querySelectorAll('img').forEach(i=>{ i.src=Im(i.dataset.m); }); m.classList.add('pret'); }, montre(x){ place(); m.classList.toggle('la',x); } };
  };
})();
