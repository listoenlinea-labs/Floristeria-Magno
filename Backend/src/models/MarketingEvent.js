const {DataTypes}=require('sequelize');
const sequelize=require('../config/database');
module.exports=sequelize.define('MarketingEvent',{
 key:{type:DataTypes.STRING(64),primaryKey:true},
 visitor:{type:DataTypes.STRING(36),allowNull:false},
 session:{type:DataTypes.STRING(36),allowNull:false},
 stage:{type:DataTypes.STRING(20),allowNull:false},
 productId:{type:DataTypes.INTEGER,allowNull:true},
 source:{type:DataTypes.STRING(24),allowNull:false},
 seconds:{type:DataTypes.INTEGER,allowNull:false,defaultValue:0},
 orderId:{type:DataTypes.INTEGER,allowNull:true},
 createdAt:{type:DataTypes.DATE,allowNull:false}
},{tableName:'magno_marketing_events',timestamps:false,indexes:[{fields:['createdAt']},{fields:['visitor']},{fields:['orderId']}]});
