// Read-only BSC 56. No wallet provider, signing or testnet quote writes.
async function podSnapshot(request,id,block='latest'){
 const pod='0x7E2E0DC66a3bD9103E69b766afA62d9f7b697b46',lens='0x2243Eaf4Dd308AeA7E243C06d7b95265a90b0134',
 nft='0xb1024b89886B9a34Aa4ff5F31C411D708b20a14C',bem='0x5ce033B2bFCa3Af30b3e8C8457DeaF776A8b695a'
 const [chain,b]=await Promise.all([request('eth_chainId'),request('eth_getBlockByNumber',block,false)])
 if(BigInt(chain)!==56n||!/^0x[\da-f]+$/i.test(b.number)||!Number(b.timestamp))throw Error('Chain')
 const word=x=>BigInt(x).toString(16).padStart(64,'0')
 async function read(to,selector,count=1){
  const s=await request('eth_call',{to,data:'0x'+selector},b.number)
  if(!/^0x[0-9a-f]+$/i.test(s)||s.length!==2+64*count)throw Error('ABI')
  const a=s.slice(2).match(/.{64}/g).map(x=>BigInt('0x'+x))
  return count===1?a[0]:a
 }
 const miner=!id?null:read(pod,'10eafa00'+word(nft)+word(id)).then(k=>Promise.all([
  read(pod,'0527edc2'+word(k),22),read(pod,'1808eeb8'+word(k)),read(nft,'6352211e'+word(id))
 ])).catch(()=>null)
 const [v,u,rate,bps,daily,dec,m]=await Promise.all([read(pod,'ef6aff46'),read(pod,'63967742'),read(pod,'f9f8bdb7'),read(pod,'d8d56ffb'),read(lens,'a335fd36'),read(bem,'313ce567'),miner])
 if(dec!==8n||!v||bps>10000n||!daily||daily!==rate*86400n)throw Error('Invalid issuance')
 const out={v,u,bps,daily,block:BigInt(b.number),time:Number(b.timestamp)*1000,nft,id}
 if(m){
  const [s,pending,owner]=m,h=s[19],j=s[20]
  if(s[0]===BigInt(nft)&&s[1]===BigInt(id)&&s[9]<=4n&&h<=v&&j<=u&&owner&&owner<2n**160n){
   out.m={s,pending,owner:'0x'+word(owner).slice(-40),h,j,
    output:s[9]===1n?daily*(10000n-bps)*h/(v*10000n)+(j?daily*bps*j/(u*10000n):0n):0n}
  }
 }
 return out
}
if(typeof module!=='undefined')module.exports=podSnapshot
