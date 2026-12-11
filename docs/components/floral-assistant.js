// Asistente conversacional local: catálogo real, sin servicios de IA ni datos bancarios.
const API = ['localhost','127.0.0.1'].includes(location.hostname)
  ? 'http://localhost:3000/api/floristeria-magno'
  : 'https://api.listoenlinea.host/api/floristeria-magno';
const rootUrl = new URL('../', import.meta.url);
const money = n => Number(n).toLocaleString('es-MX',{style:'currency',currency:'MXN'});
export const normalize = value => String(value ?? '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'').trim();
const occasions = [
  ['romantico', /romantic|amor|novi[ao]|pareja|aniversario|san valentin|enamora|corazon|espos[ao]/, /romantic|amor|novi[ao]|pareja|aniversario|valentin|corazon|enamora|rosas? rojas?/],
  ['cumpleaños', /cumple|felicitacion/, /cumple|felicitacion|festiv|alegr/],
  ['boda', /boda|novia|matrimonio/, /boda|novia|matrimonio/],
  ['condolencias', /condolencia|funeral|pesame|duelo/, /condolencia|funeral|pesame|duelo|corona funebre/],
  ['agradecimiento', /agrade|gracias/, /agrade|gracias/],
  ['amistad', /amistad|amig[ao]/, /amistad|amig[ao]/]
];
const flowers = ['rosas','girasoles','tulipanes','orquideas','lilis','lirios','gerberas','peonias','margaritas','hortensias'];
const colors = ['rojo','rosa','blanco','amarillo','morado','naranja','azul'];
export function parseIntent(input, previous = {}) {
  const q=normalize(input);
  const next={...previous};
  const amount = x => Number(x.replace(/,/g,''));
  const range=q.match(/(?:entre|de)\s*\$?\s*(\d[\d,]*(?:\.\d+)?)\s*(?:y|a|-)\s*\$?\s*(\d[\d,]*(?:\.\d+)?)/);
  const budget=q.match(/(?:presupuesto(?:\s+(?:es|de|maximo|hasta))*|hasta|maximo|menos de|no mas de)\s*\$?\s*(\d[\d,]*(?:\.\d+)?)/)
    || q.match(/\$\s*(\d[\d,]*(?:\.\d+)?)/) || q.match(/(\d[\d,]*(?:\.\d+)?)\s*(?:pesos|mxn)\b/) || q.match(/^(\d[\d,]*(?:\.\d+)?)$/);
  if(range){next.min=amount(range[1]);next.max=amount(range[2]);if(next.min>next.max)[next.min,next.max]=[next.max,next.min];}
  else if(budget){next.max=amount(budget[1]);delete next.min;}
  if(/sin (?:limite|presupuesto)|cualquier precio/.test(q)){delete next.max;delete next.min;}
  const occasion=occasions.find(entry=>entry[1].test(q));
  if(occasion)next.occasion=occasion[0];
  const flower=flowers.find(f=>new RegExp('\\b'+f.replace(/s$/,'')+'s?\\b').test(q));
  if(flower)next.flower=flower;
  const color=colors.find(c=>new RegExp('\\b'+c.replace(/o$/,'[oa]')+'s?\\b').test(q));
  // "rosas" por sí solo es una flor, no una preferencia de color.
  if(color && !(color==='rosa' && flower==='rosas' && !/color rosa|rosas rosas/.test(q)))next.color=color;
  return next;
}
const productText=p=>normalize([p.nombre,p.descripcion,p.categoria,p.etiqueta].filter(Boolean).join(' '));
export function selectProducts(items, criteria) {
  const occasion=occasions.find(entry=>entry[0]===criteria.occasion);
  return items.filter(p=>{
    const price=Number(p.precio), text=productText(p);
    return (criteria.max==null||price<=criteria.max) && (criteria.min==null||price>=criteria.min)
      && (!occasion||occasion[2].test(text))
      && (!criteria.flower||new RegExp('\\b'+criteria.flower.replace(/s$/,'')+'s?\\b').test(text))
      && (!criteria.color||new RegExp('\\b'+criteria.color.replace(/o$/,'[oa]')+'s?\\b').test(text));
  }).sort((a,b)=>Number(a.precio)-Number(b.precio));
}
// Acknowledge the customer's criteria without inventing inventory or adding artificial delays.
export function recommendationMessage(count,criteria={}){
  const occasion={romantico:'para un detalle romántico','cumpleaños':'para un cumpleaños',boda:'para una boda',condolencias:'para expresar tus condolencias',agradecimiento:'para dar las gracias',amistad:'para un detalle de amistad'}[criteria.occasion];
  const subject=count===1?'Encontré esta opción':'Te encontré '+count+' opciones';
  const context=occasion?' '+occasion:'';
  const budget=criteria.max==null?'':criteria.min==null?' dentro de tu presupuesto de hasta '+money(criteria.max):' entre '+money(criteria.min)+' y '+money(criteria.max);
  return subject+context+budget+'. '+(count===1?'¿Qué te parece?':'¿Cuál te gusta más?')+' El envío se calcula aparte.';
}
export function validProducts(items) {
  if(!Array.isArray(items))throw Error('Catálogo inválido');
  return items.filter(p=>p&&Number.isSafeInteger(Number(p.id))&&Number(p.id)>0&&
    typeof p.nombre==='string'&&p.nombre.trim()&&p.precio!=null&&String(p.precio).trim()&&Number.isFinite(Number(p.precio))&&Number(p.precio)>=0);
}
async function fetchProducts(){
  let error;
  for(let i=0;i<3;i++){
    const controller=new AbortController(), timeout=setTimeout(()=>controller.abort(),6000);
    try{
      const response=await fetch(API+'/productos?disponibles=true',{headers:{Accept:'application/json'},cache:'no-store',signal:controller.signal});
      if(!response.ok)throw Error('HTTP '+response.status);
      const payload=await response.json();
      if(!payload?.ok)throw Error('Catálogo no disponible');
      return validProducts(payload.data);
    }catch(e){error=e;}finally{clearTimeout(timeout);}
    if(i<2)await new Promise(resolve=>setTimeout(resolve,400*(i+1)));
  }
  throw error;
}
const css = [
'.magno-chat{border:0;padding:0;width:min(480px,calc(100vw - 32px));height:min(690px,calc(100vh - 24px));height:min(690px,calc(100dvh - 24px));max-height:none;max-width:none;border-radius:22px;box-shadow:0 22px 80px #15282055;color:#16332b;background:#efeae2;font:14px/1.45 Inter,system-ui,sans-serif;overflow:hidden;margin:auto}.magno-chat.mc-positioned{position:fixed;inset:auto;margin:0;top:var(--mc-top);left:var(--mc-left);width:var(--mc-width);height:var(--mc-height);transform:none;max-height:none;max-width:none}',
'.magno-chat::backdrop{background:#101c18a0;backdrop-filter:blur(3px)}',
'.magno-chat *{box-sizing:border-box}.magno-chat button,.magno-chat input,.magno-chat select,.magno-chat textarea{font:inherit}.magno-chat button{cursor:pointer}.magno-chat button:disabled{opacity:.55;cursor:wait}',
'.mc-shell{height:100%;display:flex;flex-direction:column;min-height:0}.mc-head{background:#075e54;color:white;padding:14px 16px;display:flex;gap:12px;align-items:center;flex:none}.mc-avatar{width:43px;height:43px;flex:0 0 43px;display:grid;place-items:center;position:relative;overflow:hidden;background:#fffdfb;border:1px solid #d5e9de;border-radius:50%;color:#075e54;font-size:23px;box-shadow:0 1px 5px #002e2526}.mc-avatar img{position:absolute;inset:0;width:100%;height:100%;padding:3px;object-fit:contain;background:#fffdfb;border-radius:50%}.mc-avatar img[hidden]{display:none}.mc-head strong{display:block;font-size:16px}.mc-head small{display:block;color:#d0f1e5;font-size:12px}.mc-close{flex:none;margin-left:auto;border:1px solid #ffffff55;border-radius:10px;background:transparent;color:#fff;width:38px;height:38px;font-size:22px!important}',
'.mc-log{flex:1;min-height:0;overflow-y:auto;overscroll-behavior:contain;-webkit-overflow-scrolling:touch;padding:16px 12px;display:flex;flex-direction:column;gap:10px;background-color:#efeae2;background-image:radial-gradient(#bdb4a330 1px,transparent 1px);background-size:18px 18px}.mc-log>*{flex-shrink:0}',
'.mc-bubble{max-width:90%;padding:10px 12px;background:#fff;border-radius:4px 14px 14px 14px;box-shadow:0 1px 3px #0001;align-self:flex-start;white-space:pre-wrap;overflow-wrap:anywhere}.mc-user{background:#dcf8c6;align-self:flex-end;border-radius:14px 4px 14px 14px}.mc-time{display:block;text-align:right;font-size:10px;color:#6c7975;margin-top:4px}',
'.mc-actions{display:flex;flex-wrap:wrap;gap:7px;align-self:flex-start}.mc-actions button,.mc-product button{border:1px solid #a9d7c6;border-radius:12px;background:#fff;color:#07634f;font-weight:650;padding:8px 12px;min-height:38px}.mc-actions button:hover,.mc-product button:hover{background:#dcf8e6}',
'.mc-product{display:flex;gap:10px;background:#fff;border-radius:13px;padding:9px;align-items:center;max-width:100%}.mc-product img{width:78px;height:78px;object-fit:cover;background:#f9e7eb;border-radius:9px;flex:none}.mc-product div{min-width:0;flex:1}.mc-product strong,.mc-product span{display:block;overflow-wrap:anywhere}.mc-product button{padding:6px 9px;margin-top:5px}.mc-footer{padding:8px 10px;display:flex;gap:8px;background:#f0f2f0;align-items:flex-end;flex:none;border-top:1px solid #e2e7e3}.mc-footer textarea{min-width:0;flex:1;width:100%;height:44px;min-height:44px;max-height:100px;border:1px solid #d5dfda;border-radius:22px;padding:10px 14px;background:white;color:#16332b;font:16px/22px Inter,system-ui,sans-serif;resize:none;overflow-y:auto;outline:none;box-shadow:none;caret-color:#00856a}.mc-footer textarea:focus{border-color:#83b8a7;box-shadow:0 0 0 1px #83b8a7}.mc-footer textarea::placeholder{color:#788680}.mc-send{width:44px;height:44px;border:0;border-radius:50%;background:#00856a;color:white;flex:none;display:grid;place-items:center;padding:0}.mc-send svg{width:21px;height:21px}.mc-send:disabled{opacity:.45;cursor:default}.mc-note{flex:none;background:#f0f2f0;text-align:center;padding:2px 8px max(8px,env(safe-area-inset-bottom));color:#586a63;font-size:11px}.mc-compact .mc-note{display:none}.mc-compact .mc-footer{padding-bottom:8px}.mc-compact .mc-head{padding:8px 12px}.mc-compact .mc-log{padding:8px 10px}.mc-date{border:1px solid #a9d7c6;background:#fff;border-radius:10px;padding:9px;font-size:16px!important;max-width:100%}',
'@media(max-width:480px){.magno-chat{border-radius:20px}.mc-log{padding:12px 10px}.mc-head{padding:11px 12px}}'
].join('\n');
// Center in the actual visible viewport, including keyboard/panning on iOS.
export function chatViewportRect(width,height,left=0,top=0){
  const compact=height<500;
  const w=Math.max(1,Math.min(480,width-32));
  const h=Math.max(1,Math.min(690,height-(compact?12:24)));
  return {width:w,height:h,left:left+(width-w)/2,top:top+(height-h)/2,compact};
}
function bindChatViewport(dialog,log){
  const viewport=window.visualViewport;
  let frame=null,stopped=false;
  function update(){
    frame=null;
    if(stopped||!dialog.open)return;
    const atBottom=log.scrollHeight-log.clientHeight-log.scrollTop<48;
    const rect=chatViewportRect(viewport?.width||window.innerWidth,viewport?.height||window.innerHeight,viewport?.offsetLeft||0,viewport?.offsetTop||0);
    for(const key of ['width','height','left','top'])dialog.style.setProperty('--mc-'+key,rect[key]+'px');
    dialog.classList.add('mc-positioned');
    dialog.classList.toggle('mc-compact',rect.compact);
    if(atBottom)log.scrollTop=log.scrollHeight;
  }
  function schedule(){
    if(!stopped&&frame===null)frame=window.requestAnimationFrame(update);
  }
  viewport?.addEventListener('resize',schedule);
  viewport?.addEventListener('scroll',schedule);
  window.addEventListener('resize',schedule);
  update();
  return ()=>{
    stopped=true;
    if(frame!==null)window.cancelAnimationFrame(frame);
    viewport?.removeEventListener('resize',schedule);
    viewport?.removeEventListener('scroll',schedule);
    window.removeEventListener('resize',schedule);
    dialog.classList.remove('mc-positioned','mc-compact');
    for(const key of ['width','height','left','top'])dialog.style.removeProperty('--mc-'+key);
  };
}
function node(tag, cls, value){const n=document.createElement(tag);if(cls)n.className=cls;if(value!=null)n.textContent=value;return n;}
function safeImages(p){
  const raw=[p.imagenUrl,...(Array.isArray(p.imagenes)?p.imagenes.map(i=>i?.imagenUrl):[])];
  return [...new Set(raw.map(v=>{try{const u=new URL(v,rootUrl);return typeof v==='string'&&v.trim()&&['https:','http:'].includes(u.protocol)?u.href:'';}catch{return '';}}).filter(Boolean))];
}
export function createAssistant(host, trigger){
  const dialog=node('dialog','magno-chat');dialog.setAttribute('aria-label','Asistente virtual de Floristería Magno');
  const style=node('style');style.textContent=css;host.append(style,dialog);
  const shell=node('section','mc-shell'),head=node('header','mc-head'), avatar=node('span','mc-avatar','✿'),title=node('div');
  // Reuse the official Magno mark; keep a floral fallback if the image fails.
  avatar.setAttribute('aria-hidden','true');
  const avatarLogo=node('img');
  avatarLogo.alt='';
  avatarLogo.width=43;
  avatarLogo.height=43;
  avatarLogo.decoding='async';
  avatarLogo.hidden=true;
  avatarLogo.addEventListener('load',()=>{avatarLogo.hidden=false;},{once:true});
  avatarLogo.addEventListener('error',()=>{avatarLogo.remove();},{once:true});
  avatar.append(avatarLogo);
  avatarLogo.src=new URL('assets/img/icon/logo_lpb.png',rootUrl).href;
  title.append(node('strong','','Asistente Magno'),node('small','','● Asistente virtual · 24/7'));
  const close=node('button','mc-close','×');close.type='button';close.autofocus=true;close.setAttribute('aria-label','Cerrar conversación');
  head.append(avatar,title,close);
  const log=node('div','mc-log');log.setAttribute('role','log');log.setAttribute('aria-live','polite');
  const form=node('form','mc-footer'),input=node('textarea');input.placeholder='Escribe un mensaje…';input.maxLength=240;input.rows=1;input.setAttribute('aria-label','Mensaje');input.setAttribute('enterkeyhint','send');input.setAttribute('autocomplete','off');
  const send=node('button','mc-send');send.type='submit';send.setAttribute('aria-label','Enviar mensaje');send.disabled=true;
  send.innerHTML='<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M3.4 3.5 21 12 3.4 20.5 6 13l9-1-9-1-2.6-7.5Z"/></svg>';
  form.append(input,send);
  const note=node('div','mc-note','Nunca compartas datos bancarios en el chat.');note.id='magnoChatSafetyNote';input.setAttribute('aria-describedby',note.id);
  shell.append(head,log,form,note);dialog.append(shell);
  let criteria={}, state='search', selected=null, qty=1, generation=0, busy=false, currentStep=0, greeted=false, previousOverflow='';
  let stopViewport=null,locked=false;
  const scroll=()=>{log.scrollTop=log.scrollHeight;};
  function syncComposer(){
    const atBottom=log.scrollHeight-log.clientHeight-log.scrollTop<48;
    input.style.height='44px';input.style.height=Math.min(100,Math.max(44,input.scrollHeight+2))+'px';
    send.disabled=busy||!input.value.trim();
    if(atBottom)scroll();
  }
  function bubble(value,user=false){const b=node('div','mc-bubble'+(user?' mc-user':''),value);b.append(node('small','mc-time',new Date().toLocaleTimeString('es-MX',{hour:'2-digit',minute:'2-digit'})));log.append(b);scroll();}
  function clearActions(){log.querySelectorAll('.mc-actions,.mc-product').forEach(el=>{el.querySelectorAll('button,input').forEach(b=>b.disabled=true);});}
  function choices(entries){const row=node('div','mc-actions');for(const [label,action] of entries){const b=node('button','',label);b.type='button';b.addEventListener('click',()=>{if(busy)return;clearActions();Promise.resolve(action()).catch(()=>{bubble('Perdón, no pude completar ese paso. ¿Lo intentamos de nuevo?');home();});});row.append(b);}log.append(row);scroll();return row;}
  function setBusy(value){busy=value;syncComposer();} // keep keyboard and draft available while the bot responds
  function home(welcome=false){state='search';criteria={};selected=null;bubble(welcome===true?'¡Hola! 🌷 Soy el asistente de Floristería Magno. ¿Qué tienes en mente?':'¿Qué te gustaría encontrar?');choices([['Algo romántico',()=>handle('Algo romántico')],['Cumpleaños',()=>handle('Cumpleaños')],['Hasta $500',()=>handle('Hasta $500')],['Ver catálogo',()=>handle('Ver catálogo')],['Mi carrito',()=>cartSummary()]]);}
  async function recommend(){
    const request=++generation;setBusy(true);clearActions();
    const progress=node('div','mc-bubble','Dame un momento, voy a ver qué tenemos para ti…');progress.setAttribute('role','status');log.append(progress);scroll();
    try{
      const items=await fetchProducts();progress.remove();if(request!==generation)return;
      if(!items.length){bubble('Por el momento no tenemos arreglos disponibles en línea. ¿Te gustaría preguntar directamente a nuestro equipo?');choices([['Consultar de nuevo',recommend],['Hablar por WhatsApp',human]]);return;}
      const matches=selectProducts(items,criteria);
      if(!matches.length){bubble('No encontré una opción que reúna todo lo que buscas. ¿Probamos con otro estilo o presupuesto?');choices([['Ver otros estilos',()=>{delete criteria.occasion;delete criteria.flower;delete criteria.color;return recommend();}],['Cambiar presupuesto',()=>{state='search';bubble('Claro, ¿cuánto te gustaría gastar?');}],['Nueva búsqueda',home],['Hablar por WhatsApp',human]]);return;}
      bubble(recommendationMessage(matches.length,criteria));
      function showPage(offset){
        log.querySelectorAll('.mc-product button').forEach(button=>button.disabled=false);
        for(const p of matches.slice(offset,offset+4)){
          const card=node('div','mc-product'),img=node('img'),info=node('div'),images=safeImages(p);let index=0;
          img.alt=p.nombre;img.loading='lazy';
          const fallback=new URL('assets/img/icon/logo_lpb.png',rootUrl).href;
          img.addEventListener('error',()=>{index++;if(index<images.length)img.src=images[index];else if(img.src!==fallback)img.src=fallback;else img.hidden=true;});
          img.src=images[0]||fallback;
          info.append(node('strong','',p.nombre),node('span','',money(p.precio)));
          const button=node('button','','Elegir arreglo');button.type='button';button.addEventListener('click',()=>{if(busy)return;clearActions();selected=p;state='quantity';qty=1;bubble('Muy buena elección: '+p.nombre+' por '+money(p.precio)+'. ¿Cuántos te gustaría llevar?');choices([['1 arreglo',()=>confirmQty(1)],['2 arreglos',()=>confirmQty(2)],['3 arreglos',()=>confirmQty(3)]]);});info.append(button);card.append(img,info);log.append(card);
        }
        const actions=[];if(offset+4<matches.length)actions.push(['Ver más opciones',()=>showPage(offset+4)]);actions.push(['Cambiar búsqueda',home],['Mi carrito',cartSummary]);choices(actions);
      }
      showPage(0);
    }catch(e){progress.remove();if(request===generation){bubble('Perdón, en este momento no logro consultar los arreglos. ¿Lo intentamos de nuevo o prefieres hablar con nuestro equipo?');choices([['Reintentar',recommend],['Hablar por WhatsApp',human],['Mi carrito',cartSummary]]);}}
    finally{progress.remove();if(request===generation)setBusy(false);}
  }
  function confirmQty(n){qty=n;state='confirm';bubble(qty+' × '+selected.nombre+' = '+money(Number(selected.precio)*qty)+' más envío. ¿Lo agregamos a tu carrito?');choices([['Sí, agregar',addSelected],['Cambiar cantidad',()=>{state='quantity';bubble('Claro, ¿cuántos arreglos te gustaría llevar? (De 1 a 99).');}],['Elegir otro arreglo',home]]);}
  async function addSelected(){
    if(!selected||busy)return;setBusy(true);const wanted=selected,amount=qty;
    try{
      const products=await fetchProducts(),p=products.find(item=>String(item.id)===String(wanted.id));
      if(!p){bubble('Lo siento, ese arreglo acaba de dejar de estar disponible. Veamos otras opciones.');home();return;}
      if(Number(p.precio)!==Number(wanted.precio)){selected=p;bubble('Antes de continuar, te aviso que el precio cambió. ¿Te parece bien el nuevo total?');confirmQty(amount);return;}
      const store=window.MagnoStore;if(!store){bubble('No pude abrir tu carrito. Podemos continuar desde el catálogo.');choices([['Abrir catálogo',()=>location.assign(new URL('index.html',rootUrl))]]);return;}
      const cart=store.readCart(),id=String(p.id),totalQty=(cart[id]?.qty||0)+amount;
      if(totalQty>99||(!cart[id]&&Object.keys(cart).length>=100)){bubble('Por ahora no podemos añadir más arreglos. Revisemos las cantidades de tu carrito.');cartSummary();return;}
      const images=safeImages(p);
      cart[id]={id,name:p.nombre,price:Number(p.precio),qty:totalQty,image:images[0]||'',images,description:p.descripcion||'',tags:[p.categoria,p.etiqueta].filter(Boolean)};
      if(!store.saveCart(cart)){bubble('No logré guardar el arreglo en tu carrito. ¿Lo intentamos otra vez?');choices([['Reintentar',addSelected]]);return;}
      if(store.readCart()[id]?.qty!==totalQty){bubble('No estoy seguro de que se haya guardado. Revisemos tu carrito antes de continuar.');cartSummary();return;}
      if(typeof window.renderCart==='function'&&document.getElementById('checkout'))window.renderCart();
      selected=null;state='search';bubble('¡Perfecto! Ya está en tu carrito.');cartSummary();
    }catch{bubble('Por ahora no pude confirmar la disponibilidad. Tu carrito sigue igual. ¿Lo intentamos de nuevo?');choices([['Reintentar',addSelected],['Elegir otro',home]]);}
    finally{setBusy(false);}
  }
  function cartSummary(){
    state='cart';const items=Object.values(window.MagnoStore?.readCart()||{});
    if(!items.length){bubble('Todavía no tienes arreglos en tu carrito. ¿Buscamos algo especial?');choices([['Buscar arreglos',home]]);return;}
    bubble('Tu carrito:\n'+items.map(p=>p.qty+' × '+p.name+' — '+money(p.price*p.qty)).join('\n')+'\nSubtotal estimado: '+money(items.reduce((sum,p)=>sum+p.qty*p.price,0))+'\nEl envío y el total final se confirman antes de pagar.');
    choices([['Continuar con mi pedido',goCheckout],['Buscar más arreglos',home],['Ver o editar carrito',()=>location.assign(new URL('carrito.html',rootUrl))]]);
  }
  function goCheckout(){
    if(!document.getElementById('checkout')){const url=new URL('carrito.html',rootUrl);url.searchParams.set('asistente','pedido');location.assign(url);return;}
    if(!window.MagnoStore?.cartCount()){home();return;}
    currentStep=0;state='delivery';bubble('¡Vamos con la entrega! Te pediré unos datos, sin mostrarlos en la conversación.');askStep();
  }
  const fields=[
    ['receiverName','¿A nombre de quién será la entrega?',v=>v.trim().length>=2&&v.length<=150],
    ['customerEmail','¿A qué correo te enviamos el código de rastreo?',v=>/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v)],
    ['deliveryAddress','¿A qué dirección lo enviamos? Incluye calle, número y colonia.',v=>v.trim().length>=5&&v.length<=220],
    ['deliveryMunicipality','¿En qué municipio será la entrega?',v=>!!v&&v!=='FUERA_AMG'],
    ['deliveryDate','¿Qué día te gustaría que llegara?',v=>/^\d{4}-\d{2}-\d{2}$/.test(v)&&v>=document.getElementById('deliveryDate').min],
    ['deliverySlot','¿Qué horario de entrega te queda mejor?',v=>[...document.querySelectorAll('.slot-option')].some(b=>b.dataset.slot===v)]
  ];
  function askStep(){
    if(currentStep>=fields.length){state='review';bubble('¡Todo listo! Solo falta revisar tu pedido y pagar de forma segura con Mercado Pago.');choices([['Revisar y elegir pago',()=>{dialog.addEventListener('close',()=>{const target=document.getElementById('choosePaymentBtn');target?.scrollIntoView({block:'center',behavior:'smooth'});if(target&&!target.disabled)target.click();},{once:true});dialog.close();}],['Corregir datos de entrega',()=>{currentStep=0;state='delivery';askStep();}],['Ver pedido',()=>{dialog.close();document.getElementById('checkout')?.scrollIntoView({block:'start'});}]]);return;}
    const [id,prompt]=fields[currentStep],el=document.getElementById(id);if(!el){bubble('Terminemos los datos desde tu carrito.');dialog.close();return;}
    bubble(prompt);
    if(id==='deliveryMunicipality')choices([...el.options].filter(o=>o.value).map(o=>[o.textContent,()=>{if(o.value==='FUERA_AMG'){bubble('Para entregas fuera de nuestra zona, el equipo puede ayudarte directamente por WhatsApp.');choices([['Hablar por WhatsApp',human],['Elegir otro municipio',askStep]]);}else acceptField(o.value);}]));
    else if(id==='deliverySlot')choices([...document.querySelectorAll('.slot-option')].map(b=>[b.dataset.slot,()=>acceptField(b.dataset.slot)]));
    else if(id==='deliveryDate'){const row=node('div','mc-actions'),date=node('input','mc-date');date.type='date';date.min=el.min;date.value=el.value||el.min;date.setAttribute('aria-label','Fecha de entrega');const b=node('button','','Confirmar fecha');b.type='button';b.addEventListener('click',()=>{if(date.checkValidity()&&date.value)acceptField(date.value);});row.append(date,b);log.append(row);scroll();}
    else if(el.value)choices([['Usar el dato del formulario',()=>acceptField(el.value)]]);
  }
  function acceptField(value){
    const [id,,valid]=fields[currentStep];if(!valid(value)){const correction={receiverName:'¿Me compartes el nombre completo, por favor?',customerEmail:'¿Puedes revisar el correo? Parece que le falta algo.',deliveryAddress:'¿Me compartes la calle, número y colonia?',deliveryMunicipality:'Elige uno de los municipios disponibles, por favor.',deliveryDate:'¿Puedes elegir una fecha válida de entrega?',deliverySlot:'Elige uno de los horarios disponibles, por favor.'};bubble(correction[id]);return;}
    clearActions();const el=document.getElementById(id);if(id==='deliverySlot'){[...document.querySelectorAll('.slot-option')].find(b=>b.dataset.slot===value)?.click();}
    else{el.value=value;el.dispatchEvent(new Event('input',{bubbles:true}));el.dispatchEvent(new Event('change',{bubbles:true}));}
    currentStep++;askStep();
  }
  function human(){if(typeof window.startTrackedWhatsapp==='function'){dialog.close();window.startTrackedWhatsapp('asistente-floral');}else{bubble('Puedes contactar a nuestro equipo desde el botón de WhatsApp del menú.');}}
  async function handle(message){
    const q=normalize(message);if(!q||busy)return;
    if(/(?:\d[ -]?){13,19}/.test(message)){bubble('Por tu seguridad, no compartas datos de tu tarjeta aquí. Te llevaremos al pago seguro de Mercado Pago.');return;}
    if(state==='delivery'){if(q==='cancelar'||q==='volver'){clearActions();cartSummary();return;}acceptField(message);return;}
    bubble(message,true);
    // Cortesía: no eliminar botones ni reiniciar una selección al agradecer.
    if(/^(?:muchas |mil )?gracias(?: por (?:tu|la) ayuda)?[!. ]*$/.test(q)){bubble('¡Con mucho gusto! Aquí estoy si necesitas algo más.');return;}
    clearActions();
    if(/^(reiniciar|nueva busqueda|volver|inicio|cancelar)$/.test(q)){home();return;}
    if(/^(pagar|finalizar|comprar|continuar|hacer pedido)$/.test(q)){cartSummary();return;}
    if(/carrito|mi pedido/.test(q)){cartSummary();return;}
    if(/rastrea|rastrear|seguimiento/.test(q)){bubble('¡Claro! Ten a la mano tu código de rastreo y consulta aquí cómo va tu pedido.');choices([['Rastrear pedido',()=>location.assign(new URL('rastreo.html',rootUrl))],['Volver',home]]);return;}
    if(/asesor|humano|whatsapp/.test(q)){bubble('Por supuesto. Te pongo en contacto con nuestro equipo.');choices([['Contactar por WhatsApp',human],['Volver',home]]);return;}
    if(state==='quantity'){const n=Number(q.match(/^(\d{1,2})(?:\s+arreglos?)?$/)?.[1]);if(Number.isInteger(n)&&n>=1&&n<=99)confirmQty(n);else{bubble('¿Cuántos arreglos necesitas? Puedes elegir de 1 a 99.');choices([['1 arreglo',()=>confirmQty(1)],['2 arreglos',()=>confirmQty(2)],['3 arreglos',()=>confirmQty(3)],['Volver',home]]);}return;}
    if(state==='confirm'&&/^(si|confirmar|agregar|acepto)$/.test(q)){await addSelected();return;}
    if(/^(hola|buenas|buenos dias|buenas tardes|buenas noches)[!. ]*$/.test(q)){home(true);return;}
    if(/entrega|envio|domicilio|metodos? de pago/.test(q)&&!/(presupuesto|pesos|romantic|rosas|arreglo)/.test(q)){bubble('Hacemos entregas en el Área Metropolitana de Guadalajara. En tu carrito puedes consultar el envío y las opciones de pago.');choices([['Buscar arreglos',home],['Mi carrito',cartSummary]]);return;}
    const updated=parseIntent(message,/^(ver catalogo|catalogo|todos los arreglos)$/.test(q)?{}:criteria);
    if(JSON.stringify(updated)===JSON.stringify(criteria)&&!/(catalogo|arreglos|flores|opciones|mostrar|ver|buscar|recomienda)/.test(q)){bubble('Cuéntame un poquito más: ¿es para alguien especial, alguna ocasión o tienes un presupuesto en mente?');choices([['Ver catálogo',()=>handle('Ver catálogo')],['Mi carrito',cartSummary],['Nueva búsqueda',home]]);return;}
    criteria=updated;state='search';await recommend();
  }
  input.addEventListener('input',syncComposer);
  input.addEventListener('focus',scroll);
  input.addEventListener('keydown',event=>{
    if(event.key==='Enter'&&!event.shiftKey&&!event.isComposing&&event.keyCode!==229){
      event.preventDefault();if(!send.disabled)form.requestSubmit();
    }
  });
  // Do not move focus from the composer when tapping Send.
  send.addEventListener('pointerdown',event=>{if(dialog.getRootNode().activeElement===input)event.preventDefault();});
  form.addEventListener('submit',event=>{event.preventDefault();const value=input.value.trim();if(!value||busy)return;input.value='';syncComposer();handle(value).catch(()=>{setBusy(false);bubble('Perdón, algo no salió como esperaba. ¿Lo intentamos otra vez?');});});
  close.addEventListener('click',()=>dialog.close());
  function restoreViewport(){
    stopViewport?.();stopViewport=null;
    if(locked){document.body.style.overflow=previousOverflow;locked=false;}
    trigger.setAttribute('aria-expanded','false');
  }
  dialog.addEventListener('close',()=>{if(dialog.open)return;restoreViewport();if(trigger.isConnected)trigger.focus({preventScroll:true});});
  return {open(checkout=false){if(!dialog.open){if(locked)restoreViewport();previousOverflow=document.body.style.overflow;document.body.style.overflow='hidden';locked=true;try{dialog.showModal();stopViewport=bindChatViewport(dialog,log);trigger.setAttribute('aria-expanded','true');syncComposer();}catch(error){if(dialog.open)dialog.close();restoreViewport();throw error;}}if(!greeted){greeted=true;if(!checkout)home(true);}if(checkout)goCheckout();scroll();},destroy(){if(dialog.open)dialog.close();restoreViewport();generation++;dialog.remove();style.remove();}};
}
