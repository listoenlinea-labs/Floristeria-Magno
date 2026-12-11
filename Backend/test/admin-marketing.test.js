const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const source=fs.readFileSync(path.resolve(__dirname,'../src/services/marketing.service.js'),'utf8'),mod={exports:{}};
new Function('require','module',source)(name=>name==='sequelize'?{Op:{gte:Symbol()}}:{},mod);
test('embudo usa compras pagadas atribuidas y no inventa conversión',()=>{
 const now=new Date(),events=['visit','product','cart','checkout','order'].map(stage=>({stage,visitor:'a',session:'s',createdAt:now,source:'google',productId:1,orderId:1}));
 events.push({stage:'visit',visitor:'b',session:'t',createdAt:now,source:'directo'},{stage:'order',visitor:'b',orderId:2,createdAt:now});
 const d=mod.exports.buildMetrics(events,[{id:1,total:1200}],3);
 assert.deepEqual(d.funnel,[2,1,1,1,1,0]);assert.equal(d.conversion,50);assert.equal(d.sales,1200);assert.equal(mod.exports.buildMetrics([],[],0).conversion,null);
});
test('simulador reproduce ejemplo de descuento y advierte pérdida',()=>{
 const ui=fs.readFileSync(path.resolve(__dirname,'../../docs/assets/js/admin-marketing.js'),'utf8');
 const simulate=new Function(ui.slice(ui.indexOf(' function simulate('),ui.indexOf(' function updateSimulator'))+'\nreturn simulate;')();
 const x=simulate(1200,600,10);assert.equal(x.final,1080);assert.equal(x.profit,480);assert.equal(x.extra,25);assert.ok(Math.abs(x.margin-44.4444)<.001);assert.equal(simulate(1200,1000,50).extra,null);
});
test('recuperación valida token de un solo uso y destinatario fijo',async()=>{
 const src=fs.readFileSync(path.resolve(__dirname,'../src/services/admin-access.service.js'),'utf8'),m={exports:{}};
 const row={async update(v){Object.assign(this,v);}};let mail;
 const crypto={randomBytes:()=>({toString:()=>'a'.repeat(64)}),createHash:()=>({update:v=>({digest:()=>'hash:'+v})})};
 const access={findByPk:async()=>row,findOrCreate:async()=>[row,false],update:async()=>{}};
 new Function('require','module','process','Buffer',src)(n=>n==='node:crypto'?crypto:n==='bcryptjs'?{hash:async p=>'new:'+p}:n.includes('AdminAccess')?access:n.includes('database')?{transaction:fn=>fn({LOCK:{UPDATE:'UPDATE'}})}:{createMailerTransporter:()=>({sendMail:async v=>{mail=v;}})},m,{env:{ADMIN_EMAIL:'admin@example.test',ADMIN_PASSWORD_HASH:'\\$2b\\$12\\$mock',SMTP_USER:'support@example.test'}},Buffer);
 const a=m.exports;assert.equal(await a.currentHash(),'$2b$12$mock');await a.requestReset('wrong@example.test');assert.equal(mail,undefined);
 await a.requestReset('admin@example.test');assert.equal(mail.to,'soluciones@listoenlinea.com');assert.notEqual(row.resetHash,'a'.repeat(64));
 assert.equal(await a.resetPassword('b'.repeat(64),'LongPassword123'),false);assert.equal(await a.resetPassword('a'.repeat(64),'short'),false);
 assert.equal(await a.resetPassword('a'.repeat(64),'LongPassword123'),true);assert.equal(await a.resetPassword('a'.repeat(64),'AnotherPass123'),false);assert.equal(await a.currentHash(),'new:LongPassword123');
});

test('conversion web deduplica pedidos pagados, incluye compras atribuidas aunque falte un evento de carrito y distingue ventas generales',()=>{
 const day=new Date('2026-12-10T12:00:00Z'),next=new Date('2026-12-11T12:00:00Z');
 const e=(visitor,stage,orderId,createdAt=day)=>({visitor,stage,orderId,createdAt,session:visitor,source:'directo',productId:1});
 const events=[e('a','visit'),e('b','visit'),e('c','visit'),e('a','order',1),e('a','order',1),e('a','order',2),e('b','cart'),e('b','order',3),e('c','checkout'),e('c','order',4),e('unknown','order',5),e('a','visit',null,next)];
 const d=mod.exports.buildMetrics(events,[{id:1,total:100},{id:2,total:200},{id:4,total:300},{id:5,total:400},{id:6,total:500}],2);
 assert.equal(d.webBuyers,2);assert.equal(d.webPaidOrders,3);assert.equal(d.webSales,600);assert.equal(d.sales,1500);
 assert.deepEqual(d.funnel,[3,3,3,2,2,1]);assert.ok(Math.abs(d.conversion-200/3)<1e-8);
 assert.equal(d.daily[0].buyers,2);assert.equal(d.daily[1].buyers,1);assert.equal(d.daily[1].conversion,100);
});
test('login conserva recuperación, animación y envío de formulario; dashboard selecciona fecha sin biblioteca gráfica',()=>{
 const html=fs.readFileSync(path.resolve(__dirname,'../../docs/admin.html'),'utf8');
 const css=fs.readFileSync(path.resolve(__dirname,'../../docs/assets/css/admin-marketing.css'),'utf8');
 const ui=fs.readFileSync(path.resolve(__dirname,'../../docs/assets/js/admin-marketing.js'),'utf8');
 assert.equal((html.match(/pathLength="100"/g)||[]).length,10);assert.match(html,/id="forgotPassword"/);assert.match(html,/id="loginButtonText"/);assert.match(css,/prefers-reduced-motion:reduce/);
 const src=ui.slice(ui.indexOf(' const dateLabel='),ui.indexOf(' async function load()'));
 const els=new Map();const node=()=>({value:'',disabled:false,textContent:'',children:[],listeners:{},replaceChildren(){this.children=[]},append(x){this.children.push(x)},addEventListener(k,v){this.listeners[k]=v},querySelectorAll(){return []}});
 const $=id=>{if(!els.has(id))els.set(id,node());return els.get(id);};
 const env=new Function('$','el','text','num','pct','window','Chart','let chart=null,rows=[],selectedIndex=0,series="all";'+src+'\nreturn {renderDaily,selectDay,getState:()=>({selectedIndex,rows})};')($,(_tag,value)=>({...node(),textContent:value}),(id,value)=>{$(id).textContent=value;},String,v=>v==null?'—':v+'%',{addEventListener(){}},undefined);
 env.renderDaily([{date:'2026-12-10',visitors:3,cart:2,buyers:2,conversion:66.7},{date:'2026-12-11',visitors:1,cart:1,buyers:1,conversion:100}]);
 assert.equal($('dayBuyers').textContent,'1');$('marketingScrubber').listeners.input({target:{value:'0'}});assert.equal($('dayBuyers').textContent,'2');assert.equal($('marketingDay').value,'0');
 env.renderDaily([]);assert.equal($('marketingScrubber').disabled,true);assert.equal($('dayVisitors').textContent,'—');
});
