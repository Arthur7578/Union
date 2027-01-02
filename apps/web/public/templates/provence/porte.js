/* Ouverture : assis dans la voiture, l'enveloppe sur le siege (image de Margot, 29 dec.). On touche (ou on balaie), on plonge vers le siege et on fond sur le faire-part pose sur le cuir (image de Margot ; siege.py, faire-part.css), puis la page defile normalement. Images : ouverture-voiture.py. Anciens battants : sauvegardes/porte-battants/ */
(function(){
  function go(){
    const s=document.getElementById('screen'), p=document.getElementById('s-porte'); if(!s||!p) return; const b=p.querySelector('.po-btn'); let t=0;
    const calme=matchMedia('(prefers-reduced-motion:reduce)').matches, vo=b.querySelector('.ov-v');
    /* Le dessin de l'allee (910 x 1730, prolonge jusqu'a 2050) couvre l'ecran. k : taille d'un de ses pixels ; t : pixels de ciel laisses hors champ.
       La voiture (898 x 837, prise a y=915 dans l'image de Margot) est posee devant, a l'echelle 1,0109 et 156,5 plus bas : le paysage est exactement le meme et ne bouge jamais. --dv : de combien elle remonte pour que l'enveloppe soit entiere. */
    const pose=()=>{ const W=p.clientWidth, H=s.clientHeight; if(!W||!H) return;
      const u=W/798, k=Math.max(W/906,H/1730), t=Math.max(0,735-.3413*H/k), cy=(650-t)*k+400*u, q=p.style, D=devicePixelRatio||1; q.setProperty('--u',u.toFixed(4)+'px'); q.setProperty('--W',W+'px'); q.setProperty('--k',k.toFixed(4)+'px'); q.setProperty('--t',(-t*k).toFixed(2)+'px'); q.setProperty('--h',H+'px'); q.height=H+'px'; /* le faire-part, pose sur le siege, commence au meme endroit : la voiture est devant, puis elle s'efface */ { const f=document.getElementById('s-fp').style; f.setProperty('--ov',H+'px'); f.setProperty('--W',W+'px'); } q.setProperty('--cx',(Math.round(W/2*D)/D).toFixed(4)+'px'); q.setProperty('--cy',cy.toFixed(1)+'px');
      q.setProperty('--dv',Math.min(0,H-12-(1884-t)*k).toFixed(1)+'px'); if(window.PoseSiege) window.PoseSiege(p); };
    const fini=()=>{ if(window.OuvreEnveloppe&&window.OuvreEnveloppe.stop) window.OuvreEnveloppe.stop(); p.classList.remove('anime'); p.classList.remove('fermee'); p.classList.add('ouverte'); s.classList.remove('porte-bloque'); };
    let pret=calme; const img=vo.querySelector('img'); (img.decode?img.decode():Promise.resolve()).catch(()=>0).then(()=>{ pret=true; p.classList.add('prete'); if(attend||window.__touche) ouvre(); });
    let attend=0; const ouvre=vite=>{ if(p.classList.contains('revient')) return; if(p.classList.contains('cle')&&window.CleMariage){ if(vite!==true){ window.CleMariage.part(); return; } window.CleMariage.fini(); }   /* d'abord la cle : cle.js */
      if(p.classList.contains('ouvre')){ if(vite===true) fini(); return; }
      /* touche pendant le chargement : on retient le geste, on part des que la voiture est la (2,5 s au plus) */
      if(vite!==true&&!pret){ if(!attend) attend=setTimeout(()=>{ pret=true; ouvre(); },2500); return; } clearTimeout(attend); p.classList.add('ouvre'); if(vite===true) p.classList.add('direct'); clearTimeout(t); if(vite===true) fini(); else if(!calme&&window.OuvreEnveloppe&&window.OuvreEnveloppe(p,fini)) ; else t=setTimeout(fini,calme?500:1500); };
    /* petite fleche en haut du faire-part : on revient dans la voiture par le mouvement inverse (demande de Margot, 29 dec.) */
    const fp=document.getElementById('s-fp'), re=document.createElement('button'); re.type='button'; re.className='fp-ret'; re.setAttribute('aria-label',Lg('Retour à la voiture')); re.innerHTML=Lg('<svg viewBox="0 0 34 34" aria-hidden="true"><path d="M27 17H7.5M14.5 9.5L7 17l7.5 7.5"/></svg><span>Retour</span>');
    re.addEventListener('click',()=>{ if(!p.classList.contains('ouverte')) return; clearTimeout(t); s.scrollTop=0; s.classList.add('porte-bloque'); p.classList.remove('ouverte','ouvre','direct'); p.classList.add('revient','fermee'); setTimeout(()=>{ p.classList.remove('revient'); b.focus({preventScroll:true}); },calme?300:1150); }); if(fp) fp.appendChild(re);
    pose(); addEventListener('resize',pose); if(window.ResizeObserver) new ResizeObserver(pose).observe(p);
    if(s.scrollTop>40) ouvre(true); else s.classList.add('porte-bloque');
    b.addEventListener('click',e=>{ if(!e.detail) ouvre(); });   /* clavier et lecteurs d'ecran */ if(window.__touche) ouvre();
    /* seule l'enveloppe ouvre (demande de Margot, 30 dec.) ; un doigt pose ailleurs la fait se balancer */
    const en=p.querySelector('.ov-e'); en.addEventListener('animationend',()=>en.classList.remove('appel'));
    document.addEventListener('click',e=>{ if(!e.detail||p.classList.contains('cle')||(e.target.closest&&e.target.closest('.cl'))||!p.classList.contains('fermee')||p.classList.contains('ouvre')||!(e.target.closest&&e.target.closest('#s-porte'))) return; const r=en.getBoundingClientRect(); if(e.clientX>r.left-14&&e.clientX<r.right+14&&e.clientY>r.top-14&&e.clientY<r.bottom+14) ouvre(); else { en.classList.remove('appel'); void en.offsetWidth; en.classList.add('appel'); } },true); p.addEventListener('wheel',e=>{ if(Math.abs(e.deltaY)>4) ouvre(); },{passive:true});
    let y=null; p.addEventListener('touchstart',e=>{ y=e.touches[0].clientY; },{passive:true}); p.addEventListener('touchmove',e=>{ if(y!==null&&Math.abs(e.touches[0].clientY-y)>14){ y=null; ouvre(); } },{passive:true});
    s.addEventListener('scroll',()=>{ if(s.scrollTop>40) ouvre(true); },{passive:true});
  }
  if(document.readyState==='loading') document.addEventListener('DOMContentLoaded',go); else go();
})();

/* L'enveloppe s'ouvre (retour d'Arthur, 30 dec. : « il manque une transition de revelation »). On se penche vers elle : toute l'image zoome vers le siege et elle reste posee dessus, jusqu'au milieu de l'ecran (retour d'Arthur, 1er janv. 2027 ; avant, elle s'envolait : sauvegardes/enveloppe-qui-decolle/) ; puis le cachet se decolle, le rabat se leve sur ses rayures, le faire-part en sort, puis tout prend sa place habituelle ; les fleurs et la photo arrivent en dernier.
   Deux touchers (demande de Margot, 31 dec.) : le premier amene l'enveloppe fermee au milieu, ou elle attend sans limite (ARRET), cachet qui fremit et phrase dessous ; le second, sur l'enveloppe, l'ouvre. Un toucher de plus passe l'animation. Avant : sauvegardes/ouverture-un-toucher/
   Transformations planes seulement (Safari ne peint pas toujours la 3D). Calques : enveloppe-ouverture.py, dans le repere de fp-enveloppe.webp (1041 x 1219), donc la derniere image est exactement le faire-part de la page. Images pas encore chargees : ancien fondu. Avant : sauvegardes/ouverture-sans-animation/ */
(function(){
  const DUREE=4200, VITE=.78, ZOOM=.42, ARRET=930,   /* ZOOM : on se penche vers l'enveloppe en 2,2 s (demande de Margot, 1er janv. ; avant 1,2 s) */
      /* reperes en millisecondes, joues plus lentement (demande de Margot : a 1.12, trop rapide) : 5,4 s en tout */
     cl=v=>Math.max(0,Math.min(1,v)), ph=(t,a,b)=>cl((t-a)/(b-a)), io=x=>x<.5?4*x*x*x:1-Math.pow(-2*x+2,3)/2, out=x=>1-Math.pow(1-x,3), sin=x=>.5-.5*Math.cos(Math.PI*x), mix=(a,b,k)=>a+(b-a)*k, RAD=Math.PI/180;
  const COINS=[[25,586],[903,433],[1003,1016],[128,1170]], CX=514, CY=801, PLI=-9.9;   /* coins de l'enveloppe, son centre, inclinaison du pli */
  const AUTO=[[45,166],[1072,40],[1318,686],[190,842]];   /* les memes coins dans ov-enveloppe (1360 x 904) */
  function go(){
    const fp=document.getElementById('s-fp'), f=fp&&fp.querySelector('.fpe'); if(!f) return; const q=c=>f.querySelector(c), E=q('.fpe-e'), C=q('.fpe-c'), F=q('.fpe-f'), P=q('.fpe-p1'), S=q('.fpe-s'), cuir=fp.querySelector('.fps');
    const mk=(h,avant)=>{ const g=document.createElement('div'); g.className='oe-g'; g.setAttribute('aria-hidden','true'); g.innerHTML=h; avant.before(g); return g; };
    const A=mk('<img src="oe-dos.webp" alt=""><img class="oe-r" src="oe-rabat.webp" alt="">',C), B=mk('<img src="oe-poche.webp" alt=""><div class="oe-f"><img src="oe-ferme.webp" alt=""><img class="oe-c" src="oe-cachet.webp" alt=""></div>',F), R=A.querySelector('.oe-r'), poche=B.firstChild, rf=B.querySelector('.oe-f'), ca=B.querySelector('.oe-c');
    const mot=document.createElement('p'); mot.className='oe-i'; mot.setAttribute('role','status'); fp.appendChild(mot); let phase=0, zone=null, lib=0, fremi=0, rec=0;   /* phase : 0 l'enveloppe arrive, 1 elle attend, 2 elle s'ouvre, 3 on recule vers la voiture (bouton Retour, demande de Margot, 1er janv.) */
    let pret=false, raf=0, vifs=[]; Promise.all([...A.querySelectorAll('img'),...B.querySelectorAll('img'),E,C.querySelector('img'),F,P,S].map(i=>i.decode())).then(()=>{ pret=true; },()=>{});
    const mat=a=>'matrix('+a.map(v=>v.toFixed(5)).join(',')+')', pose=(e,o)=>{ for(const k in o) e.style[k]=o[k]; };
    const stop=()=>{ cancelAnimationFrame(raf); raf=0; vifs.forEach(e=>{ ['transform','transformOrigin','opacity','visibility'].forEach(k=>{ e.style[k]=''; }); }); C.style.clipPath=''; vifs=[]; phase=0; mot.classList.remove('on'); mot.textContent=''; fp.classList.remove('oe-va','oe-att'); };
    /* reperes communs : Mr, l'enveloppe au repos sur le siege ; M1, sa place au milieu. Ce qui mene de l'un a l'autre cale aussi le cuir de la voiture sur celui du gros plan */
    const milieu=(p,i,j)=>[(p[i][0]+p[j][0])/2,(p[i][1]+p[j][1])/2], axes=p=>{ const g=milieu(p,0,3), d=milieu(p,1,2), h=milieu(p,0,1), b=milieu(p,2,3); return [d[0]-g[0],d[1]-g[1],b[0]-h[0],b[1]-h[1],(g[0]+d[0])/2,(g[1]+d[1])/2]; };
    const reperes=p=>{ const en=p.querySelector('.ov-e'), v=p.querySelector('.ov-v'), W=p.clientWidth, H=p.clientHeight, u=f.clientWidth/1320, hf=f.getBoundingClientRect(), gx=hf.left+f.clientWidth*.00682, gy=hf.top+f.clientHeight*.00908, ec=p.getBoundingClientRect(), px=(e,k)=>parseFloat(getComputedStyle(e)[k])||0, vx=ec.left+px(v,'left'), vy=ec.top+px(v,'top'), ew=px(en,'width'), eh=px(en,'height'), ex=vx+px(en,'left'), ey=vy+px(en,'top'), ox=ew*.5, oy=eh*.6;
      /* la transformation plane la plus proche : grand axe et petit axe du quadrilatere */
      const place=m=>{ const D=AUTO.map(([x,y])=>{ const a=x/1360*ew-ox, b=y/904*eh-oy; return [ex+ox+m.a*a+m.c*b+m.e-gx,ey+oy+m.b*a+m.d*b+m.f-gy]; }), s0=axes(COINS.map(c=>[c[0]*u,c[1]*u])), d0=axes(D), det=s0[0]*s0[3]-s0[2]*s0[1], M=[(d0[0]*s0[3]-d0[2]*s0[1])/det,(d0[1]*s0[3]-d0[3]*s0[1])/det,(d0[2]*s0[0]-d0[0]*s0[2])/det,(d0[3]*s0[0]-d0[1]*s0[2])/det]; M[4]=d0[4]-M[0]*s0[4]-M[2]*s0[5]; M[5]=d0[5]-M[1]*s0[4]-M[3]*s0[5]; return M; };
      const sim=(x,y,r,k)=>{ const a=Math.cos(r*RAD)*k, b=Math.sin(r*RAD)*k; return [a,b,-b,a,x-gx-(a*CX-b*CY)*u,y-gy-(b*CX+a*CY)*u]; }, x0=ec.left+W/2, y0=ec.top, K=Math.min(1.25*.92*W/(1320*u),H*.42/(592*u));
      const ic=[CX*u,CY*u], ou=M=>[gx+M[0]*ic[0]+M[2]*ic[1]+M[4],gy+M[1]*ic[0]+M[3]*ic[1]+M[5]];
      /* ce qui amene l'enveloppe de D a M, applique a une boite dont le coin est r ; n : ce coin, dans le repere d'arrivee */
      const camera=(M,D,r,n)=>{ const d=D[0]*D[3]-D[1]*D[2], a=(M[0]*D[3]-M[2]*D[1])/d, b=(M[1]*D[3]-M[3]*D[1])/d, c=(M[2]*D[0]-M[0]*D[2])/d, e=(M[3]*D[0]-M[1]*D[2])/d, q=ou(M), o=ou(D), x=o[0]-r.left, y=o[1]-r.top; n=n||r; return [a,b,c,e,q[0]-n.left-a*x-c*y,q[1]-n.top-b*x-e*y]; };
      return {W,H,u,hf,gx,gy,ec,x0,y0,K,sim,camera,place,en,v,vx,vy,Mr:place(new DOMMatrix()),M1:sim(x0,y0+H*.47,7,K)}; };
    window.PoseSiege=p=>{ if(raf||!p.clientWidth||!f.clientWidth) return; const R=reperes(p), rc=cuir.getBoundingClientRect(), z=R.W/900, c=R.v.querySelector('.ov-cuir'); if(c) c.style.transform=mat(R.camera(R.Mr,R.M1,{left:rc.left-500*z,top:rc.top-200*z},{left:R.vx,top:R.vy})); };
    { const p=document.getElementById('s-porte'); if(p) PoseSiege(p); addEventListener('load',()=>{ if(p) PoseSiege(p); }); }
    function joue(p,fini){
      const en=p.querySelector('.ov-e'), v=p.querySelector('.ov-v'); if(!pret||!en||raf) return false;
      const suite=fp.querySelector('.cp-cadre');   /* la carte postale du domaine, dessous */
      const {W,H,u,hf,gx,gy,ec,x0,y0,K,sim,camera,place,Mr,M1}=reperes(p), M0=place(new DOMMatrix(getComputedStyle(en).transform)) /* l'enveloppe, dans son balancement du moment */, mel=(a,b,k)=>a.map((v,i)=>mix(v,b[i],k)), M2=sim(x0,y0+H*.75,7,K), M3=[1,0,0,1,0,0];
      /* le faire-part : range dans l'enveloppe, puis sorti jusqu'au-dessus du pli */
      const cw=C.offsetWidth, ch=C.offsetHeight, cx=hf.left+C.offsetLeft+cw/2, cy=hf.top+C.offsetTop+ch/2, inc=7+PLI, pli=y0+H*.75-(CY-509.5)*u*K, kc=Math.min(.8,.8*893*u*K/cw,(pli-y0-H*.05)/ch), hb=[Math.sin(inc*RAD),-Math.cos(inc*RAD)];
      const sorti=ch*kc/2+10*u, range=-(ch*kc/2)+-40*u;   /* distance du centre de la carte au pli, le long de l'enveloppe */
      const porte=getComputedStyle(C).rotate, r0=parseFloat(porte)||0;
      const carte=(X,Y,r,k)=>{ const a=-r0*RAD, dx=X-cx, dy=Y-cy; return 'translate('+(dx*Math.cos(a)-dy*Math.sin(a)).toFixed(2)+'px,'+(dx*Math.sin(a)+dy*Math.cos(a)).toFixed(2)+'px) rotate('+r.toFixed(3)+'deg) scale('+k.toFixed(4)+')'; };
      vifs=[p,A,B,R,rf,ca,poche,E,C,F,P,S,cuir,en,v.querySelector('.ov-q'),suite].filter(Boolean); const g=q('.fpe-g'); if(g) vifs.push(g); const photo=[P,g,S].filter(Boolean);
      const pr=[P.offsetLeft+P.offsetWidth/2,P.offsetTop+P.offsetHeight/2]; photo.forEach(e=>{ e.style.transformOrigin=(pr[0]-e.offsetLeft)+'px '+(pr[1]-e.offsetTop)+'px'; });
      /* la camera : le mouvement de l'enveloppe, applique a la voiture, puis au siege en gros plan. En plus, on baisse les yeux : la voiture monte (haut) et decouvre le dossier, qui lui reste sous l'enveloppe */
      const rc=cuir.getBoundingClientRect(), sol=v.querySelector('.ov-q'), Mf=camera(M1,Mr,ec), bord=[v.offsetLeft+v.offsetWidth*.72,v.offsetTop+v.offsetHeight*.7], haut=Math.max(0,(Mf[1]*bord[0]+Mf[3]*bord[1]+Mf[5]-H*.012)/Mf[3]);
      p.style.transformOrigin=cuir.style.transformOrigin='0 0'; pose(E,{visibility:'hidden'}); fp.classList.add('oe-va'); p.classList.add('anime'); let t0=0; phase=0; lib=0;
      { const q=COINS.map(([a,b])=>[gx+(M1[0]*a+M1[2]*b)*u+M1[4],gy+(M1[1]*a+M1[3]*b)*u+M1[5]]), X=q.map(c=>c[0]), Y=q.map(c=>c[1]); zone=[Math.min(...X)-10,Math.min(...Y)-10,Math.max(...X)+10,Math.max(...Y)+H*.1]; /* discrete, en bas de l'ecran, au-dessus de la barre du navigateur (retour d'Arthur, 1er janv. 2027) */ mot.style.top=(y0+H-Math.max(58,H*.1)-fp.getBoundingClientRect().top).toFixed(0)+'px'; }
      const pas=T=>{ if(!t0) t0=T; let t=(T-t0)*(phase?VITE:ZOOM); if(phase<2&&t>=ARRET){ if(!phase){ phase=1; fremi=T+250; mot.textContent=Lg('Touche le cachet pour l’ouvrir'); mot.classList.add('on'); fp.classList.add('oe-att'); } t=ARRET; t0=T-ARRET/VITE; }
        if(phase===3){ if(!rec) rec=T; t=ARRET-(T-rec)*ZOOM*1.3; if(t<=0){ stop(); p.classList.remove('ouvre','anime'); p.querySelector('.po-btn').focus({preventScroll:true}); return; } } if(phase===2&&!lib) lib=T;
        const fr=fremi&&phase?Math.max(0,T-fremi)%2600/900:1, fa=fr<1?Math.sin(fr*Math.PI)*(lib?1-ph(T-lib,0,160):1):0; if(t>=DUREE){ fini(); return; }
        const vol=sin(ph(t,20,900)), desc=sin(ph(t,1300,2150)), fin=io(ph(t,2820,3560)); const Mv=mel(M0,M1,vol); if(t<=ARRET){ const yx=-haut*sin(ph(t,430,900)); p.style.transform=mat(camera(mel(Mr,M1,vol),Mr,ec))+' translate(0,'+yx.toFixed(2)+'px)'; sol.style.transform='translate(0,'+(-yx).toFixed(2)+'px)'; cuir.style.transform=vol<1?mat(camera(mel(Mr,M1,vol),M1,rc)):''; } let M=mel(Mv,M2,desc); M=mel(M,M3,fin); const mm=mat(M);
        const vu=ph(t,0,160); pose(A,{transform:mm,opacity:vu<1?0:1}); pose(B,{transform:mm,opacity:vu}); en.style.opacity=1-ph(t,140,240); cuir.style.opacity=sin(ph(t,800,928)); if(suite) suite.style.opacity=ph(t,3400,3900);
        /* le cachet se decolle, un temps, puis le rabat */
        const dec=ph(t,980,1180), leve=sin(ph(t,1380,2020)), ang=leve*180; ca.style.transform='rotate('+(6*fa*Math.sin(fr*Math.PI*5)-9*Math.sin(dec*Math.PI*.5)+5*Math.sin(ph(t,1140,1330)*Math.PI)).toFixed(2)+'deg) scale('+(1+.07*fa+.13*out(dec)).toFixed(4)+')';
        const co=Math.cos(ang*RAD), el=1+.05*Math.sin(ang*RAD), pivot=y=>'rotate('+PLI+'deg) scale('+el.toFixed(4)+','+Math.max(.001,y).toFixed(4)+') rotate('+(-PLI)+'deg)'; pose(rf,{transform:pivot(co),visibility:co>0?'':'hidden'}); pose(R,{transform:pivot(-co),visibility:co<0?'':'hidden'});
        /* la carte */
        const mo=io(ph(t,1900,2860)), dist=mix(range,sorti,mo), y1=M[1]*464*u+M[3]*509.5*u+M[5]+gy;   /* le pli, sur l'ecran */
        const dehors=t>=2820, bx=dehors?0:Math.max(0,(-dist+ch*kc/2-430*u*K)/(ch*kc)); const X1=x0+hb[0]*dist, Y1=(dehors?pli:y1)+hb[1]*dist;
        pose(C,{visibility:t<1700?'hidden':'',transform:carte(mix(X1,cx,fin),mix(Y1,cy,fin),mix(inc-r0,0,fin),mix(kc,1,fin)),clipPath:bx>0?'inset(0 0 '+(bx*100).toFixed(2)+'% 0)':''}); poche.style.visibility=dehors?'hidden':'';
        /* les fleurs, puis la photo et son cachet, d'un seul mouvement */
        const fl=out(ph(t,3300,3850)); pose(F,{opacity:ph(t,3300,3560),transform:'translate('+(-7*(1-fl)).toFixed(2)+'%,'+(-3*(1-fl)).toFixed(2)+'%) rotate('+(-7*(1-fl)).toFixed(2)+'deg)'});
        const po=out(ph(t,3500,4180)), tp='translate('+(W*.66*(1-po)).toFixed(2)+'px,'+(W*.3*(1-po)).toFixed(2)+'px) rotate('+(13*(1-po)).toFixed(2)+'deg)'; photo.forEach(e=>pose(e,{visibility:t<3500?'hidden':'',transform:tp}));   /* jamais en transparence : on devinerait la photo sous la pellicule */
        raf=requestAnimationFrame(pas); };
      raf=requestAnimationFrame(pas); passe=fini; debut=performance.now(); return true;
    }
    let passe=null, debut=0; joue.stop=()=>{ if(vifs.length) stop(); }; window.OuvreEnveloppe=joue;
    const libere=()=>{ fp.classList.remove('oe-att'); phase=2; debut=performance.now(); mot.classList.remove('on'); };
    document.addEventListener('pointerdown',e=>{ if(!raf||phase===3||(e.target.closest&&e.target.closest('.son-btn,.fp-ret'))) return; if(phase===2){ if(performance.now()-debut>500) passe(); return; } if(!phase) return;   /* pendant l'arrivee, un double toucher ne compte pas */
      if(e.clientX>zone[0]&&e.clientX<zone[2]&&e.clientY>zone[1]&&e.clientY<zone[3]) libere(); else fremi=performance.now(); },true);   /* a cote : le cachet fremit, pour montrer ou toucher */
    document.addEventListener('click',e=>{ if(!raf||phase!==1) return; if(e.target.closest&&e.target.closest('.fp-ret')){ phase=3; rec=0; mot.classList.remove('on'); fp.classList.remove('oe-att'); } else if(!e.detail&&!(e.target.closest&&e.target.closest('.son-btn'))) libere(); },true);   /* clavier et lecteurs d'ecran */
    let larg=innerWidth; addEventListener('resize',()=>{ if(innerWidth===larg) return; larg=innerWidth; if(raf) passe(); });   /* telephone tourne : les reperes ne valent plus */
  }
  if(document.readyState==='loading') document.addEventListener('DOMContentLoaded',go); else go();
})();
