/* Le pont entre le carton-reponse et Union (30 dec. 2026, refait le 31 pour la boite a gants, puis pour les questions) : la page est servie dans un cadre, sur le meme site. Union dit qui est l'invite, ce qu'il a deja repondu et les questions des maries ; le carton (questions.js) rend les reponses et attend de savoir si elles sont enregistrees. Dans Union seulement (vers-union.py).
   Recu   : {provence:'config', ouvert, bientot, relais, invite}, {provence:'recu', n, ...}
   Envoye : {provence:'pret'}, {provence:'reponse', n, statut, compagnons, reponses}, {provence:'ajout', n, genre, prenom, nom, force}, {provence:'relais', n, statut} */
(function(){
  const seul=window.parent===window, attente=new Map(); let C=null, n=0;
  const dit=m=>window.parent.postMessage(m,location.origin);
  const demande=(m,ms)=>new Promise((ok,non)=>{ if(seul) return non(new Error('seul')); const id=++n; attente.set(id,ok); dit(Object.assign({n:id},m)); if(ms) setTimeout(()=>{ if(attente.delete(id)) non(new Error('delai')); },ms); });
  addEventListener('message',e=>{ if(e.source!==window.parent||e.origin!==location.origin||!e.data) return; const m=e.data;
    if(m.provence==='config') C=m;
    if(m.provence==='recu'&&attente.has(m.n)){ const ok=attente.get(m.n); attente.delete(m.n); ok(m); } });
  window.ProvenceUnion={
    /* pourquoi on ne peut pas repondre maintenant, ou null */
    ferme(){ return !C?Lg('Ouvre le lien de ton invitation<br>pour nous répondre.'):C.ouvert?null:C.bientot?Lg('Tu pourras bientôt nous répondre ici.'):Lg('Les réponses sont closes.<br>Écris-nous directement\u202f!'); },
    /* l'invite et ses questions. relais : le carton ne pose que la premiere, le formulaire d'Union prend la suite (invite pas encore reconnu, question que le carton ne sait pas poser) */
    invite(){ const I=C&&C.invite; return I?Object.assign({relais:!!C.relais},I):{relais:true,id:'',prenom:'',peutEtre:false,questions:[],compagnons:[],ajout:{},statut:null,statuts:{},reponses:{}}; },
    /* {id, plus} une fois la personne ajoutee, ou {candidats:[noms]} si quelqu'un lui ressemble deja */
    ajoute(p){ return demande(Object.assign({provence:'ajout'},p),20000).then(m=>{ if(!m.id&&!m.candidats) throw new Error('refus'); if(m.id){ const I=C.invite; I.compagnons=I.compagnons.concat({id:m.id,prenom:p.prenom}); I.ajout=m.ajout; return {id:m.id,plus:m.ajout.enfant}; } return m; }); },
    /* rend la reponse enregistree. null : le formulaire d'Union a ete referme sans repondre. Erreur : rien n'est parti */
    envoie(r){ if(C&&C.relais) return demande({provence:'relais',statut:r.statut}).then(m=>m.statut||null); return demande({provence:'reponse',statut:r.statut,compagnons:r.compagnons,reponses:r.reponses},20000).then(m=>{ if(!m.statut) throw new Error('refus'); Object.assign(C.invite,{statut:r.statut,statuts:r.compagnons,reponses:r.reponses}); return m.statut; }); } };
  if(!seul) dit({provence:'pret'});
})();
