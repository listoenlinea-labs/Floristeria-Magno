/* Optional, first-party marketing measurements. No names, emails or message content. */
(function(){
 const key='magno:analytics-consent',visitorKey='magno:analytics-visitor',sessionKey='magno:analytics-session',durationKey='magno:analytics-duration';
 const api=(['localhost','127.0.0.1'].includes(location.hostname)?'http://localhost:3000':'https://api.listoenlinea.host')+'/api/floristeria-magno/marketing/evento';
 let ids=null,seconds=0,last=0,interval=null,lastCount=0;
 function storage(type,k,v){try{const store=window[type];if(v===undefined)return store.getItem(k);store.setItem(k,v);return v;}catch{return null;}}
 function enabled(){return storage('localStorage',key)==='yes';}
 function idFor(type,k){let id=storage(type,k);if(!id){id=crypto.randomUUID();if(!storage(type,k,id))return null;}return id;}
 function source(){try{const host=new URL(document.referrer).hostname;if(host===location.hostname)return 'directo';if(/(^|\.)google\./.test(host))return 'google';if(/facebook\.com$/.test(host))return 'facebook';if(/instagram\.com$/.test(host))return 'instagram';if(/whatsapp\.com$/.test(host))return 'whatsapp';return 'otro';}catch{return 'directo';}}
 function track(stage,extra={}){
  if(!enabled()||!ids)return;
  try{void fetch(api,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({...ids,stage,source:source(),...extra}),keepalive:true}).catch(()=>{});}catch{}
 }
 function updateTime(){const now=Date.now();if(last)seconds+=Math.min(30,Math.max(0,(now-last)/1000));last=document.hidden?0:now;storage('sessionStorage',durationKey,String(Math.floor(seconds)));track('duration',{seconds:Math.floor(seconds)});}
 function activate(){
  if(!enabled()||ids||!crypto.randomUUID)return;
  const visitor=idFor('localStorage',visitorKey),session=idFor('sessionStorage',sessionKey);if(!visitor||!session)return;
  ids={visitor,session};seconds=Math.min(3600,Number(storage('sessionStorage',durationKey))||0);last=document.hidden?0:Date.now();lastCount=window.MagnoStore?.cartCount()||0;track('visit');
  interval=setInterval(updateTime,30000);
 }
 function preference(value){storage('localStorage',key,value);if(value==='yes')activate();else{ids=null;clearInterval(interval);interval=null;try{localStorage.removeItem(visitorKey);sessionStorage.removeItem(sessionKey);sessionStorage.removeItem(durationKey);}catch{}}}
 window.MagnoAnalytics={track,identity:()=>enabled()?ids:null};
 function setup(){
  activate();
  const control=document.createElement('div');control.style.cssText='max-width:700px;margin:12px auto;padding:12px 16px;border:1px solid #ead6dc;border-radius:12px;background:#fff8fa;color:#4e3840;font:14px/1.5 system-ui;text-align:center';
  const msg=document.createElement('span');const yes=document.createElement('button'),no=document.createElement('button');
  for(const b of [yes,no]){b.type='button';b.style.cssText='margin:5px;padding:7px 12px;border-radius:9px;border:1px solid #b57a8e;background:white;color:#633247;font:inherit;cursor:pointer';}
  function render(){const choice=storage('localStorage',key);msg.textContent=choice==='yes'?'Medición de visitas activada (sin datos de contacto).':choice==='no'?'Medición opcional de visitas desactivada.':'¿Nos permites medir visitas y compras para mejorar la tienda? Es opcional y no afecta tu pedido.';yes.textContent='Permitir';no.textContent='No permitir';yes.hidden=choice==='yes';no.hidden=choice==='no';}
  yes.onclick=()=>{preference('yes');render();};no.onclick=()=>{preference('no');render();};control.append(msg,yes,no);render();
  const footer=document.querySelector('footer');if(footer)footer.before(control);else document.body.append(control);
 }
 document.addEventListener('DOMContentLoaded',setup,{once:true});
 document.addEventListener('click',event=>{const card=event.target.closest?.('[data-product-id]');if(card)track('product',{productId:Number(card.dataset.productId)});});
 document.addEventListener('magno:cart-changed',event=>{const count=Number(event.detail?.count)||0;if(count>lastCount){const cart=window.MagnoStore?.readCart()||{};for(const item of Object.values(cart))track('product',{productId:Number(item.id)});track('cart');}lastCount=count;});
 document.addEventListener('visibilitychange',()=>{if(ids)updateTime();});
 window.addEventListener('pagehide',()=>{if(ids)updateTime();});
})();
