/* La langue de la page (demande d'Arthur, 2 janv. 2027). Union la donne sur le cadre (data-langue) ; seule, la page lit ?langue=en. En francais, rien ne change : tout reste ecrit la ou Margot l'a ecrit. En anglais, Lg() rend la traduction de ce qui est ici, et Im() le dessin dont les mots sont en anglais (-en.webp).
   Un texte qui change dans la page change aussi ici : sinon il reste en francais, et couple-provence-content.spec.ts le signale.
   Charge avant tous les autres scripts ; PoseLangue() traduit ensuite ce qui est ecrit dans index.html. */
(function(){
  const cadre=(()=>{ try{ return window.frameElement; }catch(_){ return null; } })();
  const lg=((cadre&&cadre.dataset.langue)||new URLSearchParams(location.search).get('langue'))==='en'?'en':'fr', en=lg==='en';
  const EN={
    /* la cle, l'enveloppe */
    'Invitation Margot et Arthur':'Margot and Arthur’s invitation',
    'Ouverture de l’invitation':'Opening the invitation',
    'Touche la clé pour démarrer la voiture':'Tap the key to start the car',
    'Accompagne-nous<br>dans ce beau voyage':'Come with us<br>on this lovely journey',
    'Touche la clé pour démarrer.':'Tap the key to start.',
    'Avec le son, c’est encore mieux.':'Even better with the sound on.',
    'Bienvenue à bord':'Welcome aboard',
    'On a quelque chose à te dire':'We have something to tell you',
    'Ouvre l’enveloppe posée sur le siège.':'Open the envelope on the seat.',
    'Taper sur l’enveloppe pour ouvrir l’invitation':'Tap the envelope to open the invitation',
    'Touche le cachet pour l’ouvrir':'Tap the seal to open it',
    'Couper le son':'Turn the sound off', 'Activer le son':'Turn the sound on',
    /* le faire-part */
    'Le faire-part':'The invitation',
    'Margot et Arthur':'Margot & Arthur',
    'T’invitent à célébrer leur mariage':'Invite you to their wedding',
    'Du 11 au 13 juin 2027':'11 to 13 June 2027',
    'Tu occupes une place<br>particulière dans notre histoire.':'You hold a special<br>place in our story.',
    'Ta présence rendra<br>ces trois jours inoubliables.':'Having you there will make<br>these three days unforgettable.',
    'Margot et Arthur s’embrassent':'Margot and Arthur kissing',
    'Fais<br>défiler':'Scroll<br>down', 'Voir la suite du faire-part':'See the rest of the invitation',
    'Gratte ici':'Scratch here', 'pour découvrir la photo':'to reveal the photo',
    'Gratter pour découvrir la photo':'Scratch to reveal the photo', 'Prendre la photo à gratter':'Pick up the photo to scratch', 'Reprendre la photo':'Pick up the photo again', 'Retourner la photo':'Turn the photo over',
    'Appuie sur la photo':'Tap the photo', 'Découvrir le domaine':'Discover the estate', 'Retour au faire-part':'Back to the invitation', 'Retour':'Back',
    /* le domaine, le week-end */
    'Le domaine et le déroulé du week-end':'The estate and the weekend’s programme',
    'Rendez-vous au':'Join us at', 'Domaine':'The estate',
    'C’est ici, en Provence,<br>que nous célébrerons notre mariage,<br>pendant trois jours.<br>Tu peux arriver le vendredi ou le samedi.<br>Les festivités continueront le dimanche.':'This is where, in Provence,<br>we will celebrate our wedding,<br>for three days.<br>You can arrive on Friday or Saturday.<br>The festivities carry on through Sunday.',
    'Fais glisser, on t’emmène !':'Swipe, we’ll take you there!', 'Avancer vers le déroulé du week-end':'On to the weekend’s programme',
    'Le déroulé du week-end':'The weekend', '11, 12 et 13 juin 2027':'11, 12 and 13 June 2027',
    'Vendredi 11 juin':'Friday 11 June', 'Samedi 12 juin':'Saturday 12 June', 'Dimanche 13 juin':'Sunday 13 June',
    'Pétanque et dîner':'Pétanque and dinner', 'Cérémonie':'Ceremony', 'Dîner et fête':'Dinner and party', 'Brunch, piscine et beach-volley':'Brunch, pool and beach volleyball',
    /* au volant */
    'Prépare ton voyage':'Plan your journey', 'Touche les étiquettes<br>pour tout découvrir.':'Tap the labels<br>to explore everything.',
    'Alors, tu nous rejoins ?':'So, will you join us?', 'Tourne la clé<br>pour démarrer la voiture.':'Turn the key<br>to start the car.',
    'Continue ta découverte,<br>ou touche la clé pour prendre la route.':'Keep exploring,<br>or tap the key to hit the road.',
    'Les photos : où dormir':'The photos: where to stay', 'La mallette : le dress code':'The suitcase: the dress code', 'La carte : comment venir':'The map: getting there', 'La clé : prendre la route':'The key: hit the road',
    'La boîte à gants : fermée pour l’instant':'The glove box: closed for now', 'La boîte à gants s’ouvre après<br>la carte, les photos et la mallette.':'The glove box opens after<br>the map, the photos and the suitcase.',
    'La boîte à gants : les questions qu’on nous pose':'The glove box: the questions we get asked', 'La boîte à gants vient de s’ouvrir :<br>on y répond à tes questions.':'The glove box just opened:<br>your questions are answered there.', 'Tes questions':'Your questions',
    'Démarrer':'Start', 'JOURS':'DAYS', 'Retour à la voiture':'Back to the car', 'Retour au week-end':'Back to the weekend',
    'Les questions qu’on nous pose':'The questions we get asked', 'Fermer les questions':'Close the questions',
    'Où se trouve le domaine ?':'Where is the estate?', 'Au Domaine de la Pommé, 3173 Route de Saint-Maximin, à Trets, entre Aix-en-Provence et Saint-Maximin.':'At the Domaine de la Pommé, 3173 Route de Saint-Maximin, in Trets, between Aix-en-Provence and Saint-Maximin.',
    'À quelle heure dois-je arriver ?':'What time should I arrive?', 'Le vendredi, à partir de 18h. Le samedi, on t’accueille dès 16h : la cérémonie commence à 17h.':'On Friday, from 6 pm. On Saturday, we welcome you from 4 pm: the ceremony starts at 5 pm.',
    'Comment venir sans voiture ?':'How do I get there without a car?', 'En train (Marseille Saint-Charles, à 40 min), en avion (Marseille, à 45 min) ou en covoiturage.':'By train (Marseille Saint-Charles, 40 min away), by plane (Marseille, 45 min away) or by sharing a car.',
    'Où puis-je dormir ?':'Where can I stay?', 'À l’hôtel Mount Ventùri ou Vallée de l’Arc, ou dans un logement tout près.':'At the Hôtel Mount Ventùri or Vallée de l’Arc, or in a place nearby.',
    'Comment rentrer après la soirée ?':'How do I get back after the party?', 'Notre chauffeur te ramène à ton hôtel, ou à ton logement s’il est tout près. Premiers retours dès 1h.':'Our driver takes you back to your hotel, or to where you’re staying if it’s close by. First rides from 1 am.',
    'Comment dois-je m’habiller ?':'What should I wear?', 'Élégant et estival, dans les nuances de la Provence. Le blanc, on le laisse à Margot.':'Elegant and summery, in the colours of Provence. We’re leaving white to Margot.',
    'Que prévoir pour le dimanche ?':'What should I bring for Sunday?', 'Ton maillot ! Brunch, piscine et beach-volley toute la journée.':'Your swimsuit! Brunch, pool and beach volleyball all day.',
    'Et si j’ai des allergies alimentaires ?':'What if I have food allergies?', 'Écris-le-nous dans le petit mot de ta réponse.':'Tell us in the note that comes with your reply.',
    'Puis-je modifier ma réponse ?':'Can I change my reply?', 'Oui, jusqu’au 12 mai 2027.':'Yes, until 12 May 2027.',
    /* ou dormir */
    'Où dormir ?':'Where to stay', 'Faire défiler les cartes':'Browse the cards', 'Carte précédente':'Previous card', 'Carte suivante':'Next card', 'En savoir plus : ':'Find out more: ',
    'Hôtel Mount Ventùri':'Hôtel Mount Ventùri', 'Hôtel Vallée de l’Arc':'Hôtel Vallée de l’Arc', 'Un Airbnb':'An Airbnb', 'Au domaine':'At the estate',
    '<p>Nous y avons réservé des chambres, à quelques minutes du domaine.</p><p>Tu peux réserver directement à l’hôtel, ou nous demander une chambre que tu nous régleras ensuite.</p>':'<p>We have set rooms aside here, a few minutes from the estate.</p><p>You can book directly with the hotel, or ask us for a room and pay us back afterwards.</p>',
    '<p>Tu peux aussi choisir un Airbnb ou un gîte. Préviens-nous, pour libérer une chambre à l’hôtel.</p><p>Reste près du domaine si tu souhaites profiter des éventuelles navettes.</p>':'<p>You can also choose an Airbnb or a holiday cottage. Let us know, so we can free up a hotel room.</p><p>Stay close to the estate if you’d like to use the shuttles, should we run some.</p>',
    '<p>Certaines personnes logeront directement au domaine.</p><p>Une fois toutes les réponses reçues, nous informerons les personnes concernées.</p>':'<p>Some guests will stay at the estate itself.</p><p>Once everyone has replied, we will let those guests know.</p>',
    /* le dress code */
    'Le dress code':'The dress code', 'Élégant, estival, aux couleurs de la Provence.':'Elegant and summery, in the colours of Provence.', 'Le blanc, on le laisse à Margot.':'We’re leaving white to Margot.',
    'Le dress code. Élégant, estival, aux couleurs de la Provence. Le blanc, on le laisse à Margot.':'The dress code. Elegant and summery, in the colours of Provence. We’re leaving white to Margot.',
    /* comment venir */
    'Comment venir ? En voiture, en train ou en avion':'Getting there: by car, by train or by plane', 'En voiture':'By car', 'En train':'By train', 'En avion':'By plane',
    '<p>Tu pourras te garer aussi bien au domaine qu’à ton hôtel.</p>':'<p>You can park at the estate as well as at your hotel.</p>',
    '<p>Arrête-toi à la gare de <span>Marseille Saint-Charles</span>. Tu seras à environ 40 minutes en taxi du domaine.</p>':'<p>Get off at <span>Marseille Saint-Charles</span> station. From there, the estate is about 40&nbsp;minutes away by taxi.</p>',
    '<p>Tu peux aussi prendre le car : la <span>ligne 64</span> va directement à Trets, en un peu plus d’une heure.</p>':'<p>You can also take the coach: <span>line&nbsp;64</span> goes straight to Trets, in just over an hour.</p>',
    '<p>Atterris à l’aéroport de <span>Marseille-Provence</span>. Tu seras à environ 45 minutes en taxi du domaine.</p>':'<p>Fly to <span>Marseille-Provence</span> airport. From there, the estate is about 45&nbsp;minutes away by taxi.</p>',
    'Fermer':'Close', 'Voir l’itinéraire':'See the route', 'Itinéraire en taxi':'Route by taxi', 'Itinéraire en car':'Route by coach',
    /* le portail */
    'Margot et Arthur devant le portail ouvert du domaine':'Margot and Arthur at the open gate of the estate',
    'Vous êtes arrivés !':'You have arrived!', 'On t’a laissé quelque chose<br>dans la boîte à gants.':'We left something for you<br>in the glove box.', 'Ouvre la boîte à gants,<br>on t’y a laissé quelque chose.':'Open the glove box,<br>we left something for you there.',
    'Tu vas nous manquer !':'We’ll miss you!', 'On pensera fort à toi.<br>Si tu changes d’avis, rouvre la boîte à gants.':'You’ll be in our thoughts.<br>If you change your mind, open the glove box again.',
    'On croise les doigts !':'Fingers crossed!', 'Dès que tu sais, rouvre la boîte à gants.':'As soon as you know, open the glove box again.',
    'On a hâte de te voir !':'We can’t wait to see you!', 'Touche le compteur ou la radio,<br>puis la clé pour entrer au domaine.':'Tap the dial or the radio,<br>then the key to drive in.', 'Démarrer la voiture et entrer au domaine':'Start the car and drive into the estate',
    'Ouvrir la boîte à gants':'Open the glove box', 'Ouvrir l’enveloppe pour nous répondre':'Open the envelope to reply', 'Ta réponse':'Your reply', 'Question précédente':'Previous question', 'Compteur : les jours avant le mariage':'Dial: days until the wedding',
    'À Margot &amp; Arthur':'To Margot &amp; Arthur',
    '12 juin 2027':'12 June 2027',
    'Merci d’être là !':'Thank you for being here!', 'Touche l’enveloppe<br>pour nous répondre.':'Tap the envelope<br>to reply.', 'Oups, ta réponse n’est pas partie. Réessaie !':'Oops, your reply didn’t go through. Try again!', 'À très vite !':'See you very soon!',
    'Ouvre le lien de ton invitation<br>pour nous répondre.':'Open your invitation link<br>to reply.', 'Tu pourras bientôt nous répondre ici.':'You’ll be able to reply here soon.', 'Les réponses sont closes.<br>Écris-nous directement !':'Replies are closed.<br>Write to us directly!',
    /* le carton-reponse */
    'Oui, avec joie !':'Yes, with joy!', 'Non, malheureusement':'No, unfortunately', 'Je ne sais pas encore':'I don’t know yet',
    'Pour toi':'For you', 'Pour ':'For ', 'Passer et envoyer':'Skip and send', 'Envoyer':'Send', 'Passer':'Skip', 'Continuer':'Continue', 'Plusieurs choix possibles':'You can pick several',
    ', seras-tu':', will you', 'Seras-tu':'Will you', 'des nôtres ?':'be joining us?', 'nous rejoindra ?':'be joining us?',
    'Quelqu’un d’autre t’accompagne ?':'Is anyone else coming with you?', 'Mon ou ma partenaire':'My partner', 'Un enfant':'A child', 'Non, c’est tout':'No, that’s everyone',
    'Comment s’appelle ton ou ta partenaire ?':'What is your partner’s name?', 'Comment s’appelle l’enfant ?':'What is the child’s name?', 'Prénom':'First name', 'Nom (facultatif)':'Last name (optional)',
    'Déjà sur la liste : ':'Already on the list: ', 'Ajouter quand même':'Add anyway', 'Ne pas ajouter':'Don’t add',
    'Oups, ça n’a pas marché. Réessaie !':'Oops, that didn’t work. Try again!', 'Coche d’abord ta réponse.':'Tick your answer first.', 'Il nous faut une réponse ici.':'We need an answer here.', 'Il nous faut son prénom.':'We need their first name.', 'Choisis une des deux réponses.':'Pick one of the two answers.',
    'Des allergies ou un régime particulier ?':'Any allergies or dietary needs?', 'Autre chose que tu aimerais nous signaler ?':'Anything else you’d like us to know?',
    /* le compteur et la radio */
    'Compteur : jours avant le mariage':'Dial: days until the wedding', 'Radio : notre chanson':'Radio: our song', 'Écouter For My Hand sur Spotify':'Listen to For My Hand on Spotify', 'For My Hand, Burna Boy feat. Ed Sheeran : écouter sur Spotify':'For My Hand, Burna Boy feat. Ed Sheeran: listen on Spotify', 'Tape sur le titre pour l’écouter sur Spotify':'Tap the title to listen on Spotify', 'Son de l’invitation':'Invitation sound'
  };
  const DESSINS=new Set(['cd-venturi','cd-arc','cd-logement','cd-domaine','cv-ouverte','cv-ouverte-sans','ma2-couvercle-nu','vo-carte','vo-photos','ta-compteur','ta-radio','ta-questions']);
  const net=t=>t.replace(/&nbsp;|[\u00a0\u202f]/g,' ');
  /* les phrases du dessin que les maries ont reecrites dans Union, et ce qu'Union sait (leurs noms, les dates) : {la phrase de Margot: la leur}. Toujours du texte : ni balise, ni guillemet qui fermerait un attribut ; un retour a la ligne reste un <br> la ou Margot en a mis un */
  let SES={}; try{ SES=JSON.parse((cadre&&cadre.dataset.contenu)||'{}').mots||{}; }catch(_){ SES={}; }
  const sien=!!Object.keys(SES).length, propre=(t,br)=>t.replace(/</g,'‹').replace(/>/g,'›').replace(/"/g,'”').replace(/ ([!?:;»])/g,'\u202f$1').replace(/\s*\n\s*/g,br?'<br>':' ');
  const mot=t=>{ const k=net(t), s=SES[k]; if(typeof s==='string') return propre(s,k.includes('<br>')); const r=en?EN[k]:undefined; return r===undefined?null:r; };
  /* une phrase qui n'est pas ecrite telle quelle dans la page (la question, avec le prenom) ; null si elle n'est pas reecrite */
  window.PhraseProvence=k=>typeof SES[k]==='string'?propre(SES[k],false):null;
  window.LangueProvence=lg;
  /* un texte, ou du HTML : entier s'il est connu, sinon ce qui s'ecrit entre les balises, puis les noms lus a voix haute */
  window.Lg=t=>{ if(!en&&!sien) return t; const r=mot(t); if(r!==null) return r; return t.replace(/>([^<>]+)</g,(a,x)=>{ const y=mot(x); return y===null?a:'>'+y+'<'; }).replace(/>((?:[^<>]|<br>)+)</g,(a,x)=>{ const y=mot(x); return y===null?a:'>'+y+'<'; }).replace(/(aria-label|alt)="([^"]*)/g,(a,k,x)=>{ const y=mot(x); return y===null?a:k+'="'+y; }); };
  window.Im=u=>en&&DESSINS.has(u.replace('.webp',''))?u.replace('.webp','-en.webp'):u;
  document.documentElement.lang=lg;
  window.PoseLangue=()=>{ if(!en&&!sien) return; document.title=Lg(document.title);
    document.querySelectorAll('#phone *').forEach(e=>{ ['aria-label','alt'].forEach(k=>{ const v=e.getAttribute(k); if(v) e.setAttribute(k,Lg(v)); }); const r=e.innerHTML&&mot(e.innerHTML); if(r) e.innerHTML=r; else e.childNodes.forEach(n=>{ const y=n.nodeType===3&&n.data.trim()&&mot(n.data); if(y) n.data=y; }); }); };
  /* le choix de la langue, sur les deux premiers ecrans : il s'efface quand l'enveloppe s'ouvre. Union recharge la page dans l'autre langue */
  const go=()=>{ const ph=document.getElementById('phone'), n=document.createElement('div'); n.className='lg'; n.setAttribute('role','group'); n.setAttribute('aria-label','Langue / Language');
    [['fr','FR','Français'],['en','EN','English']].forEach(([k,c,t])=>{ const b=document.createElement('button'); b.type='button'; b.lang=k; b.textContent=c; b.setAttribute('aria-label',t); b.setAttribute('aria-pressed',String(k===lg)); b.addEventListener('click',()=>{ if(k===lg) return; if(window.parent===window){ const u=new URL(location.href); u.searchParams.set('langue',k); location.replace(u); } else window.parent.postMessage({provence:'langue',langue:k},location.origin); }); n.appendChild(b); });
    ph.insertBefore(n,ph.firstChild); };
  if(document.readyState==='loading') document.addEventListener('DOMContentLoaded',go); else go();
})();
