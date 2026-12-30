/* Le pont entre le livre et Union (30 dec. 2026) : la page est servie dans un cadre, sur le meme site. Union envoie qui est l'invite, le livre lui rend sa reponse et attend de savoir si elle est enregistree. Charge avant depart.js, dans Union seulement (vers-union.py).
   Recu  : {voyage:'config', ouvert, bientot, peutEtre, relais, compagnons:[{id,prenom}], reponse:{statut,compagnons:{id:statut}}}, {voyage:'recu', n, statut|null}
   Envoye : {voyage:'pret'}, {voyage:'reponse', n, statut, compagnons, arrivee, trajet, places, note}, {voyage:'relais', n, statut} */
(function(){
  const DIT={attending:'Oui, avec joie !',declined:'Non, malheureusement',maybe:'Je ne sais pas encore'}, CLE={'Oui, avec joie !':'attending','Non, malheureusement':'declined','Je ne sais pas encore':'maybe'};
  const seul=window.parent===window, attente=new Map(); let C=null, n=0, base=null;
  const dit=m=>window.parent.postMessage(m,location.origin);
  const demande=(m,ms)=>new Promise((ok,non)=>{ if(seul) return non(); const id=++n; attente.set(id,ok); dit(Object.assign({n:id},m)); if(ms) setTimeout(()=>{ if(attente.delete(id)) non(); },ms); });
  addEventListener('message',e=>{ if(e.source!==window.parent||e.origin!==location.origin||!e.data) return; const m=e.data;
    if(m.voyage==='config') C=m;
    if(m.voyage==='recu'&&attente.has(m.n)){ const ok=attente.get(m.n); attente.delete(m.n); ok(m.statut||null); } });
  window.VoyageUnion={ fait:false,
    /* les pages du livre, selon l'invite : une par personne de son foyer, « Je ne sais pas encore » si les maries l'acceptent */
    adapte(Q){
      if(!base) base={venir:Q.venir}; Object.keys(Q).forEach(k=>{ if(/^(oui|peut)-\d+$/.test(k)) delete Q[k]; });
      if(!C||!C.ouvert){ Q.venir=Object.assign({},base.venir,{q:!C?'Ouvre le lien\nde ton invitation\npour nous répondre.':C.bientot?'Tu pourras bientôt\nnous répondre ici.':'Les réponses sont closes.\nÉcris-nous directement !',r:[]}); return null; }
      const L=C.compagnons||[], peut=C.peutEtre, suite=(p,i,fin)=>i<L.length?p+'-'+i:fin;
      Q.venir=Object.assign({},base.venir,{r:base.venir.r.filter(r=>peut||(r[2]||r[0])!==DIT.maybe).map(r=>[r[0],r[1]==='jour'?suite('oui',0,'jour'):r[1]==='peut'?suite('peut',0,'peut'):r[1],r[2]])});
      L.forEach((p,i)=>['oui','peut'].forEach(x=>{ const v=suite(x,i+1,x==='oui'?'jour':'peut'); Q[x+'-'+i]={k:'foyer-'+p.id,q:p.prenom+' sera aussi\nde la fête ?',r:[['Avec joie !',v,DIT.attending],['À regret',v,DIT.declined]].concat(peut?[['Je ne sais pas encore',v]]:[])}; }));
      const R=C.reponse; if(!R||!DIT[R.statut]) return null; const rep={presence:DIT[R.statut]}; L.forEach(p=>{ const s=R.compagnons&&R.compagnons[p.id]; if(DIT[s]) rep['foyer-'+p.id]=DIT[s]; }); return rep; },
    /* quand Union a plus a demander que le livre (ajouter quelqu'un, lien de groupe, questions en plus), c'est son formulaire qui prend la suite */
    relais(v){ return C&&C.relais?demande({voyage:'relais',statut:CLE[v]}).then(s=>DIT[s]||null,()=>null):null; },
    envoie(rep){ const compagnons={}; Object.keys(rep).forEach(k=>{ if(k.startsWith('foyer-')) compagnons[k.slice(6)]=CLE[rep[k]]; });
      return demande({voyage:'reponse',statut:CLE[rep.presence],compagnons,arrivee:rep.arrivee||null,trajet:rep.trajet||null,places:rep.places||null,note:rep.note||null},20000).then(s=>{ if(!s) throw new Error('refus'); }); } };
  if(!seul) dit({voyage:'pret'});
})();
