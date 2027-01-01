/* La voiture du debut : jours restants au compteur. Et la feuille des questions, dans la boite a gants de « Prepare ton voyage » (conducteur.js). Dernier ecran avec radio et compteur a ouvrir : sauvegardes/avant-menage/ */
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
  /* zones dans la voiture (898 x 837), centre et largeur du meme objet dans le panneau (910 x 1728) */
  const Z={compteur:{n:'Compteur : jours avant le mariage',b:[196,240,140,140],c:[265.5,308.5,66],g:[453,597,440]},radio:{n:'Radio : notre chanson',b:[430,312,208,106],c:[533,367,90],g:[455,640,452]},questions:{n:'Boîte à gants : les questions qu’on nous pose',b:[636,288,242,118],c:[756,348,120],g:[455,900,440]}};
  const reste=()=>{ const s=Math.max(0,Math.floor((GRAND-Date.now())/1000)); return [Math.floor(s/86400),Math.floor(s/3600)%24,Math.floor(s/60)%60,s%60]; }, d3=n=>String(Math.min(999,n)).padStart(3,'0'), d2=n=>String(n).padStart(2,'0');
  const calme=matchMedia('(prefers-reduced-motion:reduce)').matches, mk=(t,c,o)=>{ const e=document.createElement(t); if(c) e.className=c; o.appendChild(e); return e; };
  const zone=(o,n,b,f)=>{ const e=mk('button','ta-b',o); e.type='button'; e.setAttribute('aria-label',n); ['x','y','w','h'].forEach((k,i)=>e.style.setProperty('--'+k,b[i])); e.addEventListener('click',f); return e; };
  function place(t){ const ph=document.getElementById('phone'), W=ph.clientWidth, H=ph.clientHeight, e=Math.max(W/910,Math.min(H/1728,W/910*1.06)); let y=(H-1728*e)/2; y=Math.min(y,H-1575*e); t.e=e; t.x=(W-910*e)/2; t.y=y; t.style.setProperty('--p',e.toFixed(5)+'px'); t.style.setProperty('--tx',t.x.toFixed(2)+'px'); t.style.setProperty('--ty',y.toFixed(2)+'px'); }
  /* la feuille des questions : la meme sur le dernier ecran et dans « Prepare ton voyage » */
  function feuille(t,c,ferme){ const l=mk('ul','ta-q',c); QR.forEach(([q,r],i)=>{ const li=mk('li','',l), b=mk('button','',li), e=mk('p','',mk('div','',li)); b.type='button'; b.style.setProperty('--i',i); b.setAttribute('aria-label',q); b.setAttribute('aria-expanded','false'); mk('i','',b); e.textContent=nb(r); b.addEventListener('click',()=>{ const o=b.getAttribute('aria-expanded')!=='true'; l.querySelectorAll('button').forEach(x=>x.setAttribute('aria-expanded',o&&x===b)); l.classList.toggle('o',o); if(o) setTimeout(()=>{ const m=li.offsetTop+li.offsetHeight-l.clientHeight; if(m>l.scrollTop) l.scrollTo({top:m+4,behavior:calme?'auto':'smooth'}); },300); }); }); zone(c,'Fermer les questions',[726,220,108,108],ferme); t.bx=zone(c,'Retour à la voiture',[252,1442,404,112],ferme); }
  /* ouverte par conducteur.js quand la carte, les photos et la mallette ont ete vues */
  window.QuestionsVoyage=function(retour){ let t=null; const fais=()=>{ if(t) return; t=mk('div','ta voy',document.getElementById('phone')); t.setAttribute('role','dialog'); t.setAttribute('aria-modal','true'); t.setAttribute('aria-label','Les questions qu’on nous pose'); const c=mk('div','ta-c',t), i=mk('img','',c); i.alt=''; i.decoding='async'; i.src='ta-questions.webp'; feuille(t,c,retour); place(t); addEventListener('resize',()=>place(t)); };
    return { charge(){ setTimeout(fais,900); }, montre(v){ fais(); if(v){ place(t); t.querySelectorAll('.ta-q button').forEach(b=>b.setAttribute('aria-expanded','false')); const l=t.querySelector('.ta-q'); l.classList.remove('o'); l.scrollTop=0; } t.classList.toggle('la',v); document.getElementById('screen').inert=v; if(v) setTimeout(()=>t.bx.focus({preventScroll:true}),60); } }; };
  const AIG='<g class="aig"><path d="M249.5 318L265 303.9L302 285.8L267.3 311.9Z"/><circle cx="266" cy="308" r="5.2"/><circle cx="266" cy="308" r="2" class="pt"/></g>';
  /* premier ecran : le compteur est la, mais rien ne bouge */
  function debut(){ const v=document.querySelector('#s-porte .ov-v'); if(!v) return; v.querySelector('img').insertAdjacentHTML('afterend','<svg class="ov-a" viewBox="0 0 898 837" aria-hidden="true">'+AIG+'</svg>'); const c=d3(reste()[0]); v.querySelectorAll('.ov-j text:not(.j)').forEach((t,i)=>{ t.textContent=c[i]; }); }
  if(document.readyState==='loading') document.addEventListener('DOMContentLoaded',debut); else debut();
})();
