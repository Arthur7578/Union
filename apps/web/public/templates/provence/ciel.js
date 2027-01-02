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
/* ciels des quatre images de Margot (31 dec.) aux quatre scenes ; entre deux, le soleil se couche, la nuit tombe, le jour se leve */
    ['petanque',0,'#DDD0F1,#E8D6F1 35%,#F7DCE4 62%,#FDE0D9 76%,#FEE7D1 90%',0,.34,0],
    ['petanque',.36,'#C9C0E2,#E2CFE3 38%,#F5D3D3 68%,#FCDDC4 88%',0,.62,0],
    ['petanque',.66,'#C6D3F2,#E0DDEE 40%,#F6E6DF 68%,#FDEBD2 88%',0,.26,0],
    ['arche',0,'#A7CBFC,#BAD6FD 35%,#D5E5FC 64%,#F3F2F0 90%',0,0,0],
    ['arche',.26,'#BCCBF2,#D8DAF0 38%,#F3E4E1 68%,#FDE6CC 88%',0,.2,0],
    ['arche',.48,'#A9A3D6,#CFB6D8 38%,#F0C6CC 68%,#FCD5BC 88%',0,.62,.12],
    ['arche',.74,'#5F62A3,#8580B9 36%,#B79CC7 64%,#DDB2C9 78%,#F3C0BC 91%',[.97,.38,0],.4,.8],
    ['table',0,'#454A89,#63639F 35%,#887CB3 60%,#B399C5 78%,#EEBCBE 92%',[.84,.3,1],0,1],
    ['table',.24,'#454A89,#63639F 35%,#887CB3 60%,#B399C5 78%,#EEBCBE 92%',[.84,.3,1],0,1],
    ['table',.5,'#8F93C6,#B9ABD0 42%,#E2C3CF 70%,#F6D5C5 88%',[.9,.34,0],.55,.4],
    ['table',.74,'#BCCDF1,#DDDCEC 40%,#F7E3DB 68%,#FDE9CD 88%',0,.26,0],
    ['volley',0,'#B4D3FD,#C7DDFD 35%,#E2E9F8 64%,#FCEEDD 90%',0,0,0]]; }
  function buildCiel(hz){ CIEL=cielEtapes();
    const c=document.createElement('div'); c.className='hz-ciel'; c.setAttribute('aria-hidden','true');
    let sd=7; const rnd=()=>(sd=(sd*16807)%2147483647)/2147483647;
    const et=n=>{ let q=''; for(let i=0;i<n;i++){ const r=.42+Math.pow(rnd(),2)*.6, X=rnd()*400, Y=Math.pow(rnd(),1.25)*520; if(X>88&&X<312&&Y>40&&Y<345) continue; /* pas d'etoile derriere la date, le dessin et le titre du moment */ q+='<circle cx="'+X.toFixed(1)+'" cy="'+Y.toFixed(1)+'" r="'+r.toFixed(2)+'" fill="#FFF6DC" opacity="'+(.5+rnd()*.45).toFixed(2)+'"/>'; } return 'url("data:image/svg+xml,'+encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 520" preserveAspectRatio="xMidYMid slice">'+q+'</svg>')+'")'; };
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
