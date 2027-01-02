/* Tout premier ecran : la cle de la voiture (dessin et idee de Margot, 30 dec. ; cle.py). On la touche : elle entre a l'horizontale dans le contact (on la tournera plus tard, au moment de demarrer : version qui tourne dans sauvegardes/cle-qui-tourne/), la camera recule et la musique demarre (sons.js : le telephone n'autorise le son qu'apres un geste). Ensuite, porte.js : l'enveloppe. */
(function(){
  /* reperes dans le dessin (496 x 1492) : centre de la tete (BX,BY), trou de l'anneau (HX,HY) ; dans la voiture (898 x 837) : le contact. E : taille de la cle dans la voiture, Z : camera rapprochee, G : la cle est un peu plus grande tant qu'elle n'est pas enfoncee */
  const IW=496, IH=1492, BX=258, BY=600, HX=255, HY=765, CX=406.2, CY=387.1, E=.085, Z=1.9, G=1.5;
  const cl=x=>Math.max(0,Math.min(1,x)), ez=x=>x*x*(3-2*x), rad=Math.PI/180;
  /* q : bascule vers le contact (0 a plat, 1 par la tranche, donc horizontale), a : quart de tour vers la droite (90 = verticale), b : balancement du porte-cles. Tout est en transformations planes : Safari ne peint pas toujours la 3D */
  function membres(e,q,a,b){ const [k,p,o,t]=e.children, c=Math.cos(q*90*rad), s=Math.sin(q*90*rad), v=cl((q-.5)/.3), dy=BY+(HY-BY)*c-HY, dx=(BX-HX)*q;
    k.style.transform='scaleY('+Math.max(c,.001).toFixed(4)+')'; k.style.opacity=(1-cl((q-.72)/.2)).toFixed(3); t.style.transform='rotate('+a.toFixed(2)+'deg) scaleY('+Math.max(s,.05).toFixed(4)+')'; t.style.opacity=v.toFixed(3);
    const m='translate('+(dx/IW*100).toFixed(3)+'%,'+(dy/IH*100).toFixed(3)+'%) rotate('+b.toFixed(2)+'deg)'; p.style.transform=o.style.transform=m; p.style.opacity=v<1?1:0; o.style.opacity=v.toFixed(3); }
  /* la cle dans le contact, pas encore tournee ; aussi au dernier ecran (tableau.js) */
  window.CleContact=v=>{ const e=document.createElement('img'); e.className='ov-c'; e.alt=''; e.src='cl-contact.webp'; e.style.cssText='left:'+((CX-310*E)/8.98).toFixed(3)+'%;top:'+((CY-240*E)/8.37).toFixed(3)+'%;width:'+(620*E/8.98).toFixed(3)+'%'; v.querySelector('img').after(e); return e; };
  function go(){
    const p=document.getElementById('s-porte'), o=p&&p.querySelector('.cl'); if(!o) return; const v=p.querySelector('.ov-v'), b=p.querySelector('.po-btn'), ciel=p.querySelector('.po-ciel'), k=o.querySelector('.cl-k'), fond=o.querySelector('.cl-f'), T=[...o.querySelectorAll('.cl-t')];
    const calme=matchMedia('(prefers-reduced-motion:reduce)').matches, dans=window.CleContact(v); dans.style.visibility='hidden'; b.inert=true; [['cl-1','cl-cle.webp'],['cl-2','cl-porte.webp'],['cl-4','cl-anneau.webp'],['cl-3','cl-tranche.webp']].forEach(([c,u],i)=>{ const e=k.children[i]||k.appendChild(document.createElement('img')); e.alt=''; e.className=c; if(!e.getAttribute('src')) e.src=u; });
    /* le coeur du contact : la fente est couchee, comme la cle */
    const fente=document.createElement('img'); fente.className='ov-n'; fente.alt=''; fente.src='cl-fente.webp'; fente.style.cssText='left:'+((CX-12.2)/8.98).toFixed(3)+'%;top:'+((CY-12.1)/8.37).toFixed(3)+'%;width:'+(24/8.98).toFixed(3)+'%;transform:rotate(-90deg)'; dans.after(fente); let raf=0, t0=0, W0=null, fait=false;
    const camera=(z,x,y)=>{ const m=z===1?'':'translate('+x.toFixed(2)+'px,'+y.toFixed(2)+'px) scale('+z.toFixed(4)+')'; [b,ciel].forEach(e=>{ e.style.transformOrigin=(-e.offsetLeft)+'px '+(-e.offsetTop)+'px'; e.style.transform=m; }); };
    const fini=()=>{ if(fait) return; fait=true; cancelAnimationFrame(raf); [b,ciel].forEach(e=>e.style.transform=e.style.transformOrigin=e.style.willChange=''); dans.style.visibility=''; b.inert=false; fente.remove(); p.classList.remove('cle','demarre'); o.remove(); };
    /* au repos, la cle se balance doucement ; au tap, tout s'enchaine */
    const pas=n=>{ raf=requestAnimationFrame(pas); const w=k.offsetWidth/IW, s0=n/1000*1.7; if(!t0){ if(!calme){ k.style.transform='rotate('+(2.4*Math.sin(s0)).toFixed(2)+'deg)'; membres(k,0,0,4.5*Math.sin(s0-.8)); } return; }
      const t=n-t0, W=W0.W, f=v.offsetWidth/898, L=[W0.x+CX*f,W0.y+CY*f], u=ez(cl(t/950)), i=ez(cl((t-960)/420)), q=ez(cl((t-1560)/1250)), pl=ez(cl((t-330)/620));
      const z=Math.pow(Z*(1+.07*(1-ez(cl(t/1100)))),1-q), X=W*.5+(L[0]-W*.5)*q, Y=W0.H*.45+(L[1]-W0.H*.45)*q, bas=Math.max(0,W0.H-(Y+(W0.H-L[1])*z)); camera(z,X-L[0]*z,Y+bas-L[1]*z);
      fond.style.opacity=(1-ez(cl((t-120)/700))).toFixed(3); const te=(1-cl(t/260)).toFixed(3); T.forEach(e=>e.style.opacity=te);
      const c=BY, s=Math.pow(E*f*Z*G/w,u)*Math.pow(G,-i)*Math.pow(z/Z,q>0?1:0), x0=W0.k.x+BX*w, y0=W0.k.y+BY*w, x=x0+(X-x0)*u, y=y0+(Y+bas-y0)*u-Math.sin(u*Math.PI)*W0.H*.02, tt=(t-1300)/1000;
      k.style.transformOrigin='0 0'; k.style.transform='translate('+(x-W0.k.x-BX*w*s).toFixed(2)+'px,'+(y-W0.k.y-c*w*s).toFixed(2)+'px) scale('+s.toFixed(5)+') '; membres(k,pl,0,tt>0?15*Math.exp(-2.3*tt)*Math.sin(8.5*tt):4.5*Math.sin(s0-.8)*(1-u)-6*Math.sin(Math.PI*cl(t/950)));
      if(t>2960) fini(); };
    const part=()=>{ if(t0||fait) return; W0={W:p.clientWidth,H:o.clientHeight,x:v.offsetLeft,y:v.offsetTop,k:{x:k.offsetLeft,y:k.offsetTop}}; p.classList.add('demarre'); if(calme){ t0=1; o.style.transition='opacity .5s'; o.style.opacity=0; setTimeout(fini,520); return; } [b,ciel].forEach(e=>e.style.willChange='transform'); t0=performance.now(); };
    window.CleMariage={part,fini}; if(!calme) raf=requestAnimationFrame(pas); o.addEventListener('click',part); if(window.__cle) part();
  }
  if(document.readyState==='loading') document.addEventListener('DOMContentLoaded',go); else go();
})();
