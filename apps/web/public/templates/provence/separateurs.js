/* Papier au-dessus de la frise : appele une fois la page construite */
(function(){
  const el=(cl,h)=>{ const e=document.createElement('div'); e.className=cl; e.setAttribute('aria-hidden','true'); if(h) e.innerHTML=h; return e; };
  const pose=()=>{ const s=document.getElementById('screen'); if(!s) return;
    const hz=s.querySelector('.intro .hz'); if(hz&&!hz.querySelector('.papier')) { const c=hz.querySelector('.hz-ciel'); c?c.after(el('papier haut')):hz.prepend(el('papier haut')); } };
  if(document.readyState==='complete') pose(); else window.addEventListener('load',pose);
})();
