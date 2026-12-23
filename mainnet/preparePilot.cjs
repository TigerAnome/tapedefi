// Offline only. Produces unsigned CREATE data and draft Safe calls, never broadcasts.
const E=require('../bsc-test/node_modules/ethers')
const C=require('./compile.cjs')
const u=E.parseEther
function plan(payer,nonce,safe){
 payer=E.getAddress(payer)
 safe=E.getAddress(safe)
 if(!Number.isSafeInteger(nonce)||nonce<0||payer===safe||[safe,payer].includes(E.ZeroAddress))throw Error('invalid deployment inputs')
 const deploy=[],bind=[],fund=[],open=[]
 const abi=n=>new E.Interface(C[n].abi)
 function create(n,args=[]){
  const address=E.getCreateAddress({from:payer,nonce})
  const data='0x'+C[n].evm.bytecode.object+abi(n).encodeDeploy(args).slice(2)
  deploy.push({name:n,expected:address,hash:E.keccak256(data),tx:{chainId:56,from:payer,nonce:nonce++,value:'0x0',data}})
  return address
 }
 function book(n,...args){
  return create('ERC1967Proxy',[create(n),abi(n).encodeFunctionData('initialize',[safe,...args])])
 }
 const flex=book('RoutedFlexible'),fixed=book('RoutedFixed',u('100')),hot=book('PrincipalVault',safe,flex,fixed)
 const token='0x55d398326f99059fF775485246999027B3197955'
 const call=(to,n,method,args)=>({to,value:'0',operation:0,data:abi(n).encodeFunctionData(method,args)})
 for(const [addr,n] of [[flex,'RoutedFlexible'],[fixed,'RoutedFixed']])bind.push(call(addr,n,'bind',[hot]))
 fund.push(call(token,'IERC20','approve',[fixed,u('6.95')]),call(fixed,'RoutedFixed','fund',[u('6.95')]),
  call(token,'IERC20','approve',[flex,u('3')]),call(flex,'RoutedFlexible','start',[u('100'),365*86400]))
 for(const [a,n] of [[hot,'PrincipalVault'],[fixed,'RoutedFixed'],[flex,'RoutedFlexible']])open.push(call(a,n,'setPaused',[false]))
 return {draft:true,chainId:56,safe,deploy,afterVerification:{bind},onlyAtLaunch:{fund,open}}
}
module.exports=plan
if(require.main===module){
 const [payer,nonce,safe]=process.argv.slice(2)
 if(!/^\d+$/.test(nonce))throw Error('usage: node mainnet/preparePilot.cjs <payer> <pending nonce> <treasury Safe>')
 console.log(JSON.stringify(plan(payer,Number(nonce),safe),null,2))
}
