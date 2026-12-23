;(()=>{
const t={
 title:'儲蓄產品|Savings|貯蓄|저축|Tiết kiệm|ออมเงิน|Simpanan|Tabungan|Сбережения',
 flex:'活期|Flexible|普通預金|자유 예금|Không kỳ hạn|ออมทรัพย์|Fleksibel|Fleksibel|До востребования',
 fixed:'定存|Fixed term|定期預金|정기 예금|Có kỳ hạn|ฝากประจำ|Tempoh tetap|Berjangka|Срочные',
 intro:'活期隨存隨取，按秒計息。定存到期後以 USDT 領回本金和利息。|Flexible savings accrue every second and allow withdrawals anytime. Fixed deposits pay principal and interest in USDT at maturity.|普通預金は秒単位で利息が付き、随時出金可能。定期は満期に元利金を USDT で受取。|자유 예금은 초당 이자가 쌓이며 수시 출금 가능합니다. 정기 예금은 만기에 USDT로 원리금을 지급합니다.|Không kỳ hạn tính lãi từng giây và rút bất kỳ lúc nào. Có kỳ hạn trả gốc và lãi bằng USDT khi đáo hạn.|ออมทรัพย์คิดดอกเบี้ยรายวินาที ถอนได้ทุกเมื่อ ฝากประจำรับเงินต้นและดอกเบี้ยเป็น USDT เมื่อครบกำหนด|Simpanan fleksibel dikira setiap saat dan boleh dikeluarkan bila-bila masa. Deposit tetap dibayar dalam USDT apabila matang.|Bunga fleksibel dihitung per detik, tarik kapan saja. Deposito membayar pokok dan bunga dalam USDT saat jatuh tempo.|Гибкий вклад начисляет проценты каждую секунду, снять можно в любое время. Срочный вклад выплачивается с процентами в USDT при погашении.',
 month:'個月|mo|か月|개월|tháng|เดือน|bln|bln|мес.',
 amount:'儲蓄金額|Savings amount|預入額|예금액|Số tiền gửi|ยอดฝาก|Amaun|Jumlah|Сумма',
 proposed:'擬定年利率|Proposed rate|予定年率|예정 연이율|APR dự kiến|APR ที่เสนอ|APR cadangan|Usulan APR|Плановая ставка',
 daily:'預計每日利息|Est. daily interest|推定日利|예상 일일 이자|Lãi dự kiến mỗi ngày|ดอกเบี้ยต่อวันโดยประมาณ|Anggaran faedah harian|Estimasi bunga harian|Проценты в день',
 interest:'預計到期利息|Est. interest at maturity|満期利息見込|예상 만기 이자|Lãi khi đáo hạn|ดอกเบี้ยเมื่อครบกำหนด|Faedah pada tarikh matang|Bunga saat jatuh tempo|Проценты за срок',
 total:'預計到期本息|Est. total at maturity|満期元利金|예상 만기 원리금|Tổng đáo hạn|ยอดรวมเมื่อครบกำหนด|Jumlah matang|Total jatuh tempo|Всего к погашению',
 anytime:'隨時可取|Withdraw anytime|随時出金可|수시 출금|Rút bất kỳ lúc nào|ถอนได้ทุกเมื่อ|Pengeluaran bila-bila masa|Tarik kapan saja|Снятие в любое время',
 calc:'計算利息|Calculate interest|利息計算|이자 계산|Tính lãi|คำนวณดอกเบี้ย|Kira faedah|Hitung bunga|Рассчитать проценты',
 second:'每秒預估利息|Est. interest per second|毎秒の推定利息|초당 예상 이자|Lãi mỗi giây|ดอกเบี้ยต่อวินาที|Faedah sesaat|Bunga per detik|Проценты за секунду',
 invalid:'請輸入有效金額|Enter a positive amount|金額を入力|금액 입력|Nhập số tiền|ระบุจำนวนเงิน|Masukkan amaun|Masukkan jumlah|Введите сумму'
}
const val=k=>t[k].split('|')[lang],rates=[300,591,658,675,695],months=[0,1,3,6,12]
let term=0,previous=1,expanded=false
const input=$('saveInput')
function amount(){
 const raw=input.value.trim().replace(',','.')
 if(!/^\d{1,15}(\.\d{0,18})?$/.test(raw))return 0n
 const [a,b='']=raw.split('.')
 return BigInt(a+b.padEnd(18,'0'))
}
function money(n,places=8){
 if(n===null)return '—'
 const u=10n**18n
 if(n>0n&&n<10n**BigInt(18-places))return '&lt;0.'+'0'.repeat(places-1)+'1 USDT'
 return (n/u).toLocaleString('en-US')+('.'+String(n%u).padStart(18,'0').slice(0,places)).replace(/\.?0+$/,'')+' USDT'
}
function details(){
 const n=amount(),annual=n*BigInt(rates[term]),interest=term?annual*BigInt(months[term])/120000n:annual/3650000n
 $('saveDetails').innerHTML=row56(val('proposed'),'APR '+(rates[term]/100).toFixed(2)+'%')+
 row56(val(term?'interest':'daily'),money(n?interest:null))+
 (expanded?(n?(term?row56(val('total'),money(n+interest)):row56(val('second'),money(annual/315360000000n,12))):'<p role="alert">'+val('invalid')+'</p>'):'')
}
function render(){
 document.querySelectorAll('a[href="#save"],#save h3').forEach(el=>{
 for(const node of el.childNodes)if(node.nodeType===3&&node.textContent.trim())node.textContent=val('title')
 })
 $('saveLabel').textContent=val('amount')
 $('estimate').textContent=val('calc')
 const button=(i,name,desc,active)=>'<button type="button" data-plan="'+i+'" aria-pressed="'+active+'">'+name+'<small>'+desc+'</small></button>'
 $('saveModes').innerHTML=button(0,val('flex'),'APR 3.00%',!term)+button(previous,val('fixed'),'APR 5.91–6.95%',!!term)
 $('saveTerms').innerHTML=months.slice(1).map((m,i)=>button(i+1,m+' '+val('month'),(rates[i+1]/100).toFixed(2)+'%',term===i+1)).join('')
 $('saveLabel').textContent=val('amount')+' · '+(term?val('fixed'):val('flex'))
 $('saveIntro').textContent=val('intro')
 details()
}
$('save').addEventListener('click',e=>{
 const b=e.target.closest('[data-plan]')
 if(!b)return
 term=Number(b.dataset.plan);if(term)previous=term
 expanded=false;render()
})
input.oninput=()=>{expanded=false;details()}
$('estimate').onclick=()=>{expanded=true;details();if(!amount())input.focus()}
input.onkeydown=e=>{if(e.key==='Enter')$('estimate').click()}
new MutationObserver(render).observe(document.documentElement,{attributes:true,attributeFilter:['lang']})
render()
})()
