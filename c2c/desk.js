;(()=>{
'use strict'
const host=$('desk'), key='tapedefi.c2c.trial.v1', day=86400000
const t=(zh,en)=>lang===0?zh:en
const usd=x=>x.toLocaleString('en-US',{maximumFractionDigits:6})+' USDT'
const apr=i=>[8,20,30,40,50,60][i]
const stars=i=>i?'<span class="stars">'+'★'.repeat(i)+'</span>':t('普通','Standard')
const level=i=>stars(i)+' · '+apr(i)+'% APR'
const line=(name,value)=>'<div class="line"><small>'+name+'</small><b>'+value+'</b></div>'
const pct=x=>Number(x.toFixed(3))+'%'
const bar=x=>'<div class="bar"><i style="width:'+Math.min(x,100)+'%"></i></div>'
const marketPage=()=>location.hash==='#c2c-market'
const nav=()=>[['#c2c','chip',t('我要借款','Borrow')],['#c2c-market','stack',t('市場','Market')],['#c2c-lend','earn',t('我要出資','Lend')]].map(([route,icon,label])=>'<a href="'+route+'" class="'+(location.hash===route?'on':'')+'">'+glyph56(icon)+label+'</a>').join('')
const rate=o=>o.bps?o.bps/100:apr(o.tier)
const terms=o=>o.bps?pct(rate(o))+' APR':level(o.tier)
const lending=()=>location.hash==='#c2c-lend'
const amt=v=>/^\d{1,8}(\.\d{1,3})?$/.test(v)&&Number(v)>0?Number(v):0
let tier=0,token='',valuation='',principal='',memory=[],pending=null
function load(){
 let list
 try{list=JSON.parse(localStorage.getItem(key)||'[]')}catch{list=memory}
 if(!Array.isArray(list))return []
 list=list.filter(o=>o&&/^\d{1,18}$/.test(o.token)&&typeof o.token==='string'&&Number.isSafeInteger(o.id)&&o.id>0&&Number.isInteger(o.tier)&&o.tier>=0&&o.tier<=5&&['value','amount','expires','start','paid'].every(k=>Number.isFinite(o[k])&&o[k]>=0)&&o.amount>0&&(o.bps===undefined||Number.isInteger(o.bps)&&o.bps>=800&&o.bps<=6000)&&(o.offer?o.token==='0'&&o.bps&&!o.start:o.amount<=o.value/2)&&['auctionAt','end','high','round','last'].every(k=>o[k]===undefined||Number.isFinite(o[k])&&o[k]>=0))
 const now=Date.now()
 let dirty=false
 for(const o of list){
  if(!o.start||o.paid||o.sold)continue
  if(!o.auctionAt&&now>=o.start+30*day){begin(o,o.start+30*day,false);dirty=true}
  if(o.auctionAt&&now>=o.end){closeRound(o,now);dirty=true}
 }
 if(dirty)save(list)
 return list
}
function save(list){
 memory=list
 try{localStorage.setItem(key,JSON.stringify(list))}catch{notify(t('瀏覽器無法儲存訂單','Browser storage unavailable'))}
}
const state=(o,now)=>o.paid?'paid':o.sold?'sold':o.auctionAt?'auction':o.start?(now>=o.start+30*day?'auction':'active'):now>=o.expires?'released':'waiting'
const cost=(o,now)=>o.amount*rate(o)/100*(o.start?Math.min(30,Math.max(0,((o.paid||o.auctionAt||now)-o.start)/day)):30)/365
function breakdown(o,now){
 const interest=cost(o,now)
 return line(t('借款人支付利息','Borrower interest'),usd(interest))+line(t('平台利差','Platform share')+' · 10%',usd(interest*.1))+line(t('出資人利息','Lender interest'),usd(interest*.9))
}
function clock(ms){
 const s=Math.max(0,Math.ceil(ms/1000))
 return [Math.floor(s/3600),Math.floor(s/60)%60,s%60].map(n=>String(n).padStart(2,'0')).join(':')
}
const triggerLine=value=>line(t('強拍觸發價','Auction trigger')+' · 60%',usd(value*.6))
const warning=()=>t('放款後，逾期未還或認可估值降至開倉估值的 60% 或以下，礦機將被強制拍賣。','After funding, the miner goes to auction if unpaid at maturity or if its approved value falls to 60% or less of its opening value.')
function begin(o,at,price){
 Object.assign(o,{auctionAt:at,price,end:at+day,round:1,high:0})
}
function closeRound(o,now){
 if(o.high)o.sold=true
 else {o.round++;o.end=now+day}
}
function auctionPanel(o,now,st){
 if(['released','paid'].includes(st))return ''
 const info=triggerLine(o.value)
 if(st==='waiting')return info
 if(st==='active')return info+'<details><summary>'+t('試用強拍情境','Test auction scenarios')+'</summary><div class="pair"><button data-sim="price">'+t('模擬觸線','Hit price trigger')+'</button><button data-sim="due">'+t('模擬逾期','Simulate overdue')+'</button></div></details>'
 const debt=o.amount+cost(o,now)
 const minimum=Math.max(Math.ceil(debt*1000),Math.round(o.high*1000)+1)/1000
 const sold=st==='sold'
 return info+'<section class="sale"><b>'+ (o.price?t('估值觸線','Price trigger')+' · '+usd(o.value*.6):t('到期未還','Unpaid at maturity'))+' · '+t('第 '+o.round+' 輪','Round '+o.round)+'</b>'+
 line(t('起拍價 · 本息','Reserve · debt'),usd(debt))+(!sold?line(t('最低可出價','Minimum bid'),usd(minimum)):'')+line(sold?t('成交價','Winning bid'):t('最高出價','High bid'),o.high?usd(o.high):t('暫無出價','No bids'))+
 (sold?line(t('出資人收回','Lender receives'),usd(debt-cost(o,now)*.1))+line(t('平台利差','Platform share'),usd(cost(o,now)*.1))+line(t('退還借款人','Borrower surplus'),usd(o.high-debt))+'<small>'+t('礦機已交付得標人','Miner delivered to winning bidder')+'</small>':
 line(t('拍賣剩餘','Auction closes in'),'<span data-end-c="'+o.end+'">'+clock(o.end-now)+'</span>')+
 (lending()?'<div class="pair"><input data-amount aria-label="USDT" placeholder="'+minimum+' USDT" inputmode="decimal"><button data-sim="bid">'+t('試用出價','Trial bid')+'</button></div><small role="status" class="bidError"></small>':'<a href="#c2c-lend">'+t('前往競拍','View bidding')+' ↗</a>')+
 '<button data-sim="close">'+(o.high?t('模擬結標','Simulate settlement'):t('模擬流拍並重拍','Simulate no bids & relist'))+'</button>')+'</section>'
}
function form(){
 return '<div class="columns"><div class="box"><h2>'+glyph56('chip')+' '+t('抵押 BEM 礦機','BEM miner collateral')+'</h2>'+
 '<div class="pair"><label>'+t('礦機編號','Miner ID')+'<input id="ct" placeholder="NFT #" maxlength="18" inputmode="numeric"></label><label>'+t('試算估值','Trial value')+' · USDT<input id="cv" placeholder="0.00" inputmode="decimal"></label></div>'+
 '<label>'+t('借款金額','Loan amount')+' · USDT<input id="ca" placeholder="0.00" inputmode="decimal"></label><div id="cLimit"></div>'+
 '<div class="pair"><button data-mode="0" class="'+(!tier?'on':'')+'">'+glyph56('time')+t('普通 · 8%','Standard · 8%')+'</button><button data-mode="1" class="'+(tier?'on':'')+'">'+glyph56('bolt')+t('加速借款','Accelerate')+'</button></div>'+
 (tier?'<div class="rates">'+[1,2,3,4,5].map(i=>'<button aria-label="APR '+apr(i)+'%" data-mode="'+i+'" class="'+(i===tier?'on':'')+'">'+stars(i)+apr(i)+'%</button>').join('')+'</div>':'')+
 '<small class="sub">'+t('星級越高，排序越前，利率也越高。加速不保證成交。','More stars raise priority and cost. Matching is not guaranteed.')+'</small></div>'+
 '<div class="box"><div class="heroMin"><div><small>'+t('借款年利率','Borrow APR')+'</small><b class="big mint">'+apr(tier)+'%</b>'+stars(tier)+'</div><img src="./bem.webp" alt=""></div>'+
 line(t('撮合期限','Matching window'),'24 h')+line(t('借款期限','Loan term'),t('30 天','30 days'))+
 '<div id="cQuote"></div><small class="sub">'+warning()+'</small><p class="note" id="cError" role="status"></p><button id="cList" class="go" disabled>'+t('試用抵押並發單','Try locking & listing')+'</button>'+
 '<small class="sub">'+t('先鎖定礦機，成交後才起息。24 小時無人出資，試用訂單自動解鎖。','Interest starts on funding. Unmatched trial miners unlock after 24 hours.')+'</small></div></div>'
}
function check(){
 const v=amt(valuation),n=amt(principal)
 const duplicate=load().some(o=>o.token===token&&!['paid','released'].includes(state(o,Date.now())))
 const valid=/^[1-9]\d{0,17}$/.test(token)&&v&&n&&n<=v/2&&!duplicate
 $('cLimit').innerHTML=line(t('最高可借','Max loan')+' · LTV 50%',usd(v/2))+bar(v?n*200/v:0)
 $('cError').textContent=duplicate?t('該礦機已鎖定','Miner already locked'):v&&n>v/2?t('借款超過估值的 50%','Loan exceeds 50% LTV'):((valuation&&!v)||(principal&&!n))?t('請輸入正數，最多三位小數','Enter a positive amount with up to 3 decimals'):''
 $('cQuote').innerHTML=triggerLine(v)+breakdown({amount:n,tier},Date.now())+line(t('到期預計還款','Estimated total due'),usd(n+cost({amount:n,tier},Date.now())))
 $('cList').disabled=!valid
 return !!valid
}
const demand=list=>list.filter(o=>!o.offer&&state(o,Date.now())==='waiting').sort((a,b)=>b.tier-a.tier||a.id-b.id)
const supply=list=>list.filter(o=>o.offer&&state(o,Date.now())==='waiting').sort((a,b)=>rate(a)-rate(b)||a.id-b.id)
const total=rows=>usd(rows.reduce((s,o)=>s+o.amount,0))
const rates=o=>line(t('借款人支付 APR','Borrower pays APR'),'<span class="warm">'+pct(rate(o))+'</span>')+line(t('出資人淨收 APR','Lender net APR'),'<span class="mint">'+pct(rate(o)*.9)+'</span>')
const action=(k,id,label)=>'<button class="go" data-'+k+'="'+id+'">'+label+'</button>'
function listing(o,now,own=false){
 const offer=o.offer
 return '<article class="order"><div class="head"><b>'+(offer?t('資金','Offer')+' #'+String(o.id).slice(-6):'BEM #'+o.token)+'</b>'+(offer?'<small>8% + '+pct(rate(o)-8)+'</small>':stars(o.tier))+'</div><b class="big">'+usd(o.amount)+'</b>'+rates(o)+
 (offer?line(t('最低礦機估值','Min. miner value'),usd(2*o.amount)):line(t('礦機估值','Miner value'),usd(o.value)))+
 line(t('報價剩餘','Expires in'),'<span data-end-c="'+o.expires+'">'+clock(o.expires-now)+'</span>')+
 (own?action('withdraw',o.id,t('撤回資金','Withdraw offer')):offer?action('take',o.id,t('抵押借入','Borrow against miner')):action('fund',o.id,t('直接出資','Fund request')))+'</article>'
}
function board(list,now){
 const side=(rows,offer)=>'<div class="book"><div class="box"><h2>'+glyph56(offer?'earn':'chip')+' '+(offer?t('可借資金','Available funds'):t('借款需求','Loan requests'))+' · '+rows.length+'</h2><b class="big '+(offer?'mint':'warm')+'">'+total(rows)+'</b><small>'+(offer?t('借款年利率由低至高','Lowest borrowing rate first'):t('優先顯示高星級需求','Highest priority first'))+'</small></div>'+
 rows.map(o=>listing(o,now)).join('')+'<a class="post" href="'+(offer?'#c2c-lend':'#c2c')+'">＋ '+(offer?t('發佈資金報價','Post a funding offer'):t('發佈借款需求','Post a loan request'))+'</a></div>'
 return '<div class="pair jump"><button data-side="0">'+t('借款需求','Requests')+' · '+demand(list).length+'</button><button data-side="1">'+t('可借資金','Funds')+' · '+supply(list).length+'</button></div><div class="columns books">'+side(demand(list),false)+side(supply(list),true)+'</div><p class="sub">'+t('整筆撮合 · 借期 30 天 · 平台收取實際利息的 10%','Full fills · 30-day loans · Platform takes 10% of interest')+'</p>'
}
let capital='',premium='0'
function offerForm(list){
 return '<div class="columns"><div class="box"><h2>'+glyph56('earn')+' '+t('發佈資金報價','Post a funding offer')+'</h2><div class="pair"><label>'+t('出資金額','Amount')+' · USDT<input id="capital" inputmode="decimal" placeholder="0.00"></label><label>'+t('加息（百分點）','Extra (pp)')+'<input id="premium" inputmode="decimal" placeholder="0"></label></div><small>'+t('平台基準 8%，可加 0 至 52 個百分點。報價保留 24 小時，成交前可撤回。','Base 8% plus 0–52 percentage points. Withdraw anytime before matching. Offers expire in 24h.')+'</small><div id="offerQuote"></div><button class="go" id="postOffer">'+t('試用發佈資金','Post trial offer')+'</button></div><div class="box"><h2>'+glyph56('chip')+' '+t('待出資需求','Open demand')+'</h2><b class="big mint">'+total(demand(list))+'</b>'+line(t('待撮合筆數','Requests'),demand(list).length)+line(t('借期','Term'),t('30 天','30 days'))+'<a class="post" href="#c2c-market">'+t('前往雙向市場','Browse market')+' ↗</a></div></div>'
}
function previewOffer(){
 capital=$('capital').value.trim();premium=$('premium').value.trim()
 const ok=/^\d{1,2}(\.\d{1,2})?$/.test(premium)&&+premium<=52
 const o={amount:amt(capital),bps:800+Math.round(+premium*100)}
 $('offerQuote').innerHTML=ok?rates(o)+line(t('預計 30 天淨利息','Est. 30-day net interest'),usd(cost(o,0)*.9)):'<p class="note">'+t('請輸入 0 至 52，最多兩位小數','Enter 0–52, up to two decimals')+'</p>'
 $('postOffer').disabled=!ok||!o.amount
 return ok&&o.amount?o:null
}
function deal(kind,o){
 pending={kind,o}
 const d=$('cDialog')
 d.innerHTML='<h2>'+({post:t('確認發佈資金','Confirm funding offer'),take:t('抵押並借入','Borrow against miner'),withdraw:t('撤回資金','Withdraw offer')})[kind]+'</h2>'+line('USDT',usd(o.amount))+rates(o)+
 (kind==='take'?'<div class="pair"><label>BEM NFT #<input inputmode="numeric" id="takeId" maxlength="18"></label><label>'+t('試算估值','Trial value')+' · USDT<input id="takeValue" inputmode="decimal"></label></div><div id="takeQuote"></div><p class="note">'+warning()+'</p>':'')+
 (kind==='withdraw'?'':line(t('借期','Term'),t('30 天','30 days'))+breakdown(o,Date.now()))+
 '<small class="sub">'+t('僅本機試用，不會轉移資產。','Local trial only. No funds move.')+'</small><div class="pair"><button data-cancel>'+t('取消','Cancel')+'</button><button class="go" data-confirm>'+t('確認','Confirm')+'</button></div>'
 if(kind==='take')validateTake(o)
 d.showModal()
}
function validateTake(o){
 const id=$('takeId').value.trim(),value=amt($('takeValue').value)
 const free=/^[1-9]\d{0,17}$/.test(id)&&!load().some(x=>x.token===id&&!['paid','released'].includes(state(x,Date.now())))
 const ok=free&&value>=2*o.amount
 $('takeQuote').innerHTML=line(t('最低估值','Minimum value'),usd(2*o.amount))+triggerLine(value)+(id&&!free?'<small>'+t('編號無效或已鎖定','Invalid or locked miner')+'</small>':'')
 $('cDialog').querySelector('[data-confirm]').disabled=!ok
 return ok?{token:id,value}:null
}
function order(o,now){
 const st=state(o,now),waiting=st==='waiting',live=st==='active'
 const status={waiting:t('等待出資','Seeking funds'),active:t('已放款','Funded'),auction:t('強制拍賣中','Forced auction'),sold:t('已拍賣','Sold'),paid:t('已還款 · 已解鎖','Repaid · Unlocked'),released:t('未成交 · 已解鎖','Expired · Unlocked')}[st]
 const end=waiting?o.expires:o.start+30*day
 return '<div class="order" data-key="'+o.id+'" data-state="'+st+'"><div class="head"><h2>BEM #'+o.token+'</h2><span class="mint">'+status+'</span></div>'+
 line(t('借款本金','Principal'),usd(o.amount))+line(t('借款年利率','Borrow APR'),terms(o))+line(t('出資年利率','Lender APR'),pct(rate(o)*.9))+
 (waiting||st==='active'?line(waiting?t('撮合剩餘','Time to match'):t('距還款日','Time to repay'),'<span class="mint" data-end-c="'+end+'">'+clock(end-now)+'</span>'):'')+
 (st!=='released'?line(waiting?t('預計全期利息','Full-term estimate'):t('累計利息','Accrued interest'),'<span data-interest>'+usd(cost(o,now)*(lending()?0.9:1))+'</span>'):'')+
 '<details><summary>'+t('抵押與分帳','Collateral & split')+'</summary>'+line(t('試算估值','Trial value'),usd(o.value))+line('LTV',pct(o.amount*100/o.value))+(st==='released'?'':'<div data-split>'+breakdown(o,now)+'</div>')+'</details>'+
 auctionPanel(o,now,st)+
 (waiting&&lending()?'<button class="go" data-fund="'+o.id+'">'+t('試用出資','Try funding')+' · '+usd(o.amount)+'</button>':
 live&&!lending()?'<button class="go" data-repay="'+o.id+'">'+t('試用還款並解鎖','Try repaying & unlocking')+'</button>':'')+'</div>'
}
function render(){
 $('c2cEntry').innerHTML=nav()
 if(!atDesk())return
 const now=Date.now(),list=load(),fund=lending()
 pending=null
 const visible=fund?[...supply(list),...demand(list),...list.filter(o=>o.start).reverse()]:list.filter(o=>!o.offer).reverse()
 host.innerHTML='<div class="badge">'+glyph56('circuit')+' TAPEDEFI / C2C</div><h1>'+(marketPage()?t('雙向借貸市場','C2C market'):t('礦機撮合借貸','C2C miner loans'))+'</h1><div class="tabs">'+nav()+'</div>'+
 '<span class="sub">'+t('本機試用 · 訂單僅存於此瀏覽器。使用測試編號與估值，不會轉移 NFT 或 USDT。','Local trial · Use test IDs and values. Orders stay in this browser. No NFT or USDT moves.')+'</span>'+
 (marketPage()?board(list,now):(fund?offerForm(list):form())+
 '<div class="orders"><h2>'+(fund?t('資金報價與借款訂單','Offers & requests'):t('我的試用訂單','My trial requests'))+'</h2>'+
 (visible.length?visible.map(o=>o.offer?listing(o,now,true):order(o,now)).join(''):'<div class="empty">'+glyph56('stack')+' '+t('暫無符合的訂單','No matching requests')+(fund?'<a href="#c2c">'+t('建立試用訂單','Create a trial request')+' ↗</a>':'')+'</div>')+'</div>')+
 '<dialog id="cDialog"></dialog>'
 if(marketPage())return
 if(fund){$('capital').value=capital;$('premium').value=premium;previewOffer()}
 if(!fund){$('ct').value=token;$('cv').value=valuation;$('ca').value=principal;check()}
}
function confirmOrder(kind,o){
 pending={kind,o}
 const d=$('cDialog')
 d.innerHTML='<h2>'+({list:t('確認試用抵押','Confirm trial request'),fund:t('確認試用出資','Confirm trial funding'),repay:t('確認試用還款','Confirm trial repayment')})[kind]+'</h2>'+
 line('BEM NFT','#'+o.token)+line(t('本金','Principal'),usd(o.amount))+line(t('借款年利率','Borrow APR'),terms(o))+line(t('借期','Term'),t('30 天','30 days'))+breakdown(o,Date.now())+
 triggerLine(o.value)+(kind==='repay'?line(t('還款合計','Total due'),usd(o.amount+cost(o,Date.now()))):'')+
 '<p class="note">'+t('本機試用，無真實轉帳。','Local trial only. No transfers. ')+warning()+'</p>'+
 '<div class="pair"><button data-cancel>'+t('取消','Cancel')+'</button><button class="go" data-confirm>'+t('確認','Confirm')+'</button></div>'
 d.showModal()
}
host.oninput=e=>{
 if(['takeId','takeValue'].includes(e.target.id))return validateTake(pending.o)
 if(['capital','premium'].includes(e.target.id))return previewOffer()
 if(['ct','cv','ca'].includes(e.target.id)){token=$('ct').value.trim();valuation=$('cv').value;principal=$('ca').value;check()}}
host.onclick=e=>{
 const b=e.target.closest('button');if(!b)return
 const v=b.dataset,list=load(),now=Date.now()
 if('side'in v){host.querySelectorAll('.book')[+v.side].scrollIntoView({block:'start'});return}
 if(v.sim){
  const card=b.closest('[data-key]'),o=list.find(x=>x.id===+card.dataset.key)
  if(!o||state(o,now)!==card.dataset.state)return render()
  if(card.dataset.state==='active'&&['price','due'].includes(v.sim)){
   if(v.sim==='due')o.start=now-30*day
   begin(o,now,v.sim==='price')
  }else if(card.dataset.state==='auction'&&o.end===Number(card.querySelector('[data-end-c]').dataset.endC)&&now<o.end){
   if(v.sim==='close')closeRound(o,now)
   else if(v.sim==='bid'&&lending()){
    const n=amt(card.querySelector('[data-amount]').value)
    if(n<=o.high||n<Math.ceil((o.amount+cost(o,now))*1000)/1000){
     card.querySelector('.bidError').textContent=t('須達起拍價且高於目前出價，最多三位小數','Meet reserve and beat the high bid. Up to 3 decimals.')
     return
    }
    o.high=n
   }else return
  }else return render()
  save(list);render();host.querySelector('[data-key="'+o.id+'"]').scrollIntoView({block:'center'});return
 }
 if('mode'in v){tier=Number(v.mode);render();return}
 if(b.id==='postOffer'){const o=previewOffer();if(o)deal('post',o);return}
 if(v.take||v.withdraw){
  const o=list.find(x=>x.offer&&x.id===+(v.take||v.withdraw)&&state(x,now)==='waiting')
  if(o)deal(v.take?'take':'withdraw',o)
  else render()
  return
 }
 if(b.id==='cList'&&check())return confirmOrder('list',{token,amount:amt(principal),value:amt(valuation),tier})
 if('fund'in v||'repay'in v){
  const o=list.find(x=>x.id===+(v.fund||v.repay))
  if(o)return confirmOrder(v.fund?'fund':'repay',o)
 }
 if('cancel'in v)return $('cDialog').close()
 if('confirm'in v&&pending){
  const {kind,o}=pending;pending=null
  const existing=list.find(x=>x.id===o.id)
  if(kind==='post'){
   list.push({...o,id:now,offer:true,token:'0',value:0,tier:0,expires:now+day,start:0,paid:0})
   capital='';premium='0'
  }else if(['take','withdraw'].includes(kind)&&existing?.offer&&state(existing,now)==='waiting'&&existing.amount===o.amount&&existing.bps===o.bps){
   if(kind==='withdraw')list.splice(list.indexOf(existing),1)
   else{
    const collateral=validateTake(existing)
    if(!collateral){pending={kind,o};return}
    Object.assign(existing,collateral,{offer:false,start:now})
   }
  }else if(kind==='list'&&check()){
   list.push({...o,id:now,expires:now+day,start:0,paid:0})
   token=valuation=principal='';tier=0
  }else if(kind==='fund'&&existing&&!existing.offer&&state(existing,now)==='waiting')existing.start=now
  else if(kind==='repay'&&existing&&state(existing,now)==='active')existing.paid=now
  else{render();notify(t('訂單狀態已更新','Order changed'));return}
  save(list);if(marketPage()){addEventListener('hashchange',()=>host.querySelector('[data-key="'+o.id+'"]')?.scrollIntoView({block:'center'}),{once:true});location.hash=kind==='take'?'c2c':'c2c-lend';return}render();host.querySelector('.orders').scrollIntoView({block:'start'})
 }
}
setInterval(()=>{
 if(!atDesk()||document.hidden)return
 const now=Date.now()
 const active=host.querySelectorAll('[data-state="active"]')
 if(active.length){
  const rows=new Map(load().map(o=>[String(o.id),o]))
  for(const node of active){
   const o=rows.get(node.dataset.key)
   if(!o)continue
   node.querySelector('[data-interest]').textContent=usd(cost(o,now)*(lending()?0.9:1))
   node.querySelector('[data-split]').innerHTML=breakdown(o,now)
  }
 }
 for(const x of host.querySelectorAll('[data-end-c]')){
  const left=Number(x.dataset.endC)-now
  if(left<=0&&!$('cDialog').open){render();return}
  x.textContent=clock(left)
 }
},1000)
addEventListener('hashchange',render)
addEventListener('storage',e=>{if(e.key===key)render()})
new MutationObserver(render).observe(document.documentElement,{attributes:true,attributeFilter:['lang']})
render()
})()
