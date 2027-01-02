/* La voiture du debut : jours restants au compteur. Et la feuille des questions, dans la boite a gants de « Prepare ton voyage » (conducteur.js). Et le compteur et la radio devant le portail, une fois qu'on a repondu (portail.js ; demande de Margot, 1er janv.) : on zoome sur l'objet, qui s'ouvre en grand. */
(function(){
  const GRAND=Date.UTC(2027,5,12,15);   /* ceremonie : samedi 12 juin 2027, 17 h a Paris */
  const SPOTIFY='https://open.spotify.com/track/0HaRLPnr887lcQM2YQzkff';
  const nb=t=>t.replace(/ ([!?:;])/g,'\u202f$1');
  const QR=[['Où se trouve le domaine ?','Au Domaine de la Pommé, 3173 Route de Saint-Maximin, à Trets, entre Aix-en-Provence et Saint-Maximin.'],
    ['À quelle heure dois-je arriver ?','Le vendredi, à partir de 18h. Le samedi, on t’accueille dès 16h : la cérémonie commence à 17h.'],
    ['Comment venir sans voiture ?','En train (Marseille Saint-Charles, à 40 min), en avion (Marseille, à 45 min) ou en covoiturage.'],
    ['Où puis-je dormir ?','À l’hôtel Mount Ventùri ou Vallée de l’Arc, ou dans un logement tout près.'],
    ['Comment rentrer après la soirée ?','Notre chauffeur te ramène à ton hôtel, ou à ton logement s’il est tout près. Premiers retours dès 1h.'],
    ['Comment dois-je m’habiller ?','Élégant et estival, dans les nuances de la Provence. Le blanc, on le laisse à Margot.'],
    ['Que prévoir pour le dimanche ?','Ton maillot ! Brunch, piscine et beach-volley toute la journée.'],
    ['Et si j’ai des allergies alimentaires ?','Écris-le-nous dans le petit mot de ta réponse.'],
    ['Puis-je modifier ma réponse ?','Oui, jusqu’au 12 mai 2027.']];
  /* dans la voiture du portail (864 x 936) : centre et demi-largeur de l'objet ; g : les memes dans le panneau (910 x 1728) */
  const Z={compteur:{n:Lg('Compteur : jours avant le mariage'),c:[180,341,76],g:[453,597,440]},radio:{n:Lg('Radio : notre chanson'),c:[478,380,101],g:[455,640,452]}};
  const reste=()=>{ const s=Math.max(0,Math.floor((GRAND-Date.now())/1000)); return [Math.floor(s/86400),Math.floor(s/3600)%24,Math.floor(s/60)%60,s%60]; }, d3=n=>String(Math.min(999,n)).padStart(3,'0'), d2=n=>String(n).padStart(2,'0');
  const calme=matchMedia('(prefers-reduced-motion:reduce)').matches, mk=(t,c,o)=>{ const e=document.createElement(t); if(c) e.className=c; o.appendChild(e); return e; };
  const zone=(o,n,b,f)=>{ const e=mk('button','ta-b',o); e.type='button'; e.setAttribute('aria-label',n); ['x','y','w','h'].forEach((k,i)=>e.style.setProperty('--'+k,b[i])); e.addEventListener('click',f); return e; };
  function place(t){ const ph=document.getElementById('phone'), W=ph.clientWidth, H=ph.clientHeight, e=Math.max(W/910,Math.min(H/1728,W/910*1.06)); let y=(H-1728*e)/2; y=Math.min(y,H-1575*e); t.e=e; t.x=(W-910*e)/2; t.y=y; t.style.setProperty('--p',e.toFixed(5)+'px'); t.style.setProperty('--tx',t.x.toFixed(2)+'px'); t.style.setProperty('--ty',y.toFixed(2)+'px'); }
  /* la feuille des questions : la meme sur le dernier ecran et dans « Prepare ton voyage » */
  function feuille(t,c,ferme){ const l=mk('ul','ta-q',c); QR.forEach(([q,r],i)=>{ const li=mk('li','',l), b=mk('button','',li), e=mk('p','',mk('div','',li)); b.type='button'; b.style.setProperty('--i',i); b.setAttribute('aria-label',q); b.setAttribute('aria-expanded','false'); mk('i','',b); e.textContent=nb(r); b.addEventListener('click',()=>{ const o=b.getAttribute('aria-expanded')!=='true'; l.querySelectorAll('button').forEach(x=>x.setAttribute('aria-expanded',o&&x===b)); l.classList.toggle('o',o); if(o) setTimeout(()=>{ const m=li.offsetTop+li.offsetHeight-l.clientHeight; if(m>l.scrollTop) l.scrollTo({top:m+4,behavior:calme?'auto':'smooth'}); },300); }); }); zone(c,'Fermer les questions',[726,220,108,108],ferme); t.bx=zone(c,Lg('Retour à la voiture'),[252,1442,404,112],ferme); }
  /* ouverte par conducteur.js quand la carte, les photos et la mallette ont ete vues */
  window.QuestionsVoyage=function(retour){ let t=null; const fais=()=>{ if(t) return; t=mk('div','ta voy',document.getElementById('phone')); t.setAttribute('role','dialog'); t.setAttribute('aria-modal','true'); t.setAttribute('aria-label','Les questions qu’on nous pose'); const c=mk('div','ta-c',t), i=mk('img','',c); i.alt=''; i.decoding='async'; i.src='ta-questions.webp'; feuille(t,c,retour); place(t); addEventListener('resize',()=>place(t)); };
    return { charge(){ setTimeout(fais,900); }, montre(v){ fais(); if(v){ place(t); t.querySelectorAll('.ta-q button').forEach(b=>b.setAttribute('aria-expanded','false')); const l=t.querySelector('.ta-q'); l.classList.remove('o'); l.scrollTop=0; } t.classList.toggle('la',v); document.getElementById('screen').inert=v; if(v) setTimeout(()=>t.bx.focus({preventScroll:true}),60); } }; };
  /* le compteur et la radio en grand. o : scene (ce qui grandit), repere() -> [x, y, echelle] de la voiture dans la scene */
  window.TableauVoyage=function(o){ const ph=document.getElementById('phone'), s=document.getElementById('screen'), P={}, cl=x=>Math.max(0,Math.min(1,x)), ez=x=>x*x*(3-2*x); let actif=null, raf=0, tic=0, de=null;
    const lien=(c,n,b)=>{ const e=mk('a','ta-b',c); e.href=SPOTIFY; e.target='_blank'; e.rel='noopener noreferrer'; e.setAttribute('aria-label',n); ['x','y','w','h'].forEach((k,i)=>e.style.setProperty('--'+k,b[i])); };
    const son=()=>document.querySelector('.son-btn'), peintSon=t=>{ const on=!son()||son().getAttribute('aria-pressed')!=='false'; t.classList.toggle('son',on); t.vol.setAttribute('aria-pressed',on); };
    /* aiguille : 0, puis 40 a 220 ; memes graduations que le dessin */
    const angle=n=>n>=40?Math.min(146,1.46*(n-120)):-144.6+n/40*27.8;
    function heure(t){ const [j,h,m,x]=reste(), c=d3(j); t.nb.forEach((e,i)=>{ if(e.textContent!==c[i]) e.textContent=c[i]; }); [h,d2(m),d2(x)].forEach((q,i)=>{ if(t.hm[i].textContent!==String(q)) t.hm[i].textContent=q; }); t.ai.setAttribute('transform','rotate('+angle(j+h/24).toFixed(2)+' 453 597)'); }
    function construit(k){ const t=mk('div','ta',ph); t.setAttribute('role','dialog'); t.setAttribute('aria-modal','true'); t.setAttribute('aria-label',Z[k].n); const c=mk('div','ta-c',t), im=mk('img','',c); im.alt=''; im.decoding='async'; im.src=Im('ta-'+k+'.webp'); t.im=im;
      if(k==='compteur'){ c.insertAdjacentHTML('beforeend','<svg class="ta-a" viewBox="0 0 910 1728" aria-hidden="true"><g><path d="M450.6 425L451.8 226L453 221L454.2 226L455.4 425Z" fill="#5F5A28" stroke="#3F3C1C" stroke-width="1"/></g></svg>'); t.ai=c.querySelector('g'); t.nb=[319,411.5,503.5].map(x=>{ const e=mk('div','ta-n',c); e.style.left='calc(var(--p)*'+x+')'; return e; }); const h=mk('p','ta-h',c); h.innerHTML='<span><b></b> h</span><span><b></b> min</span><span><b></b> s</span>'; t.hm=[...h.querySelectorAll('b')]; heure(t); }
      else { mk('i','ta-v',c); mk('i','ta-x',c); lien(c,Lg('Écouter For My Hand sur Spotify'),[390,690,131,84]); lien(c,Lg('For My Hand, Burna Boy feat. Ed Sheeran : écouter sur Spotify'),[48,953,814,262]); mk('p','ta-s',c).textContent=Lg('Tape sur le titre pour l’écouter sur Spotify'); t.vol=zone(c,Lg('Son de l’invitation'),[716,512,186,222],()=>{ if(son()) son().click(); peintSon(t); }); peintSon(t); }
      t.bx=zone(c,Lg('Retour à la voiture'),[252,1442,404,112],ferme); place(t); return t; }
    const charge=k=>P[k]||(P[k]=construit(k));
    /* un seul zoom : l'objet de la voiture grandit jusqu'a sa place dans le panneau, qui apparait par-dessus, a la meme taille et au meme endroit */
    function joue(k,a,b,fin){ const t=P[k], z=Z[k], [X0,Y0,f]=o.repere(), S=[X0+z.c[0]*f,Y0+z.c[1]*f], G=[t.x+z.g[0]*t.e,t.y+z.g[1]*t.e], zf=z.g[2]*t.e/(z.c[2]*f), T=calme?1:680; let t0=0; cancelAnimationFrame(raf); t.style.visibility='visible'; o.scene.style.transformOrigin='0 0';
      const pas=n=>{ if(!t0) t0=n; const u=cl((n-t0)/T), q=a+(b-a)*ez(u), e=Math.pow(zf,q), X=S[0]+(G[0]-S[0])*q, Y=S[1]+(G[1]-S[1])*q; if(!calme) o.scene.style.transform=q>0?'translate('+(X-S[0]*e).toFixed(2)+'px,'+(Y-S[1]*e).toFixed(2)+'px) scale('+e.toFixed(4)+')':''; t.style.opacity=ez(cl((q-.66)/.32)).toFixed(3); if(u<1) raf=requestAnimationFrame(pas); else { raf=0; fin(); } }; raf=requestAnimationFrame(pas); }
    function ouvre(k,b){ if(actif) return; actif=k; de=b; const t=charge(k); place(t); if(k==='compteur'){ heure(t); tic=setInterval(()=>heure(t),250); } else peintSon(t); o.scene.classList.add('zoome'); (t.im.decode?t.im.decode():Promise.resolve()).catch(()=>0).then(()=>{ if(actif===k) joue(k,0,1,()=>{ s.inert=true; t.bx.focus({preventScroll:true}); }); }); }
    function fini(){ if(!actif) return; cancelAnimationFrame(raf); raf=0; clearInterval(tic); P[actif].style.visibility='hidden'; P[actif].style.opacity=0; o.scene.style.transform=o.scene.style.transformOrigin=''; o.scene.classList.remove('zoome'); s.inert=false; actif=null; }
    function ferme(){ if(!actif||raf) return; s.inert=false; joue(actif,1,0,()=>{ fini(); if(de) de.focus({preventScroll:true}); }); }
    addEventListener('resize',()=>{ if(actif&&!raf) place(P[actif]); }); document.addEventListener('keydown',e=>{ if(e.key==='Escape') ferme(); });
    return { ouvre, fini, charge(){ Object.keys(Z).forEach(charge); }, ouvert:()=>!!actif }; };
  const AIG='<g class="aig"><path d="M249.5 318L265 303.9L302 285.8L267.3 311.9Z"/><circle cx="266" cy="308" r="5.2"/><circle cx="266" cy="308" r="2" class="pt"/></g>';
  /* premier ecran : le compteur est la, mais rien ne bouge */
  function debut(){ const v=document.querySelector('#s-porte .ov-v'); if(!v) return; v.querySelector('img').insertAdjacentHTML('afterend','<svg class="ov-a" viewBox="0 0 898 837" aria-hidden="true">'+AIG+'</svg>'); const c=d3(reste()[0]); v.querySelectorAll('.ov-j text:not(.j)').forEach((t,i)=>{ t.textContent=c[i]; }); }
  if(document.readyState==='loading') document.addEventListener('DOMContentLoaded',debut); else debut();
})();
