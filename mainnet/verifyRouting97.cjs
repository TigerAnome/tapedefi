// Chain 97 readback only. No wallet needed.
const assert=require('node:assert/strict'),E=require('../bsc-test/node_modules/ethers'),cp=require('node:child_process')
const {contracts:c,transactions:tx}=require('./routing97.json')
const C=require('./compileRouting97.cjs')(c.usd)
const log=(name,n)=>new E.Interface(C[name].abi).getEvent(n)
const rpc=process.env.RPC97||'https://bsc-testnet-dataseed.bnbchain.org'
function batch(calls){
 const input=JSON.stringify(calls.map(([method,...params],id)=>({method,params,id,jsonrpc:'2.0'})))
 const res=JSON.parse(cp.execFileSync('curl',['-fsS','--retry','2','--max-time','40',rpc,'-H','Content-Type: application/json','-d','@-'],{input,maxBuffer:4000000}))
 return res.sort((a,b)=>a.id-b.id).map((x,i)=>{assert(x.id===i && x.result!=null,x.error?.message||'missing data');return x.result})
}
const same=(a,b)=>a.toLowerCase()===b.toLowerCase()
const names=Object.keys(tx),receipts={}
const [chain,code,proxy]=batch([['eth_chainId'],['eth_getCode',c.singleton,'latest'],['eth_getCode',c.safe,'latest']])
assert.equal(Number(chain),97)
assert.equal(E.keccak256(code),'0x180193227186ccb85316c94db1f0d156ed932b14712cfaac78901899178572dc')
assert.equal(E.keccak256(proxy),'0x4e381985ca68b3e5d27b4425fa581c19cf33146d3f887a3cfca96f55528ea46f')
for(let i=0;i<names.length;i+=5){
 const keys=names.slice(i,i+5)
 const rows=batch(keys.map(k=>['eth_getTransactionReceipt',tx[k].hash]))
 for(const [j,k] of keys.entries()){
  const r=rows[j];assert.equal(r.transactionHash,tx[k].hash);assert.equal(Number(r.status),1)
  assert.equal(Number(r.blockNumber),tx[k].block);assert.equal(r.contractAddress,tx[k].address)
  receipts[k]=r
 }
}
function events(keys,who,contract,name){
 const abi=new E.Interface(C[contract].abi)
 return keys.flatMap(k=>receipts[k].logs.filter(l=>same(l.address,who)&&l.topics[0]===log(contract,name).topicHash).map(l=>abi.parseLog(l).args))
}
const steps=['setup','open','first','second','shortfall','refill','close']
const checks=events(steps,c.lab,'RoutingDrill97','Checked')
const u=10n**18n
assert.equal(checks.length,7)
for(const [i,r] of checks.entries()){
 assert.equal(Number(r[0]),i+1)
 assert.equal(r[1],[0n,150n,110n,50n,50n,400n,0n][i]*u)
 assert.equal(r[2],[0n,350n,350n,350n,350n,0n,0n][i]*u)
 assert.equal(r[3],r[1]+r[2])
}
const transfers=events(['open'],c.usd,'IERC20','Transfer').filter(e=>same(e.from,c.lab))
for(const [dest,value] of [[c.safe,70n],[c.vault,30n]]){
 const part=transfers.filter(e=>same(e.to,dest)&&e.value===value*u)
 assert.equal(part.length,5)
}
const claims=events(steps,c.term,'RoutedFixed','Claimed')
const exits=events(steps,c.term,'RoutedFixed','Redeemed')
assert.equal(claims.length,9);assert.equal(exits.length,4)
const sum=(rows,i)=>rows.reduce((s,row)=>s+row[i],0n)
assert.equal(sum(exits,1),400n*u)
assert.equal(sum(exits,2)+sum(claims,1),E.parseEther('12.4625'))
assert.equal(sum(events(steps,c.flex,'RoutedFlexible','Withdrawn'),1),100n*u)
assert.equal(sum(events(steps,c.flex,'RoutedFlexible','InterestPaid'),1),checks[6][4])
assert.equal(sum(events(['refill'],c.vault,'PrincipalVault','Refilled'),0),350n*u)
assert.equal(receipts.refill.logs.filter(l=>same(l.address,c.safe)&&l.topics[0]===E.id('ExecutionSuccess(bytes32,uint256)')).length,2)
console.log('PASS receipts',names.length,'fixed interest 12.4625, flexible interest',E.formatEther(checks[6][4]))
