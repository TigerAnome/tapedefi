// Start a BSC fork pinned to the official pod-stats snapshot at block 140966205.
const snapshot=require('../pod.js'),assert=require('node:assert/strict')
const url=process.env.FORK_RPC||'http://127.0.0.1:8545'
async function request(method,...params){
 if(method==='eth_call')assert.equal(params[1],'0x866f93d')
 const res=await fetch(url,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({method,params,id:1,jsonrpc:'2.0'})})
 const j=await res.json();if(!j.result)throw Error(j.error?.message||'RPC unavailable')
 return j.result
}
;(async()=>{
 const s=await snapshot(request,7268,'0x866f93d')
 assert.deepEqual([s.v,s.u,s.daily,s.bps,s.m.h,s.m.pending],[1630141n,41297n,719999971200n,100n,3n,2103470n])
 assert.equal(s.m.output,719999971200n*99n*3n/163014100n)
 await assert.rejects(snapshot(async()=>{throw Error('offline')},7268))
 console.log('PASS fork · block',s.block,'output',s.m.output)
})().catch(e=>{console.error(e.message.slice(0,200));process.exitCode=1})
