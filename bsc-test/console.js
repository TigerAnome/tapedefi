'use strict';
const $=id=>document.getElementById(id);
let wallet=detectWallet();
async function rpc(method,...params){
 const result=wallet.request({method,params});
 if(!['eth_call','eth_getBlockByNumber','eth_blockNumber','eth_chainId'].includes(method))return result;
 let timer
 try{return await Promise.race([result,new Promise((_,reject)=>timer=setTimeout(()=>reject(Error('RPC timeout')),12000))])}
 finally{clearTimeout(timer)}
}
const say=s=>$('status').textContent=s;
const explorer='https://testnet.bscscan.com/';
let deployPrice,user,manifest,ctx,busy=false,feeCap,netReady=false;
// Pin the verified chain-97 Sandbox (not the factory or an implementation) at release.
const sharedRoot='0x3c7ac9ab86260c6eb1443817822d9679c9b54e40';
const operator= new URLSearchParams(location.search).get('operator')==='1';
const adminActions=['deploy','restore','quote','params','mint'];
$('shared').hidden=operator;
$('deployBox').hidden=!operator||!!sharedRoot;
if(operator&&!sharedRoot){
 $('purpose').textContent='Project deployment only · Use the same dedicated administrator wallet throughout. Test assets only. Do not deploy again for other users.';
}else{
 if(!operator)for(const id of ['market','mint'])$(id).hidden=true;
 $('connect').disabled=!sharedRoot;
 if(sharedRoot)$('availability').textContent='Connect to use the shared pool and lending contracts. Test assets only.';
 document.querySelectorAll('#console h2').forEach(el=>el.textContent=el.textContent.replace(/^\d+\s+/,''));
}
const key=()=> 'tapedefi.test97.v1.'+user;
function word(x){
 const n=BigInt(x);
 if(n<0n||n>=2n**256n)throw Error('Invalid number');
 return n.toString(16).padStart(64,'0');
}
function value(id,dec=0){
 const t=$(id).value.trim();
 if(!/^\d+(\.\d+)?$/.test(t))throw Error('Enter a positive amount');
 const [whole,part='']=t.split('.');
 if(part.length>dec)throw Error('Too many decimal places');
 return BigInt(whole+part.padEnd(dec,'0'));
}
function fmt(n,dec=6){
 const v=n.toString().padStart(dec+1,'0');
 return (v.slice(0,-dec)+'.'+v.slice(-dec)).replace(/\.?0+$/,'');
}
const hex=n=>'0x'+n.toString(16),data=(fn,...params)=>'0x'+fn+params.map(word).join('');
const read=async(to,fn,...p)=>BigInt(await rpc('eth_call',{to,data:data(fn,...p)},'latest'));
const words=s=>s.slice(2).match(/.{64}/g).map(n=>BigInt('0x'+n));
const addr=n=>'0x'+word(n).slice(-40);
function link(el,type,val,label){
 const a=document.createElement('a');a.target='_blank';a.rel='noopener noreferrer';
 a.href=explorer+type+'/'+val;a.textContent=label;el.append(a);
}
async function guard(){
 if(!user||BigInt(await rpc('eth_chainId'))!==97n||
    (await rpc('eth_accounts'))[0]?.toLowerCase()!==user)throw Error('Reconnect your test wallet on BSC Testnet (97).');
}
function bind(id,action){
 $(id).onclick=async()=>{
   if(busy||(sharedRoot&&['deploy','restore'].includes(id))||(!operator&&adminActions.includes(id)))return;
   busy=true;const b=$(id);b.disabled=true;
   const selection=[$('loanId'),$('depositId'),$('token')];selection.forEach(el=>el.readOnly=true)
   try{if(id!=='connect')await guard();
     if(ctx&&!['connect','read','refresh','readDeposit'].includes(id)){
       void watch()
       if(loanControls.includes(id))await syncLoan()
       if(id==='redeem')await showDeposit()
       if((loanControls.includes(id)||id==='redeem')&&(b.disabled||b.hidden))throw Error('Action unavailable. Check current status.')
       b.disabled=true
     }
     await action()}
   catch(e){if(e.walletStage){say(e.message);return}say((e.code===4001?'Cancelled. ': 'Check wallet and test network. ')+String(e.shortMessage||e.message||e).slice(0,220))}
   finally{
     if(gated.has(id)){
       if(loanControls.includes(id))await syncLoan()
       else if(id==='allow'||id==='save')await syncSavings()
       else if(id==='redeem')await showDeposit()
       else await updateValue()
     }else b.disabled=false
     selection.forEach(el=>el.readOnly=false);busy=false;$('deploy').disabled=!netReady||!!ctx}
 };
}
async function receipt(hash){
 for(let i=0;i<90;i++){
   const r=await rpc('eth_getTransactionReceipt',hash);
   if(r){if(BigInt(r.status)!==1n)throw Error('Transaction reverted. '+hash);return r}
   await new Promise(r=>setTimeout(r,2000));
 }
 throw Error('Confirmation pending. Check BscScan before retrying. '+hash);
}
// Deployment only. Mobile providers may quote 1 wei on chain 97.
// Use a 0.1 gwei fallback matching the BSC Testnet RPCs, visible before signing.
async function deploymentQuote(gas){
 const reported=BigInt(await rpc('eth_gasPrice'));
 const price=reported<100000000n?100000000n:reported;
 const balance=BigInt(await rpc('eth_getBalance',user,'latest'));
 const limit=gas*12n/10n;
 $('preview').textContent='Balance '+fmt(balance,18)+' tBNB\nEstimate '+gas+' gas · '+fmt(price,9)+' gwei'+(price!==reported?' (testnet fallback)':'')+'\nEstimated fee '+fmt(gas*price,18)+' tBNB · Limit '+fmt(limit*price,18)+' tBNB';
 return {price,enough:balance>=limit*price};
}
async function send(to,input,step){
 if(!operator&&(!ctx||!to||step||![ctx.usdt,ctx.bem,ctx.pool,ctx.miner,ctx.lending].includes(to)))throw Error('Shared contracts required.');
 const tx={from:user,data:input,value:'0x0',chainId:'0x61'};
 if(to)tx.to=to;
 await guard();
 const gas=BigInt(await rpc('eth_estimateGas',tx));
 tx.gas=hex(gas*12n/10n);
 if(!to||step){
   const {price,enough}=await deploymentQuote(gas);
   if(!enough)throw Error('Insufficient test gas.');
   if(price!==deployPrice){deployPrice=price;throw Error('Gas price changed. Review the updated estimate before deploying.')}
   tx.gasPrice=hex(price);
 }
 await guard();say('Confirm in your test wallet…');
 let hash;
 try{
   hash=await rpc('eth_sendTransaction',tx);
   if(!/^0x[0-9a-f]{64}$/i.test(hash))throw Error('Invalid wallet response');
 }catch(e){
   const code=Number(e?.code);
   const detail=String(e?.data?.message||e?.message||e).replace(/0x[0-9a-f]{70,}/gi,'[data]').slice(0,120);
   const err=Error('Wallet returned no transaction hash'+(Number.isFinite(code)?' ('+code+')':'')+'. '+detail+' · Check wallet activity before retrying. If the wallet check fails again, try a desktop wallet on chain 97.');
   err.walletStage=true;throw err;
 }
 if(step)localStorage.setItem(step.pending,hash);
 if(!to){$('hash').value=hash;try{localStorage.setItem(key(),hash)}catch{}}
 say('Waiting for confirmation · ');link($('status'),'tx',hash,'BscScan ↗');
 const r=await receipt(hash);
 say('Confirmed · ');link($('status'),'tx',hash,'BscScan ↗');
 if(sharedRoot&&to&&!step){
   const log=r.logs.find(x=>x.address.toLowerCase()===to.toLowerCase()&&x.topics.length>=3&&BigInt(x.topics[2])===BigInt(user));
   const field=input.startsWith('0xe58f8ef4')?'loanId':input.startsWith('0xe2bbb158')?'depositId':null;
   if(field&&log){$(field).value=BigInt(log.topics[1]).toString();try{localStorage.setItem(key()+sharedRoot+field,$(field).value)}catch{}}
 }
 if(to&&!step){void gasHint();void poolHealth();link($('addresses'),'tx',hash,hash);await refresh().catch(()=>say('Confirmed · Refresh unavailable'))}
 return r;
}
async function restore(hash){
 if(!/^0x[\da-f]{64}$/i.test(hash))throw Error('Enter a deployment transaction hash.');
 const tx=await rpc('eth_getTransactionByHash',hash);
 if(!tx||tx.to||tx.input.toLowerCase()!==manifest.data.toLowerCase())throw Error('Deployment bytecode mismatch.');
 const r=await receipt(hash);
 const log=r.logs.find(l=>l.address.toLowerCase()===r.contractAddress.toLowerCase()&&l.topics[0]===manifest.topic);
 if(!log)throw Error('Deployment event missing');
 const [pool,lending,miner,usdt,bem,beacon]=words(log.data).map(addr);
 const verified=await resolveRoot(r.contractAddress);
 for(const [k,a] of Object.entries({pool,lending,miner,usdt,bem,beacon}))if(verified[k]!==a)throw Error('Root mismatch.');
 ctx=verified;
 $('addresses').replaceChildren();link($('addresses'),'tx',hash,'Deployment ↗');
 link($('addresses'),'address',r.contractAddress,'root · '+r.contractAddress);
 for(const [k,a] of Object.entries(ctx))link($('addresses'),'address',a,k+' · '+a);
 $('deployBox').hidden=true;$('console').hidden=false;
 await refresh();
}
async function refresh(){
 const {pool:p,lending:l,usdt:u,bem:b}=ctx;
 if(sharedRoot){
   const id=await read(ctx.miner,'fb931cca',user);
   $('starter').hidden=!!id;
   if(id&&!$('token').dataset.loaded){$('token').value=id.toString();$('token').dataset.loaded='1'}
 }
 const [pr,out,ltv,line,apr,n,d,bal,reward]=await Promise.all([
 read(p,'ba5d3078'),read(p,'e50d33e3'),read(l,'6fb49d73'),read(l,'42cde4e8'),
 read(l,'57ded9c9'),read(l,'06661abd'),read(p,'06661abd'),read(u,'70a08231',user),read(b,'70a08231',user)]);
 $('ltv').textContent=fmt(ltv,2)+'%';$('line').textContent=fmt(line,2)+'%';$('apr').textContent=fmt(apr,2)+'%';
 $('state').textContent='Wallet · '+fmt(bal)+' USDT / '+fmt(reward,8)+' BEM · Pool principal '+fmt(pr)+' USDT · Outstanding '+fmt(out)+' USDT · Deposits '+d+' · Loans '+n;
 $('position').textContent='';
 void watch();await Promise.all([updateValue(),showDeposit(),syncLoan(),syncSavings()]);

}
$('copy').onclick=async()=>{
 try{await navigator.clipboard.writeText($('node').value);say('RPC copied.')}
 catch{say($('node').value)}
};
$('retry').onclick=()=>$('connect').click();
const is97=async()=>BigInt(await rpc('eth_chainId'))===97n;
const switch97=()=>rpc('wallet_switchEthereumChain',{chainId:'0x61'});
async function selectNetwork(){
 if(await is97())return;
 try{await switch97()}
 catch(e){
   if(Number(e.code)===4001)throw e;
   if(Number(e.code)!==4902&&!/unknown chain|unrecognized chain|chain not added/i.test(e.message||''))throw e;
   const endpoint=$('node').value;
   say('Approve BSC Testnet · 97 · '+endpoint);
   await rpc('wallet_addEthereumChain',{chainId:'0x61',chainName:'BSC Testnet',nativeCurrency:{name:'Test BNB',symbol:'tBNB',decimals:18},rpcUrls:[endpoint],blockExplorerUrls:['https://testnet.bscscan.com']});
   if(!await is97())await switch97();
 }
 if(!await is97())throw Error('Select BSC Testnet in your wallet and retry.');
}
bind('connect',async()=>{
 netReady=false;$('deploy').disabled=true;
 wallet=detectWallet();if(!wallet){walletHint();say($('availability').textContent);return}
 user=(await rpc('eth_requestAccounts'))[0].toLowerCase();
 try{await selectNetwork()}
 catch(e){
   $('help').open=true;
   if(Number(e.code)===4001)throw e;
   say('Network setup failed. Select another RPC below and retry. '+String(e.message||e).slice(0,90));
   return;
 }
 $('help').open=false;say('BSC Testnet connected. Checking shared contracts…');
 await guard();$('connect').textContent=user.slice(0,6)+'…'+user.slice(-4);
 wallet.on?.('accountsChanged',()=>location.reload());wallet.on?.('chainChanged',()=>location.reload());
 if(sharedRoot||!operator){
   if(!sharedRoot)throw Error('Shared pool not yet published.');
   const addresses=await resolveRoot(sharedRoot);
   await guard();
   ctx=addresses;
   for(const field of ['loanId','depositId'])$(field).value=localStorage.getItem(key()+sharedRoot+field)||'';
   $('token').value='';
   $('addresses').replaceChildren();
   for(const [k,a] of Object.entries({root:sharedRoot,...ctx}))link($('addresses'),'address',a,k+' · '+a);
   $('shared').hidden=true;$('console').hidden=false;void gasHint();await refresh();
   say(label('Connected to the shared test pool.','已連接共用測試池。'));if(location.hash==='#vaultList')$('vaultList').scrollIntoView();
   return;
 }
 const raw=await (await fetch('./deployment.json',{cache:'no-store'})).arrayBuffer();
 const digest=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',raw)),b=>b.toString(16).padStart(2,'0')).join('');
 if(digest!=='2a32b08da68fbc9bd0a003733a7543f5875a78718a28c43a52933d620a230636')throw Error('Reload for the latest deployment build.');
 manifest=JSON.parse(new TextDecoder().decode(raw));
 const old=localStorage.getItem(key());
 if(old){$('hash').value=old;say('Checking previous deployment…');await restore(old);say('Deployment restored.');return}
 if(mobile)return nextStep();
 const gas=BigInt(await rpc('eth_estimateGas',{from:user,data:manifest.data}));
 const quote=await deploymentQuote(gas);
 deployPrice=quote.price;
 netReady=quote.enough;
 say(netReady?'Ready · BSC Testnet only':'Insufficient test gas. Fund this wallet with tBNB, then reconnect.');
});
bind('deploy',async()=>{if(netReady&&!ctx){if(mobile)return mobileDeploy();netReady=false;try{const r=await send(null,manifest.data);await restore(r.transactionHash)}catch(e){netReady=!$('hash').value;throw e}}});
bind('restore',async()=>{await restore($('hash').value.trim());say('Deployment restored.')});
bind('refresh',refresh);
bind('kit',()=>send(ctx.miner,'0xd162a5e8'));
bind('allow',()=>send(ctx.usdt,data('095ea7b3',ctx.pool,100000000)));
bind('save',()=>send(ctx.pool,data('e2bbb158',100000000,value('term'))));
let endTime=0;
function clock(){
 const t=Math.max(0,endTime-Math.floor(Date.now()/1000));
 $('countdown').textContent=!endTime?'':t?'Unlocks in '+Math.floor(t/86400)+'d '+[Math.floor(t/3600)%24,Math.floor(t/60)%60,t%60].map(x=>String(x).padStart(2,'0')).join(':'):'Matured';
}
setInterval(clock,1000);
// A fresh snapshot governs each group. Invalidate late responses on ID changes.
const loanControls=['principal','fee','claim','take','repay','recover']
const gated=new Set([...loanControls,'allow','save','redeem','approve','borrow'])
function toggle(id,enabled,visible=true){
 $(id).hidden=!visible
 $(id).disabled=!enabled
 if(id==='recover')$('recoveryNote').hidden=!visible
}
let savingsSeq=0
async function syncSavings(){
 const seq=++savingsSeq
 toggle('allow',false);toggle('save',false)
 try{
  const tag=(await pinned()).number
  const [[balance],[allowed]]=await Promise.all([atBlock(tag,ctx.usdt,'70a08231',user),atBlock(tag,ctx.usdt,'dd62ed3e',user,ctx.pool)])
  if(seq!==savingsSeq)return
  toggle('allow',balance>=100000000n&&allowed<100000000n)
  toggle('save',balance>=100000000n&&allowed>=100000000n)
 }catch{}
}
let loanSeq=0,depositSeq=0,loanTimer,depositTimer
function resetLoan(){
 loanSeq++
 for(const id of loanControls)toggle(id,false,false)
 $('position').replaceChildren()
}
function resetDeposit(){
 depositSeq++;toggle('redeem',false);endTime=0;clock();$('depositInfo').replaceChildren()
}
async function syncLoan(){
 resetLoan()
 const seq=loanSeq,key=$('loanId').value.trim()
 if(!ctx||!/^\d+$/.test(key))return
 try{
  const id=BigInt(key),tag=(await pinned()).number,l=ctx.lending
  const p=await atBlock(tag,l,'99fbab88',id)
  if(seq!==loanSeq)return
  const mine=addr(p[0])===user,active=p[9]===1n
  if(!p[9]||!mine&&!active){$('position').textContent=label('No matching loan.','查無該筆借款。');return}
  const one=async(to,fn,...args)=>(await atBlock(tag,to,fn,...args))[0]
  const vault=addr(p[2])
  const [balance,fee,principalOK,feeOK,pending,v]=await Promise.all([
   mine?one(ctx.bem,'70a08231',vault).catch(()=>null):null,
   active?one(l,'e7b69e74',id):0n,
   mine&&active?one(ctx.usdt,'dd62ed3e',user,ctx.pool):0n,
   mine&&active?one(ctx.bem,'dd62ed3e',user,l):0n,
   mine&&active?one(ctx.miner,'af6e6238',p[1]).catch(()=>null):null,
   active?valuation(p[1],tag).catch(()=>null):null
  ])
  if(seq!==loanSeq)return
  const box=$('position')
  const status=label(['','Active','Repaid','Recovered'],['','借款中','已還清','已回收'])[Number(p[9])]
  box.textContent='NFT #'+p[1]+' · '+status+' · '+label('Debt ','未還本金 ')+fmt(active?p[5]:0n)+' USDT · '+label('Interest ','應付利息 ')+fmt(fee,8)+' BEM · '
  if(active)box.append(label('Opening ','開倉 ')+fmt(p[4])+' · '+label('Trigger ','清算線 ')+fmt(p[6])+' · '+label('Now ','目前 ')+(v?.[11]?fmt(v[3]):'—')+' USDT · ')
  link(box,'address',vault,label('Vault ↗','金庫 ↗'))
  if(mine){
   box.append(' · '+label('In vault ','金庫餘額 ')+(balance==null?'—':fmt(balance,8))+' BEM')
   toggle('take',balance>0n,balance>0n)
   if(active){
    toggle('claim',pending>0n)
    toggle('principal',principalOK<p[5])
    const ready=feeOK>fee
    toggle('fee',!ready)
    toggle('repay',principalOK>=p[5]&&ready)
   }
  }
  const recoverable=!!(active&&v?.[11]&&v[3]<=p[6])
  toggle('recover',recoverable,recoverable)
 }catch{if(seq===loanSeq){resetLoan();$('position').textContent=label('Loan data unavailable. Refresh.','暫時無法讀取，請重新整理。')}}
}
$('loanId').oninput=()=>{resetLoan();clearTimeout(loanTimer);loanTimer=setTimeout(syncLoan,300)}
$('depositId').oninput=()=>{resetDeposit();clearTimeout(depositTimer);depositTimer=setTimeout(showDeposit,300)}
async function showDeposit(){
 resetDeposit()
 const seq=depositSeq,key=$('depositId').value.trim()
 if(!ctx||!/^\d+$/.test(key))return
 try{
  const id=BigInt(key),block=await pinned()
  const [d,[earned]]=await Promise.all([atBlock(block.number,ctx.pool,'b02c43d0',id),atBlock(block.number,ctx.pool,'f52981f4',id)])
  if(seq!==depositSeq)return
  if(addr(d[0])!==user){$('depositInfo').textContent=label('No deposit for this wallet at that ID.','此錢包沒有該筆存款。');return}
  $('depositInfo').textContent='Deposit #'+id+' · '+fmt(d[1])+' USDT · APR '+fmt(d[4],2)+'% · Accrued '+fmt(earned)+' USDT · '+(d[6]?'Redeemed':'Due at maturity '+fmt(d[1]+d[5])+' USDT')
  endTime=d[6]?0:Number(d[3]);clock()
  toggle('redeem',!d[6]&&BigInt(block.timestamp)>=d[3],!d[6])
 }catch{if(seq===depositSeq)$('depositInfo').textContent=label('Deposit data unavailable. Refresh.','存款資料暫時無法讀取。')}
}
bind('readDeposit',showDeposit);
bind('redeem',()=>send(ctx.pool,data('db006a75',value('depositId'))));
bind('quote',()=>send(ctx.lending,'0x9fb2fff4'));
bind('params',async()=>send(ctx.lending,data('c0324c77',value('ratio',2),await read(ctx.lending,'57ded9c9'))));
bind('mint',()=>send(ctx.miner,data('7638fc6d',user,value('token'),870000,1,1)));
bind('approve',async()=>{const id=value('token');if(!(await valuation(id))[11])throw Error('Valuation unavailable');await send(ctx.miner,data('095ea7b3',ctx.lending,id))});
let lastValTime='',lastValue,requestNo=0,delay;
async function valuation(id,tag){
 if(!tag)tag=(await pinned()).number;
 const v=words(await rpc('eth_call',{to:ctx.lending,data:data('ac0a8aa0',id)},tag));
 if(v.length!==13)throw Error('Unsupported valuation contract');
 return v;
}
function clearValue(message){
 lastValue=null;$('approve').disabled=true;$('borrow').disabled=true;$('feed').textContent=message;$('metrics').replaceChildren();
}
async function updateValue(){
 const seq=++requestNo;
 if(!ctx||!/^\d+$/.test($('token').value))return clearValue('Select a test miner to see its valuation.');
 const id=value('token');
 try{
  const block=await pinned()
  const [v,[holder],[approved]]=await Promise.all([valuation(id,block.number),atBlock(block.number,ctx.miner,'6352211e',id),atBlock(block.number,ctx.miner,'081812fc',id)])
  const owned=addr(holder)===user,authorized=addr(approved)===ctx.lending
  if(seq!==requestNo||$('token').value!==String(id))return;
  const [daily,unit,ref,accepted,limit,trigger,time,fx,liq,risk,rev,usable,terms]=v;
  const date=t=>new Date(Number(t)*1000).toLocaleString();
  const metric=(label,val)=>'<div><span>'+label+'</span><b>'+val+'</b></div>';
  lastValTime=date(BigInt(block.timestamp));
  $('metrics').innerHTML=metric('Effective daily output',fmt(daily,8)+' BEM/day')+
    metric('Unit price · BNB per BEM/day',unit?fmt(unit,18):'—')+
    metric('Miner reference',usable?fmt(ref,18)+' BNB':'—')+
    metric('Market reference',usable?fmt(ref*fx/10n**18n)+' USDT':'—')+
    metric('BNB / USDT',fmt(fx))+
    metric('Liquidity / risk discounts',fmt(liq,2)+'% / '+fmt(risk,2)+'%')+
    metric('Accepted collateral',usable?fmt(accepted)+' USDT':'—')+
    metric('Borrow limit',usable?fmt(limit)+' USDT':'—')+
    metric('Recovery if opened now',usable?fmt(trigger)+' USDT':'—')+
    metric('Report #'+rev+' · updated',date(time));
  lastValue=usable&&owned&&authorized?{id,terms,limit}:null;
  $('approve').disabled=!usable||!owned||authorized;
  checkAmount()
  if(!owned){$('feed').textContent=label('Miner is in custody or not owned by this account.','礦機已抵押或不屬於目前錢包。');return}
  $('feed').textContent=usable?'Manual test data · Valid until '+date(time+3600n)+'. Recovery uses the opening valuation.':'Borrowing unavailable. Check eligibility and quote freshness. You can still repay.';
 }catch(e){if(seq===requestNo)clearValue('Stale · last success '+(lastValTime||'—')+' · Repayment remains available.')}
}
function checkAmount(){
 try{const amount=value('amount',6);$('borrow').disabled=!lastValue||!amount||amount>lastValue.limit}
 catch{$('borrow').disabled=true}
}
$('amount').oninput=checkAmount
$('token').oninput=()=>{requestNo++;clearValue('Checking miner…');clearTimeout(delay);delay=setTimeout(updateValue,300)};
const warnings={declineBps:1500n,nearBps:500n};
let riskSeq=0,previousH,lastSuccess=''
async function pinned(){
 const block=await rpc('eth_getBlockByNumber','latest',false)
 if(!block||!Number(block.timestamp)||Math.abs(Date.now()-Number(block.timestamp)*1000)>120000||!await is97())throw Error('Stale RPC')
 return block
}
const atBlock=async(tag,to,fn,...args)=>words(await rpc('eth_call',{to,data:data(fn,...args)},tag))
function riskLabel(s,v,p,open,held){
 if(s[0]!==1n||!s[5]||s[6]||!held)return ['#ff8885','Ineligible · review required']
 if(!v[11])return ['#ffc768','Valuation unavailable · borrowing and recovery paused']
 if(v[3]<=p[6])return ['#ff8885','Recovery threshold reached']
 if(!open||s[7]*10000n<=open*(10000n-warnings.declineBps)||v[3]*10000n<=p[6]*(10000n+warnings.nearBps))return ['#ffc768','Output down or near trigger']
 return ['#54efb2','Normal']
}
async function watch(){
 if(!ctx)return
 const n=++riskSeq,l=ctx.lending,m=ctx.miner
 let timeout
 const load=async()=>{
  const b=await pinned(),at=(to,fn,...args)=>atBlock(b.number,to,fn,...args)
  const one=async(...args)=>(await at(...args))[0]
  const [feed,total]=await Promise.all([one(l,'3241992a').then(addr),one(l,'06661abd')])
  const [daily,vh,uh,bps]=await Promise.all(['827c049e','bbb82d89','4e2b162e','f9af2f09'].map(fn=>one(feed,fn)))
  const fragment=document.createDocumentFragment()
  const h=vh+uh,stamp=new Date(Number(b.timestamp)*1000).toLocaleString()+' · #'+BigInt(b.number)
  const net=document.createElement('p')
  net.textContent=fmt(daily,8)+' BEM/day · Verified '+vh+' H ('+fmt(10000n-bps,2)+'%) · Unverified '+uh+' H ('+fmt(bps,2)+'%) · Δ '+(previousH==null?'—':h-previousH+' H')
  fragment.append(net)
  let found=0
  for(let end=total;end>0n;end-=6n){
   const rows=await Promise.all(Array.from({length:Number(end>6n?6n:end)},async(_,i)=>{
    const id=end-BigInt(i),p=await at(l,'99fbab88',id)
    if(p.length!==10)throw Error('Bad position')
    if(addr(p[0])!==user)return
    const token=p[1],vault=addr(p[2]),active=p[9]===1n
    const balance=await one(ctx.bem,'70a08231',vault)
    if(!active&&!balance)return
    const card=document.createElement('article')
    const line=text=>{const div=document.createElement('div');div.textContent=text;card.append(div);return div}
    line('Loan #'+id+' · NFT #'+token+' · '+fmt(balance,8)+' BEM in vault')
    link(card,'address',vault,'Vault · '+vault)
    if(active){
     const [s,v,open,owner,pending]=await Promise.all([at(feed,'b3e98ae8',token),valuation(token,b.number),one(l,'75c7f483',id),one(m,'6352211e',token).then(addr),one(m,'af6e6238',token)])
     if(s.length!==8)throw Error('Monitor')
     const [color,risk]=riskLabel(s,v,p,open,owner===vault)
     line(risk).style.color=color
     line(['Idle','Mining','Revoked','Cooling','Stopped'][Number(s[0])]+' · '+(s[5]?'Verified':s[6]?'Unverified':'No pool')+' · '+(s[5]+s[6])+' H · Optimal '+(s[1]?'✓':'×'))
     line('NAND / Latch '+s[2]+' / '+s[3]+' · Bonus '+s[4]+' H')
     line('Output '+fmt(s[7],8)+' · Opening '+(open?fmt(open,8):'—')+' BEM/day')
     line('Pending '+fmt(pending,8)+' BEM · Test reward ledger')
     line('Reference '+(v[11]?fmt(v[2]*v[7]/10n**18n):'—')+' · Accepted '+(v[11]?fmt(v[3]):'—')+' USDT')
     line('Opening '+fmt(p[4])+' · Trigger '+fmt(p[6])+' USDT · Estimated sale proceeds unknown')
     link(card,'address',m,'Collection · '+m);link(card,'address',owner,'Holder · '+owner)
    }
    const btn=document.createElement('button');btn.textContent='Manage #'+id;btn.onclick=()=>{$('loanId').value=id.toString();$('read').click();$('loanId').scrollIntoView({block:'center'})};card.append(btn)
    return card
   }))
   for(const card of rows)if(card){found++;fragment.append(card)}
   if(n!==riskSeq)return
  }
  if(!found)fragment.append('No active loans or unclaimed vault balances.')
  if(n===riskSeq){
   previousH=h;lastSuccess=stamp;$('riskTime').textContent=stamp;$('riskCards').replaceChildren(fragment)
  }
 }
 try{await Promise.race([load(),new Promise((_,reject)=>timeout=setTimeout(reject,30000))])}
 catch{if(n===riskSeq){riskSeq++;$('riskTime').textContent='Stale · last successful update '+(lastSuccess||'—');$('riskCards').replaceChildren()}}
 finally{clearTimeout(timeout)}
}
function poll(){if(ctx&&!busy&&!document.hidden){updateValue();watch();syncLoan();showDeposit();syncSavings()}}
setInterval(poll,45000);document.addEventListener('visibilitychange',poll)

bind('borrow',async()=>{
 const id=value('token'),shown=lastValue;
 if(!shown||shown.id!==id)throw Error('Refresh valuation.');
 const v=await valuation(id);
 if(!v[11]||v[12]!==shown.terms){await updateValue();throw Error('Valuation changed. Review the updated terms.')}
 const amount=value('amount',6);
 if(!amount||amount>v[4])throw Error('Amount exceeds the current limit or is zero.');
 await send(ctx.lending,data('e58f8ef4',id,amount,shown.terms));
});
const loanId=()=>value('loanId');
async function position(){
 const id=loanId(),l=ctx.lending,tag=await rpc('eth_blockNumber');
 const p=words(await rpc('eth_call',{to:l,data:data('99fbab88',id)},tag));
 if(!p[9]||addr(p[0])!==user)throw Error('No loan for this wallet at that ID.');
 const fee=(await atBlock(tag,l,'e7b69e74',id))[0];
 $('position').textContent='NFT #'+p[1]+' · '+['','Active','Repaid','Recovered'][Number(p[9])]+' · Principal '+fmt(p[5])+' USDT · Opening value '+fmt(p[4])+' USDT · Trigger '+fmt(p[6])+' USDT · Interest '+fmt(fee,8)+' BEM · ';
 link($('position'),'address',addr(p[2]),'Vault ↗');
 return {id,p,fee};
}
bind('read',syncLoan);
bind('claim',()=>send(ctx.lending,data('71baa1af',loanId(),1)));
bind('take',()=>send(ctx.lending,data('71baa1af',loanId(),0)));
bind('principal',async()=>send(ctx.usdt,data('095ea7b3',ctx.pool,(await position()).p[5])));
bind('fee',async()=>{
 const {p,fee}=await position();
 feeCap=fee+p[5]*p[7]*100000000n/(365n*24n*10000n*p[8])+1n;
 await send(ctx.bem,data('095ea7b3',ctx.lending,feeCap));
});
bind('repay',async()=>{
 const {id,p,fee}=await position();
 const approved=await read(ctx.bem,'dd62ed3e',user,ctx.lending);
 if(approved<fee)throw Error('Approve the current BEM fee before repaying.');
 const cap=fee+p[5]*p[7]*100000000n/(365n*24n*10000n*p[8])+1n;
 await send(ctx.lending,data('d8aed145',id,approved<cap?approved:cap));
 await syncLoan();
});
bind('recover',async()=>{
 const tag=(await pinned()).number,id=loanId(),p=await atBlock(tag,ctx.lending,'99fbab88',id),v=await valuation(p[1],tag)
 if(p[9]!==1n||!v[11]||v[3]>p[6])throw Error('Recovery unavailable')
 await send(ctx.lending,data('0ca35682',id))
});

const mobile=operator&&new URLSearchParams(location.search).get('mobile')==='1';
const factory='0x4e59b44847b379578588920ca78fbf26c0b4956c';
const factoryCode='0x7fffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffe03601600081602082378035828234f58015156039578182fd5b8082525050506014600cf3';
const titles=['Pool implementation','Lending implementation','Initialize test assets and proxies'];
let stage;
if(mobile){
 $('intro').textContent='Three wallet confirmations, one per step. BSC Testnet only. Each request sends 0 tBNB plus gas to the CREATE2 deployer. Your connected address controls upgrades. Reconnect with the same wallet to resume.';
 link($('intro'),'address',factory,' '+factory+' ↗');
 $('mode').href='?operator=1&mobile=0';$('mode').textContent='Use single transaction ↗';
 $('restoreBox').hidden=true;$('deploy').textContent='Connect first';
}
const hasCode=async a=>!/^0x0*$/i.test(await rpc('eth_getCode',a,'latest'));
async function verifyFactory(){
 await guard();
 if((await rpc('eth_getCode',factory,'latest')).toLowerCase()!==factoryCode)throw Error('Unexpected deployer code. Stopped.');
}
async function mobilePlan(){
 const response=await fetch('./mobile.json',{cache:'no-store'});
 const raw=await response.arrayBuffer();
 const digest=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',raw)),b=>b.toString(16).padStart(2,'0')).join('');
 if(digest!=='52a465822edc8b42f97ad7d273555b41605a976144c8fb0d0d962ff6fd36fdc7')throw Error('Reload mobile build.');
 const builds=JSON.parse(new TextDecoder().decode(raw));
 const hash=h=>keccak_256(new Uint8Array(h.match(/../g).map(v=>parseInt(v,16))));
 const salt=word(user),steps=[];
 for(let i=0;i<3;i++){
   const init=builds[i].slice(2)+(i===2?salt+word(steps[0].address)+word(steps[1].address):'');
   steps.push({i,input:'0x'+salt+init,address:'0x'+hash('ff'+factory.slice(2)+salt+hash(init)).slice(-40)});
 }
 return steps;
}
async function nextStep(){
 netReady=false;
 await verifyFactory();
 const plan=await mobilePlan();
 for(const step of plan){
   const pending=key()+'.mobile.'+step.address;
   const last=localStorage.getItem(pending);
   if(last){
     const r=await rpc('eth_getTransactionReceipt',last);
     if(!r){say('Pending · ');link($('status'),'tx',last,'Check BscScan and reconnect ↗');return}
     localStorage.removeItem(pending);
     if(BigInt(r.status)===1n&&!await hasCode(step.address))throw Error('Deployment not visible yet. Reconnect.');
   }
   if(await hasCode(step.address))continue;
   stage={...step,pending};
   const gas=BigInt(await rpc('eth_estimateGas',{from:user,to:factory,data:step.input,value:'0x0'}));
   const q=await deploymentQuote(gas);
   deployPrice=q.price;netReady=q.enough;
   $('deploy').textContent='Deploy '+(step.i+1)+'/3 · '+titles[step.i];
   say(netReady?'Ready · Step '+(step.i+1)+' of 3 · BSC Testnet':'Insufficient tBNB.');
   return;
 }
 const root=plan[2].address;
 const addresses=await resolveRoot(root);
 await guard();
 ctx=addresses;$('addresses').replaceChildren();
 for(const [k,a] of Object.entries({root,...ctx}))link($('addresses'),'address',a,k+' · '+a);
 $('deployBox').hidden=true;$('console').hidden=false;
 await refresh();say('Deployed · 3/3 · Upgrade owner verified');
}
async function mobileDeploy(){
 const step=stage;
 netReady=false;
 try{
   await verifyFactory();
   if(!await hasCode(step.address)){
     await send(factory,step.input,step);
     if(!await hasCode(step.address))throw Error('Check receipt and reconnect.');
   }
 }catch(e){netReady=!localStorage.getItem(step.pending);throw e}
 await nextStep();
}

async function resolveRoot(root){
 if(!/^0x[0-9a-f]{40}$/i.test(root)||!await hasCode(root))throw Error('Missing test deployment.');
 const addresses={};
 await Promise.all(Object.entries({pool:'16f0115b',lending:'95e97eee',miner:'349dc329',usdt:'2f48ab7d',bem:'8765cf7b',beacon:'59659e90'}).map(async([k,fn])=>{addresses[k]=addr(await read(root,fn))}));
 const codes=await Promise.all(Object.values(addresses).map(hasCode));
 if(!codes.every(Boolean))throw Error('Missing contract code.');
 if(addr(await read(addresses.pool,'481c6a75'))!==addresses.lending)throw Error('Manager mismatch.');
 const owner=addr(await read(addresses.pool,'8da5cb5b'));
 if(operator&&owner!==user)throw Error('Wrong project wallet.');
 if(addr(await read(addresses.lending,'16f0115b'))!==addresses.pool)throw Error('Pool mismatch.');
 for(const a of [addresses.pool,addresses.lending,addresses.beacon])
   if(addr(await read(a,'8da5cb5b'))!==owner)throw Error('Admin mismatch. Stopped.');
 return addresses;
}
const zh=new URLSearchParams(location.search).get('lang')==='zh'
const label=(a,b)=>zh?b:a
function detectWallet(){
 return [window.bitkeep?.ethereum,window.bitget?.ethereum,window.okxwallet,window.ethereum].find(w=>typeof w?.request==='function')
}
const testPool='0xe8B93B0dd8803Dd96460250cB5dCE1b7A7194a12',testLoan='0xa8544a1fC60FFab49d6dA425935F29201cF31227'
function walletHint(){
 $('availability').textContent=detectWallet()?label('Wallet detected. Connect on chain 97, then get test assets.','已偵測到錢包。連接 BSC 測試網後，先領取測試資產。'):label('No wallet detected. Copy this link into the Bitget Wallet DApp browser.','未偵測到錢包。請複製連結，貼到 Bitget Wallet 的 DApp 瀏覽器開啟。')
 $('startTest').textContent=detectWallet()?label('Connect','連接錢包'):label('Copy test link','複製測試連結')
}
async function poolHealth(){
 if(document.hidden)return
 const panel=$('poolHealth')
 for(const url of Array.from($('node').options,x=>x.value)){
  const ctl=new AbortController(),timer=setTimeout(()=>ctl.abort(),9000)
  try{
   async function request(method,...params){
    const r=await fetch(url,{method:'POST',signal:ctl.signal,headers:{'Content-Type':'application/json'},body:JSON.stringify({jsonrpc:'2.0',method,id:1,params})})
    const j=await r.json();if(j.result==null)throw Error('RPC');return j.result
   }
   const [chain,b]=await Promise.all([request('eth_chainId'),request('eth_getBlockByNumber','latest',false)])
   if(BigInt(chain)!==97n||!Number(b.timestamp)||Math.abs(Date.now()-Number(b.timestamp)*1000)>120000)throw Error('Stale')
   const call=async(to,fn)=>BigInt(await request('eth_call',{to,data:'0x'+fn},b.number))
   const [principal,outstanding,fresh,time]=await Promise.all([call(testPool,'ba5d3078'),call(testPool,'e50d33e3'),call(testLoan,'b466b76f'),call(testLoan,'ba44000d')])
   panel.style.color=fresh?'#58f6b5':'#ffbd64'
   panel.textContent=label('Liquidity','可用資金')+' · '+fmt(principal-outstanding)+' TEST-USDT · '+(fresh?label('Quote valid until ','報價有效至 ')+new Date(Number(time+3600n)*1000).toLocaleString():label('Quote expired. New loans paused.','報價已過期，暫停新增借款。'))+' · #'+BigInt(b.number)
   return
  }catch{}finally{clearTimeout(timer)}
 }
 panel.style.color='#ffbd64';panel.textContent=label('RPC unavailable · check again in wallet','未能讀取公開節點，請連接錢包查詢')
}
async function gasHint(){
 try{
  const gas=BigInt(await rpc('eth_getBalance',user,'latest'))
  $('gasHint').textContent=fmt(gas,18)+' tBNB · '+(gas?label('Test gas balance','測試網手續費餘額'):label('You need test gas before claiming assets.','領取資產前需要測試網手續費，請先取得 tBNB。'))
  $('gasHint').style.color=gas?'#58f6b5':'#ffbd64'
 }catch{$('gasHint').textContent=label('Gas balance unavailable','無法讀取手續費餘額')}
}
toggle('allow',false);toggle('save',false);resetLoan();resetDeposit();$('borrow').disabled=$('approve').disabled=true
if(zh){
 $('repay').textContent='還款並取回礦機及 BEM'
 $('take').textContent='提取金庫餘額'
 $('claim').textContent='領取挖礦收益'
 $('redeem').textContent='到期取回本息'
 $('recover').textContent='執行官方回收'
 $('repayInfo').textContent='依序授權本金與利息後還款。礦機和金庫中的 BEM 會一併退回。如果仍有餘額，可單獨提取。'
 document.documentElement.lang='zh-HK'
 document.querySelector('h1').textContent='小算力礦機抵押借款'
 $('purpose').textContent='僅限 BSC 測試網（97）。不需要部署合約，不使用真實資產。'
 $('shared').querySelector('h2').textContent='測試入口'
 $('steps').textContent='準備少量 tBNB 支付手續費。領取測試資產後，可直接授權礦機並借款，無需先存款。'
 for(const [id,t] of Object.entries({connect:'連接',kit:'領取測試資產',approve:'授權這台礦機',borrow:'借款',read:'查詢借款',principal:'授權本金',fee:'授權利息',repay:'還款',allow:'授權 100 USDT',save:'存入 100 USDT',refresh:'重新整理'}))$(id).textContent=t
}
walletHint();setTimeout(walletHint,1500)
$('startTest').onclick=async()=>{
 if(detectWallet())return $('connect').click()
 try{await navigator.clipboard.writeText(location.href);say(label('Copied. Paste into your wallet browser.','已複製，請貼到錢包瀏覽器中。'))}catch{say(location.href)}
}
poolHealth();setInterval(poolHealth,45000)
