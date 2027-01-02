/* Le domaine puis le deroule du week-end : une seule longue scene. L'ecran reste fixe, la voiture au premier plan, et le decor (frise.js, ciel.js) defile derriere elle. Extrait de l'ancienne page le 30 dec. (menage.py). */
/* sur telephone, la page prend la hauteur de l'ecran, jamais celle du contenu (une fenetre integree peut etre aussi haute que son contenu) */
(function(){ const t=()=>{ const ph=document.querySelector('#phone'), s=document.querySelector('#screen'); ph.style.setProperty('--ph',Math.max(460,Math.min(1000,innerHeight,(window.screen&&window.screen.availHeight)||innerHeight))+'px'); s.style.setProperty('--vh',s.clientHeight+'px'); }; t(); addEventListener('resize',t); if(document.fonts&&document.fonts.ready) document.fonts.ready.then(t); })();
/* le domaine s'anime quand on y arrive */
(function(){ const s=document.querySelector('#screen'), d=document.querySelector('#s-date'); if(!s||!d) return; if(!('IntersectionObserver' in window)){ d.classList.add('play'); return; } const io=new IntersectionObserver(e=>{ if(e.some(x=>x.isIntersecting)){ d.classList.add('play'); io.disconnect(); } },{root:s,threshold:.02}); io.observe(d); })();
(function(){
  const scr=document.querySelector('#screen'), sec=document.querySelector('.intro'); if(!scr||!sec) return;
  const reduce=matchMedia('(prefers-reduced-motion: reduce)').matches;
  const cl=v=>Math.max(0,Math.min(1,v)), ez=x=>x<.5?4*x*x*x:1-Math.pow(-2*x+2,3)/2, ez2=x=>x*x*(3-2*x);
  const stage=sec.querySelector('.in-stage'), wk=document.querySelector('#s-weekend'), D0v=5.9; let lastVh=0, TL=null;
  /* ---- frise horizontale : un seul decor. La voiture quitte l'image du domaine, l'ecran se decale vers la droite sans fondu, les icones des moments apparaissent en haut ---- */
  var HZ_A=6.0, HZ_B=7.3, HZ_D=12.75, HZ_X=1.27, HZ_R=.4, HZ_RT=10.6/* fin du retour au domaine, en ecrans apres le brunch : R0+RL dans passage.js */, HZ_L=1.0, HZ_K=1.2, HZ_S=5/* le domaine monte avec la page (defilement naturel, sans script), puis l'ecran se fige */, HZ_EXT=(HZ_K-1)*HZ_L, HZ_TR=-.57/* apres le brunch, juste de quoi s'installer au volant : la page s'arrete la (HU de passage.js : 1.72 + HZ_TR = 1.15) */, HZ_END;
  /* longueur de la frise : le decor avance d'environ 1,1 largeur d'ecran par hauteur defilee, du domaine au brunch (frise.js) ; une vitesse constante ensuite */
  const hautTL=(W,vh)=>Math.min(.475*vh, W*.93, Math.max(vh-335,.36*vh)), dureeTL=(W,vh)=>{ HZ_D=HZ_A+(W&&vh?Math.max(5.4,Math.min(7,(FriseScenes.x('volley')*hautTL(W,vh)/720-W/2)/(1.1*W)+.2)):12); HZ_END=HZ_D+HZ_X+.45+HZ_EXT+HZ_TR; }; dureeTL(scr.clientWidth,scr.clientHeight);
  function buildTimeline(){
    if(reduce||!wk) return;
    const keyOf=t=>/p[ée]tanque/i.test(t)?'petanque':/arriv/i.test(t)?'arrivee':/c[ée]r[ée]monie/i.test(t)?'arche':/cocktail/i.test(t)?'mains':/d[iî]ner/i.test(t)?'table':/g[aâ]teau/i.test(t)?'gateau':/f[eê]te/i.test(t)?'couple':/brunch|beach/i.test(t)?'volley':'';
    const hz=document.createElement('div'); hz.className='hz'; hz.setAttribute('role','region'); hz.setAttribute('aria-label',Lg('Le déroulé du week-end'));
    hz.innerHTML=Lg('<div class="hz-land" aria-hidden="true"></div><div class="hz-head"><h2 class="hz-title">Le déroulé du week-end</h2><p class="hz-sub">11, 12 et 13 juin 2027</p></div><div class="hz-track"></div>');
    const track=hz.querySelector('.hz-track');
    const car=document.createElement('img'); car.className='hz-car'; car.alt=''; car.src='car-side.webp'; hz.appendChild(car);
    const days=[], sts=[];
    wk.querySelectorAll('.day').forEach((d,di)=>{
      const h=d.querySelector('.day-head h3'), q=(h?h.textContent.trim():'').split(/\s+/);
      const el=document.createElement('div'); el.className='hz-day'; el.innerHTML='<b></b><i></i><u></u>';
      el.querySelector('b').textContent=q[0]||''; el.querySelector('i').textContent=q.slice(1).join(' '); track.appendChild(el);
      const day={el,sts:[],sep:null,start:0,end:0,hw:0};
      if(di>0){ const sp=document.createElement('i'); sp.className='hz-sep'; sp.setAttribute('aria-hidden','true'); track.appendChild(sp); day.sep=sp; }
      d.querySelectorAll('.ev').forEach(li=>{
        const tm=li.querySelector('time'), h4=li.querySelector('h4'), ttl=h4?h4.textContent:''; const k=li.dataset.scene||keyOf(ttl);   /* contenu.js dit la scene d'un moment ecrit dans Union */
        const st=document.createElement('div'); st.className='hz-st';
        st.innerHTML='<div class="hz-tx"><span class="hz-time"></span><h4 class="hz-lb"></h4></div>';
        st.querySelector('.hz-time').textContent=tm?tm.textContent:''; st.querySelector('.hz-lb').textContent=ttl; st.querySelector('.hz-lb').classList.toggle('long',ttl.length>32);
        track.appendChild(st); const o={el:st,x:0,on:false,wide:k==='volley'}; o.k=k; sts.push(o); day.sts.push(o);
      });
      days.push(day);
    });
    stage.appendChild(hz); wk.classList.add('hw-anchor'); sec.appendChild(wk); sec.classList.add('hw-on');
    TL={hz,track,car,land:hz.querySelector('.hz-land'),days,sts,sig:'',W:0,Wt:0,p:0,pan:-1,vis:null}; TL.ciel=window.CielFrise?CielFrise.build(hz):null;
  }
  buildTimeline();
  function size(){ const sw=scr.clientWidth, vh=scr.clientHeight; sec.style.setProperty('--vh',vh+'px'); sec.style.setProperty('--sw',sw+'px'); const xl=(sw*.22).toFixed(1)+'px'; sec.style.setProperty('--xl',xl); if(HZ_A) dureeTL(sw,vh); layoutTL();
    const W=Math.min(sw*.86,(vh-150)*.68); sec.style.setProperty('--W',W.toFixed(1)+'px'); sec.style.setProperty('--k0',((vh*.29)/W).toFixed(4)); const kh=Math.min(1,(sw*.9)/(W/.68)); sec.style.setProperty('--kh',kh.toFixed(4)); sec.style.setProperty('--Hh',(W*kh).toFixed(1)+'px'); sec.style.setProperty('--ks',(57/(W/.68)).toFixed(4));
    if(sec.classList.contains('hw-on')&&!reduce){ const H=vh*(1+HZ_END-HZ_S); sec.style.setProperty('height',H.toFixed(0)+'px','important'); wk.style.top=((HZ_B+HZ_EXT-HZ_S)*vh).toFixed(0)+'px'; lastVh=vh; } }
  function set(a,b,c,d){ [['--a',a],['--b',b],['--c',c],['--d',d]].forEach(v=>sec.style.setProperty(v[0],v[1].toFixed(4))); }
  function scene(q){ if(!sec.classList.contains('hw-on')) return; const v=scr.clientHeight, u=cl((q-.4*v)/(.45*v)); sec.style.setProperty('--zf',ez(u).toFixed(3)); sec.style.setProperty('--sz',(u*.45*v).toFixed(1)+'px'); }
  function layoutTL(){
    if(!TL||!TL.days) return; const W=scr.clientWidth, vh=scr.clientHeight; if(W<50||vh<50) return;
    const sig=W+'|'+vh; if(sig===TL.sig) return; TL.sig=sig;
    /* decor : une seule image continue, calee en bas ; la voiture garee est celle de l'ecran du domaine */
    dureeTL(W,vh); const lt=hautTL(W,vh), lh=lt*410/480, sc=lh/405, st0=vh-lt; /* paysage agrandi et remonte : 410 de dessin + 70 de premier plan */
    const ih=Math.max(45,Math.min(70,vh*.076)), dyt=vh*.05+88, iy=dyt+96, ty=dyt+66;
    const hs=TL.hz.style; hs.setProperty('--vh',vh+'px'); hs.setProperty('--lh',lt.toFixed(1)+'px'); hs.setProperty('--ty',ty.toFixed(1)+'px'); hs.setProperty('--iy',iy.toFixed(1)+'px'); hs.setProperty('--ih',ih.toFixed(1)+'px'); hs.setProperty('--dyt',dyt.toFixed(1)+'px');
    TL.k=lt/720; TL.sts.forEach(s=>{ s.x=FriseScenes.x(s.k)*TL.k; }); const ls=TL.sts[TL.sts.length-1]; TL.Wt=ls.x+W*.5; TL.W=W; TL.vh=vh;
    TL.track.style.width=TL.Wt.toFixed(1)+'px'; TL.track.style.height=vh+'px';
    TL.lw=lh*1804.0/410; TL.stripMax=Math.max(0,TL.lw-W);
    TL.cw=380*sc; TL.cwh=TL.cw*368/900; TL.car.style.width=TL.cw.toFixed(1)+'px';
    TL.cy0=vh-TL.cwh-Math.max(6,vh*.012); TL.z=1;/* premier plan, tout en bas : meme taille et meme hauteur sur le domaine et sur la frise */ TL.cy=TL.cy0; TL.cx1=W*.5; TL.cx0=Math.max(TL.cx1,Math.min(W*.58,W-TL.cw/2-12)); TL.car.style.setProperty('--hors',(-TL.cx0-TL.cw/2-24).toFixed(0)+'px');/* elle arrive par la gauche et s'arrete vers le milieu, degagee des lavandes (retour d'Arthur, 1er janv. 2027 ; classe cp-auto, carte.js et carte.css) */
    /* le sol : vitesse constante jusqu'au brunch, puis une autre, constante aussi, jusqu'au retour au domaine (voir passage.js) ; passage de l'une a l'autre en douceur */
    { const T1=HZ_D-HZ_A, T=T1+HZ_RT, r=HZ_R, h=.6, D1=ls.x-W/2, F=FriseScenes.larg*TL.k-Math.max(0,W-835*TL.k)/* bord gauche du grand domaine ; sur un ecran court et large, on s'arrete un peu avant */, R=(q,a,b)=>q<=a?0:q>=b?q-(a+b)/2:(q-a)*(q-a)/(2*(b-a)), A=q=>R(q,0,r)-R(q,T1-h,T1+h), B=q=>R(q,T1-h,T1+h)-R(q,T-r,T), d=A(T1)*B(T)-A(T)*B(T1), v1=(D1*B(T)-F*B(T1))/d, v2=(A(T1)*F-A(T)*D1)/d; TL.sol=q=>{ q=Math.max(0,Math.min(T,q)); return v1*A(q)+v2*B(q); }; window.SolFrise=e=>TL.sol(HZ_D-HZ_A+e)-TL.sol(HZ_D-HZ_A); }
    progHZ(TL.p||0,vh);
  }
  /* une seule vitesse partout (demande de Margot, 29 dec.) : .9 largeur d'ecran par hauteur defilee pour les textes, une vitesse constante pour le sol du domaine au retour. Meme lissage ici et dans passage.js. */
  window.LisseDefil=(e,b,dt)=>{ const d=b-e, m=(3+Math.max(0,Math.abs(d)-1.3)*3)*dt, x=d*(1-Math.exp(-dt/.075)); e+=Math.max(-m,Math.min(m,x)); return Math.abs(b-e)<.0008?b:e; };
  let hzE=null, hzB=0, hzR=0, hzT=0;
  function progHZ(p,vh){ if(!TL||!TL.W) return; hzB=Math.max(HZ_A,Math.min(HZ_D,p/vh)); TL.p=p; if(hzE===null||Math.abs(hzB-hzE)>7) hzE=hzB; const vis=p>3.9*vh; if(vis!==TL.vis){ TL.vis=vis; sec.classList.toggle('hz-vis',vis); } if(hzE===hzB){ dessineHZ(hzE*vh,vh); hzT=0; } else if(!hzR) hzR=requestAnimationFrame(pasHZ); }
  function pasHZ(T){ hzR=0; hzE=LisseDefil(hzE,hzB,Math.min(50,hzT?T-hzT:16)/1000); hzT=T; dessineHZ(hzE*TL.vh,TL.vh); if(hzE!==hzB) hzR=requestAnimationFrame(pasHZ); else hzT=0; }
  function dessineHZ(p,vh){
    const W=TL.W, q=cl((p/vh-HZ_A)/(HZ_D-HZ_A))*(HZ_D-HZ_A), tcam=TL.sol(q), pan=cl(tcam/W), exS=HZ_X*vh*.95, ux=cl((p-HZ_D*vh)/exS);
    if(pan!==TL.pan){ TL.pan=pan; sec.style.setProperty('--pan',pan.toFixed(4)); }
    TL.land.style.transform='translate3d('+(-tcam).toFixed(1)+'px,0,0)';
    const cs=TL.cx0+(TL.cx1-TL.cx0)*ez2(pan);
    
    TL.car.style.transform='translate3d('+(cs-TL.cw/2).toFixed(1)+'px,'+TL.cy.toFixed(1)+'px,0)';
    if(TL.ciel) CielFrise.prog(TL,tcam+W/2,pan,cs,ux);
    let nr=null, nd=1e9; TL.sts.forEach(s=>{ const dd=Math.abs(s.x-tcam-W/2); if(dd<nd){ nd=dd; nr=s; } });
    TL.sts.forEach(s=>{ const on=(s===nr); if(on!==s.on){ s.on=on; s.el.classList.toggle('on',on); } });
    /* textes en place, en fondu : chacun est plein autour de sa scene et s'efface a mi-chemin de la suivante ; le jour reste tant que ses moments passent */
    { const c=tcam+W/2, S=TL.sts, n=S.length, o=(a,b,x)=>cl((.47-Math.abs((x-a)/(b-a)))/.13), v=S.map((s,i)=>{ const g=i?S[i-1].x:s.x-W*1.5, d=i<n-1?S[i+1].x:s.x+1e6; return c<s.x?o(s.x,g,c):o(s.x,d,c); }); v[0]=Math.min(v[0],cl((tcam/W-.98)/.14));/* le premier jour attend que le texte du domaine soit sorti */ S.forEach((s,i)=>{ const x=ez2(v[i]).toFixed(3); if(x!==s.o){ s.o=x; s.el.style.opacity=x; s.el.style.transform='translate3d(0,'+(8*(1-x)).toFixed(1)+'px,0)'; } });
      TL.days.forEach(d=>{ const a=d.sts[0], b=d.sts[d.sts.length-1], x=(c>a.x&&c<b.x?1:ez2(Math.max(v[S.indexOf(a)],v[S.indexOf(b)]))).toFixed(3); if(x!==d.o){ d.o=x; d.el.style.opacity=x; } }); }
  }
  let raf=0;
  function upd(){ raf=0; if(reduce){ set(1,1,1,1); sec.style.setProperty('--dm','1'); sec.classList.add('past','settled','dm-go'); return; }
    const vh=scr.clientHeight; if(vh!==lastVh) size();
    const sr=scr.getBoundingClientRect(), r=sec.getBoundingClientRect(); const p0=Math.max(4*vh,sr.top-r.top+HZ_S*vh), a4=5.0*vh;
    const p=p0<=a4?p0:(p0<=a4+HZ_L*HZ_K*vh?a4+(p0-a4)/HZ_K:p0-HZ_EXT*vh);
    const tO=p/(7.4*vh), t0=Math.min(1,tO*1.79); const d=ez2(cl((t0-.54)/.34));
    set(ez(cl((t0-.03)/.19)), 1, ez(cl((t0-.36)/.14)), d);
    const rr=0, ee=0, gg=0;
    sec.style.setProperty('--r',rr.toFixed(4)); sec.style.setProperty('--e',ee.toFixed(4)); sec.style.setProperty('--g',gg.toFixed(3)); sec.style.setProperty('--m','0'); sec.style.setProperty('--sy',vh+'px'); sec.style.setProperty('--sf',cl((p-4.0*vh)/vh).toFixed(4)); sec.style.setProperty('--dm',cl((p-4.35*vh)/(1.45*vh)).toFixed(4)); { const dmv=cl((p-4.35*vh)/(1.45*vh)), go=sec.classList.contains('dm-go'); if(!go&&dmv>.1) sec.classList.add('dm-go'); else if(go&&dmv<.04) sec.classList.remove('dm-go'); } sec.style.setProperty('--drv',ez(cl((p-5.35*vh)/(.7*vh))).toFixed(4));
    sec.classList.toggle('moved',t0>.03); sec.classList.toggle('settled',t0>.4); sec.classList.toggle('past',d>.5); sec.classList.toggle('flipped',t0>.7); sec.classList.toggle('pastB',ee>.5);
    scene(p-D0v*vh); layoutTL(); progHZ(p,vh);
  }
  addEventListener('resize',()=>{ if(TL) TL.sig=''; }); if(document.fonts&&document.fonts.ready) document.fonts.ready.then(()=>{ if(TL) TL.sig=''; layoutTL(); });
  size(); upd();
  let tmr=0; scr.addEventListener('scroll',()=>{ if(!raf) raf=requestAnimationFrame(upd); clearTimeout(tmr); tmr=setTimeout(()=>{ upd(); },750); },{passive:true});
  addEventListener('resize',()=>{ size(); upd(); }); if(window.ResizeObserver) new ResizeObserver(()=>{ size(); upd(); }).observe(scr);
})();
