'use strict'
const el=id=>document.getElementById(id),scan='https://testnet.bscscan.com/'
const lab='0xa0f4aaa0f43eefc27527feb4bdc20d8f7170e1cb'
const names=['開倉','過期還款及提取','新礦機開倉','全網算力翻倍','降權至 2 H','停止','冷卻','撤銷資格','未啟動','停用報價','恢復預設及刷新報價','估值 45','估值 41','估值 40.31','觸發線上方 0.000001','估值 39','執行官方回收','模擬斷線並還款','還款及退回礦機','估值調至觸發線','到期贖回','新增四筆加速定存']
const groups=[['礦池與礦機',[3,4,5,6,7,8,10]],['手動估值 · TEST-USDT',[11,12,13,14,19,15,9]],['借款與回收',[2,18,16,17,1]]]
const short=a=>a.slice(0,6)+'…'+a.slice(-5)
const word=n=>BigInt(n).toString(16).padStart(64,'0')
const addr=n=>'0x'+word(n).slice(-40)
const number=(n,d=6)=>n==null?'—':(Number(n)/10**d).toLocaleString('en-US',{maximumFractionDigits:d})
const date=t=>new Date(Number(t)*1000).toLocaleString('zh-HK',{hour12:false,timeZone:'Asia/Kuala_Lumpur'})
const link=(id,text,type='address')=>'<a href="'+scan+type+'/'+id+'" target="_blank" rel="noopener">'+text+' ↗</a>'
const row=(k,v)=>'<div class="row"><span>'+k+'</span><b>'+v+'</b></div>'
const card=(k,v)=>'<div>'+k+'<b>'+v+'</b></div>'
const urls=['https://bsc-testnet-rpc.publicnode.com','https://bsc-testnet-dataseed.bnbchain.org']
let D,S,account='',provider,busy=false,reading=false,valid=false
const notice=m=>{el('notice').textContent=m}
async function batch(url,items){
 const ctl=new AbortController(),t=setTimeout(()=>ctl.abort(),9000)
 try{
  const r=await fetch(url,{method:'POST',signal:ctl.signal,headers:{'Content-Type':'application/json'},body:JSON.stringify(items.map(([method,...params],id)=>({jsonrpc:'2.0',id,method,params})))})
  const j=await r.json()
  if(!Array.isArray(j)||j.length!==items.length)throw Error('RPC')
  return j.sort((a,b)=>a.id-b.id).map((o,i)=>{if(o.id!==i||o.result==null)throw Error('Missing result');return o.result})
 }finally{clearTimeout(t)}
}
async function snapshot(url){
 const [chain,head]=await batch(url,[['eth_chainId'],['eth_getBlockByNumber','latest',false]])
 const time=Number(head.timestamp),height=Number(head.number)
 if(BigInt(chain)!==97n||!time||Math.abs(Date.now()/1000-time)>120||height<(S?.height||0))throw Error('Stale')
 async function calls(spec){
  const result=await batch(url,spec.map(([to,fn,len,...args])=>['eth_call',{to:D[to],data:'0x'+fn+args.map(word).join('')},head.number]))
  return result.map((s,i)=>{
   const len=spec[i][2]
   if(!/^0x[0-9a-f]+$/i.test(s)||s.length!==2+64*len)throw Error('ABI')
   const a=s.slice(2).match(/.{64}/g).map(v=>BigInt('0x'+v))
   return len===1?a[0]:a
  })
 }
 const [op,id,scenario,tests,count,total,offline,outstanding,principal,free,locked,fresh,quoted]=await calls([
 ['lab','570ca735',1],['lab','fc0c546a',1],['lab','6b78c67a',1],['lab','ef0762eb',1],
 ['pool','06661abd',1],['feed','bbb82d89',1],['feed','9fa2526f',1],['pool','e50d33e3',1],['pool','ba5d3078',1],['pool','43c17e2f',1],['pool','93e86984',1],['loan','b466b76f',1],['loan','ba44000d',1]])
 if(addr(op)!==D.operator.toLowerCase())throw Error('Mismatch')
 const [p,owner,opening,fee,...stats]=await calls([['loan','99fbab88',10,id],['nft','6352211e',1,id],['loan','75c7f483',1,id],['loan','e7b69e74',1,id],...offline?[]:[['feed','b3e98ae8',8,id],['loan','ac0a8aa0',13,id]]])
 const [balance,...terms]=await calls([['bem','70a08231',1,p[2]],...[3n,2n,1n,0n].map(i=>['pool','b02c43d0',7,count-i])])
 return {time,height,id,scenario,tests,count,total,offline,outstanding,principal,free,locked,fresh,quoted,p,owner,opening,fee,m:stats[0],v:stats[1],balance,terms}
}
function can(a,id){
 if(!valid||busy||!S||account!==D.operator.toLowerCase()||!provider)return false
 const active=S.p[9]===1n,usable=!!S.v?.[11],current=S.v?.[3]
 if(a===20){const d=S.terms.find((d,i)=>S.count-3n+BigInt(i)===id);return !!d&&!d[6]&&S.time>=d[3]}
 if(a===21)return S.terms.every(d=>d[6]===1n)
 if(a===10)return true
 if(a===2)return !active
 if(!active)return false
 if(a===16)return usable&&current<=S.p[6]
 if(a===19)return usable&&current===S.p[6]+1n
 if(a===1)return !S.fresh&&!S.offline&&!!S.v?.[1]
 if(a===17||a===18)return true
 if(S.offline)return false
 if(a===3||a===4)return S.m?.[0]===1n&&!!S.fresh&&S.m[5]===3n
 if(a>=11&&a<=15)return S.m?.[0]===1n&&S.m[5]===3n&&S.total===1630053n&&S.p[6]===40300308n
 return true
}
function updateButtons(){
 for(const b of document.querySelectorAll('[data-action]'))b.disabled=!can(Number(b.dataset.action),BigInt(b.dataset.id||0))
}
function render(){
 const {time,height,id,scenario,tests,count,total,offline,outstanding,principal,free,locked,fresh,quoted,p,owner,opening,fee,m,v,balance,terms}=S
 const active=p[9]===1n,usable=!!v?.[11]
 let risk=['ok','正常']
 if(!active)risk=['ok',p[9]===2n?'已還清':'官方已回收']
 else if(offline)risk=['warn','監控不可用']
 else if(m[0]!==1n||!m[5])risk=['bad','資格異常']
 else if(!usable)risk=['warn','估值暫停']
 else if(v[3]<=p[6])risk=['bad','已達回收條件']
 else if(v[3]*100n<=p[6]*105n||m[7]*100n<=opening*85n)risk=['warn','風險預警']
 el('stamp').textContent='#'+height+' · '+date(time)+' MYT'
 el('stamp').className='ok'
 el('title').textContent='礦機 #'+id+' · 借款 #'+id
 el('risk').className=risk[0];el('risk').textContent=risk[1]
 el('metrics').innerHTML=card('開倉估值',number(p[4]))+card('目前認可估值',usable?number(v[3]):'—')+card('清算觸發價',number(p[6]))+card('待還本金',number(outstanding))
 el('quote').textContent='TEST-USDT · '+(fresh?'報價有效至 '+date(quoted+3600n)+' MYT':'報價失效')+' · 最近操作 '+names[scenario]
 el('power').innerHTML=row('驗證池算力',number(total,0)+' H')+row('挖礦狀態',offline?'—':['未啟動','挖礦中','已撤銷','冷卻中','已停止'][m[0]])+row('有效權重',offline?'—':m[5]+' H')+row('開倉日產',number(opening,8)+' BEM')+row('目前日產',offline?'—':number(m[7],8)+' BEM')+row('測試礦機所有人',link(addr(owner),addr(owner)===D.user.toLowerCase()?'測試借款人':addr(owner)===lab?'官方回收帳戶':short(addr(owner))))
 el('vault').innerHTML=row('獨立金庫',link(addr(p[2]),short(addr(p[2]))))+row('已入庫 BEM',number(balance,8))+row('待付利息 BEM',number(fee,8))+row('存款本金',number(principal))+row('可用回收準備金',number(free))+row('已鎖回收準備金',number(locked))
 el('terms').innerHTML=terms.map((d,i)=>{
  const id=count-3n+BigInt(i),left=Number(d[3])-time
  return '<div>#'+id+' · '+[1,3,6,12][i]+' 分鐘<b>'+number(d[1]+d[5])+'</b><span>APR '+number(d[4],2)+'%</span><strong class="'+(left>0?'warn':'ok')+'">'+(d[6]?'已兌付':left>0?'剩餘 '+left+' 秒':'已到期')+'</strong><button data-action="20" data-id="'+id+'" disabled>贖回本息</button></div>'
 }).join('')
 el('interest').textContent='本息合計 '+number(terms.reduce((s,d)=>s+d[1]+d[5],0n))+' TEST-USDT · 已兌付 '+terms.filter(d=>d[6]).length+' / 4'
 el('checks').innerHTML=['提前贖回攔截','過期時還款及提取','全網算力翻倍','礦機降權','停止','冷卻','撤銷','未啟動','45 USDT','41 USDT','40.31 USDT','觸發線上方最小單位','39 USDT','官方回收及重複回收攔截','監控中斷時還款'].map((name,i)=>row(name,tests&(1n<<BigInt(i))?'<em>通過</em>':'待驗證')).join('')
 updateButtons()
}
async function refresh(){
 if(reading||!D)return
 reading=true
 try{
  for(const url of urls){
   try{S=await snapshot(url);valid=true;render();return}catch{}
  }
  valid=false;el('stamp').className='warn';el('stamp').textContent='資料過期 · '+(S?'上次成功 '+date(S.time)+' MYT':'RPC 暫時不可用')
  el('risk').textContent='—';updateButtons()
 }finally{reading=false}
}
const request=(method,...params)=>provider.request({method,params})
el('wallet').onclick=async()=>{
 try{
  provider=[window.bitkeep?.ethereum,window.bitget?.ethereum,window.okxwallet,window.ethereum].find(w=>w?.request)
  if(!provider)throw Error('請在錢包瀏覽器開啟。查看測試結果無需連接。')
  if(BigInt(await request('eth_chainId'))!==97n)await request('wallet_switchEthereumChain',{chainId:'0x61'})
  if(BigInt(await request('eth_chainId'))!==97n)throw Error('僅限 BSC 測試網 97')
  account=(await request('eth_requestAccounts'))[0].toLowerCase()
  el('wallet').textContent=short(account)
  provider.on?.('accountsChanged',()=>location.reload());provider.on?.('chainChanged',()=>location.reload())
  if(account!==D.operator.toLowerCase())throw Error('此帳戶為唯讀，不能變更測試資料。')
  el('manage').open=true;notice('已連接測試管理員');updateButtons()
 }catch(e){notice(e.message)}
}
async function guard(){
 if(BigInt(await request('eth_chainId'))!==97n||(await request('eth_accounts'))[0]?.toLowerCase()!==account||account!==D.operator.toLowerCase())throw Error('請重新連接管理員錢包並選擇 BSC 測試網')
}
el('controls').innerHTML=groups.map(([title,actions])=>'<h2>'+title+'</h2><div class="actions">'+actions.map(a=>'<button disabled data-action="'+a+'" class="'+([16,17].includes(a)?'danger':'')+'">'+names[a]+'</button>').join('')+'</div>').join('')
el('newTerms').dataset.action='21'
document.addEventListener('click',async e=>{
 const b=e.target.closest('[data-action]')
 if(!b||busy||reading||b.disabled)return
 const action=Number(b.dataset.action),id=BigInt(b.dataset.id||0),old=S.id
 if(!can(action,id))return
 if(!confirm('BSC Testnet 97 · '+names[action]+'\n'+(action===20?'存款 #'+id:'獨立測試池')+'\n僅使用測試資產。'))return
 busy=true;updateButtons()
 try{
  notice('正在核對合約狀態…');await guard();await refresh()
  busy=false
  if(old!==S.id||!can(action,id))throw Error('狀態已變更，請確認後重試。')
  busy=true;updateButtons()
  const data=action===21?'0x05f1c4aa':action===20?'0xdb006a75'+word(id):'0xa444f5e9'+word(action)
  const tx={from:account,to:lab,data,chainId:'0x61',value:'0x0'}
  tx.gas='0x'+(BigInt(await request('eth_estimateGas',tx))*12n/10n).toString(16)
  await guard();notice('請在錢包中確認…')
  const hash=await request('eth_sendTransaction',tx)
  if(!/^0x[\da-f]{64}$/i.test(hash))throw Error('交易雜湊無效')
  el('notice').innerHTML=link(hash,'等待確認','tx')
  for(let i=0;i<45;i++){
   const receipt=await request('eth_getTransactionReceipt',hash)
   if(receipt){el('notice').innerHTML=link(hash,Number(receipt.status)===1?'已確認':'交易失敗','tx');return}
   await new Promise(r=>setTimeout(r,2000))
  }
  el('notice').innerHTML=link(hash,'仍待確認，請先核對交易','tx')
 }catch(e){notice(String(e.message||e).slice(0,180))}finally{busy=false;await refresh();updateButtons()}
})
async function proofs(){
 const box=el('proofs')
 try{
  const report=await (await fetch('evidence.json',{cache:'no-store'})).json()
  box.innerHTML=report.filter(t=>/^0x[0-9a-f]{64}$/.test(t.hash)).map(t=>{
   const label=t.method==='redeem'?'定存 #'+Number(t.logs[0][1])+' 兌付 '+number(t.logs[0][2]):names[Number(t.arg)]
   return row(label,link(t.hash,'#'+Number(t.block),'tx'))
  }).join('')
 }catch{box.textContent='交易清單暫時無法載入'}
}
el('refresh').onclick=()=>{refresh();proofs()}
;(async()=>{
 D=await (await fetch('deployment.json',{cache:'no-store'})).json()
 if(D.lab!==lab||Object.values(D).some(a=>typeof a==='string'&&!/^0x[\da-f]{40}$/i.test(a)))throw Error('設定無效')
 el('links').innerHTML=Object.entries({lab:'測試控制器',operator:'管理帳戶',pool:'測試資金池',loan:'測試借貸',feed:'模擬 PoD',usd:'LAB-USDT',bem:'LAB-BEM',nft:'測試礦機',user:'測試借款人'}).map(([k,n])=>row(n,link(D[k],short(D[k])))).join('')
 proofs();await refresh()
 setInterval(()=>{if(!busy&&!document.hidden)refresh()},45000)
 document.addEventListener('visibilitychange',()=>{if(!document.hidden&&!busy)refresh()})
})().catch(()=>notice('設定讀取失敗，請重新整理。'))
