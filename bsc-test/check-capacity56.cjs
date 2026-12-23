// Read only. Use RPC56=http://127.0.0.1:8545 for a BSC fork pinned to block 140975670.
const E=require('ethers'),assert=require('node:assert/strict'),snapshot=require('../pod.js')
const provider=new E.JsonRpcProvider(process.env.RPC56||'https://bsc-rpc.publicnode.com',56,{batchMaxCount:10})
const tag=E.toQuantity(140975670)
function rpc(method,...params){
 if(method==='eth_call')assert.equal(params[1],tag)
 return provider.send(method,params)
}
;(async()=>{
 const ids=[7268,1370,17525],weights=[3n,140n,44n]
 const samples=await Promise.all(ids.map(id=>snapshot(rpc,id,tag)))
 const factory=new E.Contract('0xca143ce32fe78f1f7019d7d551a6402fc5350c73',['function getPair(address,address) view returns(address)'],provider)
 const usdt='0x55d398326f99059ff775485246999027b3197955',bnb='0xbb4cdb9cbd36b01bd1cbaebf2de08d9173bc095c',opt={blockTag:tag}
 const pair=new E.Contract(await factory.getPair(usdt,bnb,opt),['function token0() view returns(address)','function token1() view returns(address)','function getReserves() view returns(uint112,uint112,uint32)'],provider)
 const [a,b,[u,w,time]]=await Promise.all([pair.token0(opt),pair.token1(opt),pair.getReserves(opt)])
 assert.equal(a.toLowerCase(),usdt);assert.equal(b.toLowerCase(),bnb)
 assert.ok(time<=1798006801n&&time>1798006741n)
 console.log('Historical spot only, USDT per WBNB',Number(u)/Number(w))
 console.log('Sensitivity only: 8 BNB per daily BEM, 10% liquidity + 10% risk. Not an approved quote.')
 for(const [i,s] of samples.entries()){
  assert.deepEqual([s.block,s.time,s.v,s.u,s.daily,s.bps],[140975670n,1798006801000,1630151n,41297n,719999971200n,100n])
  assert.deepEqual([s.m.s[9],s.m.h,s.m.j],[1n,weights[i],0n])
  assert.equal(s.m.output,s.daily*99n*weights[i]/(s.v*100n))
  const ref=s.m.output*8n,accepted=ref*u*80n/(w*10000n)
  console.log(s.id,'BEM/day',E.formatUnits(s.m.output,8),'BNB',E.formatUnits(ref,8),'USDT after discounts / limit / trigger',...[accepted,accepted*70n/100n,accepted*80n/100n].map(x=>E.formatUnits(x,6)))
 }
})().catch(e=>{console.error(e.message.slice(0,200));process.exitCode=1}).finally(()=>provider.destroy())
