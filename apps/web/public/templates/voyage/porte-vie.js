/* Scene d'ouverture : les oiseaux volent des le premier ecran, dans la voiture, et continuent apres le tap (canvas ; demande de Margot, 29 dec.). Rien d'autre ne bouge (demande de Margot). */
(function(){
  /* petite hirondelle en silhouette : ailes en faucille, queue fourchue. e : longueur en pixels, a : inclinaison, f : phase du battement, v : vigueur (0 plane, 1 bat) */
  function oiseau(c,x,y,e,sens,a,f,v,al){
    c.save(); c.translate(x,y); c.scale(sens*e/40,e/40); c.rotate(a); c.globalAlpha=al; c.fillStyle='#6F6878';
    const h=.30*(1-v)+v*(.12+.88*Math.sin(f)), b=.16*(1-v)+v*(.05+.95*Math.sin(f-.8));
    const aile=(d,m)=>{ const wx=6-d, wy=-9.5*h+d*3.2, tx=-11-d*2, ty=wy-11*b+d*3; c.beginPath(); c.moveTo(6,-.6); c.quadraticCurveTo(8.5-d,wy*.7,wx,wy); c.quadraticCurveTo(1,wy+(ty-wy)*.62,tx,ty); c.quadraticCurveTo(-3,wy+(ty-wy)*.30+1.6,-3.5,.6); c.closePath(); c.globalAlpha=al*m; c.fill(); };
    aile(-1,.72); c.globalAlpha=al; c.beginPath(); c.moveTo(14.5,-.7); c.quadraticCurveTo(12.5,-2.9,9.5,-2.5); c.quadraticCurveTo(1,-2.1,-6,-.6); c.quadraticCurveTo(-13,-1.0,-20,-2.9); c.quadraticCurveTo(-14,-.1,-11,.4); c.quadraticCurveTo(-14,1.2,-19,2.6); c.quadraticCurveTo(-11,2.2,-5,1.5); c.quadraticCurveTo(5,2.9,11,1.2); c.quadraticCurveTo(13,.3,14.5,-.7); c.fill(); aile(1,1); c.restore(); }
  window.OiseauMariage=oiseau;
  /* place dans le groupe : dx, dy, taille, phase */
  const LOIN=[[0,0,10,.4],[-17,6,9,2.2],[-31,-4,9,4.1]];
  /* p : la voiture (premier ecran, ou dernier avec actif : tableau.js) */
  function go(p,actif){
    const s=document.getElementById('screen'); if(!s||!p||matchMedia('(prefers-reduced-motion:reduce)').matches) return;
    const air=document.createElement('canvas'); air.className='po-air'; air.setAttribute('aria-hidden','true'); p.insertBefore(air,p.querySelector('.po-btn,.ov-i')); const c=air.getContext('2d'); let M=null, t0=0, n=0, tap=null;
    const mesure=()=>{ const v=k=>parseFloat(p.style.getPropertyValue(k)), W=p.clientWidth, H=p.clientHeight, D=Math.min(3,devicePixelRatio||1); if(!W||!H||!v('--u')) return; const u=v('--u'), cy=v('--cy'), h=Math.ceil(Math.max(120,cy-u*60)); M={W,D,u,cy,h}; const a=Math.round(W*D), b=Math.round(h*D); if(air.width!==a||air.height!==b){ air.width=a; air.height=b; air.style.height=h+'px'; } };
    /* un groupe traverse le ciel : q de 0 a 1, courbe douce, chacun bat des ailes par series puis plane */
    const vol=(G,T,q,sens,y0,amp,ech,al)=>{ const L=M.W+130*ech; G.forEach(([dx,dy,e,z])=>{ const X=-40+L*q+dx*ech, Y=u=>y0+amp*Math.sin(u*3.4+.5)-amp*.5*u, y=Y(q)+dy*ech+2.2*Math.sin(T*1.1+z), pente=Math.atan2(Y(q+.01)-Y(q),L*.01); if(X<-50||X>M.W+50) return;
      const cyc=(T*.36+z*.31)%1, r=x=>x*x*(3-2*x), v=cyc<.62?1:cyc<.72?1-r((cyc-.62)/.1):cyc<.90?0:r((cyc-.90)/.1), f=T*(8.2+.5*Math.sin(z))+z; oiseau(c,sens>0?X:M.W-X,y-v*.8*Math.sin(f-.6),e*ech,sens,pente*.8-.06*v,f,v,al); }); };
    const boucle=T=>{ requestAnimationFrame(boucle); if(document.hidden||(actif?!actif():p.classList.contains('ouverte')||s.scrollTop>=p.clientHeight*1.02)) return; if(!M||n++%30===0) mesure(); if(!M) return; T/=1000; if(!t0) t0=T; const t=T-t0-.15; if(t<0) return;
      const ciel=M.cy-M.u*400, haut=M.W*.17, y=z=>haut+(ciel-haut)*z, ech=Math.min(1.25,M.W/393), V=[[0,2.6]];   /* vols : heure de depart, avance ; le premier est deja en plein ciel */
      if(tap===null&&p.classList.contains('ouvre')) tap=t;
      /* au tap, si le groupe s'en va deja, un autre entre tout de suite : l'allee n'est jamais vide */
      const fin=tap===null?1/0:tap; if(tap!==null&&((tap+2.6)%18.5)/17>.3) V.push([tap,2.2]);
      c.setTransform(M.D,0,0,M.D,0,0); c.clearRect(0,0,M.W,M.h);
      V.forEach(([d,a],k)=>{ const tl=t-d+a, j=Math.floor(tl/18.5), ql=(tl-j*18.5)/17; if(ql>=1||(k===0&&V.length>1&&j>Math.floor((fin+a)/18.5))) return; vol(LOIN,t,ql,(j+k)%2?1:-1,y(k?.74:.80),10,ech,.72*Math.min(1,(t-d)/.5)); });
    };
    requestAnimationFrame(boucle);
  }
  window.OiseauxMariage=go; const un=()=>go(document.getElementById('s-porte')); if(document.readyState==='complete') un(); else addEventListener('load',un);
})();
