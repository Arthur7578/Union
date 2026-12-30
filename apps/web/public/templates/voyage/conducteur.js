/* Cote conducteur (dessin et demande de Margot, 30 dec.) : apres le brunch, la lumiere monte, tout devient flou, et l'invite se retrouve au volant. Il touche la carte (comment venir), les photos (ou dormir) ou la mallette (dress code) : on zoome sur l'objet et l'image se fond dans la lumiere. Le meme compteur et la meme cle qu'au debut. Images : conducteur.py. Zones et defilement : passage.js.
   ConducteurMariage(scene, entre(zone), retour()) */
(function(){
  const GRAND=Date.UTC(2027,5,12,15), cl=v=>Math.max(0,Math.min(1,v)), ez=x=>x*x*(3-2*x), Y0=600, HV=1223, LV=863;
  /* place des objets dans le dessin (863 x 1823) : x, y, largeur, hauteur */
  const OB=[['nuit','photos',[450,834,258,108],'Les photos : où dormir'],['tenue','mallette',[377,1148,326,205],'La mallette : le dress code'],['route','carte',[459,1395,389,366],'La carte : comment venir']];
  const BG=['questions','boite',[560,945,288,155],'La boîte à gants : les questions qu’on nous pose'];   /* se debloque quand la carte, les photos et la mallette ont ete vues (demande de Margot, 30 dec.) */
  window.ConducteurMariage=function(scene,entre,retour){
    const mk=(t,c,p)=>{ const e=document.createElement(t); if(c) e.className=c; if(p) p.appendChild(e); return e; }, img=(c,p,u)=>{ const i=mk('img',c,p); i.alt=''; i.decoding='async'; i.dataset.u=u; return i; };
    const o=mk('div','co',scene), fl=mk('div','co-f',o), c=mk('div','co-c',o), pa=img('co-p',c,'co-paysage.webp'), v=mk('div','co-v',c), vo=img('',v,'co-voiture.webp'), lu=mk('div','co-l',scene); [fl,lu].forEach(e=>e.setAttribute('aria-hidden','true'));
    v.insertAdjacentHTML('beforeend','<svg class="co-j" viewBox="0 0 863 1223" aria-hidden="true"><g transform="translate(0 -600)"><text x="93.4" y="1070.4"></text><text x="111.7" y="1070.4"></text><text x="129.4" y="1070.4"></text><text x="110.5" y="1091" class="j">JOURS</text><g transform="translate(109.3 1028) scale(1.36) translate(-266 -308)"><path d="M249.5 318L265 303.9L302 285.8L267.3 311.9Z"/><circle cx="266" cy="308" r="5.2"/><circle cx="266" cy="308" r="2" class="pt"/></g></g></svg>');
    const place=(e,b)=>{ e.style.cssText='left:'+(b[0]/LV*100).toFixed(3)+'%;top:'+((b[1]-Y0)/HV*100).toFixed(3)+'%;width:'+(b[2]/LV*100).toFixed(3)+'%;height:'+(b[3]/HV*100).toFixed(3)+'%'; };
    const E=.0952; place(img('co-k',v,'co-cle.webp'),[334-310*E,1106-240*E,620*E,1000*E]);
    OB.forEach(([z,n,b,t])=>{ const e=mk('button','co-o co-'+n,v); e.type='button'; e.setAttribute('aria-label',t); place(e,b); img('',e,'co-'+n+'.webp'); e.addEventListener('click',()=>{ if(la) entre(z); }); });
    const bg=mk('button','co-bg',v); bg.type='button'; bg.setAttribute('aria-label',BG[3]); place(bg,BG[2]); img('co-ded',bg,'co-dedans.webp'); img('co-por',bg,'co-boite.webp'); bg.addEventListener('click',()=>{ if(la) entre('questions'); });
    const tx=mk('div','ov-i co-i',o); tx.innerHTML='<h2 class="ov-t">Prépare ton voyage</h2><p class="ov-p">La carte pour venir, la mallette pour t’habiller,<br>les photos pour dormir.</p>';
    const re=mk('button','co-ret',scene); re.type='button'; re.setAttribute('aria-label','Retour à la voiture'); re.innerHTML='<svg viewBox="0 0 34 34" aria-hidden="true"><path d="M27 17H7.5M14.5 9.5L7 17l7.5 7.5"/></svg><span>Retour</span>'; re.addEventListener('click',()=>{ if(ou) retour(); else if(la&&window.VoyageMariage) window.VoyageMariage.arriere(); });
    /* dans la voiture, le meme bouton (sans le mot, le titre est a cote) ramene au week-end (demande de Margot, 30 dec.) */
    const bouton=on=>{ re.classList.toggle('mini',!ou); re.classList.toggle('on',on); re.setAttribute('aria-label',ou?'Retour à la voiture':'Retour au week-end'); };
    const VO={nuit:window.CartesDormir&&window.CartesDormir(o),route:window.CarteRoutes&&window.CarteRoutes(o),tenue:window.MalletteDress&&window.MalletteDress(o),depart:window.DepartMariage&&window.DepartMariage(o),questions:window.QuestionsVoyage&&window.QuestionsVoyage(()=>suite())}, vus=new Set();
    const suite=()=>{ if(ou==='questions'&&VO.depart) entre('depart'); else retour(); };   /* quand on referme la boite a gants, on est pret a partir (depart.js, demande de Margot, 30 dec.) */
    /* la boite a gants s'ouvre, et le texte l'annonce */
    const debloque=()=>{ if(o.classList.contains('bo')||!VO.questions||!OB.every(q=>vus.has(q[0]))) return; o.classList.add('bo'); tx.querySelector('.ov-p').innerHTML='La boîte à gants vient de s’ouvrir&nbsp;:<br>on y répond à tes questions.'; }; let ou=null;
    document.addEventListener('keydown',e=>{ if(e.key==='Escape'&&ou) suite(); });
    [scene,o].forEach(n=>n.addEventListener('scroll',()=>{ if(n.scrollLeft) n.scrollLeft=0; if(n.scrollTop) n.scrollTop=0; })); /* rien ne doit decaler l'ecran (clavier, lecteur d'ecran) */
    let la=false, k0=-1, zo='hub', ch=false, pret=false, raf=0, f=1, x=0, y=0, bo=0;
    /* pour montrer qu'ils se touchent, les objets bougent l'un apres l'autre : carte, mallette, photos, puis la boite a gants une fois debloquee ; un objet deja ouvert ne bouge plus (demande de Margot, 30 dec.) */
    const TOUR=[['route','carte'],['tenue','mallette'],['nuit','photos']]; let ti=0;
    const pose=()=>{ clearTimeout(ti); v.querySelectorAll('.tour').forEach(e=>e.classList.remove('tour')); };
    const tourne=d=>{ pose(); let i=-1; const pas=()=>{ const R=TOUR.filter(q=>!vus.has(q[0])); if(!R.length||!la||ou) return; do i=(i+1)%TOUR.length; while(vus.has(TOUR[i][0])); v.querySelector('.co-'+TOUR[i][1]).classList.add('tour'); ti=setTimeout(()=>{ pose(); ti=setTimeout(pas,R.length>1?300:2600); },2700); }; ti=setTimeout(pas,d); };
    const jours=()=>{ const n=String(Math.min(999,Math.max(0,Math.floor((GRAND-Date.now())/864e5)))).padStart(3,'0'); v.querySelectorAll('.co-j text:not(.j)').forEach((t,i)=>{ t.textContent=n[i]; }); };
    function charge(){ if(ch) return; ch=true; jours(); fl.style.backgroundImage='url(co-flou.webp)'; const L=[...o.querySelectorAll('img')]; L.forEach(i=>{ if(i.dataset.u) i.src=i.dataset.u; }); Object.values(VO).forEach(q=>q&&q.charge()); Promise.all([pa,vo].map(i=>i.decode?i.decode().catch(()=>0):0)).then(()=>{ pret=true; const q=k0; k0=-1; if(q>=0) va(q); }); mesure(); }
    /* la voiture (descendue de 36 le 30 dec., pour laisser de la place au titre) tient dans l'ecran, de la carte (en bas) au ciel ; le paysage descend juste assez pour que le village reste sous le texte */
    function mesure(){ const W=scene.clientWidth, H=scene.clientHeight; if(!W||!H) return; f=Math.min(W/LV,H/1190); x=(W-LV*f)/2; bo=36+48*cl((2.2-H/(LV*f))/.25); y=H-(1823-bo)*f; o.style.setProperty('--h',H+'px'); o.style.setProperty('--f',f.toFixed(5)+'px'); c.style.left=x.toFixed(1)+'px'; c.style.width=(LV*f).toFixed(1)+'px'; c.classList.toggle('seul',x>4);
      v.style.top=(y+Y0*f).toFixed(1)+'px'; const b0=tx.offsetTop+tx.offsetHeight, mo=Math.max(-Math.max(0,Math.min(22,tx.offsetTop-5)),Math.min(0,y+Y0*f+6-b0)); tx.style.translate='0 '+mo.toFixed(1)+'px'; /* ecran court : le texte remonte, il ne touche pas le pare-brise */ const bas=b0+mo, n=(bas+22-y)/f-322, d=n>200?335:Math.max(40,Math.min(200,n)); /* ecran court : le village passe derriere le pare-brise */ pa.style.top=(y+(d-300)*f).toFixed(1)+'px'; }
    new ResizeObserver(mesure).observe(scene); if(document.fonts&&document.fonts.ready) document.fonts.ready.then(mesure);
    /* k : 0 = le brunch, 1 = au volant ; pilote par le defilement */
    function va(k){ if(k===k0||zo!=='hub') return; k0=k; const p=q=>ez(cl(q)); o.style.visibility=k>.02?'visible':'hidden'; fl.style.opacity=p((k-.1)/.36).toFixed(3); c.style.opacity=(pret?p((k-.42)/.4):0).toFixed(3); if(!raf){ const l=p(k/.36)*(1-p((k-.36)/.5)); lu.style.opacity=(l*.6).toFixed(3); lu.style.visibility=l>0?'visible':'hidden'; }
      tx.style.opacity=p((k-.76)/.22).toFixed(3); const n=k>.96&&pret; if(n!==la){ la=n; o.classList.toggle('la',n); if(n) tourne(400); else pose(); if(!ou&&!raf) bouton(n); } }
    function anime(T,pas,fin){ let t0=0; const g=t=>{ if(!t0) t0=t; const u=cl((t-t0)/T); pas(u); if(u<1) raf=requestAnimationFrame(g); else { raf=0; fin(); } }; raf=requestAnimationFrame(g); }
    return { charge, va, jours,
      /* de retour dans la voiture : tout est a redessiner, le titre compris */
      remet(){ k0=-1; c.style.transform=''; },
      /* ce qui s'ouvre par-dessus la voiture : la carte depliee, la mallette */
      ouverte:()=>ou, volet:n=>!!VO[n], ouvre(n){ if(ou) VO[ou].montre(false); if(n) vus.add(n); else debloque(); if(n==='questions') o.classList.add('bv'); ou=n; if(n) pose(); else tourne(900); const v=!!n; if(v) VO[n].montre(true); if(n==='questions'&&VO.depart) VO.depart.prepare(); c.style.transform=''; c.style.visibility=v?'hidden':''; tx.style.visibility=v?'hidden':''; bouton(v||la); if(v&&n!=='questions') re.focus({preventScroll:true}); },
      /* un seul mouvement : on avance vers l'objet, la lumiere prend tout l'ecran, puis elle retombe sur la suite */
      passe(z,milieu,fin){ const b=([...OB,BG].find(q=>q[0]===z)||[])[2]; o.classList.add('part'); clearTimeout(ti); lu.style.visibility='visible'; let cx=0, cy=0; if(b){ cx=(b[0]+b[2]/2)*f; cy=y+(b[1]+b[3]/2)*f; } const W=scene.clientWidth, H=scene.clientHeight, S=b?2.5:1, tx0=W/2-x-cx, ty0=H/2-cy, bx=LV*f, by=y+1823*f; re.classList.remove('on');
        anime(b?900:480,u=>{ const q=ez(u), s=Math.pow(S,q); if(b) c.style.transform='translate('+Math.min(0,Math.max(Math.min(0,W-x-bx*s-(x>4?x:0)),cx*(1-s)+tx0*q*.8)).toFixed(2)+'px,'+Math.max(H-by*s,cy*(1-s)+ty0*q*.8).toFixed(2)+'px) scale('+s.toFixed(4)+')'; if(zo==='hub') tx.style.opacity=(1-cl(u*3)).toFixed(3); lu.style.opacity=ez(cl(b?(u-.42)/.58:u)).toFixed(3); },
          ()=>{ milieu(); o.classList.remove('part'); requestAnimationFrame(()=>anime(620,u=>{ lu.style.opacity=(1-ez(u)).toFixed(3); lu.style.visibility=u<1?'visible':'hidden'; },fin)); }); } };
  };
})();
