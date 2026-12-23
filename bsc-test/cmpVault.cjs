const c=require('./build.cjs'),fs=require('fs'),E=require('ethers')
const a=c.SettlementVault
const old=c.MinerVault.storageLayout
const shape=(l,t)=>{let a=l.types[t];return [a.label,a.numberOfBytes,a.members?.map(m=>[m.label,m.slot,m.offset,shape(l,m.type)]),a.value&&shape(l,a.value)]}
const rows=l=>l.storage.map(v=>[v.label,v.slot,v.offset,shape(l,v.type)])
require('assert').deepStrictEqual(rows(a.storageLayout).slice(0,old.storage.length),rows(old))
console.log('Storage OK',old.storage.length)
fs.writeFileSync('settle.init','0x'+a.evm.bytecode.object)
