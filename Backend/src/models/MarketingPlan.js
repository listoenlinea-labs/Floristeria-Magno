const {DataTypes}=require('sequelize');
const sequelize=require('../config/database');
module.exports=sequelize.define('MarketingPlan',{
 id:{type:DataTypes.INTEGER,primaryKey:true,autoIncrement:true},
 type:{type:DataTypes.STRING(20),allowNull:false},
 payload:{type:DataTypes.TEXT,allowNull:false},
 createdAt:{type:DataTypes.DATE,allowNull:false}
},{tableName:'magno_marketing_plans',timestamps:false});
