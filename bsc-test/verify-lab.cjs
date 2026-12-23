// Read-only reproduction of the published chain-97 drill.
const E=require('ethers'),assert=require('node:assert/strict')
const deployment=require('./admin/deployment.json'),proof=require('./admin/evidence.json'),abis=require('./abi.json')
const req=new E.FetchRequest(process.env.RPC97||'https://bsc-testnet-rpc.publicnode.com')
req.timeout=30000
const provider=new E.JsonRpcProvider(req,97,{batchMaxCount:6})
const iface=new E.Interface(abis.RiskLab),pool=new E.Interface(abis.MinutePool),loan=new E.Interface(abis.DynamicLending)
const events=(r,who,i,name)=>r.logs.filter(l=>l.address.toLowerCase()===who.toLowerCase()).map(l=>i.parseLog(l)).filter(e=>e?.name===name)
const {usd,bem,nft,user,lab:controller,pool:treasury}=deployment
function transferred(r,asset,from,to,amount){
 const topic=E.id('Transfer(address,address,uint256)')
 const pad=a=>E.zeroPadValue(a,32).toLowerCase()
 const found=r.logs.filter(l=>l.address.toLowerCase()===asset.toLowerCase()&&l.topics[0]===topic&&l.topics[1]===pad(from)&&l.topics[2]===pad(to)&&BigInt(l.topics[3]??l.data)===amount)
 assert.equal(found.length,1,'Transfer mismatch '+asset+' '+r.hash)
}
;(async()=>{
 assert.equal((await provider.getNetwork()).chainId,97n)
 assert.equal(proof.length,24)
 assert.equal(new Set(proof.map(p=>p.hash)).size,24)
 assert.deepEqual(proof.map(p=>p.k).sort((a,b)=>a-b),Array.from({length:24},(_,i)=>i))
 const byID=new Map(),vaults=new Map()
 const init=await provider.getTransactionReceipt('0x49542600b4c7e69d90763da316068e2d88aabc36a07bba8a005b78bc9b9d9b7a')
 assert.equal(init.status,1)
 assert.equal(init.contractAddress.toLowerCase(),controller)
 assert.equal(init.from.toLowerCase(),deployment.operator.toLowerCase())
 const saved=events(init,treasury,pool,'Saved').slice(1)
 assert.equal(saved.length,4)
 saved.forEach(({args},i)=>{
  assert.equal(args.id,BigInt(i+2))
  assert.equal(args.amount,100000000n)
  const months=[1n,3n,6n,12n][i]
  assert.equal(args.end,BigInt(deployment.start)+months*60n)
  assert.equal(args.apr,[591n,658n,675n,695n][i])
  assert.equal(args[5],args.amount*args.apr*months/120000n)
 })
 function opened(r){
  const u=events(r,deployment.loan,loan,'Underwritten')[0].args
  assert.equal(u.accepted,50375385n)
  assert.equal(u.daily,1311859n)
  const {id,tokenId,vault,principal,trigger}=events(r,deployment.loan,loan,'Opened')[0].args
  assert.equal(principal,21000000n)
  assert.equal(trigger,u.accepted*80n/100n)
  assert.ok(principal<=u.accepted*70n/100n)
  assert.equal(tokenId,id)
  transferred(r,nft,user,vault,id)
  transferred(r,usd,treasury,user,principal)
  vaults.set(id,vault)
 }
 opened(init)
 const receipts=new Map()
 for(let i=0;i<proof.length;i+=6)await Promise.all(proof.slice(i,i+6).map(async s=>receipts.set(s.hash,await provider.getTransactionReceipt(s.hash))))
 for(const sample of [...proof].sort((a,b)=>a.block-b.block)){
  const r=receipts.get(sample.hash)
  assert.equal(r.status,1)
  assert.equal(r.to.toLowerCase(),deployment.lab.toLowerCase())
  assert.equal(r.from.toLowerCase(),deployment.operator.toLowerCase())
  assert.equal(r.blockNumber,sample.block)
  const steps=events(r,deployment.lab,iface,'Step')
  assert.deepEqual(steps.map(e=>e.args.map(String)),sample.logs)
  const [action,id,value,output,time]=steps.at(-1).args
  assert.equal(Number(action),sample.method==='redeem'?20:sample.arg)
  if(action===2n)opened(r)
  if(action===20n){
   transferred(r,usd,treasury,controller,value)
   const redeemed=events(r,deployment.pool,pool,'Redeemed')[0]
   assert.equal(redeemed.args[1],value)
   assert.equal(id,BigInt(sample.arg))
   assert.equal(value,[100492500n,101645000n,103375000n,106950000n][Number(id)-2])
   assert.ok(time>=BigInt(deployment.start)+[60n,180n,360n,720n][Number(id)-2])
  }
  if(action===16n){
   transferred(r,usd,treasury,user,18000000n)
   transferred(r,nft,vaults.get(id),controller,id)
   const c=events(r,deployment.loan,loan,'Closed')[0]
   assert.equal(c.args[1],3n);assert.equal(c.args[2],21000000n);assert.equal(c.args[3],0n);assert.equal(c.args[4],18000000n)
  }
  if(action===1n||action===17n){
   const c=events(r,deployment.loan,loan,'Closed')[0].args
   assert.equal(c[1],2n)
   transferred(r,nft,vaults.get(id),user,id)
   transferred(r,usd,user,treasury,21000000n)
   assert.ok(c[3]>0n)
   transferred(r,bem,user,controller,c[3])
   if(action===1n)assert.ok(events(r,deployment.loan,loan,'Claimed')[0].args[1]>0n)
  }
  byID.set(sample.k,{action,id,value,output})
 }
 assert.equal(byID.get(2).output,byID.get(1).output/2n)
 assert.equal(byID.get(13).value,40300309n)
 assert.equal(byID.get(14).value,40300308n)
 assert.equal(byID.get(15).value,39000000n)
 const lab=new E.Contract(deployment.lab,abis.RiskLab,provider)
 assert.equal((await lab.tests())&32767n,32767n)
 console.log('PASS deployment, 24 chain-97 transaction receipts and 15 assertions')
})().catch(e=>{console.error(e.message.slice(0,240));process.exitCode=1}).finally(()=>provider.destroy())
