const express = require('express');

const {
    login
} = require('../controllers/auth.controller');

const basicAuth = require(
    '../middleware/basic-auth.middleware'
);

const repartidorAuth = require(
    '../middleware/repartidor-auth.middleware'
);

const router = express.Router();
const rateLimit=require('express-rate-limit');
const {requestReset,resetPassword}=require('../services/admin-access.service');
const recoveryLimiter=rateLimit({windowMs:15*60*1000,limit:5,standardHeaders:true,legacyHeaders:false,message:{ok:false,message:'Intenta nuevamente más tarde.'}});
router.post('/admin/recuperar',recoveryLimiter,async(req,res,next)=>{
 try{await requestReset(req.body?.email);res.json({ok:true,message:'Si el usuario corresponde a Administración, se enviarán las instrucciones al correo de soporte autorizado.'});}catch(error){next(error);}
});
router.post('/admin/restablecer',recoveryLimiter,async(req,res,next)=>{
 try{if(!await resetPassword(req.body?.token,req.body?.password))return res.status(400).json({ok:false,message:'Enlace inválido, vencido o contraseña no válida.'});res.json({ok:true,message:'Contraseña actualizada.'});}catch(error){next(error);}
});

/*
 * Se conserva por compatibilidad.
 * Actualmente admin.html usa Basic Auth.
 */
router.post('/login', login);

/*
 * Verifica credenciales administrativas.
 */
router.get(
    '/admin/verificar',
    basicAuth,
    (req, res) => {
        return res.status(200).json({
            ok: true,
            data: {
                role: 'admin',
                email: req.auth.email
            }
        });
    }
);

/*
 * Verifica credenciales de repartidor.
 */
router.get(
    '/repartidor/verificar',
    repartidorAuth,
    (req, res) => {
        return res.status(200).json({
            ok: true,
            data: {
                role: 'repartidor',
                email: req.auth.email
            }
        });
    }
);

module.exports = router;