/* Ciel de la frise du week-end. Appele par index.html : CielFrise.build(hz), puis CielFrise.prog(...) a chaque defilement */
(function(){
  const cl=v=>Math.max(0,Math.min(1,v)), ez2=x=>x*x*(3-2*x);
  /* ---- ciel de la frise : chaque etape a son ciel ; les couleurs changent avec le defilement, la lune n'apparait que la nuit ---- */
  var CIEL;
  function cielEtapes(){ return [
    /* teintes adoucies (demande de Margot, 30 dec. : couchant et nuit trop charges, texte difficile a lire) ; anciennes : sauvegardes/ciel-soutenu/ */
    /* moment, part du chemin vers le suivant, degrade, lune [x,y,visible], soir, nuit ; y : 0 en haut, 1 a l'horizon */
    ['domaine',0,'#B4CFF5,#D3E0F3 42%,#EEE9E6 72%,#F8ECD8 90%',0,0,0],
    ['domaine',1,'#CDD6EE,#E6E1E9 40%,#F8EADF 70%,#FDEBCF 90%',0,.2,0],
    ['petanque',0,'#D8D0E7,#EDDBE1 36%,#F9E1D4 64%,#FDE9CC 84%',0,.55,0],
    ['petanque',.42,'#C9C4DF,#E0D2E0 40%,#F2D6D1 70%,#F9DECB 86%',0,.6,.06],
    ['petanque',.62,'#CBD4EB,#E5DDE7 40%,#F8E5DB 68%,#FDEACD 86%',0,.3,0],
    ['arrivee',0,'#BCD4F6,#D9E4F5 40%,#F3EBE4 70%,#FCEBCF 88%',0,0,0],
    ['arche',0,'#A9CBF8,#C9DDF8 42%,#E9EEF3 74%,#F6EFE2 90%',0,0,0],
    ['mains',0,'#CBD6EE,#E5E0E9 40%,#F9EADB 70%,#FDE9C8 90%',0,.2,0],
    ['table',0,'#C5BDDD,#E0CBDA 36%,#F5D6CC 64%,#FBE0C6 86%',0,.6,.08],
    ['table',.5,'#8288B0,#A79CBC 42%,#D0B0BE 70%,#E6C5BE 88%',[.03,.21,0],.7,.45],
    ['gateau',0,'#3A4870,#4B5B86 45%,#6676A0 74%,#8A96B8 92%',[.15,.21,1],.8,.8],
    ['couple',0,'#344169,#45547F 48%,#5F6F9A 78%,#828FB3 94%',[.84,.21,1],.8,.8],
    ['couple',.42,'#8A92BA,#B2ACCA 42%,#DDC4CD 70%,#F2D7C9 88%',[.97,.21,0],.65,.36],
    ['couple',.7,'#BFCAE9,#E0D9E7 40%,#F8E1D9 68%,#FDE8CB 86%',0,.3,0],
    ['volley',0,'#B7D2F7,#D6E3F5 40%,#F5ECE2 70%,#FFEBC6 88%',0,0,0]]; }
  function buildCiel(hz){ CIEL=cielEtapes();
    const c=document.createElement('div'); c.className='hz-ciel'; c.setAttribute('aria-hidden','true');
    let sd=7; const rnd=()=>(sd=(sd*16807)%2147483647)/2147483647;
    const et=n=>{ let q=''; for(let i=0;i<n;i++){ const r=.42+Math.pow(rnd(),2)*.6, X=rnd()*400, Y=Math.pow(rnd(),1.25)*520; if(X>88&&X<312&&Y>105&&Y<345) continue; /* pas d'etoile derriere la date, le dessin et le titre du moment */ q+='<circle cx="'+X.toFixed(1)+'" cy="'+Y.toFixed(1)+'" r="'+r.toFixed(2)+'" fill="#FFF6DC" opacity="'+(.5+rnd()*.45).toFixed(2)+'"/>'; } return 'url("data:image/svg+xml,'+encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 520" preserveAspectRatio="xMidYMid slice">'+q+'</svg>')+'")'; };
    const neb='radial-gradient(60% 7% at 22% 30%,rgba(255,255,255,.2),transparent),radial-gradient(70% 6% at 84% 47%,rgba(255,255,255,.22),transparent),radial-gradient(55% 5% at 38% 60%,rgba(255,255,255,.18),transparent)';
    CIEL.forEach(k=>{ const e=document.createElement('i'); e.className='c'; e.style.background=(k[5]>.5?'':neb+',')+'linear-gradient(180deg,'+k[2]+') 0 0/100% 84% no-repeat,'+k[2].split(',').pop().split(' ')[0]; c.appendChild(e); });
    const add=(cl,p)=>{ const e=document.createElement('i'); e.className=cl; (p||c).appendChild(e); return e; };
    const e1=add('etoiles'), e2=add('etoiles'); e1.style.backgroundImage=et(36); e2.style.backgroundImage=et(16); /* quelques etoiles fixes (demande de Margot, 30 dec.) */
    const o={el:c,l:[...c.querySelectorAll('.c')],et:[e1,e2],lun:add('astre lune'),nuit:null};
    hz.prepend(c); const pp=document.createElement('i'); pp.className='hz-papier'; pp.setAttribute('aria-hidden','true'); hz.before(pp); const land=hz.querySelector('.hz-land'); land.classList.add('ciel'); 
    /* pas de lucioles (retirees a la demande de Margot, 30 dec.) */
    const ph=document.createElement('i'); ph.className='hz-phare'; ph.setAttribute('aria-hidden','true'); hz.appendChild(ph); o.ph=ph;
    /* lavande de premier plan : devant la voiture et le train */
    o.dv=document.createElement('div'); o.dv.className='hz-devant'; o.dv.setAttribute('aria-hidden','true'); hz.appendChild(o.dv); o.ds=add('soir',o.dv); o.dn=add('nuit',o.dv); o.fr=window.FriseScenes.construit(land,o.dv); return o;
  }
  function progCiel(TL,c,pan,cs){
    const K=TL.ciel; if(!K) return; const W=TL.W, S=TL.sts;
    if(K.sig!==TL.sig){ K.sig=TL.sig; K.x=CIEL.map(k=>{ if(k[0]==='domaine') return W*(k[1]-.5); const i=S.findIndex(s=>s.k===k[0]); if(i<0) return null; const n=S[i+1]; return S[i].x+(n?(n.x-S[i].x)*k[1]:0); });
      const lh=TL.lw*410/1804.0; K.hor=TL.vh-lh*(.69+70/410); const w=TL.cw*1.15,h=TL.cwh*.9; K.ph.style.width=w.toFixed(0)+'px'; K.ph.style.height=h.toFixed(0)+'px'; }
    if(K.x.some(x=>x===null)) return;
    window.CielFrise.etat={c,cs,W,pan,S}; /* lu par sons.js */
    K.el.style.setProperty('opacity',ez2(cl(pan*1.5)).toFixed(3),'important');   /* le domaine est pose sur le papier : le ciel n'arrive que quand la voiture part (vision de Margot, 28 dec.) */
    const fo=(1-ez2(cl((TL.p/TL.vh-5.5)/.8))).toFixed(3); if(K.fo!==fo){ K.fo=fo; K.el.style.setProperty('--fondu',fo); }   /* le fondu du haut s'efface quand le carton est sorti */
    TL.c0=c-W/2; if(pan<=0) c=W/2-W*(1-cl((TL.p/TL.vh-4.3)/1.7));   /* bloc du domaine : le ciel avance deja avant que la voiture parte */
    let j=0; while(j<K.x.length-1&&c>=K.x[j+1]) j++; const e=Math.min(j+1,K.x.length-1), t=e===j?0:cl((c-K.x[j])/(K.x[e]-K.x[j])), A=CIEL[j], B=CIEL[e], mix=(a,b)=>a+(b-a)*t;
    K.l.forEach((l,i)=>{ const o=i===j?1:(i===e?t:0); const v=o.toFixed(3); if(l._o!==v){ l._o=v; l.style.opacity=v; l.style.visibility=o>0?'inherit':'hidden'; } });
    const mp=A[3]&&B[3];
    K.lun.style.opacity=mp?mix(A[3][2],B[3][2]).toFixed(3):0; if(mp) K.lun.style.transform='translate3d('+(mix(A[3][0],B[3][0])*W).toFixed(1)+'px,'+(mix(A[3][1],B[3][1])*K.hor).toFixed(1)+'px,0)';
    const n=mix(A[5],B[5]), s=mix(A[4],B[4]); if(TL.p>3.6*TL.vh) K.fr.charge(); K.fr.va(TL.c0||0,TL.k,W,s,n); K.ds.style.opacity=s.toFixed(3); K.dn.style.opacity=n.toFixed(3); K.dv.style.transform=TL.land.style.transform;
    const ee=cl((n-.45)/.35).toFixed(3); K.et.forEach(x=>{ x.style.opacity=ee; x.style.visibility=ee>0?'inherit':'hidden'; });
    Object.assign(window.CielFrise.etat,{c,n,s}); const nu=n>.4; if(nu!==K.nuit){ K.nuit=nu; TL.hz.classList.toggle('nuit',nu); }
    K.ph.style.transform='translate3d('+(cs+TL.cw*TL.z*.47).toFixed(1)+'px,'+(TL.cy+TL.cwh*(1-.9*TL.z)).toFixed(1)+'px,0) scale('+TL.z.toFixed(3)+')';
  }
  window.CielFrise={build:buildCiel,prog:progCiel};
})();
