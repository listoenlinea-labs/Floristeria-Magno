const crypto=require('node:crypto');
const bcrypt=require('bcryptjs');
const Access=require('../models/AdminAccess');
const sequelize=require('../config/database');
const {createMailerTransporter}=require('../config/mailer');
const recipient='soluciones@listoenlinea.com';
const digest=token=>crypto.createHash('sha256').update(token).digest('hex');
const cleanHash=value=>value?.trim().replace(/\\\$/g,'$');
async function currentHash(){
 const row=await Access.findByPk(1);
 return row?.passwordHash||cleanHash(process.env.ADMIN_PASSWORD_HASH);
}
function validPassword(value){return typeof value==='string'&&value.length>=12&&Buffer.byteLength(value,'utf8')<=72&&/[a-zA-Z]/.test(value)&&/\d/.test(value);}
async function requestReset(email){
 if(typeof email!=='string'||email.trim().toLowerCase()!==process.env.ADMIN_EMAIL?.trim().toLowerCase())return;
 await Access.findOrCreate({where:{id:1},defaults:{id:1}});
 const token=crypto.randomBytes(32).toString('hex'),hash=digest(token);
 const issued=await sequelize.transaction(async transaction=>{
  const row=await Access.findByPk(1,{transaction,lock:transaction.LOCK.UPDATE});
  if(row.requestedAt&&Date.now()-new Date(row.requestedAt).getTime()<60000)return false;
  await row.update({resetHash:hash,resetExpires:new Date(Date.now()+30*60000),requestedAt:new Date()},{transaction});return true;
 });
 if(!issued)return;
 const link='https://listoenlinea-labs.github.io/Floristeria-Magno/admin.html#reset='+token;
 try{
  const mail=createMailerTransporter();
  await mail.sendMail({from:process.env.SMTP_FROM_EMAIL||process.env.SMTP_USER,to:recipient,subject:'Floristería Magno: recuperar acceso administrativo',text:'Se solicitó restablecer la contraseña administrativa. Abre este enlace de un solo uso (30 minutos): '+link+'\nSi no solicitaste el cambio, ignora este correo.'});
 }catch(e){await Access.update({resetHash:null,resetExpires:null},{where:{id:1,resetHash:hash}});throw e;}
}
async function resetPassword(token,password){
 if(typeof token!=='string'||!/^[a-f0-9]{64}$/.test(token)||!validPassword(password))return false;
 const hash=digest(token),newHash=await bcrypt.hash(password,12);
 return sequelize.transaction(async transaction=>{
  const row=await Access.findByPk(1,{transaction,lock:transaction.LOCK.UPDATE});
  if(!row?.resetHash||row.resetHash!==hash||!row.resetExpires||new Date(row.resetExpires).getTime()<=Date.now())return false;
  await row.update({passwordHash:newHash,resetHash:null,resetExpires:null},{transaction});return true;
 });
}
module.exports={currentHash,requestReset,resetPassword,validPassword,digest};
