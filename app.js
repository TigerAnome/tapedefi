
const $=id=>document.getElementById(id),price=market.price,fmt=n=>n.toLocaleString('en-US',{maximumFractionDigits:8}),show=(id,t)=>$(id).textContent=t,read=id=>+$(id).value,coin=id=>$(id).value;
let token=0,term=3;
function calc(reset=false){
const c=coin('currency'),v=token?read('qty')*price.BEM:read('rig'),cap=Math.floor(v*market.ltv*1e8/price[c])/1e8;
if(reset)$('loan').value=cap;
const n=read('loan'),ok=v>0&&v<=1e12&&n>0&&n<=cap&&n>=1e-8;
show('val',fmt(v)+' USDT');show('limit',fmt(cap)+' '+c);show('liq',fmt(v*market.auctionThreshold)+' USDT');show('fee',ok?fmt(n*price[c]*market.loanApr/price.BEM)+' BEM':'—');
$('check').disabled=!ok;show('check',ok?'预览借款':n>cap?'超出可借额度':'请输入有效金额');
const a=coin('asset'),m=read('amount'),rate=market.rates[term],valid=m>=1e-8&&m<=1e12;
show('apr',rate+'%');show('principal',valid?fmt(m)+' '+a:'—');show('yieldout',valid?fmt(m*price[a]*rate*[1,3,6,12][term]/1200/price.BEM)+' BEM':'—');$('deposit').disabled=!valid;show('deposit',valid?'预览储蓄':'请输入有效金额')
}
for(let id of ['kind','terms']){let list=[...$(id).children];list.forEach((el,i)=>el.onclick=()=>{list.forEach(b=>b.classList.toggle('on',el===b));if(id==='kind'){token=i;$('rigbox').style.display=i?'none':'flex';$('tokenbox').style.display=i?'flex':'none'}else term=i;calc(id==='kind')})}
for(let id of ['loan','amount','asset','currency','qty','rig'])$(id).oninput=()=>calc(['currency','qty','rig'].includes(id));
$('max').onclick=()=>calc(true);
const modal=document.querySelector('dialog'),txt=id=>$(id).textContent;
function preview(b){modal.querySelector('h2').textContent=b?'借款试算':'储蓄试算';modal.querySelector('p').textContent=b?('抵押 '+(token?coin('qty')+' BEM':$('rig').selectedOptions[0].text)+'\n借入 '+coin('loan')+' '+coin('currency')+'\n年利率 8% · 一年利息 '+txt('fee')+'\n市值跌至 '+txt('liq')+' 时强制拍卖'):('本金 '+txt('principal')+'\n锁定 '+document.querySelector('#terms .on').textContent+' · 参考年利率 '+txt('apr')+'\n预估利息 '+txt('yieldout')+'\n锁定期内不可提前取出，收益不保证。');modal.showModal()}
$('check').onclick=()=>preview(true);$('deposit').onclick=()=>preview(false);calc();
onscroll=()=>{let i=$('save').getBoundingClientRect().top<innerHeight*.45||scrollY+innerHeight>=document.body.offsetHeight-5?2:$('borrow').getBoundingClientRect().top<innerHeight*.45?1:0;document.querySelectorAll('nav .flex a').forEach((a,j)=>a.classList.toggle('active',i===j))};
