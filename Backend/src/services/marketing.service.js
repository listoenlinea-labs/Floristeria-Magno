const crypto=require('node:crypto');
const {Op}=require('sequelize');
const Event=require('../models/MarketingEvent');
const {Pedido,WhatsappLead}=require('../models');
const uuid=/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const stages=new Set(['visit','product','cart','checkout','duration']);
const sources=new Set(['directo','google','facebook','instagram','whatsapp','otro']);
const key=value=>crypto.createHash('sha256').update(value).digest('hex');
function identity(value){return value&&typeof value.visitor==='string'&&typeof value.session==='string'&&uuid.test(value.visitor)&&uuid.test(value.session)?{visitor:value.visitor.toLowerCase(),session:value.session.toLowerCase()}:null;}
async function record(value){
 const id=identity(value);if(!id||!stages.has(value.stage))return false;
 const productId=value.stage==='product'&&Number.isSafeInteger(value.productId)&&value.productId>0?value.productId:null;
 if(value.stage==='product'&&!productId)return false;
 const rawSeconds=Number(value.seconds);const seconds=value.stage==='duration'&&Number.isFinite(rawSeconds)?Math.min(3600,Math.max(0,Math.floor(rawSeconds))):0;
 const eventKey=key([id.session,day(new Date()),value.stage,productId||0,value.stage==='duration'?Math.floor(seconds/30):0].join(':'));
 await Event.findOrCreate({where:{key:eventKey},defaults:{...id,stage:value.stage,productId,seconds,source:sources.has(value.source)?value.source:'otro',createdAt:new Date()}});
 return true;
}
async function associateOrder(value,orderId){
 const id=identity(value);if(!id||!Number.isSafeInteger(Number(orderId))||Number(orderId)<=0)return;
 try{await Event.findOrCreate({where:{key:key('order:'+orderId)},defaults:{...id,stage:'order',orderId,source:'directo',createdAt:new Date()}});}
 catch(error){console.warn('Marketing: no se pudo atribuir pedido',error.name);}
}
function day(value){return new Intl.DateTimeFormat('sv-SE',{timeZone:'America/Mexico_City',year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date(value));}
function buildMetrics(events,paid,leads){
 const visitors=new Set(events.filter(e=>e.stage==='visit').map(e=>e.visitor));
 const stageSet=(stage,allowed)=>new Set(events.filter(e=>e.stage===stage&&allowed.has(e.visitor)).map(e=>e.visitor));
 const viewed=stageSet('product',visitors),cart=stageSet('cart',visitors),checkout=stageSet('checkout',visitors);
 const paidMap=new Map(paid.map(p=>[Number(p.id),p]));
 const purchased=new Set(),counts=new Map();
 const seenOrders=new Set();
 for(const e of events.filter(e=>e.stage==='order'&&visitors.has(e.visitor)&&paidMap.has(Number(e.orderId)))){
  const id=Number(e.orderId);if(seenOrders.has(id))continue;seenOrders.add(id);purchased.add(e.visitor);counts.set(e.visitor,(counts.get(e.visitor)||0)+1);
  // A server-attributed paid order proves checkout even if a browser event was lost.
  checkout.add(e.visitor);
 }
 for(const visitor of checkout)cart.add(visitor);
 for(const visitor of cart)viewed.add(visitor);
 const repeat=[...counts.values()].filter(n=>n>=2).length;
 const sessions=new Map(),sources={},products={},daily={};
 for(const e of events){
  const d=day(e.createdAt);daily[d]??={visitors:new Set(),cart:new Set()};
  if(e.stage==='visit'){daily[d].visitors.add(e.visitor);sources[e.source]??=new Set();sources[e.source].add(e.visitor);}
  if(e.stage==='cart')daily[d].cart.add(e.visitor);
  if(e.stage==='product'){products[e.productId]??=new Set();products[e.productId].add(e.visitor);}
  if(e.stage==='duration')sessions.set(e.session,Math.max(sessions.get(e.session)||0,e.seconds));
 }
 const ratio=(n,d)=>d?100*n/d:null;
 return {funnel:[visitors.size,viewed.size,cart.size,checkout.size,purchased.size,repeat],
  conversion:ratio(purchased.size,visitors.size),abandonment:cart.size?ratio(cart.size-purchased.size,cart.size):null,
  webBuyers:purchased.size,webPaidOrders:seenOrders.size,webSales:[...seenOrders].reduce((n,id)=>n+Number(paidMap.get(id).total||0),0),
  sales:paid.reduce((n,p)=>n+Number(p.total||0),0),orders:paid.length,leads,
  averageSeconds:sessions.size?Math.round([...sessions.values()].reduce((n,v)=>n+v,0)/sessions.size):null,
  sources:Object.entries(sources).map(([name,v])=>({name,count:v.size})),
  products:Object.entries(products).map(([id,v])=>({id:Number(id),count:v.size})).sort((a,b)=>b.count-a.count).slice(0,10),
  daily:Object.entries(daily).sort(([a],[b])=>a.localeCompare(b)).map(([date,v])=>{
   const buyers=[...v.visitors].filter(id=>purchased.has(id)).length;
   return {date,visitors:v.visitors.size,cart:v.cart.size,buyers,conversion:ratio(buyers,v.visitors.size)};
  }),
  abandoned:cart.size-purchased.size};
}
async function dashboard(days){
 const now=new Date(),endDay=day(now);
 const since=new Date(endDay+'T00:00:00-06:00');since.setUTCDate(since.getUTCDate()-days+1);
 const [events,paid,leads]=await Promise.all([
 Event.findAll({where:{createdAt:{[Op.gte]:since}},raw:true,limit:50001}),
 Pedido.findAll({where:{estadoPago:'PAGADO',pagadoEn:{[Op.gte]:since}},attributes:['id','total'],raw:true}),
 WhatsappLead.count({where:{creadoEn:{[Op.gte]:since}}})
 ]);
 if(events.length>50000)throw Object.assign(Error('Reduce el período para consultar las métricas.'),{status:422});
 const data=buildMetrics(events,paid,leads),byDay=new Map(data.daily.map(row=>[row.date,row]));
 // Include calendar days without recorded events; zero represents no measured activity.
 data.daily=Array.from({length:days},(_,i)=>{const date=day(new Date(since.getTime()+i*86400000));return byDay.get(date)||{date,visitors:0,cart:0,buyers:0,conversion:null};});
 return data;
}
module.exports={record,associateOrder,buildMetrics,dashboard,identity};
