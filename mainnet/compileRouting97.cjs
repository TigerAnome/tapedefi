// Build isolated testnet variants in memory. Production files stay unchanged.
const fs=require('fs'),req=require('module').createRequire(__dirname+'/../bsc-test/package.json'),E=req('ethers'),solc=req('solc')
module.exports=function build(testUSD){
 const usd=E.getAddress(testUSD)
 const asset='0x55d398326f99059fF775485246999027B3197955'
 if(usd===asset||usd===E.ZeroAddress)throw Error('test token only')
 const sources={}
 for(const name of ['RoutingDrill97.sol','FlexibleSavings.sol','FixedSavings.sol','PrincipalVault.sol']){
  let content=fs.readFileSync(__dirname+'/'+name,'utf8')
  if(name!=='RoutingDrill97.sol'){
   if(!content.includes(asset)||!content.includes('block.chainid==56'))throw Error('check source')
   content=content.replaceAll(asset,usd).replaceAll('block.chainid==56','block.chainid==97')
   if(name==='FixedSavings.sol'){
    if(!content.includes('return Calendar.maturity(block.timestamp,months);'))throw Error('maturity')
    content=content.replace('return Calendar.maturity(block.timestamp,months);','return block.timestamp+150+months;')
   }
  }
  sources[name]={content}
 }
 const settings={evmVersion:'paris',optimizer:{enabled:true,runs:200},outputSelection:{'*':{'*':['abi','evm.bytecode.object','evm.deployedBytecode.object']}}}
 const result=JSON.parse(solc.compile(JSON.stringify({language:'Solidity',sources,settings}),{import:f=>({contents:fs.readFileSync(__dirname+'/../bsc-test/node_modules/'+f,'utf8')})}))
 for(const e of result.errors||[])if(e.severity==='error')throw Error(e.formattedMessage)
 return Object.assign({},...Object.values(result.contracts))
}
