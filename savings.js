;(()=>{
const t={
 title:'儲蓄產品|Savings|貯蓄|저축|Tiết kiệm|ออมเงิน|Simpanan|Tabungan|Сбережения',
 flex:'活期|Flexible|普通預金|자유 예금|Không kỳ hạn|ออมทรัพย์|Fleksibel|Fleksibel|До востребования',
 fixed:'定存|Fixed term|定期預金|정기 예금|Có kỳ hạn|ฝากประจำ|Tempoh tetap|Berjangka|Срочные',
 intro:'活期無鎖定期，定存到期解鎖。利息按秒累計，隨時可領 USDT。定存贖回只補付未領利息。|Flexible principal has no lock. Fixed principal unlocks at maturity. Claim accrued USDT interest anytime. Interest accrues every second. Redemption includes only unpaid interest.|普通預金はロックなし、定期は満期に解除。秒単位のUSDT利息は随時受取可能。満期には未受取分のみ精算。|자유 예금은 잠금 없이, 정기 예금은 만기에 해제됩니다. 초당 쌓인 USDT 이자는 수시로 받고 잔여 이자는 만기 인출 시 받습니다.|Gốc linh hoạt không khóa, gốc có kỳ hạn mở khi đáo hạn. Lãi USDT tính từng giây, nhận bất kỳ lúc nào. Lãi còn lại được trả khi rút gốc đáo hạn.|แบบออมทรัพย์ไม่ล็อกเงินต้น แบบประจำปลดล็อกเมื่อครบกำหนด ดอกเบี้ย USDT คิดรายวินาที รับได้ทุกเมื่อ ส่วนที่เหลือจ่ายเมื่อถอนครบกำหนด|Pokok fleksibel tidak dikunci. Pokok tetap dibuka apabila matang. Faedah USDT dikira setiap saat dan boleh dituntut bila-bila masa. Baki dibayar semasa penebusan.|Pokok fleksibel tidak terkunci, pokok deposito dibuka saat jatuh tempo. Bunga USDT dihitung per detik dan dapat diklaim kapan saja. Sisanya dibayar saat pencairan.|Гибкий вклад без блокировки, срочный разблокируется в конце срока. Проценты в USDT начисляются каждую секунду и доступны сразу. Остаток выплачивается при погашении.',
 month:'個月|mo|か月|개월|tháng|เดือน|bln|bln|мес.',
 amount:'儲蓄金額|Savings amount|預入額|예금액|Số tiền gửi|ยอดฝาก|Amaun|Jumlah|Сумма',
 proposed:'年利率|Annual rate|予定年率|예정 연이율|APR dự kiến|APR ที่เสนอ|APR cadangan|Usulan APR|Плановая ставка',
 daily:'預計每日利息|Est. daily interest|推定日利|예상 일일 이자|Lãi dự kiến mỗi ngày|ดอกเบี้ยต่อวันโดยประมาณ|Anggaran faedah harian|Estimasi bunga harian|Проценты в день',
 interest:'預計全期利息|Est. full-term interest|期間合計利息|총 예상 이자|Tổng lãi dự kiến|ดอกเบี้ยรวม|Jumlah faedah|Total bunga|Проценты за срок',
 total:'預計本息總額（含已領利息）|Total incl. prior claims|受取済み利息を含む総額|기수령 이자 포함 총액|Tổng gồm lãi đã nhận|รวมดอกเบี้ยที่รับแล้ว|Jumlah termasuk tuntutan|Total termasuk klaim|Всего с учётом выплат',
 anytime:'本金無鎖定期|No lock period|ロックなし|잠금 없음|Không khóa|ไม่ล็อก|Tiada kunci|Tanpa penguncian|Без блокировки',
 liquidity:'請稍候，待流動性補充後再試。|Please try again once liquidity is replenished.|流動性の補充後にもう一度お試しください。|유동성이 보충된 후 다시 시도해 주세요.|Vui lòng thử lại sau khi thanh khoản được bổ sung.|โปรดลองอีกครั้งเมื่อมีการเติมสภาพคล่อง|Sila cuba lagi selepas kecairan ditambah.|Silakan coba lagi setelah likuiditas terisi kembali.|Попробуйте снова после пополнения ликвидности.',
 principal:'存款本金|Total principal|元金合計|원금 합계|Tổng gốc|เงินต้นรวม|Jumlah pokok|Total pokok|Сумма вкладов',
 calc:'計算利息|Calculate interest|利息計算|이자 계산|Tính lãi|คำนวณดอกเบี้ย|Kira faedah|Hitung bunga|Рассчитать проценты',
 second:'每秒預估利息|Est. interest per second|毎秒の推定利息|초당 예상 이자|Lãi mỗi giây|ดอกเบี้ยต่อวินาที|Faedah sesaat|Bunga per detik|Проценты за секунду',
 invalid:'請輸入有效金額|Enter a positive amount|金額を入力|금액 입력|Nhập số tiền|ระบุจำนวนเงิน|Masukkan amaun|Masukkan jumlah|Введите сумму'
}
const val=k=>t[k].split('|')[lang],rates=[300,591,658,675,695],months=[0,1,3,6,12]
let term=0,previous=1,expanded=false
const input=$('saveInput')
function amount(el=input){
 const raw=el.value.trim().replace(',','.')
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
function render(){
 paint()
 document.querySelectorAll('a[href="#save"],#save h3').forEach(el=>{
 for(const node of el.childNodes)if(node.nodeType===3&&node.textContent.trim())node.textContent=val('title')
 })
 $('saveLabel').textContent=val('amount')
 $('estimate').textContent=val('calc')
 const button=(i,name,desc,active)=>'<button type="button" data-plan="'+i+'" aria-pressed="'+active+'">'+name+'<small>'+desc+'</small></button>'
 $('saveModes').innerHTML=button(0,glyph56('unlock')+val('flex'),'APR 3.00%',!term)+button(previous,glyph56('calendar')+val('fixed'),'APR 5.91–6.95%',!!term)
 $('saveTerms').innerHTML=months.slice(1).map((m,i)=>button(i+1,m+' '+val('month'),(rates[i+1]/100).toFixed(2)+'%',term===i+1)).join('')
 $('saveLabel').textContent=val('amount')+' · '+(term?val('fixed'):val('flex'))
 $('saveIntro').textContent=val('intro')
 details()
}
$('save').addEventListener('click',e=>{
 const b=e.target.closest('[data-plan]')
 if(!b||sending)return
 resetFlow()
 term=Number(b.dataset.plan);if(term)previous=term
 expanded=false;render()
})
let ratio=0
function updateInput(percent=0){
 resetFlow();ratio=percent;expanded=false;details();paint()
}
input.oninput=()=>updateInput()
function currentBalance(s){
 return network===56&&wallet&&s&&s.who===wallet&&!bad&&Date.now()/1000-Number(s.now)<=120
}
// Wallet amounts use 18 decimals. Floor presets to whole milli-USDT.
const presetMillis=(balance,percent)=>balance*BigInt(percent)/(100n*10n**15n)
function presetText(balance,percent){
 const m=presetMillis(balance,percent)
 return String(m/1000n)+'.'+String(m%1000n).padStart(3,'0')
}
const ratios=[...$('saveRatios').children]
for(const btn of ratios)btn.onclick=()=>{
 if(sending||!currentBalance(snap)){paint();return}
 const percent=Number(btn.dataset.ratio)
 input.value=presetText(snap.balance,percent)
 updateInput(percent)
}
$('estimate').onclick=()=>{expanded=true;details();if(!amount())input.focus()}
input.onkeydown=e=>{if(e.key==='Enter')$('estimate').click()}
Object.assign(t,{
 pending:'等待多簽升級|Upgrade pending|更新待ち|업그레이드 대기|Chờ nâng cấp|รออัปเกรด|Menunggu naik taraf|Menunggu peningkatan|Ожидание обновления',
 bind:'等待綁定|Binding pending|連携待ち|연결 대기|Chờ liên kết|รอเชื่อมต่อ|Menunggu pautan|Menunggu koneksi|Ожидание привязки',
 paused:'暫停存款|Deposits paused|入金停止中|입금 중지|Tạm dừng gửi|พักการฝาก|Deposit dijeda|Setoran dijeda|Вклады приостановлены',
 unavailableAmount:'此金額暫時無法存入，請調整金額或稍後再試。|This amount is unavailable for deposit. Adjust the amount or try again later.|この金額は現在入金できません。金額を変更するか、後でお試しください。|현재 이 금액은 예치할 수 없습니다. 금액을 변경하거나 나중에 다시 시도해 주세요.|Chưa thể gửi số tiền này. Hãy điều chỉnh số tiền hoặc thử lại sau.|ยังฝากจำนวนนี้ไม่ได้ โปรดปรับยอดหรือลองใหม่ภายหลัง|Jumlah ini tidak dapat didepositkan buat masa ini. Ubah jumlah atau cuba lagi nanti.|Jumlah ini belum dapat disetor. Ubah jumlah atau coba lagi nanti.|Сейчас нельзя внести эту сумму. Измените сумму или повторите попытку позже.',
 pool:'熱池餘額|Hot pool balance|プール残高|풀 잔액|Số dư quỹ|ยอดคงเหลือ|Baki dana|Saldo dana|Баланс пула',
 budget:'利息儲備|Interest reserve|利息準備金|이자 준비금|Quỹ lãi|เงินสำรอง|Rizab faedah|Cadangan bunga|Резерв процентов',
 cutoff:'計息截止|Accrual ends|利息終了|이자 종료|Kết thúc tính lãi|สิ้นสุดดอกเบี้ย|Akhir faedah|Akhir bunga|Конец начисления',
 retry:'資料過期 · 重試|Stale data · Retry|再取得|다시 시도|Thử lại|ลองอีกครั้ง|Cuba lagi|Coba lagi|Повторить',
 connect:'連接錢包|Connect|接続|연결|Kết nối|เชื่อมต่อ|Sambung|Hubungkan|Подключить',
 lowBalance:'錢包 USDT 餘額不足|Insufficient USDT balance in wallet|ウォレットのUSDT残高が不足しています|지갑의 USDT 잔액이 부족합니다|Số dư USDT trong ví không đủ|ยอด USDT ในกระเป๋าไม่เพียงพอ|Baki USDT dalam dompet tidak mencukupi|Saldo USDT di dompet tidak cukup|Недостаточно USDT в кошельке',
 approve:'授權本次金額|Approve exact amount|指定額を承認|금액 승인|Duyệt số tiền|อนุมัติยอด|Luluskan jumlah|Setujui jumlah|Одобрить сумму',
 deposit:'確認儲蓄|Confirm deposit|入金確認|입금 확인|Xác nhận gửi|ยืนยันฝาก|Sahkan deposit|Konfirmasi|Внести',
 both:'本息一起提|Withdraw principal + interest|元利引出|원리금 출금|Rút gốc và lãi|ถอนต้นและดอกเบี้ย|Modal dan faedah|Pokok dan bunga|Вклад и проценты',
 availableNow:'當前可提本金|Available principal|引出可能元本|출금 가능 원금|Gốc có thể rút|เงินต้นที่ถอนได้|Modal tersedia|Pokok tersedia|Доступно к выводу',
 twoTx:'兩筆交易 · 先提所填本金，再領全部利息|2 transactions · Entered principal, then all interest|2件 · 指定元本 → 全利息|2건 · 입력한 원금 → 전체 이자|2 giao dịch · Gốc đã nhập → toàn bộ lãi|2 ธุรกรรม · เงินต้นที่ระบุ → ดอกเบี้ยทั้งหมด|2 transaksi · Modal dipilih → semua faedah|2 transaksi · Pokok dipilih → semua bunga|2 транзакции · Указанная сумма → все проценты',
 partial:'本金已取回，利息請另行領取|Principal withdrawn. Claim interest separately.|元本引出済み。利息は別途受取|원금 출금 완료. 이자는 별도 수령|Đã rút gốc. Nhận lãi riêng|ถอนต้นแล้ว รับดอกเบี้ยแยก|Modal dikeluarkan. Tuntut faedah berasingan|Pokok ditarik. Klaim bunga terpisah|Вклад выведен. Получите проценты отдельно',
 waitingTx:'請查核交易狀態，勿重複送出|Check transaction before retrying|再試行前に取引を確認|거래 확인 후 재시도|Kiểm tra giao dịch trước khi thử lại|ตรวจสอบก่อนลองอีกครั้ง|Semak transaksi dahulu|Periksa transaksi dahulu|Проверьте транзакцию перед повтором',
 withdraw:'取回本金|Withdraw principal|元本引出|원금 출금|Rút gốc|ถอนเงินต้น|Keluarkan modal|Tarik pokok|Вывести вклад',
 collect:'領取利息|Claim interest|利息受取|이자 수령|Nhận lãi|รับดอกเบี้ย|Tuntut faedah|Ambil bunga|Получить проценты',
 fail:'未完成，請核對錢包|Not completed · Check wallet|ウォレットを確認|지갑 확인|Kiểm tra ví|ตรวจสอบกระเป๋า|Semak dompet|Periksa dompet|Проверьте кошелёк',
 ok:'已確認|Confirmed|確認済み|확인됨|Đã xác nhận|ยืนยันแล้ว|Disahkan|Dikonfirmasi|Подтверждено'
})
const F='0xe5f6f66B28E3e15e85D496F34EAA275E168658C0',T='0x4Db1307eD52164398153Ad6742e39FaAbA480aa9',V='0x74cC116d2f2cBe6092443Da34251fc3A1AF58287',U='0x55d398326f99059fF775485246999027B3197955'
const v2=0x0223DBBaFB5515857D65f6ba04f1a0D5E738c31Fn,slot='0x360894a13ba1a3210667c828492db98dca3e2076cc3735a920a3ca505d382bbc'
const word=x=>BigInt(x).toString(16).padStart(64,'0'),data=(s,...xs)=>'0x'+s+xs.map(word).join('')
const explorer='https://bscscan.com/',link=(a,l)=>'<a rel="noopener" target="_blank" href="'+explorer+'address/'+a+'">'+l+' ↗</a>'
let snap=null,bad=false,seq=0,sending=false
async function read(url,who){
 const signal=AbortSignal.timeout(30000)
 let countBatch=0,send
 const rpc=(...args)=>{
  if(countBatch++%10===0)send=rpc56(url,signal)
  return send(...args)
 }
 const [chain,head]=await Promise.all([rpc('eth_chainId'),rpc('eth_getBlockByNumber','latest',false)])
 const tag=head.number,now=BigInt(head.timestamp)
 if(+chain!==56||Math.abs(Date.now()/1000-Number(now))>120)throw Error()
 async function call(to,s,...args){
  const x=await rpc('eth_call',{to,data:data(s,...args)},tag)
  if(!/^0x([0-9a-f]{64})+$/i.test(x))throw Error()
  return x.slice(2).match(/.{64}/g).map(h=>BigInt('0x'+h))
 }
 const one=async(...args)=>(await call(...args))[0]
 const book=async a=>{
  const [cap,principal,paused,vault,reserve]=await Promise.all(['355274ea','ba5d3078','5c975abb','fbfa77cf',a===F?'cd3293de':'48a0d754'].map(s=>one(a,s)))
  if(cap<principal)throw Error()
  return {left:cap-principal,paused,vault,reserve}
 }
 const [impl,fi,ti,vp,hot,f,t,end,count,balance,allow,flex,earned]=await Promise.all([
  ...[V,F,T].map(a=>rpc('eth_getStorageAt',a,slot,tag)),one(V,'5c975abb'),one(U,'70a08231',V),
  book(F),book(T),one(F,'efbe1c1c'),one(T,'06661abd'),who?one(U,'70a08231',who):0n,who?one(U,'dd62ed3e',who,V):0n,who?one(F,'5e5c06e2',who):0n,who?one(F,'008cc262',who):0n])
 if(BigInt(fi)!==0xc44B749437e706Dc2bc1f3A8d3fB7d84D9962E49n||BigInt(ti)!==0x9888671a2506b55f2E20C99b7FcB0DF04686b24Fn)throw Error()
 const positions=[]
 if(who){
  if(count>500n)throw Error('position index required')
  for(let id=1n;id<=count;id+=10n){
   const rows=await Promise.all(Array.from({length:Math.min(10,Number(count-id+1n))},(_,j)=>call(T,'99fbab88',id+BigInt(j))))
   rows.forEach(([user,n,start,end,total,paid,closed],j)=>{
    if(user===BigInt(who)&&closed===0n)positions.push({id:id+BigInt(j),n,end})
   })
  }
  for(let i=0;i<positions.length;i+=10)await Promise.all(positions.slice(i,i+10).map(async r=>r.due=await one(T,'d1d58b25',r.id)))
 }
 const [again,liquid]=await Promise.all([rpc('eth_getBlockByNumber',tag,false),BigInt(impl)===v2?call(V,'1a686502'):[]]);if(again.hash!==head.hash)throw Error()
 return {who,tag,now,end,balance,allow,hot,flex,earned,positions,f,t,liquid:liquid[1]||0n,stage:BigInt(impl)!==v2?'pending':f.vault!==BigInt(V)||t.vault!==BigInt(V)?'bind':vp?'paused':''}
}
async function refresh(reset=false){
 const id=++seq,who=wallet
 if(reset){flow=0;done=false;minBlock=0n;if(ratio){input.value='';ratio=0;details()}context++;withdrawRatio=0;draft=null;notice='';snap=null;bad=false;$('pilotMsg').textContent='';paint()}
 if(network!==56)return
 for(const url of ['https://bsc-rpc.publicnode.com','https://bsc-dataseed.bnbchain.org']){
  try{
   const s=await read(url,who)
   if(id!==seq||who!==wallet||network!==56)return
   snap=s;bad=false;paint();return s
  }catch{if(id!==seq)return}
 }
 if(id===seq){bad=true;paint()}
}
function status(s){
 if(network!==56)return 'BSC · 56'
 if(bad)return val('retry')
 if(!s)return 'BSC · …'
 if(s.stage)return val(s.stage)
 const b=term?s.t:s.f
 return b.paused||(!term&&s.now>=s.end)||!b.reserve?val('paused'):'BSC · 56'
}
function can(s,n){
 if(!s||bad||Date.now()/1000-Number(s.now)>120||s.stage||!wallet||wallet!==s.who||network!==56||!n||n>s.balance)return false
 const b=term?s.t:s.f
 const cost=n*BigInt(rates[term])*BigInt(months[term])/120000n
 return !b.paused&&n<=b.left&&b.reserve>0n&&(term?cost>0n&&cost<=b.reserve:s.now<s.end)
}
Object.assign(t,{
 stages:'檢查金額/授權 USDT/授權上鏈/確認儲蓄/儲蓄上鏈|Check amount/Approve USDT/Approval on-chain/Confirm deposit/Deposit on-chain|金額確認/USDT承認/承認反映/入金確認/入金反映|금액 확인/USDT 승인/승인 처리/예치 확인/예치 처리|Kiểm tra/Duyệt USDT/Ghi nhận duyệt/Xác nhận gửi/Ghi nhận gửi|ตรวจยอด/อนุมัติ USDT/บันทึกอนุมัติ/ยืนยันฝาก/บันทึกเงินฝาก|Semak amaun/Lulus USDT/Rekod kelulusan/Sahkan deposit/Rekod deposit|Cek jumlah/Setujui USDT/Catat persetujuan/Konfirmasi setoran/Catat setoran|Сумма/Разрешение USDT/Запись разрешения/Внесение/Запись вклада',
 signNow:'請在錢包確認|Confirm in wallet|ウォレットで確認|지갑에서 확인|Xác nhận trong ví|ยืนยันในกระเป๋า|Sahkan dalam dompet|Konfirmasi di dompet|Подтвердите в кошельке',
 miningTx:'等待鏈上確認|Waiting for block confirmation|ブロック承認待ち|블록 확인 대기|Chờ xác nhận khối|รอยืนยันบล็อก|Menunggu pengesahan blok|Menunggu konfirmasi blok|Ожидание блока',
 authorized:'已授權，尚未存入|Approved · Deposit not sent yet|承認済み・未入金|승인 완료 · 예치 전|Đã duyệt · Chưa gửi|อนุมัติแล้ว ยังไม่ฝาก|Diluluskan · Belum didepositkan|Disetujui · Belum disetor|Разрешено · Вклад ещё не внесён',
 deposited:'儲蓄成功|Deposit confirmed|入金完了|예치 완료|Đã gửi|ฝากสำเร็จ|Deposit berjaya|Setoran berhasil|Вклад зачислен',
 updating:'正在同步餘額|Updating balance|残高更新中|잔액 갱신 중|Đang cập nhật|กำลังอัปเดต|Mengemas kini|Memperbarui saldo|Обновление баланса'
})
let flow=0,done=false,minBlock=0n
function resetFlow(){
 if(sending)return
 flow=0;done=false;$('pilotMsg').textContent=''
}
function depositControl(s,n){
 const approved=s.allow>=n,stale=BigInt(s.tag)<minBlock
 const enabled=!sending&&!done&&!stale&&can(s,n)
 const i=flow||(stale?3:enabled?(approved?4:2):1)
 const names=val('stages').split('/')
 const title=done?val('deposited'):flow===1?names[0]:flow===2||flow===4?val('signNow'):flow===3||flow===5?val('miningTx'):stale?val('updating'):val(approved?'deposit':'approve')
 const icon=enabled?'<svg aria-hidden="true" viewBox="0 0 24 24"><path d="M3 12h17m-7-7 7 7-7 7"/></svg>':!done&&(flow||stale)?'<i aria-hidden="true"></i>':''
 return '<div class="progress56" aria-live="polite"><div aria-hidden="true">'+names.map((_,j)=>'<span class="'+(j+1<i||done?'passed':j+1===i?'now':'')+'">'+(j+1)+'</span>').join('')+'</div>'+
 '<small>'+i+' / 5 · '+names[i-1]+'</small>'+
 '<button type="button" class="sa56" data-do="'+(approved?'deposit':'approve')+'" '+(enabled?'':'disabled')+'>'+icon+title+'</button></div>'
}
const withdrawalAmount=(max,percent)=>max*BigInt(percent)/100n
let withdrawRatio=0,draft=null,notice='',context=0
function paint(){
 input.disabled=sending
 document.querySelectorAll('[data-plan]').forEach(x=>x.disabled=sending)
 const old=$('principal56'),focused=old&&old===document.activeElement
 const cursor=focused?old.selectionStart:0
 const s=snap,b=s&&(term?s.t:s.f),n=amount(),ready=!bad&&!sending&&s&&s.who===wallet&&!s.stage.startsWith('pending')&&s.stage!=='bind'
 const balance=currentBalance(s)?s.balance:0n
 if(ratio&&(!balance||presetMillis(balance,ratio)*10n**15n!==n))ratio=0
 for(const btn of ratios){
  btn.disabled=sending||!presetMillis(balance,btn.dataset.ratio)
  btn.setAttribute('aria-pressed',String(Number(btn.dataset.ratio)===ratio))
 }
 const act=(k,off=false,id='')=>'<button type="button" class="sa56" data-do="'+k+'" data-id="'+id+'" '+(sending||off?'disabled':'')+'>'+val(k)+'</button>'
 const tag=(i,name)=>'<span>'+glyph56(i)+name+'</span>'
 const moneyIf=x=>s&&wallet?money(x):'—'
 const max=s&&s.flex<s.liquid?s.flex:s?.liquid
 const fixed=s?.positions.reduce((v,r)=>v+r.n,0n),due=s?.positions.reduce((v,r)=>v+r.due,0n)
 $('saveRules').querySelector('summary').textContent=val('rules')
 $('saveGuide').innerHTML=tag('time',val('claim'))+tag(term?'lock':'unlock',val(term?'locked':'anytime'))
 $('pilot').innerHTML=network!==56?'<button class="sa56" data-do="switch">BNB Smart Chain ↗</button>':
 '<div class="chain56">'+tag('vault',status(s))+(bad?'<button data-do="retry">↻</button>':s?'<a target="_blank" rel="noopener" href="'+explorer+'block/'+Number(s.tag)+'">#'+Number(s.tag)+' ↗</a>':'')+'</div>'+
 (s?row56(val('budget'),money(b.reserve))+row56(val('pool'),money(s.hot))+
 (!term&&s.end?row56(val('cutoff'),new Date(Number(s.end)*1000).toLocaleString()):'')+
 (wallet?row56(glyph56('wallet')+' '+short(s.who),money(s.balance)):'')+'<small>'+new Date(Number(s.now)*1000).toLocaleString()+'</small>':'')+
 '<div class="refs56">'+link(F,val('flex'))+link(T,val('fixed'))+link(V,'Vault')+'</div>'+
 (wallet&&s&&!s.stage&&n?'<small>'+exact(n)+' USDT · '+(s.allow<n?'Vault '+link(V,short(V)):term?months[term]+' '+val('month'):val('flex'))+'</small>':'')+
 (ready&&currentBalance(s)&&!s.stage&&!b.paused&&(n>s.balance||n>b.left)?'<div class="lowBalance56" role="status">'+val(n>s.balance?'lowBalance':'unavailableAmount')+'</div>':'')+
 (!wallet?act('connect'):s&&!s.stage&&!b.paused?depositControl(s,n):'')
 $('mySavings').innerHTML='<div class="tag">'+glyph56('vault')+' USDT / BSC · 56</div><div class="fundTitle"><b>'+val('mine')+'</b><small>'+status(s)+'</small></div>'+
 '<div class="metrics56">'+metric56('unlock',val('flex'),moneyIf(s?.flex))+metric56('calendar',val('fixed'),moneyIf(fixed))+'</div>'+
 row56(tag('wallet',val('principal')),moneyIf(s&&s.flex+fixed))+row56(tag('earn',val('earned')),moneyIf(s&&s.earned+due))+
 (s&&wallet?((s.flex||s.earned)?'<div class="position56">'+val('flex')+row56(val('earned'),money(s.earned)) +
 (s.flex?row56(val('availableNow'),money(max,18))+
 '<label class="amount56">'+val('withdraw')+'<input inputmode="decimal" id="principal56" autocomplete="off" '+(!ready||!max?'disabled':'')+'> USDT</label><div id="withdrawRatios"></div>':'')+
 act('collect',!ready||!s.earned)+act('withdraw',!ready||!s.flex)+act('both',!ready||!s.flex||!s.earned)+
 '<small class="steps56">'+val('twoTx')+'</small>'+'</div>':'')+
 s.positions.map(r=>'<div class="position56">'+row56(val('fixed')+' #'+r.id,money(r.n))+row56(val('earned'),money(r.due))+row56(val('unlock'),'<span data-end="'+r.end+'"></span>')+act('collect',!ready||!r.due,r.id)+act(r.due?'both':'withdraw',!ready||s.now<r.end,r.id)+'</div>').join(''):'')+
 '<div class="guide56">'+tag('trend',val('claim'))+tag('lock',val('fixed')+' · '+val('locked'))+'</div><div id="positionMsg" role="status"></div>'+
 '<a class="btn" href="#save">'+val('compare')+' ↗</a>'
 $('positionMsg').innerHTML=notice
 const el=$('principal56')
 if(el){
  if(!max){draft=null;withdrawRatio=0}
  if(withdrawRatio&&draft!==exact(withdrawalAmount(max,withdrawRatio)))withdrawRatio=0
  el.value=draft??(max===s.flex?exact(max):'')
  el.placeholder='0.00'
  const presets=$('withdrawRatios')
  for(const source of ratios){
   const percent=Number(source.dataset.ratio)
   const btn=document.createElement('button')
   btn.type='button';btn.textContent=percent+'%';btn.dataset.percent=percent
   btn.disabled=!ready||!currentBalance(s)||!withdrawalAmount(max,percent)
   btn.onclick=()=>{
    if(sending||snap!==s||!currentBalance(s)){paint();return}
    withdrawRatio=percent
    draft=el.value=exact(withdrawalAmount(max,percent))
    validate()
   }
   presets.append(btn)
  }
  el.oninput=()=>{withdrawRatio=0;draft=el.value;validate()}
  function validate(){
   for(const btn of presets.children)btn.setAttribute('aria-pressed',String(Number(btn.dataset.percent)===withdrawRatio))
   const x=amount(el)
   el.setAttribute('aria-invalid',String(!!el.value&&(!x||x>s.flex)))
   for(const k of ['withdraw','both'])$('mySavings').querySelector('[data-id=""][data-do="'+k+'"]').disabled=!ready||(!x&&!!max)||x>s.flex||(k==='both'&&!s.earned)
  }
  validate()
  if(focused&&!sending){el.focus({preventScroll:true});el.setSelectionRange(cursor,cursor)}
 }
 tick()
}
function tick(){
 document.querySelectorAll('[data-end]').forEach(x=>{
 const left=Math.max(0,Number(x.dataset.end)-Math.floor(Date.now()/1000))
 x.textContent=Math.floor(left/86400)+'d '+[3600,60,1].map((u,i)=>String(Math.floor(left/u)%(i?60:24)).padStart(2,'0')).join(':')
 })
}
const exact=n=>(n/10n**18n)+'.'+String(n%10n**18n).padStart(18,'0').replace(/0+$/,'').padEnd(1,'0')
async function action(e){
 const btn=e.target.closest('[data-do]')
 if(!btn||sending)return
 const {do:k,id}=btn.dataset
 if(k==='switch')return $('net56').click()
 if(k==='connect')return $('walletBtn').click()
 if(k==='retry')return refresh()
 const user=wallet,p=provider,n=amount(),choice=term,account=btn.closest('#mySavings'),msg=()=>$(account?'positionMsg':'pilotMsg')
 const version=context,x0=$('principal56')?amount($('principal56')):0n
 const check=async()=>{
  const [addr,chain]=await Promise.all(['eth_accounts','eth_chainId'].map(method=>p.request({method})))
  if(provider!==p||wallet!==user||addr[0]?.toLowerCase()!==user||+chain!==56||network!==56||context!==version||(!account&&(term!==choice||amount()!==n)))throw Error()
 }
 function advance(i){
  if(!account&&context===version){flow=i;paint()}
 }
 let hash='',paid=false,step='',outcome='ok'
 const receipts=[]
 notice=''
 async function send(to,cal,title){
  step=title
  const tx={from:user,to,data:cal,value:'0x0'}
  await check()
  await p.request({method:'eth_call',params:[tx,'latest']})
  await check()
  advance(k==='approve'?2:4)
  if(account)msg().textContent=step+' …'
  const h=await p.request({method:'eth_sendTransaction',params:[{...tx,chainId:'0x38'}]})
  if(!/^0x[a-f0-9]{64}$/i.test(h))throw Error()
  hash=h;receipts.push(h);advance(k==='approve'?3:5)
  for(let i=0;i<40;i++){
   if(context!==version)throw Error()
   msg().textContent=(account?step+' … ':'')+short(hash)
   await new Promise(r=>setTimeout(r,2000))
   const r=await p.request({method:'eth_getTransactionReceipt',params:[hash]})
   if(!r)continue
   if(r.from?.toLowerCase()!==user||r.to?.toLowerCase()!==to.toLowerCase()||r.transactionHash?.toLowerCase()!==hash.toLowerCase())throw Error()
   hash=''
   if(+r.status!==1)throw Error()
   if(!account&&context===version&&r.blockNumber)minBlock=BigInt(r.blockNumber)
   return
  }
  throw Error()
 }
 sending=true;if(!account)flow=1;paint();msg().textContent=account?'…':''
 try{
  const s=await refresh()
  if(!s||s.who!==user||(!account&&BigInt(s.tag)<minBlock)||['pending','bind'].includes(s.stage))throw Error()
  await check()
  let to,cal,label
  if(k==='deposit'||k==='approve'){
   if(!can(s,n)||((s.allow<n)!==(k==='approve')))throw Error()
   to=k==='approve'?U:term?T:F
   cal=k==='approve'?data('095ea7b3',V,n):term?data('00aeef8a',n,months[term],rates[term]):data('e2bbb158',n,s.end)
   label=exact(n)+' USDT · '+(term?months[term]+' '+val('month'):val('flex'))+' · APR '+rates[term]/100+'%\n'+(k==='approve'?'Vault '+V:val('liquidity'))
  }else{
   const r=id?s.positions.find(x=>x.id===BigInt(id)):null
   if(id&&!r)throw Error()
   to=r?T:F
   if(k==='collect'){
    const due=r?r.due:s.earned
    if(!due)throw Error()
    cal=r?data('379607f5',r.id):data('4e71d92d');label='≈ '+exact(due)+' USDT'
   }else if(k==='withdraw'||k==='both'){
    const x=r?r.n:x0
    if((r?s.now<r.end:x>s.flex)||(!r&&k==='both'&&!s.earned))throw Error()
    if(x>s.liquid||(!x&&s.flex&&!s.liquid)){
     outcome='liquidity'
     notify(val(outcome))
     return
    }
    if(!x)throw Error()
    cal=r?data('db006a75',r.id):data('2e1a7d4d',x)
    label=exact(x)+' USDT'
   }else throw Error()
  }
  const pair=k==='both'&&!id
  await send(to,cal,(pair?'1/2 '+val('withdraw'):val(k))+' · '+label)
  if(!id&&(pair||k==='withdraw')&&context===version){withdrawRatio=0;draft=null}
  if(pair){
   paid=true
   await send(F,data('4e71d92d'),'2/2 '+val('collect'))
  }
 }catch{outcome=hash?'waitingTx':paid?'partial':'fail'}
 finally{
  if(receipts.length){
   await refresh()
   if(!account&&context===version&&outcome==='ok'){
    if(snap&&BigInt(snap.tag)<minBlock){flow=0;paint()}
    for(let j=0;j<4&&snap&&BigInt(snap.tag)<minBlock;j++){
     await new Promise(resolve=>setTimeout(resolve,1300))
     if(context!==version)break
     await refresh()
    }
   }
  }
  sending=false
  if(context===version){
   if(!account){
    done=outcome==='ok'&&k==='deposit'
    flow=done?5:0
    if(done){input.value='';ratio=0;details()}
   }
   const result=val(!account&&outcome==='ok'?(done?'deposited':'authorized'):outcome)+' '+receipts.map(h=>'<a target="_blank" rel="noopener" href="'+explorer+'tx/'+h+'">'+short(h)+' ↗</a>').join(' ')
   if(account)notice=outcome==='liquidity'?'':result
   else msg().innerHTML=result
  }
  paint()
 }
}
for(const id of ['pilot','mySavings'])$(id).addEventListener('click',action)
new MutationObserver(render).observe(document.documentElement,{attributes:true,attributeFilter:['lang']})
window.addEventListener('savingsContext',()=>refresh(true))
setInterval(tick,1000)
setInterval(()=>{if(!document.hidden&&!sending)refresh()},60000)
document.addEventListener('visibilitychange',()=>{if(!document.hidden&&!sending)refresh()})
render();refresh(true)
})()
