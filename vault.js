// Local V0.1 fixtures. Never use this adapter to quote or submit a transaction.
const VaultDemo = (() => {
  const labels = {
    title:'BEM 小金庫|BEM Vaults|BEM 金庫|BEM 금고|Kho BEM|คลัง BEM|Peti BEM|Brankas BEM|Хранилища BEM',
    intro:'抵押期間繼續挖礦，在個人中心單獨領取 BEM，無需解鎖礦機。|Keep mining while you borrow. Claim BEM in your account without unlocking your NFT.|担保中も採掘を続け、NFT を解除せずにアカウントから BEM を受け取れます。|담보 기간에도 채굴하고 NFT 잠금 해제 없이 계정에서 BEM을 받으세요.|Tiếp tục đào khi vay. Nhận BEM trong tài khoản mà không cần mở khóa NFT.|ขุดต่อระหว่างกู้ รับ BEM ในบัญชีโดยไม่ต้องปลดล็อก NFT|Terus melombong semasa meminjam. Tuntut BEM dalam akaun tanpa membuka kunci NFT.|Terus menambang saat meminjam. Klaim BEM di akun tanpa membuka kunci NFT.|Майнинг продолжается. Получайте BEM в личном кабинете без разблокировки NFT.',
    open:'查看小金庫|View vaults|金庫を見る|금고 보기|Xem kho|ดูคลัง|Lihat peti|Lihat brankas|Открыть',
    daily:'預計日產|Est. per day|推定日産|예상 일일 채굴량|Dự kiến mỗi ngày|ประมาณต่อวัน|Anggaran sehari|Estimasi per hari|Прогноз в сутки',
    pending:'PoD 待領（估算）|Pending at PoD (est.)|PoD 未受取（推定）|PoD 대기 (예상)|Chờ PoD (ước tính)|รอ PoD โดยประมาณ|Menunggu PoD (anggaran)|Tertunda di PoD (est.)|Ожидается в PoD',
    balance:'金庫已到賬|In vault|金庫残高|금고 잔액|Trong kho|ในคลัง|Dalam peti|Di brankas|В хранилище',
    total:'預計可領合計|Est. claimable|受取可能額（推定）|예상 수령액|Ước tính có thể nhận|คาดว่าจะรับได้|Anggaran tuntutan|Estimasi klaim|Доступно (оценка)',
    paid:'累計已提取|Total claimed|受取済み|누적 수령액|Đã nhận|รับแล้ว|Telah dituntut|Sudah diklaim|Получено',
    locked:'抵押中礦機|Locked miners|担保中の採掘機|담보 채굴기|Máy đang thế chấp|เครื่องที่ล็อก|Pelombong dikunci|Penambang terkunci|В залоге',
    claim:'提取 BEM|Claim BEM|BEM を受け取る|BEM 받기|Nhận BEM|รับ BEM|Tuntut BEM|Klaim BEM|Получить BEM',
    withdraw:'只提已到賬|Withdraw vault balance|残高のみ引き出す|잔액만 출금|Chỉ rút số dư|ถอนเฉพาะยอดในคลัง|Keluarkan baki|Tarik saldo saja|Вывести остаток',
    refresh:'刷新收益|Refresh|更新|새로고침|Cập nhật|รีเฟรช|Muat semula|Segarkan|Обновить',
    history:'詳情與記錄|Details & activity|詳細と履歴|상세 및 내역|Chi tiết và lịch sử|รายละเอียดและประวัติ|Butiran dan aktiviti|Detail dan riwayat|Детали и история',
    closed:'已還款 · NFT 已歸還|Repaid · NFT returned|返済済み · NFT 返却|상환 완료 · NFT 반환|Đã trả nợ và hoàn NFT|ชำระแล้ว · คืน NFT|Dibayar · NFT dipulangkan|Lunas · NFT kembali|Погашено · NFT возвращён',
    mining:'已驗證 · 挖礦中|Verified · Mining|認証済み · 採掘中|인증됨 · 채굴 중|Đã xác minh · Đang đào|ยืนยันแล้ว · กำลังขุด|Disahkan · Melombong|Terverifikasi · Menambang|Проверено · Майнинг',
    reference:'參考估值|Reference value|参考評価額|참고 가치|Giá tham khảo|มูลค่าอ้างอิง|Nilai rujukan|Nilai referensi|Ориентир',
    haircut:'示例折扣|Sample discount|割引例|할인 예시|Chiết khấu mẫu|ตัวอย่างส่วนลด|Contoh diskaun|Contoh diskon|Пример скидки',
    note:'每筆抵押獨立建庫。收益歸借款人，不抵扣本息。|One vault per NFT. Rewards go to the borrower and do not reduce the debt.|NFT ごとに金庫を作成。報酬は借り手に帰属し、返済には充当されません。|NFT별 금고가 생성됩니다. 보상은 차입자에게 지급되며 부채에서 차감되지 않습니다.|Mỗi NFT có một kho. Thưởng thuộc người vay, không trừ nợ.|หนึ่งคลังต่อ NFT รางวัลเป็นของผู้กู้ ไม่หักหนี้|Satu peti setiap NFT. Ganjaran milik peminjam dan tidak mengurangkan hutang.|Satu brankas per NFT. Imbalan milik peminjam dan tidak mengurangi utang.|Для каждого NFT своё хранилище. Награды получает заёмщик, долг не уменьшается.',
    only:'僅限 BSC 示例錢包，未連接鏈上金庫。|BSC demo wallets only. No live vault connected.|BSC デモウォレット専用。実際の金庫は未接続です。|BSC 데모 지갑 전용입니다. 실제 금고 미연결.|Chỉ ví thử nghiệm BSC. Chưa kết nối kho thật.|เฉพาะกระเป๋าทดลอง BSC ยังไม่เชื่อมต่อคลังจริง|Dompet demo BSC sahaja. Tiada peti sebenar disambungkan.|Hanya dompet demo BSC. Brankas asli belum terhubung.|Только демокошельки BSC. Реальные хранилища не подключены.',
    settled:'轉入金庫|Received in vault|金庫に入金|금고 입금|Đã vào kho|เข้าคลัง|Masuk ke peti|Masuk brankas|Зачислено',
    archive:'已結清|Archived|履歴|종료됨|Đã tất toán|ปิดแล้ว|Arkib|Arsip|Архив'
  };
  const v=k=>labels[k].split('|')[lang];
  const ids=[12038,7268], rates=[870000,1310000], scale=1e8;
  const quote=i=>rates[i]/scale*8*market.price.BNB*0.8;
  const bem=n=>fmt(n/scale)+' BEM';
  function snapshot(p,time){
    const daily=p.closed?0:rates[p.rig];
    const pending=Math.max(0,Math.floor((time-p.start)/86400000*daily)-(p.collected||0));
    const balance=p.balance||0;
    return {daily,pending,balance,total:pending+balance,paid:p.paid||0};
  }
  function collect(p,time,action){
    const s=snapshot(p,time),amount=action==='withdraw'?s.balance:s.total;
    if(!amount)return 0;
    if(action!=='withdraw'&&s.pending){
      p.collected=(p.collected||0)+s.pending;
      p.balance=s.total;
      (p.events??=[]).push({action:'settled',time,amount:s.pending});
    }
    if(action!=='settled'){
      p.balance=0;
      p.paid=s.paid+amount;
      (p.events??=[]).push({action,time,amount});
    }
    return amount;
  }
  return {v,ids,rates,quote,bem,snapshot,collect};
})();
