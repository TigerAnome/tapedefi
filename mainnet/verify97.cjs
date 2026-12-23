const assert=require('node:assert/strict'), {execFileSync}=require('node:child_process')
const E=require('../bsc-test/node_modules/ethers'), receipts=require('./savings97.json')
const abi=require('./compile.cjs')
const events=new E.Interface(['SavingsDrill','FixedSavings','FlexibleSavings'].flatMap(k=>abi[k].abi.filter(x=>x.type==='event'&&['Check','Opened','Claimed','Redeemed','Withdrawn','InterestPaid'].includes(x.name))))
function rpc(method,...params){
 const request=JSON.stringify({jsonrpc:'2.0',id:1,method,params})
 return JSON.parse(execFileSync('curl',['-fsS','--retry','2','--max-time','20',process.env.RPC97||'https://bsc-testnet-rpc.publicnode.com','-H','Content-Type: application/json','-d',request])).result
}
assert.equal(Number(rpc('eth_chainId')),97)
const drill=receipts.SavingsDrill.contract
const get=name=>'0x'+rpc('eth_call',{to:drill,data:E.id(name+'()').slice(0,10)},'latest').slice(-40)
const term=get('term'),flex=get('flex')
const totals={},counts={}
for(const [key,entry] of Object.entries(receipts)){
 const tx=rpc('eth_getTransactionReceipt',entry.hash)
 assert.equal(tx.status,'0x1');assert.equal(Number(tx.blockNumber),entry.block)
 assert.equal(tx.contractAddress,entry.contract)
 if(!key.startsWith('step'))continue
 assert.equal(tx.to,drill)
 const checks=[]
 for(const log of tx.logs){
  const evt=events.parseLog(log)
  if(!evt)continue
  const {name,args}=evt
  assert.equal(log.address,name==='Check'?drill:['InterestPaid','Withdrawn'].includes(name)?flex:term)
  counts[name]=(counts[name]||0)+1
  if(name==='Check')checks.push(args.map(String))
  else totals[name]=(totals[name]||0n)+(name==='Redeemed'?args[1]+args[2]:name==='Opened'?args[2]:args[1])
 }
 assert.deepEqual(checks,entry.check)
}
assert.equal(counts.Claimed,9);assert.equal(counts.Redeemed,4)
assert.equal(totals.Opened,E.parseEther('400'))
assert.equal(totals.Claimed+totals.Redeemed,E.parseEther('412.4625'))
assert.equal(totals.Withdrawn,E.parseEther('100'))
assert.equal(counts.InterestPaid,2)
console.log(counts,totals)
