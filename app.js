
const $=id=>document.getElementById(id),price=market.price,fmt=n=>n.toLocaleString('en-US',{maximumFractionDigits:8}),show=(id,t)=>$(id).textContent=tr(t),read=id=>+$(id).value,coin=id=>$(id).value;
const aprText=rate=>'APR '+fmt(rate)+'%';
show('maxLtv','LTV '+fmt(market.ltv*100)+'%');
show('borrowApr',aprText(market.loanApr*100));
let token=0,term=3;
function calc(reset=false){
const c=coin('currency'),v=token?read('qty')*price.BEM:read('rig'),cap=Math.floor(v*market.ltv*1e8/price[c])/1e8;
if(reset)$('loan').value=cap;
const n=read('loan'),ok=v>0&&v<=1e12&&n>0&&n<=cap&&n>=1e-8;
show('val',fmt(v)+' USDT');show('limit',fmt(cap)+' '+c);show('liq',fmt(v*market.auctionThreshold)+' USDT');show('fee',ok?fmt(n*price[c]*market.loanApr/price.BEM)+' BEM':'—');
$('check').disabled=!ok;show('check',ok?'预览借款':n>cap?'超出可借额度':'请输入有效金额');
const a=coin('asset'),m=read('amount'),rate=market.rates[term],valid=m>=1e-8&&m<=1e12;
show('apr',aprText(rate));show('principal',valid?fmt(m)+' '+a:'—');show('yieldout',valid?fmt(m*price[a]*rate*[1,3,6,12][term]/1200/price.BEM)+' BEM':'—');$('deposit').disabled=!valid;show('deposit',valid?'预览储蓄':'请输入有效金额')
}
for(let id of ['kind','terms']){let list=[...$(id).children];list.forEach((el,i)=>el.onclick=()=>{list.forEach(b=>b.classList.toggle('on',el===b));if(id==='kind'){token=i;$('rigbox').style.display=i?'none':'flex';$('tokenbox').style.display=i?'flex':'none'}else term=i;calc(id==='kind')})}
for(let id of ['loan','amount','asset','currency','qty','rig'])$(id).oninput=()=>calc(['currency','qty','rig'].includes(id));
$('max').onclick=()=>calc(true);
const modal=document.querySelector('dialog'),txt=id=>$(id).textContent;
function preview(b){
  modal.querySelector('h2').textContent=tr(b?'预览借款':'预览储蓄');
  const pair=(label,value)=>tr(label)+' · '+value;
  modal.querySelector('p').textContent=(b?
    [pair('抵押资产',token?coin('qty')+' BEM':$('rig').selectedOptions[0].text),pair('借款金额',coin('loan')+' '+coin('currency')),pair('最高借贷率',txt('maxLtv')),pair('借款年利率',txt('borrowApr')),pair('利息结算币种','BEM'),pair('一年利息估算',txt('fee')),pair('清算触发市值',txt('liq'))]:
    [pair('储蓄本金',txt('principal')),pair('锁定期限',document.querySelector('#terms .on').textContent),pair('参考年利率',txt('apr')),pair('预估到期利息',txt('yieldout')),tr('利息可提前提取，本金到期解锁'),tr('示例价格与利率仅供试算，收益不保证')]).join('\n');
  modal.showModal()
}
$('check').onclick=()=>preview(true);$('deposit').onclick=()=>preview(false);calc();
function updateNavigation(){
  const inAccount=location.hash==='#account';
  const bottom=scrollY+innerHeight>=document.body.offsetHeight-5;
  const item=inAccount?3:scrollY<20?0:$('save').getBoundingClientRect().top<innerHeight*.45||bottom?2:$('borrow').getBoundingClientRect().top<innerHeight*.45?1:0;
  document.querySelectorAll('nav .flex a').forEach((a,i)=>{
    a.classList.toggle('active',item===i);
    if(item===i)a.setAttribute('aria-current','location');else a.removeAttribute('aria-current');
  });
}
addEventListener('scroll',updateNavigation,{passive:true});
addEventListener('resize',updateNavigation);
