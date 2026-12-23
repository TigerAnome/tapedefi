const fs=require('fs'),E=require('ethers'),g=require('ganache'),assert=require('node:assert/strict')
const code=process.env.LAB_CACHE?JSON.parse(fs.readFileSync('/tmp/labcompiled')):Object.fromEntries(Object.entries(require('./build.cjs')).map(([k,c])=>[k,c.evm.bytecode.object]))
const A=require('./abi.json')
const chain=g.provider({chain:{chainId:97},miner:{timestampIncrement:2},logging:{quiet:true}})
const rpc=new E.BrowserProvider(chain,undefined,{cacheTimeout:-1});rpc.pollingInterval=20
;(async()=>{
 const admin=await rpc.getSigner(),outsider=await rpc.getSigner(1)
 const deploy=async(n,...args)=>{const c=await new E.ContractFactory(A[n],'0x'+code[n],admin).deploy(...args,{gasLimit:15500000});await c.waitForDeployment();return c}
 const l=await deploy('DynamicLending'),v=await deploy('SettlementVault')
 const r=await deploy('RiskLab',l.target,v.target)
 console.log('lab',r.target,(await r.deploymentTransaction().wait()).gasUsed)
 await assert.rejects(r.connect(outsider).run.staticCall(3))
 await assert.rejects(r.redeem.staticCall(2))
 const tick=async time=>{await chain.request({method:'evm_increaseTime',params:[time]});await chain.request({method:'evm_mine',params:[]})}
 await tick(46)
 for(const i of [1,2,3,4,5,6,7,8,9,10,11,12,13,14,19,15,16,2,17,10]){
 console.log('run',i);await tick(2);
 if(i===19)await assert.rejects(r.run.staticCall(16))
 if(i===15)await r.run.staticCall(16)
 await r.run.staticCall(i);await(await r.run(i,{gasLimit:2200000})).wait()}
 assert.equal(await r.tests(),32767n)
 await tick(730)
 for(const i of [2,3,4,5]){await(await r.redeem(i)).wait();await assert.rejects(r.redeem.staticCall(i))}
 console.log('PASS')
})().catch(e=>{console.error(e.message.slice(0,350));process.exitCode=1}).finally(()=>chain.disconnect())
