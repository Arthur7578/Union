/* Les questions du carton-reponse (demande de Margot, 31 dec.) : celles du formulaire d'Union, dans le meme ordre, une a la fois sur le carton de la boite a gants. L'invite, ses questions a lui, puis chaque personne qui vient avec lui (et les questions pour elle si elle vient), puis « Quelqu'un d'autre t'accompagne ? » si les maries l'autorisent. Un non : seulement le petit mot, jamais les allergies.
   Dans Union, tout vient de la (window.ProvenceUnion.invite, pont.js) ; seule, la page montre un exemple, Claire et Laurent. Ouvert par portail.js : QuestionsRsvp(K, { mot, fin, la }) -> { ouvre, oublie, reponse }. fin(reponse) quand la derniere question est passee. */
(function(){
  const EXEMPLE={id:'claire',prenom:'Claire',choix:['attending','maybe','declined'],regime:'regime',questions:[{id:'regime',kind:'comment',titre:Lg('Des allergies ou un régime particulier ?')},{id:'mot',kind:'comment',titre:Lg('Autre chose que tu aimerais nous signaler ?')}],compagnons:[{id:'laurent',prenom:'Laurent'}],ajout:{},statut:null,statuts:{},reponses:{}};
  const OUI='attending', NON='declined', PEUT='maybe', fine=t=>t.replace(/ ([?!:;])/g,'\u202f$1'), calme=matchMedia('(prefers-reduced-motion:reduce)').matches;
  window.QuestionsRsvp=function(K,o){
    const $=q=>K.querySelector(q), h3=$('h3'), qui=$('.pe-w'), corps=$('.pe-c'), ct=$('.pe-n'), av=$('.pe-v'); let C=null, R=null, ici='attend', ajout=null, nom=['',''], semble=null, prise=false, tm=0;
    const vient=s=>s===OUI||s===PEUT, plein=v=>Array.isArray(v)?v.length>0:!!(v&&v.trim());
    /* les reponses proposees, dans l'ordre et avec les mots des maries (le formulaire de reponse, dans Union) ; chaque texte reste attache a sa reponse */
    const SR=ContenuProvence.reponse||{}, DIT={[OUI]:SR.oui||Lg('Oui, avec joie !'),[PEUT]:SR.peut||Lg('Je ne sais pas encore'),[NON]:SR.non||Lg('Non, malheureusement')}, choix=()=>C.choix.map(s=>[s,DIT[s]]);
    /* la suite des questions, selon ce qui est deja repondu */
    function suite(){ const L=[{c:'attend'}]; if(!R.statut) return L; const seul=!C.compagnons.length, pour=(id,p,qs)=>qs.forEach(q=>L.push({c:'q-'+id+'-'+q.id,q,id,p}));
      pour(C.id,seul||!vient(R.statut)?'':Lg('Pour toi'),vient(R.statut)?C.questions:C.questions.filter(q=>q.id!==C.regime)); if(!vient(R.statut)) return L;
      C.compagnons.forEach(p=>{ L.push({c:'avec-'+p.id,avec:p}); if(vient(R.compagnons[p.id])) pour(p.id,Lg('Pour ')+p.prenom,C.questions); });
      if(C.ajout.partenaire||C.ajout.enfant){ L.push({c:'ajout'}); if(ajout==='partner'||ajout==='child'){ L.push({c:'nom'}); if(semble) L.push({c:'semble'}); } } return L; }
    /* {prenom} dans une question reecrite ; personne de connu : elle se dit sans */
    const prenom=(t,p)=>{ const r=t.replace(/\{[^{}]*\}/g,p||'').replace(/^[\s,]+/,'').replace(/ {2,}/g,' '); return r.charAt(0).toUpperCase()+r.slice(1); };
    const rang=L=>Math.max(0,L.findIndex(e=>e.c===ici));
    const el=(t,c,p)=>{ const e=document.createElement(t); if(c) e.className=c; p.appendChild(e); return e; };
    const SVG='<svg viewBox="0 0 30 30" aria-hidden="true"><circle cx="15" cy="15" r="12.500"/><path pathLength="1" d="M8 14.500C10.500 16.500 12 18.700 13.200 21C16.500 13 21.500 6.500 30 .5"/></svg>';
    /* des reponses a cocher ; multi : plusieurs a la fois */
    function coches(opts,valeur,prend,multi){ corps.setAttribute('role',multi?'group':'radiogroup'); const peint=()=>{ const v=valeur(); [...corps.children].forEach(b=>{ const q=multi?(v||[]).includes(b.dataset.v):v===b.dataset.v; b.classList.toggle('ok',q); b.setAttribute('aria-checked',String(q)); }); };
      opts.forEach(([v,t])=>{ const b=el('button','pe-o',corps); b.type='button'; b.dataset.v=v; b.setAttribute('role',multi?'checkbox':'radio'); b.innerHTML=SVG; el('span','',b).textContent=fine(t); b.addEventListener('click',()=>{ if(prise) return; o.mot(''); if(multi){ const l=valeur()||[]; prend(l.includes(v)?l.filter(x=>x!==v):l.concat(v)); } else prend(v); peint(); bouton(); }); }); peint(); }
    function ligne(long,v,prend,dit){ const e=el(long?'textarea':'input','pe-i',corps); if(!long) e.type='text'; e.maxLength=1000; e.value=v||''; e.setAttribute('aria-label',dit); e.autocomplete='off'; e.addEventListener('input',()=>{ prend(e.value); o.mot(''); bouton(); }); return e; }
    /* le bouton : Passer tant qu'une question facultative est vide, Envoyer sur la derniere, Passer et envoyer si elle est vide (retour d'Arthur) */
    function bouton(){ const L=suite(), i=rang(L), e=L[i], q=e.q, vide=q?!plein(R.reponses[e.id]&&R.reponses[e.id][q.id]):e.avec?!R.compagnons[e.avec.id]:e.c==='ajout'?!ajout:false, manque=e.c==='attend'?!R.statut:e.c==='nom'?!nom[0].trim():e.c==='semble'?!semble.choix:vide&&q&&q.requis;
      const fin=i===L.length-1&&R.statut&&!C.relais&&e.c!=='nom'&&e.c!=='semble'; /* apres un prenom, d'autres questions suivent */
      ct.textContent=fin?(vide&&!manque?Lg('Passer et envoyer'):Lg('Envoyer')):vide&&!manque?Lg('Passer'):Lg('Continuer'); ct.classList.toggle('prete',!manque&&!vide); }
    function dessine(){ const L=suite(), i=rang(L), e=L[i], q=e.q; ici=e.c; corps.textContent=''; corps.removeAttribute('role'); av.hidden=i===0; qui.textContent=''; let t, large=true, trois=false, lignes=null;
      if(e.c==='attend'||e.avec){ const op=choix(); large=false; trois=op.length>2; const sa=PhraseProvence(e.avec?'{prénom} nous rejoindra ?':'{prénom}, seras-tu des nôtres ?'), pers=e.avec?e.avec.prenom:C.prenom; if(sa) t=prenom(sa,pers); if(e.avec){ if(!sa) lignes=[LangueProvence==='en'?'Will '+e.avec.prenom:e.avec.prenom,Lg('nous rejoindra ?')]; coches(op,()=>R.compagnons[e.avec.id],v=>{ R.compagnons[e.avec.id]=v; }); } else { if(!sa) lignes=C.prenom?[C.prenom+Lg(', seras-tu'),Lg('des nôtres ?')]:[Lg('Seras-tu'),Lg('des nôtres ?')]; coches(op,()=>R.statut,v=>{ R.statut=v; }); } }
      else if(q){ const r=R.reponses[e.id]||(R.reponses[e.id]={}); t=q.titre; qui.textContent=[e.p,q.kind==='multi'?Lg('Plusieurs choix possibles'):''].filter(Boolean).join(' · '); if(q.kind==='single'||q.kind==='multi') coches(q.options.map(p=>[p.id,p.nom]),()=>r[q.id],v=>{ r[q.id]=v; },q.kind==='multi'); else ligne(q.kind!=='short',r[q.id],v=>{ r[q.id]=v; },[q.titre,e.p].filter(Boolean).join(' ')); }
      else if(e.c==='ajout'){ t=Lg('Quelqu’un d’autre t’accompagne ?'); coches([].concat(C.ajout.partenaire?[['partner',Lg('Mon ou ma partenaire')]]:[],C.ajout.enfant?[['child',Lg('Un enfant')]]:[],[['none',Lg('Non, c’est tout')]]),()=>ajout,v=>{ ajout=v; semble=null; }); }
      else if(e.c==='nom'){ t=ajout==='partner'?Lg('Comment s’appelle ton ou ta partenaire ?'):Lg('Comment s’appelle l’enfant ?'); [Lg('Prénom'),Lg('Nom (facultatif)')].forEach((p,j)=>{ const n=ligne(false,nom[j],v=>{ nom[j]=v; semble=null; },p); n.placeholder=p; }); }
      else { t=Lg('Déjà sur la liste : ')+semble.noms.join(', ')+' ?'; coches([['force',Lg('Ajouter quand même')],['annule',Lg('Ne pas ajouter')]],()=>semble.choix,v=>{ semble.choix=v; }); }
      K.classList.toggle('large',large); K.classList.toggle('trois',trois); K.classList.toggle('noms',e.c==='nom'); h3.textContent=''; if(lignes) lignes.forEach((l,j)=>{ if(j) el('br','',h3); h3.append(fine(l)); }); else h3.textContent=fine(t); h3.classList.toggle('net',!!lignes);
      /* un prenom ou une question longs : l'ecriture se resserre plutot que de deborder */
      let z=1; h3.style.setProperty('--z',z); while(z>.55&&(h3.scrollWidth>h3.clientWidth+1||!large&&!lignes&&h3.scrollHeight>h3.clientHeight+3||large&&h3.offsetHeight>o.cran()*(z>.75?17:30))){ z-=.05; h3.style.setProperty('--z',z.toFixed(2)); } corps.scrollTop=0; taille(); bouton(); }
    /* la hauteur du carton (demande d'Arthur, 2 janv.) : les reponses sont en liste, une par ligne. Quand elles ne tiennent pas, le carton monte (--x), jusque sous « Retour » ; au-dela, la liste defile, et son bas s'efface pour le dire */
    function taille(){ if(!C) return; const k=o.cran(), haut=K.classList.contains('large')?Math.max(28*k,9*k+h3.offsetHeight+3*k):24*k, place=63*k-haut;
      corps.style.maxHeight='none'; const veut=corps.scrollHeight+3*k, x=Math.max(0,Math.min(o.libre(),veut-place)); K.style.setProperty('--x',x.toFixed(1)+'px'); corps.style.top=haut.toFixed(1)+'px'; corps.style.maxHeight=(place+x-2*k).toFixed(1)+'px'; corps.classList.toggle('defile',veut>place+x+1); bas(); }
    const bas=()=>{ const f=!corps.classList.contains('defile')||corps.scrollTop+corps.clientHeight>=corps.scrollHeight-4; corps.classList.toggle('fin',f); K.classList.toggle('encore',!f); }; corps.addEventListener('scroll',bas,{passive:true});
    function va(c){ ici=c; prise=true; if(K.contains(document.activeElement)) document.activeElement.blur(); clearTimeout(tm); const f=()=>{ dessine(); K.classList.remove('tourne'); prise=false; h3.focus({preventScroll:true}); }; if(calme) return f(); K.classList.add('tourne'); tm=setTimeout(f,200); }
    async function ajoute(force){ const U=window.ProvenceUnion; prise=true; let r; try{ r=await U.ajoute({genre:ajout,prenom:nom[0].trim(),nom:nom[1].trim(),force}); }catch(_){ r=null; } prise=false; if(!o.la()) return;
      if(!r){ o.mot(Lg('Oups, ça n’a pas marché. Réessaie\u202f!')); return; } if(r.candidats){ semble={noms:r.candidats,choix:null}; return va('semble'); }
      if(ajout==='partner') C.ajout.partenaire=false; else if(r.plus===false) C.ajout.enfant=false; if(!C.compagnons.some(p=>p.id===r.id)) C.compagnons.push({id:r.id,prenom:nom[0].trim()}); ajout=null; nom=['','']; semble=null; va('avec-'+r.id); }
    ct.addEventListener('click',()=>{ if(prise||!o.ouvert()) return; const L=suite(), i=rang(L), e=L[i]; o.mot('');
      if(e.c==='attend'&&!R.statut) return o.mot(Lg('Coche d’abord ta réponse.')); if(e.q&&e.q.requis&&!plein(R.reponses[e.id][e.q.id])) return o.mot(Lg('Il nous faut une réponse ici.'));
      if(e.c==='nom'){ if(!nom[0].trim()) return o.mot(Lg('Il nous faut son prénom.')); return ajoute(false); } if(e.c==='semble'){ if(!semble.choix) return o.mot(Lg('Choisis une des deux réponses.')); if(semble.choix==='force') return ajoute(true); semble=null; ajout='none'; nom=['','']; return va('ajout'); }
      if(K.contains(document.activeElement)) document.activeElement.blur(); if(C.relais||i===L.length-1) o.fin(reponse()); else va(L[i+1].c); });
    av.addEventListener('click',()=>{ if(prise||!o.ouvert()) return; const L=suite(), i=rang(L); o.mot(''); if(i>0) va(L[i-1].c); });
    K.addEventListener('keydown',e=>{ if(e.key==='Enter'&&e.target.tagName==='INPUT'){ e.preventDefault(); ct.click(); } });
    const reponse=()=>JSON.parse(JSON.stringify(R));
    return { /* le formulaire d'Union a pu changer la reponse */ regle(v){ if(R) R.statut=v; }, oublie(){ clearTimeout(tm); C=R=null; ajout=semble=null; nom=['','']; ici='attend'; prise=false; K.classList.remove('tourne','large','trois','noms','encore'); }, taille,
      /* a chaque ouverture de l'enveloppe : la premiere question, les reponses deja donnees restent cochees */
      ouvre(){ const U=window.ProvenceUnion; if(!C){ C=JSON.parse(JSON.stringify(U?U.invite():EXEMPLE)); R={statut:choix().some(c=>c[0]===C.statut)?C.statut:null,compagnons:Object.assign({},C.statuts),reponses:C.reponses||{}}; } ici='attend'; ajout=semble=null; dessine(); } };
  };
})();
