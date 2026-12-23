;(()=>{
const t={
 title:'儲蓄產品|Savings|貯蓄|저축|Tiết kiệm|ออมเงิน|Simpanan|Tabungan|Сбережения',
 flex:'活期|Flexible|普通預金|자유 예금|Không kỳ hạn|ออมทรัพย์|Fleksibel|Fleksibel|До востребования',
 fixed:'定存|Fixed term|定期預金|정기 예금|Có kỳ hạn|ฝากประจำ|Tempoh tetap|Berjangka|Срочные',
 intro:'活期無鎖定期，定存到期解鎖。利息按秒累計，隨時可領 USDT。定存贖回只補付未領利息。|Flexible principal has no lock. Fixed principal unlocks at maturity. Claim accrued USDT interest anytime. Interest accrues every second. Redemption includes only unpaid interest.|普通預金はロックなし、定期は満期に解除。秒単位のUSDT利息は随時受取可能。満期には未受取分のみ精算。|자유 예금은 잠금 없이, 정기 예금은 만기에 해제됩니다. 초당 쌓인 USDT 이자는 수시로 받고 잔여 이자는 만기 인출 시 받습니다.|Gốc linh hoạt không khóa, gốc có kỳ hạn mở khi đáo hạn. Lãi USDT tính từng giây, nhận bất kỳ lúc nào. Lãi còn lại được trả khi rút gốc đáo hạn.|แบบออมทรัพย์ไม่ล็อกเงินต้น แบบประจำปลดล็อกเมื่อครบกำหนด ดอกเบี้ย USDT คิดรายวินาที รับได้ทุกเมื่อ ส่วนที่เหลือจ่ายเมื่อถอนครบกำหนด|Pokok fleksibel tidak dikunci. Pokok tetap dibuka apabila matang. Faedah USDT dikira setiap saat dan boleh dituntut bila-bila masa. Baki dibayar semasa penebusan.|Pokok fleksibel tidak terkunci, pokok deposito dibuka saat jatuh tempo. Bunga USDT dihitung per detik dan dapat diklaim kapan saja. Sisanya dibayar saat pencairan.|Гибкий вклад без блокировки, срочный разблокируется в конце срока. Проценты в USDT начисляются каждую секунду и доступны сразу. Остаток выплачивается при погашении.',
 month:'個月|mo|か月|개월|tháng|เดือน|bln|bln|мес.',
 amount:'儲蓄金額|Savings amount|預入額|예금액|Số tiền gửi|ยอดฝาก|Amaun|Jumlah|Сумма',
 proposed:'擬定年利率|Proposed rate|予定年率|예정 연이율|APR dự kiến|APR ที่เสนอ|APR cadangan|Usulan APR|Плановая ставка',
 daily:'預計每日利息|Est. daily interest|推定日利|예상 일일 이자|Lãi dự kiến mỗi ngày|ดอกเบี้ยต่อวันโดยประมาณ|Anggaran faedah harian|Estimasi bunga harian|Проценты в день',
 interest:'預計全期利息|Est. full-term interest|期間合計利息|총 예상 이자|Tổng lãi dự kiến|ดอกเบี้ยรวม|Jumlah faedah|Total bunga|Проценты за срок',
 total:'預計本息總額（含已領利息）|Total incl. prior claims|受取済み利息を含む総額|기수령 이자 포함 총액|Tổng gồm lãi đã nhận|รวมดอกเบี้ยที่รับแล้ว|Jumlah termasuk tuntutan|Total termasuk klaim|Всего с учётом выплат',
 anytime:'本金無鎖定期|No lock period|ロックなし|잠금 없음|Không khóa|ไม่ล็อก|Tiada kunci|Tanpa penguncian|Без блокировки',
 liquidity:'本金流動性不足時，須待多簽金庫回補後重試。|If liquidity runs low, retry principal withdrawals after the multisig treasury replenishes the pool.|流動性不足時はマルチシグ金庫からの補充後に元金の出金を再試行してください。|유동성이 부족하면 다중서명 금고에서 충전한 뒤 원금 출금을 다시 시도하세요.|Nếu thiếu thanh khoản, hãy thử rút gốc lại sau khi ví đa chữ ký bổ sung vốn.|หากสภาพคล่องไม่พอ ให้ลองถอนเงินต้นอีกครั้งหลังจากคลังหลายลายเซ็นเติมเงิน|Jika kecairan tidak cukup, cuba keluarkan pokok selepas dana ditambah oleh perbendaharaan berbilang tandatangan.|Jika likuiditas kurang, coba tarik pokok lagi setelah kas multisig mengisi pool.|Если ликвидности недостаточно, повторите вывод после пополнения пула из мультиподписного хранилища.',
 principal:'存款本金|Total principal|元金合計|원금 합계|Tổng gốc|เงินต้นรวม|Jumlah pokok|Total pokok|Сумма вкладов',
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
 $('earnApr').textContent='APR '+(rates[term]/100).toFixed(2)+'%'
 const n=amount(),annual=n*BigInt(rates[term]),interest=term?annual*BigInt(months[term])/120000n:annual/3650000n
 $('saveDetails').innerHTML=row56(glyph56('earn')+val('proposed'),'APR '+(rates[term]/100).toFixed(2)+'%')+
 row56(glyph56('coin')+val(term?'interest':'daily'),money(n?interest:null))+
 (expanded?(n?(term?row56(glyph56('vault')+val('total'),money(n+interest)):row56(glyph56('time')+val('second'),money(annual/315360000000n,12))):'<p role="alert">'+val('invalid')+'</p>'):'')
}
const labels={
 mine:'我的儲蓄|My savings|貯蓄一覧|내 저축|Tiền gửi của tôi|เงินออมของฉัน|Simpanan saya|Tabungan saya|Мои вклады',
 earned:'可領利息|Claimable|受取可能利息|수령 가능 이자|Lãi có thể nhận|ดอกเบี้ยที่รับได้|Faedah tersedia|Bunga tersedia|К получению',
 unlock:'距離到期|Time to maturity|満期まで|만기까지|Còn lại|ครบกำหนดใน|Baki tempoh|Jatuh tempo|До погашения',
 rules:'計息規則|Interest rules|利息の仕組み|이자 규칙|Quy tắc tính lãi|วิธีคิดดอกเบี้ย|Kaedah faedah|Aturan bunga|Начисление',
 claim:'隨時提息|Claim anytime|随時受取|수시 이자 수령|Nhận lãi tùy lúc|รับดอกเบี้ยทุกเมื่อ|Tuntut bila-bila masa|Klaim kapan saja|Проценты в любое время',
 locked:'本金到期取|Principal at maturity|満期に元金返還|만기 원금 인출|Gốc khi đáo hạn|เงินต้นเมื่อครบกำหนด|Pokok saat matang|Pokok saat jatuh tempo|Сумма в конце срока',
 compare:'查看儲蓄方案|Explore savings|プランを見る|상품 보기|Xem gói|ดูแผน|Lihat pelan|Lihat pilihan|Условия вкладов',
 off:'尚未開放|Not live yet|準備中|준비 중|Chưa mở|ยังไม่เปิด|Belum dibuka|Belum tersedia|Скоро'
}
Object.assign(t,labels)
function deck(){
 const tag=(i,name)=>'<span>'+glyph56(i)+name+'</span>'
 $('saveRules').querySelector('summary').textContent=val('rules')
 $('saveGuide').innerHTML=tag('time',val('claim'))+tag(term?'lock':'unlock',val(term?'locked':'anytime'))
 $('mySavings').innerHTML='<div class="tag">'+glyph56('vault')+' USDT / BSC · 56</div><div class="fundTitle"><b>'+val('mine')+'</b><small>'+val('off')+'</small></div>'+
 '<div class="metrics56">'+metric56('unlock',val('flex'),'0 USDT')+metric56('calendar',val('fixed'),'0 USDT')+'</div>'+
 row56(tag('wallet',val('principal')),'0 USDT')+row56(tag('earn',val('earned')),'0 USDT')+
 '<div class="guide56">'+tag('trend',val('claim'))+tag('lock',val('fixed')+' · '+val('locked'))+'</div>'+
 '<a class="btn" href="#save">'+val('compare')+' ↗</a>'
}

function render(){
 deck()
 document.querySelectorAll('a[href="#save"],#save h3').forEach(el=>{
 for(const node of el.childNodes)if(node.nodeType===3&&node.textContent.trim())node.textContent=val('title')
 })
 $('saveLabel').textContent=val('amount')
 $('estimate').textContent=val('calc')
 const button=(i,name,desc,active)=>'<button type="button" data-plan="'+i+'" aria-pressed="'+active+'">'+name+'<small>'+desc+'</small></button>'
 $('saveModes').innerHTML=button(0,glyph56('unlock')+val('flex'),'APR 3.00%',!term)+button(previous,glyph56('calendar')+val('fixed'),'APR 5.91–6.95%',!!term)
 $('saveTerms').innerHTML=months.slice(1).map((m,i)=>button(i+1,m+' '+val('month'),(rates[i+1]/100).toFixed(2)+'%',term===i+1)).join('')
 $('saveLabel').textContent=val('amount')+' · '+(term?val('fixed'):val('flex'))
 $('liquidityNote').innerHTML=glyph56('alert')+' '+val('liquidity')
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