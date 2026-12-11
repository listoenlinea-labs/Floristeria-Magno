const express=require('express');
const rateLimit=require('express-rate-limit');
const auth=require('../middleware/basic-auth.middleware');
const {record,dashboard}=require('../services/marketing.service');
const Plan=require('../models/MarketingPlan');
const {Producto}=require('../models');
const router=express.Router();
router.post('/evento',rateLimit({windowMs:60000,limit:60,standardHeaders:true,legacyHeaders:false}),async(req,res,next)=>{
 try{if(!await record(req.body))return res.status(400).json({ok:false});res.status(202).json({ok:true});}catch(e){next(e);}
});
router.use(auth);
router.get('/dashboard',async(req,res,next)=>{
 try{const days=[7,14,30,90].includes(Number(req.query.days))?Number(req.query.days):30;
 const data=await dashboard(days);
 res.setHeader('Cache-Control','no-store');
 const items=await Producto.findAll({where:{id:data.products.map(p=>p.id)},attributes:['id','nombre'],raw:true});
 data.products=data.products.map(p=>({...p,name:items.find(i=>i.id===p.id)?.nombre||'Producto #'+p.id}));
 res.json({ok:true,data});}catch(e){next(e);}
});
router.get('/planes',async(req,res,next)=>{try{const rows=await Plan.findAll({order:[['id','DESC']],limit:100});res.json({ok:true,data:rows.map(r=>({id:r.id,type:r.type,...JSON.parse(r.payload),createdAt:r.createdAt}))});}catch(e){next(e);}});
router.post('/planes',async(req,res,next)=>{
 try{
 const b=req.body||{},type=b.type;
 const str=(v,n)=>typeof v==='string'?v.trim().slice(0,n):'';
 let payload;
 if(type==='experiment'){
  payload={title:str(b.title,150),hypothesis:str(b.hypothesis,500),metric:str(b.metric,30),baseline:Number(b.baseline),target:Number(b.target),days:Number(b.days)};
  if(!payload.title||!payload.hypothesis||!['conversion','abandonment','sales','leads'].includes(payload.metric)||!Number.isFinite(payload.baseline)||!Number.isFinite(payload.target)||payload.baseline<0||payload.target<0||(['conversion','abandonment'].includes(payload.metric)&&(payload.baseline>100||payload.target>100))||!Number.isInteger(payload.days)||payload.days<1||payload.days>90)return res.status(400).json({ok:false,message:'Completa los datos del experimento.'});
 }else if(type==='competitor'){
  const url=str(b.url,500);let parsed;try{parsed=new URL(url);}catch{}
  payload={name:str(b.name,150),product:str(b.product,150),url,price:Number(b.price),ownPrice:Number(b.ownPrice),cost:Number(b.cost),minMargin:Number(b.minMargin),mode:str(b.mode,20)};
  if(!payload.name||!payload.product||parsed?.protocol!=='https:'||!['consultivo','semiautomatico','automatico'].includes(payload.mode)||![payload.price,payload.ownPrice,payload.cost,payload.minMargin].every(Number.isFinite)||payload.price<=0||payload.ownPrice<=0||payload.cost<=0||payload.minMargin<0||payload.minMargin>=100)return res.status(400).json({ok:false,message:'Completa precios, costo, margen y URL pública válida.'});
  payload.floor=Math.ceil(payload.cost/(1-payload.minMargin/100)*100)/100;
  payload.suggested=Math.max(payload.floor,payload.price);
 }else return res.status(400).json({ok:false,message:'Tipo inválido.'});
 const row=await Plan.create({type,payload:JSON.stringify(payload),createdAt:new Date()});res.status(201).json({ok:true,data:{id:row.id}});
 }catch(e){next(e);}
});
module.exports=router;
