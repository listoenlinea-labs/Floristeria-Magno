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
