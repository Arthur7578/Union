/* Le pont entre le carton-reponse et Union (30 dec. 2026, refait le 31 pour la boite a gants) : la page est servie dans un cadre, sur le meme site. Union dit si l'on peut repondre et ce que l'invite a deja repondu ; le carton lui rend sa reponse et attend de savoir si elle est enregistree. Dans Union seulement (vers-union.py). L'ancien pont, avec le livre : sauvegardes/pont-du-livre/
   Recu   : {voyage:'config', ouvert, bientot, relais, reponse:statut|null}, {voyage:'recu', n, statut|null}
   Envoye : {voyage:'pret'}, {voyage:'reponse', n, statut}, {voyage:'relais', n, statut} */
(function(){
  const DIT={attending:'Oui, avec joie !',declined:'Non, malheureusement',maybe:'Peut-être'}, CLE={'Oui, avec joie !':'attending','Non, malheureusement':'declined'};
  const seul=window.parent===window, attente=new Map(); let C=null, n=0;
  const dit=m=>window.parent.postMessage(m,location.origin);
  const demande=(m,ms)=>new Promise((ok,non)=>{ if(seul) return non(new Error('seul')); const id=++n; attente.set(id,ok); dit(Object.assign({n:id},m)); if(ms) setTimeout(()=>{ if(attente.delete(id)) non(new Error('delai')); },ms); });
  addEventListener('message',e=>{ if(e.source!==window.parent||e.origin!==location.origin||!e.data) return; const m=e.data;
    if(m.voyage==='config') C=m;
    if(m.voyage==='recu'&&attente.has(m.n)){ const ok=attente.get(m.n); attente.delete(m.n); ok(m.statut||null); } });
  window.VoyageUnion={
    /* pourquoi on ne peut pas repondre maintenant, ou null */
    ferme(){ return !C?'Ouvre le lien de ton invitation<br>pour nous répondre.':C.ouvert?null:C.bientot?'Tu pourras bientôt nous répondre ici.':'Les réponses sont closes.<br>Écris-nous directement\u202f!'; },
    /* la reponse deja enregistree */
    deja(){ return C&&DIT[C.reponse]||null; },
    /* rend la reponse enregistree. null : le formulaire d'Union, qui prend la suite quand il a plus a demander (foyer, questions du couple, invite pas encore reconnu), a ete referme sans repondre. Erreur : rien n'est parti */
    envoie(r){ const statut=CLE[r.presence]; if(C&&C.relais) return demande({voyage:'relais',statut}).then(s=>DIT[s]||null); return demande({voyage:'reponse',statut},20000).then(s=>{ if(!s) throw new Error('refus'); return DIT[s]; }); } };
  if(!seul) dit({voyage:'pret'});
})();
