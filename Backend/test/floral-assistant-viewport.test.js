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
