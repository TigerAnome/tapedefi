'use strict';
const $=id=>document.getElementById(id),wallet=window.okxwallet?.request?window.okxwallet:window.ethereum;
const rpc=(method,...params)=>wallet.request({method,params});
const say=s=>$('status').textContent=s;
const explorer='https://testnet.bscscan.com/';
let deployPrice,user,manifest,ctx,busy=false,feeCap,netReady=false;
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
   if(busy)return;
   busy=true;const b=$(id);b.disabled=true;
   try{if(id!=='connect')await guard();await action()}
   catch(e){if(e.walletStage){say(e.message);return}say((e.code===4001?'Cancelled. ': 'Check wallet and test network. ')+String(e.shortMessage||e.message||e).slice(0,220))}
   finally{busy=false;b.disabled=false;$('deploy').disabled=!netReady||!!ctx}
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
async function send(to,input){
 const tx={from:user,data:input,value:'0x0',chainId:'0x61'};
 if(to)tx.to=to;
 await guard();
 const gas=BigInt(await rpc('eth_estimateGas',tx));
 tx.gas=hex(gas*12n/10n);
 if(!to){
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
 if(!to){$('hash').value=hash;try{localStorage.setItem(key(),hash)}catch{}}
 say('Waiting for confirmation · ');link($('status'),'tx',hash,'BscScan ↗');
 const r=await receipt(hash);
 say('Confirmed · ');link($('status'),'tx',hash,'BscScan ↗');
 if(to){link($('addresses'),'tx',hash,hash);await refresh()}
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
 ctx={pool,lending,miner,usdt,bem,beacon};
 $('addresses').replaceChildren();link($('addresses'),'tx',hash,'Deployment ↗');
 for(const [k,a] of Object.entries(ctx))link($('addresses'),'address',a,k+' · '+a);
 $('deployBox').hidden=true;$('console').hidden=false;
 await refresh();
}
async function refresh(){
 const {pool:p,lending:l,usdt:u,bem:b}=ctx;
 const [pr,out,floor,ltv,line,apr,valid,n,d,bal,reward]=await Promise.all([
 read(p,'ba5d3078'),read(p,'e50d33e3'),read(l,'40695363'),read(l,'6fb49d73'),read(l,'42cde4e8'),
 read(l,'57ded9c9'),read(l,'b466b76f'),read(l,'06661abd'),read(p,'06661abd'),read(u,'70a08231',user),read(b,'70a08231',user)]);
 $('ltv').textContent=fmt(ltv,2)+'%';$('line').textContent=fmt(line,2)+'%';$('apr').textContent=fmt(apr,2)+'%';
 $('state').textContent='Wallet · '+fmt(bal)+' USDT / '+fmt(reward,8)+' BEM · Pool principal '+fmt(pr)+' USDT · Outstanding '+fmt(out)+' USDT · Floor '+fmt(floor)+' USDT '+(valid?'':'(update required)')+' · Limit '+fmt(floor*ltv/10000n)+' USDT · Deposits '+d+' · Loans '+n;
 $('position').textContent='';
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
 $('help').open=false;say('BSC Testnet connected. Checking gas…');
 await guard();$('connect').textContent=user.slice(0,6)+'…'+user.slice(-4);
 wallet.on?.('accountsChanged',()=>location.reload());wallet.on?.('chainChanged',()=>location.reload());
 const raw=await (await fetch('./deployment.json',{cache:'no-store'})).arrayBuffer();
 const digest=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',raw)),b=>b.toString(16).padStart(2,'0')).join('');
 if(digest!=='289bb8f8e74756cc3b85cdf74c63dd54b8d59e3b4b775ffbfcb23df1639110fd')throw Error('Reload for the latest deployment build.');
 manifest=JSON.parse(new TextDecoder().decode(raw));
 const old=localStorage.getItem(key());
 if(old){$('hash').value=old;say('Checking previous deployment…');await restore(old);say('Deployment restored.');return}
 const gas=BigInt(await rpc('eth_estimateGas',{from:user,data:manifest.data}));
 const quote=await deploymentQuote(gas);
 deployPrice=quote.price;
 netReady=quote.enough;
 say(netReady?'Ready · BSC Testnet only':'Insufficient test gas. Fund this wallet with tBNB, then reconnect.');
});
bind('deploy',async()=>{if(netReady&&!ctx){netReady=false;try{const r=await send(null,manifest.data);await restore(r.transactionHash)}catch(e){netReady=!$('hash').value;throw e}}});
bind('restore',async()=>{await restore($('hash').value.trim());say('Deployment restored.')});
bind('refresh',refresh);
bind('allow',()=>send(ctx.usdt,data('095ea7b3',ctx.pool,100000000)));
bind('save',()=>send(ctx.pool,data('e2bbb158',100000000,value('term'))));
bind('redeem',()=>send(ctx.pool,data('db006a75',value('depositId'))));
bind('quote',()=>send(ctx.lending,data('315f1a41',value('price',6),100000)));
bind('params',async()=>send(ctx.lending,data('c0324c77',value('ratio',2),await read(ctx.lending,'57ded9c9'))));
bind('mint',()=>send(ctx.miner,data('7638fc6d',user,value('token'),870000,1,1)));
bind('approve',()=>send(ctx.miner,data('095ea7b3',ctx.lending,value('token'))));
bind('borrow',async()=>{
 const l=ctx.lending;
 const params=await Promise.all(['40695363','57ded9c9','42cde4e8','6ead2699'].map(s=>read(l,s)));
 await send(l,data('36a3cf45',value('token'),value('amount',6),...params));
});
const loanId=()=>value('loanId');
async function position(){
 const id=loanId(),l=ctx.lending;
 const p=words(await rpc('eth_call',{to:l,data:data('99fbab88',id)},'latest'));
 if(!p[9])throw Error('Unknown position');
 const fee=await read(l,'e7b69e74',id);
 $('position').textContent='NFT #'+p[1]+' · '+['','Active','Repaid','Recovered'][Number(p[9])]+' · Principal '+fmt(p[5])+' USDT · Trigger '+fmt(p[6])+' USDT · Interest '+fmt(fee,8)+' BEM · ';
 link($('position'),'address',addr(p[2]),'Vault ↗');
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
bind('repay',()=>send(ctx.lending,data('d8aed145',loanId(),feeCap||0n)));
bind('recover',()=>send(ctx.lending,data('0ca35682',loanId())));
