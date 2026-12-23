'use strict';
const $=id=>document.getElementById(id),wallet=window.okxwallet?.request?window.okxwallet:window.ethereum;
const rpc=(method,...params)=>wallet.request({method,params});
const say=s=>$('status').textContent=s;
const explorer='https://testnet.bscscan.com/';
let deployPrice,user,manifest,ctx,busy=false,feeCap,netReady=false;
// Pin the verified chain-97 Sandbox (not the factory or an implementation) at release.
const sharedRoot='0x3c7ac9ab86260c6eb1443817822d9679c9b54e40';
const operator= new URLSearchParams(location.search).get('operator')==='1';
const adminActions=['deploy','restore','quote','params','mint','recover'];
$('shared').hidden=operator;
$('deployBox').hidden=!operator||!!sharedRoot;
if(operator&&!sharedRoot){
 $('purpose').textContent='Project deployment only · Use the same dedicated administrator wallet throughout. Test assets only. Do not deploy again for other users.';
}else{
 if(!operator)for(const id of ['market','mint','recover','recoveryNote'])$(id).hidden=true;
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
   try{if(id!=='connect')await guard();await action()}
   catch(e){if(e.walletStage){say(e.message);return}say((e.code===4001?'Cancelled. ': 'Check wallet and test network. ')+String(e.shortMessage||e.message||e).slice(0,220))}
   finally{busy=false;b.disabled=id==='borrow'&&!lastValue;$('deploy').disabled=!netReady||!!ctx}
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
 if(to&&!step){link($('addresses'),'tx',hash,hash);await refresh()}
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
 await updateValue();
 if($('depositId').value)await showDeposit();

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
 if(!wallet)throw Error('Open this page in a wallet DApp browser.');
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
   await refresh();
   $('shared').hidden=true;$('console').hidden=false;say('Connected to the shared test pool.');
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
async function showDeposit(){
 const id=value('depositId');
 const d=words(await rpc('eth_call',{to:ctx.pool,data:data('b02c43d0',id)},'latest'));
 if(addr(d[0])!==user){$('depositInfo').textContent='No deposit for this wallet at that ID.';endTime=0;clock();return}
 const earned=await read(ctx.pool,'f52981f4',id);
 $('depositInfo').textContent='Deposit #'+id+' · '+fmt(d[1])+' USDT · APR '+fmt(d[4],2)+'% · Accrued '+fmt(earned)+' USDT · '+(d[6]?'Redeemed':'Due at maturity '+fmt(d[1]+d[5])+' USDT');
 endTime=d[6]?0:Number(d[3]);clock();
}
$('depositId').oninput=()=>{endTime=0;clock();$('depositInfo').textContent=''};
bind('readDeposit',showDeposit);
bind('redeem',()=>send(ctx.pool,data('db006a75',value('depositId'))));
bind('quote',()=>send(ctx.lending,'0x9fb2fff4'));
bind('params',async()=>send(ctx.lending,data('c0324c77',value('ratio',2),await read(ctx.lending,'57ded9c9'))));
bind('mint',()=>send(ctx.miner,data('7638fc6d',user,value('token'),870000,1,1)));
bind('approve',()=>send(ctx.miner,data('095ea7b3',ctx.lending,value('token'))));
let lastValue,requestNo=0,delay;
async function valuation(id){
 const v=words(await rpc('eth_call',{to:ctx.lending,data:data('ac0a8aa0',id)},'latest'));
 if(v.length!==13)throw Error('Unsupported valuation contract');
 return v;
}
function clearValue(message){
 lastValue=null;$('borrow').disabled=true;$('feed').textContent=message;$('metrics').replaceChildren();
}
async function updateValue(){
 const seq=++requestNo;
 if(!ctx||!/^\d+$/.test($('token').value))return clearValue('Select a test miner to see its valuation.');
 const id=value('token');
 try{
  const v=await valuation(id);
  if(seq!==requestNo||$('token').value!==String(id))return;
  const [daily,unit,ref,accepted,limit,trigger,time,fx,liq,risk,rev,usable,terms]=v;
  const date=t=>new Date(Number(t)*1000).toLocaleString();
  const metric=(label,val)=>'<div><span>'+label+'</span><b>'+val+'</b></div>';
  $('metrics').innerHTML=metric('Effective daily output',fmt(daily,8)+' BEM/day')+
    metric('Unit price · BNB per BEM/day',unit?fmt(unit,18):'—')+
    metric('Miner reference',usable?fmt(ref,18)+' BNB':'—')+
    metric('BNB / USDT',fmt(fx))+
    metric('Liquidity / risk discounts',fmt(liq,2)+'% / '+fmt(risk,2)+'%')+
    metric('Accepted collateral',usable?fmt(accepted)+' USDT':'—')+
    metric('Borrow limit',usable?fmt(limit)+' USDT':'—')+
    metric('Recovery if opened now',usable?fmt(trigger)+' USDT':'—')+
    metric('Report #'+rev+' · updated',date(time));
  lastValue=usable?{id,terms}:null;
  $('borrow').disabled=!usable;
  $('feed').textContent=usable?'Manual test data · Valid until '+date(time+3600n)+'. Recovery uses the opening valuation.':'Borrowing unavailable. Check eligibility and quote freshness. You can still repay.';
 }catch(e){if(seq===requestNo)clearValue('Valuation unavailable. Refresh to retry. Repayment remains available.')}
}
$('token').oninput=()=>{requestNo++;clearValue('Checking miner…');clearTimeout(delay);delay=setTimeout(updateValue,300)};
setInterval(()=>{if(ctx&&!busy&&!document.hidden)updateValue()},15000);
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
 const id=loanId(),l=ctx.lending;
 const p=words(await rpc('eth_call',{to:l,data:data('99fbab88',id)},'latest'));
 if(!p[9]||addr(p[0])!==user)throw Error('No loan for this wallet at that ID.');
 const fee=await read(l,'e7b69e74',id);
 $('position').textContent='NFT #'+p[1]+' · '+['','Active','Repaid','Recovered'][Number(p[9])]+' · Principal '+fmt(p[5])+' USDT · Opening value '+fmt(p[4])+' USDT · Trigger '+fmt(p[6])+' USDT · Interest '+fmt(fee,8)+' BEM · ';
 link($('position'),'address',addr(p[2]),'Vault ↗');
 if(p[9]===1n)try{
   const v=await valuation(p[1]);
   $('position').append(v[11]?' · Current '+fmt(v[3])+' USDT'+(v[3]<=p[6]?' · Recovery threshold reached':''):' · Current valuation unavailable');
 }catch{}
 return {id,p,fee};
}
bind('read',position);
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
 await position();
});
bind('recover',()=>send(ctx.lending,data('0ca35682',loanId())));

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
 for(const [k,fn] of Object.entries({pool:'16f0115b',lending:'95e97eee',miner:'349dc329',usdt:'2f48ab7d',bem:'8765cf7b',beacon:'59659e90'}))
   addresses[k]=addr(await read(root,fn));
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
