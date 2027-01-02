/* Ce que le couple ecrit dans Union (demande d'Arthur, 1er janv. 2027) : Union le pose sur le cadre de la page (data-contenu, provence/content.ts). Ce qui est ecrit la-bas remplace les mots de la maquette ; ce qui n'y est pas ecrit, ou la page ouverte seule, garde ceux de Margot. Les dessins ne changent pas.
   ContenuProvence : { carte:{celebration,dates,place,mot}, lieu:{nom,adresse,intro,montre}, moments:[{scene,jour,titre}], trajets:{auto,train,avion}, dormir:{venturi,arc,logement,domaine}, tenue:{code,note,couleurs:[{c,n}]}, faq:[{q,r}], reponse:{titre,phrase,oui,peut,non}, ceremonie (l'instant, pour les compteurs), mots (langue.js) }, tout facultatif. faq : une liste (vide : les questions de Margot) remplit la feuille de la boite a gants ; null, ou rien, la laisse fermee.
   Charge avant les autres scripts ; PoseContenu() est appele juste avant week-end.js, qui lit la liste des moments. */
(function(){
  let C={}; try{ C=JSON.parse((window.frameElement&&window.frameElement.dataset.contenu)||'{}')||{}; }catch(_){ C={}; }
  window.ContenuProvence=C;
  /* ce que le couple montre de l'adresse (Union, « Adresse visible par les invites ») : le nom du lieu, la ville, la rue. Les mots et les dessins de Margot qui en diraient plus s'effacent (ici, carte-pliee.js, tableau.js). La page ouverte seule montre tout */
  const M=(C.lieu||{}).montre, L=window.LieuProvence={nom:!M||M==='venue'||M==='full',ville:!M||M==='partial'||M==='venue'||M==='full',rue:!M||M==='full'};
  const q=s=>document.querySelector(s), nb=t=>t.replace(/ ([!?:;»])/g,'\u202f$1').replace(/« /g,'«\u202f');
  /* toujours du texte, jamais du HTML : une ligne vide separe deux paragraphes */
  const ecrit=(e,t)=>{ e.textContent=''; nb(t).split('\n').forEach((l,i)=>{ if(i) e.appendChild(document.createElement('br')); e.appendChild(document.createTextNode(l)); }); e.classList.add('ecrit'); };
  window.ParagraphesProvence=(e,t)=>{ e.textContent=''; t.split(/\n\s*\n/).forEach(x=>{ const p=document.createElement('p'); ecrit(p,x.trim()); e.appendChild(p); }); };
  /* un texte plus long que la place du dessin : il se resserre, jusqu'a tenir */
  const tient=(e,haut)=>{ for(let k=1;k>.45;k-=.05){ e.style.setProperty('--tient',k.toFixed(2)); if(e.scrollHeight<=haut()+1&&e.scrollWidth<=e.clientWidth+1) return; } };
  const suit=(e,haut)=>{ const f=()=>{ if(e.clientWidth) tient(e,haut); }; new ResizeObserver(f).observe(e.parentElement); if(document.fonts&&document.fonts.ready) document.fonts.ready.then(f); };
  window.TientProvence=suit;
  window.PoseContenu=function(){
    const carte=C.carte||{}, lieu=C.lieu||{}; let mots=false;
    [['celebration','.fpe-i'],['dates','.fpe-d'],['place','.fpe-p'],['mot','.fpe-v em']].forEach(([k,s])=>{ const e=q(s); if(e&&carte[k]){ ecrit(e,carte[k]); e.closest('p').classList.add('ecrit'); mots=true; } });
    if(mots){ const t=q('.fpe-t'); t.classList.add('ecrit'); suit(t,()=>t.parentElement.clientHeight*.43); }   /* plus bas, la photo */
    const nom=q('.dm-t'), ad=q('.dm-p'), intro=q('.dm-txt .dm-l');
    if(lieu.nom){ ecrit(nom,lieu.nom); suit(nom,()=>1e4); } else if(!L.nom) nom.textContent=Lg('Domaine');
    if(lieu.adresse) ecrit(ad,lieu.adresse); else if('adresse' in lieu) ad.textContent='';   /* le couple ne la montre pas */
    if(lieu.intro) ecrit(intro,lieu.intro);
    /* le deroule : quatre scenes dessinees, toujours la ; une scene sans moment passe sans mot */
    if(C.moments&&C.moments.length){ const wk=q('#s-weekend'); wk.textContent=''; let jour=null, ul=null;
      C.moments.forEach(m=>{ if(!ul||m.jour!==jour){ jour=m.jour; const d=document.createElement('div'); d.className='day'; d.innerHTML='<div class="day-head"><h3></h3></div><ul class="events"></ul>'; d.querySelector('h3').textContent=jour; ul=d.querySelector('ul'); wk.appendChild(d); }
        const li=document.createElement('li'); li.className='ev'; li.dataset.scene=m.scene; if(!m.titre) li.hidden=true; const h=document.createElement('h4'); h.textContent=nb(m.titre||''); li.appendChild(h); ul.appendChild(li); }); }
  };
})();
