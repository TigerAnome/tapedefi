;(()=>{
const t={
 title:'儲蓄產品|Savings|貯蓄|저축|Tiết kiệm|ออมเงิน|Simpanan|Tabungan|Сбережения',
 flex:'活期|Flexible|普通預金|자유 예금|Không kỳ hạn|ออมทรัพย์|Fleksibel|Fleksibel|До востребования',
 fixed:'定存|Fixed term|定期預金|정기 예금|Có kỳ hạn|ฝากประจำ|Tempoh tetap|Berjangka|Срочные',
 intro:'活期本金隨時可取，定存本金到期解鎖。兩者均按秒計息，已累積利息可隨時以 USDT 領取。到期贖回時一併支付未領利息。|Withdraw flexible principal anytime. Fixed principal unlocks at maturity. Both accrue interest every second. Claim accrued USDT anytime. Redemption includes any unpaid interest.|普通預金は随時出金可能、定期元金は満期に解放。利息は秒単位で発生し、随時USDTで受け取れます。未受取分は満期精算時に支払います。|자유 예금 원금은 언제든, 정기 예금 원금은 만기에 출금합니다. 초당 쌓인 USDT 이자는 수시로 받고 잔여 이자는 만기 인출 시 받습니다.|Rút gốc linh hoạt bất cứ lúc nào, gốc có kỳ hạn khi đáo hạn. Lãi USDT tính từng giây, nhận bất kỳ lúc nào. Lãi còn lại được trả khi rút gốc đáo hạn.|เงินต้นแบบออมทรัพย์ถอนได้เสมอ แบบประจำถอนได้เมื่อครบกำหนด ดอกเบี้ย USDT คิดรายวินาที รับได้ทุกเมื่อ ส่วนที่เหลือจ่ายเมื่อถอนครบกำหนด|Pokok fleksibel boleh dikeluarkan bila-bila masa, pokok tetap apabila matang. Faedah USDT dikira setiap saat dan boleh dituntut bila-bila masa. Baki dibayar semasa penebusan.|Pokok fleksibel dapat ditarik kapan saja, pokok deposito saat jatuh tempo. Bunga USDT dihitung per detik dan dapat diklaim kapan saja. Sisanya dibayar saat pencairan.|Гибкий вклад можно снять в любое время, срочный — по окончании срока. Проценты в USDT начисляются каждую секунду и доступны сразу. Остаток выплачивается при погашении.',
 month:'個月|mo|か月|개월|tháng|เดือน|bln|bln|мес.',
 amount:'儲蓄金額|Savings amount|預入額|예금액|Số tiền gửi|ยอดฝาก|Amaun|Jumlah|Сумма',
 proposed:'擬定年利率|Proposed rate|予定年率|예정 연이율|APR dự kiến|APR ที่เสนอ|APR cadangan|Usulan APR|Плановая ставка',
 daily:'預計每日利息|Est. daily interest|推定日利|예상 일일 이자|Lãi dự kiến mỗi ngày|ดอกเบี้ยต่อวันโดยประมาณ|Anggaran faedah harian|Estimasi bunga harian|Проценты в день',
 interest:'預計全期利息|Est. full-term interest|期間合計利息|총 예상 이자|Tổng lãi dự kiến|ดอกเบี้ยรวม|Jumlah faedah|Total bunga|Проценты за срок',
 total:'預計本息總額（含已領利息）|Total incl. prior claims|受取済み利息を含む総額|기수령 이자 포함 총액|Tổng gồm lãi đã nhận|รวมดอกเบี้ยที่รับแล้ว|Jumlah termasuk tuntutan|Total termasuk klaim|Всего с учётом выплат',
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
