const fs=require('fs'),req=require('module').createRequire(__dirname+'/../bsc-test/package.json'),solc=req('solc')
const settings={evmVersion:'paris',optimizer:{enabled:true,runs:200},outputSelection:{'*':{'*':['abi','evm.bytecode.object','evm.deployedBytecode.object','storageLayout','evm.deployedBytecode.immutableReferences']}}}
const out=JSON.parse(solc.compile(JSON.stringify({language:'Solidity',sources:{'PrincipalVaultV2.sol':{content:fs.readFileSync(__dirname+'/PrincipalVaultV2.sol','utf8')},'SavingsDrill.sol':{content:fs.readFileSync(__dirname+'/SavingsDrill.sol','utf8')}},settings}),{import:f=>({contents:fs.readFileSync(__dirname+'/'+(f.startsWith('@')?'../bsc-test/node_modules/':'')+f,'utf8')})}))
for(const e of out.errors||[])if(e.severity==='error')throw Error(e.formattedMessage)
module.exports=Object.assign({},...Object.values(out.contracts))
