const {DataTypes}=require('sequelize');
const sequelize=require('../config/database');
module.exports=sequelize.define('AdminAccess',{
 id:{type:DataTypes.INTEGER,primaryKey:true},
 passwordHash:{type:DataTypes.STRING(100),allowNull:true},
 resetHash:{type:DataTypes.STRING(64),allowNull:true},
 resetExpires:{type:DataTypes.DATE,allowNull:true},
 requestedAt:{type:DataTypes.DATE,allowNull:true}
},{tableName:'magno_admin_access',timestamps:false});
