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
 const miner=read(pod,'10eafa00'+word(nft)+word(id)).then(k=>Promise.all([
  read(pod,'0527edc2'+word(k),22),read(pod,'1808eeb8'+word(k)),read(nft,'6352211e'+word(id))
 ])).catch(()=>null)
 const [v,u,rate,bps,daily,dec,m]=await Promise.all([read(pod,'ef6aff46'),read(pod,'63967742'),read(pod,'f9f8bdb7'),read(pod,'d8d56ffb'),read(lens,'a335fd36'),read(bem,'313ce567'),miner])
 if(dec!==8n||!v||bps>10000n||!daily||daily!==rate*86400n)throw Error('Invalid issuance')
 const out={v,u,bps,daily,block:BigInt(b.number),time:Number(b.timestamp)*1000,nft,id}
 if(m){
  const [s,pending,owner]=m,h=s[19],j=s[20]
  if(s[0]===BigInt(nft)&&s[1]===BigInt(id)&&s[9]<=3n&&h<=v&&j<=u&&owner){
   out.m={s,pending,owner:'0x'+word(owner).slice(-40),h,j,
    output:s[9]===1n?daily*(10000n-bps)*h/(v*10000n)+(j?daily*bps*j/(u*10000n):0n):0n}
  }
 }
 return out
}
if(typeof module!=='undefined')module.exports=podSnapshot
if(typeof document!=='undefined')(()=>{
 const root=document.getElementById('podMonitor')
 root.innerHTML='<style>#podMonitor{margin:22px 0;padding:17px;border:1px solid #295444;border-radius:18px;background:#0b1714;overflow-wrap:anywhere;font:14px/1.6 Arial,sans-serif}#podMonitor summary,#podMonitor a,#podMonitor strong{color:#57efb6}#podMonitor small{display:block;color:#a0b8af;margin:6px 0}#podMonitor .pg{display:grid;grid-template-columns:1fr 1fr;gap:12px;margin:14px 0}#podMonitor b{display:block;color:#effbf6;font-size:17px;font-variant-numeric:tabular-nums}#podMonitor input{width:110px;font-size:16px;background:#06110d;border:1px solid #325347;color:white;border-radius:9px;padding:6px}#podMonitor button{padding:6px 12px;color:#57efb6}</style><strong>PoD · BSC 56</strong><div id="pNet"></div><details><summary>TapeOut · NFT</summary><label># <input aria-label="Token ID" value="7268" inputmode="numeric" maxlength="19"></label><button type="button" aria-label="Refresh">↻</button><div id="pDetail"></div></details>'
 let last,delta,failed=false,seq=0
 const el=s=>root.querySelector(s),t=(en,zh)=>document.documentElement.lang.startsWith('zh')?zh:en
 const bem=x=>(Number(x)/1e8).toFixed(8).replace(/\.?0+$/,'')
 function render(){
  const stale=failed||last&&Date.now()-last.time>120000
  const flag=stale?'<span style="color:#ffbd64">'+t('Stale · last successful block','資料已過期 · 最後成功區塊')+'</span>':''
  if(!last){el('#pNet').textContent=stale?t('RPC unavailable · no snapshot','暫無鏈上資料'):'…';return}
  const {v,u,bps,daily,time,block,m,nft,id}=last
  const pair=(k,x)=>'<div>'+k+'<b>'+x+'</b></div>'
  el('#pNet').innerHTML=flag+'<div class="pg">'+pair(t('BEM / day','全網日產 BEM'),bem(daily))+pair(t('Δ H · last poll','全網變化 · 較上次'),delta==null?'—':(delta>0?'＋':'')+delta+' H')+pair(t('Verified','驗證池')+' · '+Number(10000n-bps)/100+'%',v.toLocaleString()+' H')+pair(t('Unverified','未驗證池')+' · '+Number(bps)/100+'%',u.toLocaleString()+' H')+'</div><small>#'+block+' · '+new Date(time).toLocaleString()+' · '+t('Read only','唯讀')+'</small>'
  const status=t(['Idle','Mining','Revoked','Cooling'],['未啟動','挖礦中','已撤銷','冷卻中'])
  el('#pDetail').innerHTML=String(id)!==el('input').value?'—':!m?t('Miner data unavailable','礦機資料不可用'):
   '<small><a target="_blank" rel="noopener" href="https://bscscan.com/nft/'+nft+'/'+id+'">#'+id+' ↗</a> · '+status[Number(m.s[9])]+' · '+(m.h?t('Verified','已驗證'):m.j?t('Unverified','未驗證'):'—')+' · '+(m.h+m.j)+' H</small>'+t('Holder','持有人')+' · '+m.owner+'<br>NAND / Latch · '+m.s[11]+' / '+m.s[12]+' · '+t('Optimal','最優設計')+' '+(m.s[15]?'✓':'×')+' · Bonus '+m.s[14]+' H<b>≈ '+bem(m.output)+' BEM / '+t('day','日')+'</b>'+t('Pending · PoD','待領取 · PoD')+' '+bem(m.pending)+' BEM'
 }
 async function refresh(){
  const n=++seq,id=el('input').value
  render()
  if(!/^[1-9]\d{0,18}$/.test(id))return
  for(const url of ['https://bsc-rpc.publicnode.com','https://bsc-dataseed.bnbchain.org']){
   const ctl=new AbortController(),timer=setTimeout(()=>ctl.abort(),14000)
   try{
    const snap=await podSnapshot(async(method,...params)=>{
     const r=await fetch(url,{method:'POST',signal:ctl.signal,headers:{'Content-Type':'application/json'},body:JSON.stringify({jsonrpc:'2.0',id:1,method,params})})
     const j=await r.json();if(j.result==null)throw Error('RPC');return j.result
    },id)
    if(n!==seq)return
    if(Date.now()-snap.time>120000||snap.time>Date.now()+60000||last&&snap.block<last.block)throw Error('Old block')
    delta=last?snap.v+snap.u-last.v-last.u:null;last=snap;failed=false;render();return
   }catch{}finally{clearTimeout(timer)}
  }
  if(n===seq){failed=true;render()}
 }
 el('button').onclick=refresh;el('input').oninput=render
 new MutationObserver(render).observe(document.documentElement,{attributes:true,attributeFilter:['lang']})
 document.addEventListener('visibilitychange',()=>{if(!document.hidden)refresh()})
 setInterval(()=>{if(!document.hidden)refresh()},45000);refresh()
})()
