const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const html=fs.readFileSync(path.resolve(__dirname,'../../docs/index.html'),'utf8');
const css=fs.readFileSync(path.resolve(__dirname,'../../docs/assets/css/storefront-refresh.css'),'utf8');
const source=fs.readFileSync(path.resolve(__dirname,'../src/controllers/productos.controller.js'),'utf8');
const parser=new Function('console',html.slice(html.indexOf('    function validCatalog(items)'),html.indexOf('    function showCatalogState('))+'\nreturn parseCatalogResponse;')({warn(){}});
const product={id:1,nombre:'Rosas',precio:'500.00',stock:1,activo:true};
test('catalog states occupy all grid columns and center in both axes',()=>{
 assert.match(css,/#productGrid > \.catalog-status-panel\s*\{[^}]*grid-column: 1 \/ -1[^}]*justify-content: center[^}]*align-items: center/);
 assert.match(html,/catalog-state-grid/);
});
test('valid products survive one malformed row; invalid payload is not a legitimate empty catalog',()=>{
 assert.deepEqual(parser({ok:true,data:[product,null]}).items,[product]);
 assert.equal(parser({ok:true,data:[product,null]}).partial,true);
 assert.deepEqual(parser({ok:true,data:[]}).items,[]);
 for(const data of [[null],{},[{...product,stock:0}],[{...product,precio:-1}]])assert.throws(()=>parser({ok:true,data}));
 assert.equal(parser({ok:true,data:[product],galeriaDisponible:false}).galleryAvailable,false);
});
test('network retry and rate limit classification',async()=>{
 let calls=0,mode='recover';
 const fetch=async()=>{calls++;if(mode==='recover'&&calls===1)return{ok:false,status:503};if(mode==='limit')return{ok:false,status:429};if(mode==='json')return{ok:true,json:async()=>{throw Error('html');}};return{ok:true,json:async()=>({ok:true,data:[product]})};};
 const fn=new Function('fetch','setTimeout','clearTimeout','AbortController','API_BASE_URL','parseCatalogResponse','console',html.slice(html.indexOf('    async function fetchCatalog()'),html.indexOf('    async function loadCatalogProducts()'))+'\nreturn fetchCatalog;')(fetch,(fn,ms)=>{if(ms<3000)fn();return 1;},()=>{},class{constructor(){this.signal={aborted:false};}abort(){this.signal.aborted=true;}},'https://example.invalid',parser,{warn(){}});
 assert.equal((await fn()).items.length,1);assert.equal(calls,2);
 calls=0;mode='limit';await assert.rejects(fn,{code:'HTTP_429'});assert.equal(calls,1);
 calls=0;mode='json';await assert.rejects(fn,{code:'JSON'});assert.equal(calls,3);
});
test('public gallery failure retains real products and stock filter; admin and database failures stay visible',async()=>{
 let calls=[],mode='gallery';
 const model={findAll:async opts=>{calls.push(opts);if(mode==='all'||(mode==='gallery'&&opts.include))throw Error('query failed');return[{...product,imagenUrl:'https://example.invalid/rose.jpg'}];}};
 const op={gt:Symbol(),or:Symbol(),like:Symbol()},mod={exports:{}};
 new Function('require','module','console',source)(name=>name==='sequelize'?{Op:op}:name.endsWith('/models')?{Producto:model,ProductoImagen:{}}:name.includes('public-image-url')?{normalizeImagesInRecord:x=>({...x})}:{},mod,{warn(){}});
 async function run(admin=false){const out={status(n){this.code=n;return this;},json(d){this.data=d;}};await mod.exports.listarProductos({query:{disponibles:'true'},allowInactive:admin},out,e=>{out.error=e;});return out;}
 let result=await run();assert.equal(result.code,200);assert.equal(result.data.galeriaDisponible,false);assert.ok(result.data.data[0].imagenUrl);assert.equal(calls[1].where.stock[op.gt],0);
 calls=[];result=await run(true);assert.ok(result.error);assert.equal(calls.length,1);
 calls=[];mode='all';result=await run();assert.ok(result.error);assert.equal(calls.length,2);
});
