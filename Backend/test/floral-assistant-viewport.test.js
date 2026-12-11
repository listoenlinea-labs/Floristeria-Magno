const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const chat=fs.readFileSync(path.resolve(__dirname,'../../docs/components/floral-assistant.js'),'utf8');
const header=fs.readFileSync(path.resolve(__dirname,'../../docs/components/site-header.js'),'utf8');
function load(window){
 const source=chat.slice(chat.indexOf('export function chatViewportRect'),chat.indexOf('function node(tag'));
 return new Function('window',source.replace('export function','function')+'\nreturn {chatViewportRect,bindChatViewport};')(window);
}
test('chat centrado con márgenes móviles, teclado desplazado y orientación horizontal',()=>{
 const {chatViewportRect:rect}=load({});
 assert.deepEqual(rect(390,740),{width:358,height:690,left:16,top:25,compact:false});
 assert.deepEqual(rect(390,340,0,110),{width:358,height:328,left:16,top:116,compact:true});
 assert.deepEqual(rect(844,190,15,20),{width:480,height:178,left:197,top:26,compact:true});
 assert.deepEqual(rect(1280,900),{width:480,height:690,left:400,top:105,compact:false});
});
test('visualViewport actualiza posición y tamaño sin perder scroll y limpia los listeners',()=>{
 const handlers=new Map(),frames=new Map();let serial=0;
 const target=prefix=>({addEventListener:(name,fn)=>handlers.set(prefix+name,fn),removeEventListener:(name,fn)=>{if(handlers.get(prefix+name)===fn)handlers.delete(prefix+name);}});
 const viewport=Object.assign(target('v'),{width:390,height:740,offsetLeft:0,offsetTop:0});
 const window=Object.assign(target('w'),{visualViewport:viewport,innerWidth:390,innerHeight:740,requestAnimationFrame:fn=>{frames.set(++serial,fn);return serial;},cancelAnimationFrame:id=>frames.delete(id)});
 const props=new Map(),classes=new Set();
 const dialog={open:true,style:{setProperty:(k,v)=>props.set(k,v),removeProperty:k=>props.delete(k)},classList:{add:c=>classes.add(c),toggle:(c,v)=>v?classes.add(c):classes.delete(c),remove:(...cs)=>cs.forEach(c=>classes.delete(c))}};
 const log={scrollHeight:800,clientHeight:200,scrollTop:600};
 const stop=load(window).bindChatViewport(dialog,log);
 assert.equal(props.get('--mc-left'),'16px');
 viewport.height=320;viewport.offsetTop=90;
 handlers.get('vresize')();handlers.get('vscroll')();assert.equal(frames.size,1);
 function tick(){const fn=[...frames.values()][0];frames.clear();fn();}
 tick();assert.equal(props.get('--mc-top'),'96px');assert.equal(props.get('--mc-height'),'308px');assert.ok(classes.has('mc-compact'));
 log.scrollTop=10;viewport.height=740;viewport.offsetTop=0;handlers.get('vresize')();tick();
 assert.equal(log.scrollTop,10);assert.ok(!classes.has('mc-compact'));
 handlers.get('vresize')();stop();assert.equal(handlers.size,0);assert.equal(frames.size,0);assert.equal(props.size,0);assert.equal(classes.size,0);
});
test('se conserva rosa, avatar oficial y envío accesible sin abrir el teclado automáticamente',()=>{
 assert.match(header,/M12 14\.3c-3\.9/);
 assert.match(header,/assistant-chat-mark/);
 assert.match(header,/prefers-reduced-motion:reduce/);
 assert.match(chat,/avatarLogo\.src=new URL\('assets\/img\/icon\/logo_lpb\.png'/);
 assert.match(chat,/close\.autofocus=true/);
 assert.match(chat,/enterkeyhint','send'/);
 assert.match(chat,/busy=value;syncComposer\(\)/);
 assert.match(chat,/stopViewport\?\.\(\)/);
});

test('saludo breve, recomendaciones contextualizadas y cortesía sin perder la selección',()=>{
 const source=chat.replace(/export (const|function)/g,'$1').replace(/import\.meta\.url/g,"'https://example.invalid/components/floral-assistant.js'");
 const {parseIntent,selectProducts,recommendationMessage}=new Function('location','URL',source+'\nreturn {parseIntent,selectProducts,recommendationMessage};')({hostname:'example.invalid'},URL);
 const criteria=parseIntent('Busco algo romántico con presupuesto de 500 pesos');
 const items=[{id:1,nombre:'Rosas rojas',precio:450},{id:2,nombre:'Rosas rojas premium',precio:900}];
 assert.deepEqual(selectProducts(items,criteria).map(p=>p.id),[1]);
 const reply=recommendationMessage(1,criteria);
 assert.match(reply,/romántico/);assert.match(reply,/500/);assert.match(reply,/envío/);
 assert.match(recommendationMessage(2,{}),/2 opciones/);
 assert.doesNotMatch(recommendationMessage(2,{}),/undefined/);
 assert.match(chat,/if\(!greeted\)\{greeted=true;if\(!checkout\)home\(true\);\}/);
 assert.ok(chat.indexOf('gracias(?: por')<chat.indexOf("    clearActions();\n    if(/^(reiniciar"));
 assert.match(chat,/finally\{progress\.remove\(\);/);
});
test('botón rosa y versiones coherentes en todas las páginas públicas con encabezado',()=>{
 assert.match(header,/background:#f8e1e8/);
 assert.match(header,/animation:magnoAssistantHello 4\.8s ease-out 3/);
 assert.match(header,/import\('\.\/floral-assistant\.js\?v=4'\)/);
 for(const page of ['index','carrito','pago','nosotros','rastreo']){
  const html=fs.readFileSync(path.resolve(__dirname,'../../docs/'+page+'.html'),'utf8');
  assert.match(html,/src="components\/site-header\.js\?v=4"/);
 }
});
