;(() => {
'use strict';

// Historical reference snapshot verified on 2026-12-31T08:54:12Z (NOT a live quote).
const SNAPSHOT_ISO = '2026-12-31T08:54:12Z';
const SNAPSHOT_MS = Date.parse(SNAPSHOT_ISO);
const STALE_MS = 15 * 60 * 1000;      // Quotes older than 15 minutes are stale and pause current-quote simulation.
const FUTURE_SKEW_MS = 60 * 1000;     // Reject timestamps more than 60 seconds in the future.
const COINGECKO_API = 'https://api.coingecko.com/api/v3/simple/price?ids=bitcoin,ethereum,binancecoin,solana&vs_currencies=usd&include_last_updated_at=true';

// Illustrative preview-only parameters (distinct from BEM miner 70% LTV / 8% APR; NOT finalized mainnet terms).
// Each asset owns an independent quote record { value, source, timestampMs, reason }.
const ASSETS = [
  {
    id: 'btc',
    symbol: 'BTC',
    name: 'Bitcoin',
    cgId: 'bitcoin',
    icon: './icons/btc.svg',
    accent: '#f7931a',
    defaultQty: 0.5,
    presets: [0.1, 0.5, 1, 2],
    snapshotPrice: 51012.00,
    snapshotTimeMs: SNAPSHOT_MS,
    hypotheticalPrice: 51012.00,
    maxLtv: 65,
    defaultLtv: 45,
    liqLtv: 78,
    apr: 4.80,
    nativeChainKey: 'chainBtc',
    wrappedStatusKey: 'wrapBtc',
    evmSupportKey: 'evmBtc',
    quote: { value: 51012.00, source: 'snapshot', timestampMs: SNAPSHOT_MS, reason: '' }
  },
  {
    id: 'eth',
    symbol: 'ETH',
    name: 'Ethereum',
    cgId: 'ethereum',
    icon: './icons/eth.svg',
    accent: '#627eea',
    defaultQty: 5,
    presets: [1, 5, 10, 25],
    snapshotPrice: 1636.14,
    snapshotTimeMs: SNAPSHOT_MS,
    hypotheticalPrice: 1636.14,
    maxLtv: 62,
    defaultLtv: 45,
    liqLtv: 76,
    apr: 5.20,
    nativeChainKey: 'chainEth',
    wrappedStatusKey: 'wrapEth',
    evmSupportKey: 'evmEth',
    quote: { value: 1636.14, source: 'snapshot', timestampMs: SNAPSHOT_MS, reason: '' }
  },
  {
    id: 'bnb',
    symbol: 'BNB',
    name: 'BNB',
    cgId: 'binancecoin',
    icon: './icons/bnb.svg',
    accent: '#f0b90b',
    defaultQty: 20,
    presets: [5, 20, 50, 100],
    snapshotPrice: 474.23,
    snapshotTimeMs: SNAPSHOT_MS,
    hypotheticalPrice: 474.23,
    maxLtv: 58,
    defaultLtv: 40,
    liqLtv: 72,
    apr: 6.00,
    nativeChainKey: 'chainBnb',
    wrappedStatusKey: 'wrapBnb',
    evmSupportKey: 'evmBnb',
    quote: { value: 474.23, source: 'snapshot', timestampMs: SNAPSHOT_MS, reason: '' }
  },
  {
    id: 'sol',
    symbol: 'SOL',
    name: 'Solana',
    cgId: 'solana',
    icon: './icons/sol.svg',
    accent: '#14f195',
    defaultQty: 100,
    presets: [20, 50, 100, 500],
    snapshotPrice: 60.82,
    snapshotTimeMs: SNAPSHOT_MS,
    hypotheticalPrice: 60.82,
    maxLtv: 50,
    defaultLtv: 35,
    liqLtv: 66,
    apr: 7.40,
    nativeChainKey: 'chainSol',
    wrappedStatusKey: 'wrapSol',
    evmSupportKey: 'evmSol',
    quote: { value: 60.82, source: 'snapshot', timestampMs: SNAPSHOT_MS, reason: '' }
  }
];

// 9-language dictionary: zh | en | ja | ko | vi | th | ms | id | ru
const COPY = {
  previewBadge: '測試預覽|Test Preview|テストプレビュー|테스트 미리보기|Xem trước|พรีวิวทดสอบ|Pratonton Ujian|Pratinjau Uji|Тест-превью',
  notLiveBadge: '未正式支援 · 預覽|Not Live · Preview|未対応・プレビュー|미지원 · 미리보기|Chưa mở · Xem trước|ยังไม่เปิดจริง · พรีวิว|Belum Rasmi · Pratonton|Belum Resmi · Pratinjau|Не запущено · Превью',
  entryTag: 'MAJOR ASSETS / PREVIEW|MAJOR ASSETS / PREVIEW|主要資産 / プレビュー|주요 자산 / 미리보기|TÀI SẢN CHÍNH / XEM TRƯỚC|สินทรัพย์หลัก / พรีวิว|ASET UTAMA / PRATONTON|ASET UTAMA / PRATINJAU|ОСНОВНЫЕ АКТИВЫ / ПРЕВЬЮ',
  entryTitle: '主流資產抵押借貸（試算預覽）|Major Asset Collateral Lending (Preview)|主要資産の担保借入（試算プレビュー）|주요 자산 담보 대출 (미리보기)|Vay thế chấp tài sản chính (Xem trước)|สินเชื่อค้ำประกันสินทรัพย์หลัก (พรีวิว)|Pinjaman Cagaran Aset Utama (Pratonton)|Pinjaman Agunan Aset Utama (Pratinjau)|Займы под основные активы (Превью)',
  entryDesc: '探索 BTC、ETH、BNB、SOL 抵押試算。當前僅為前端預覽介面：初始價格為歷史參考快照（非即時報價），各幣種獨立驗證時間戳與有效性，所有 LTV、年利率與清算參數皆為示例，不發起交易或簽名。|Explore BTC, ETH, BNB, and SOL collateral simulations. Frontend preview only: initial prices are historical reference snapshots (not live), each asset validates its own timestamp independently, all LTV/APR/liquidation numbers are examples, and no transactions or signing occur.|BTC・ETH・BNB・SOL の担保試算をプレビュー。初期価格は履歴スナップショット（リアルタイムではありません）で、各資産が個別に時刻と有効性を検証します。取引・署名は行いません。|BTC, ETH, BNB, SOL 담보 시뮬레이션 미리보기입니다. 초기 시세는 과거 참고 스냅샷(실시간 아님)이며 자산별로 독립 검증합니다. 모든 수치는 예시이며 거래나 서명이 발생하지 않습니다.|Khám phá mô phỏng thế chấp BTC, ETH, BNB, SOL. Bản xem trước: giá ban đầu là ảnh chụp lịch sử (không phải trực tiếp), mỗi tài sản tự xác thực dấu thời gian riêng. Không gửi giao dịch hay ký ví.|สำรวจการจำลองค้ำประกัน BTC, ETH, BNB, SOL ราคาเริ่มต้นเป็นภาพอ้างอิงย้อนหลัง (ไม่ใช่ราคาสด) แต่ละเหรียญตรวจสอบเวลาแยกอิสระ ไม่ส่งธุรกรรมหรือขอลงนาม|Terokai simulasi cagaran BTC, ETH, BNB, SOL. Harga awal ialah petikan sejarah (bukan langsung), setiap aset mengesahkan cap masa secara berasingan. Tiada transaksi atau tandatangan.|Jelajahi simulasi agunan BTC, ETH, BNB, SOL. Harga awal adalah cuplikan historis (bukan langsung), tiap aset memvalidasi stempel waktu sendiri. Tanpa transaksi atau tanda tangan.|Предпросмотр залога BTC, ETH, BNB, SOL. Исходные цены — исторический снимок (не live), каждый актив проверяет свой timestamp отдельно. Без транзакций и подписей.',
  refPrice: '參考價 (USD)|Ref. price (USD)|参考価格 (USD)|참고 시세 (USD)|Giá tham khảo (USD)|ราคาอ้างอิง (USD)|Harga rujukan (USD)|Harga referensi (USD)|Ориентир (USD)',
  exampleLtv: '示例上限 LTV|Example max LTV|例示上限 LTV|예시 최대 LTV|LTV tối đa (mẫu)|LTV สูงสุด (ตัวอย่าง)|LTV maks. (contoh)|LTV maks. (contoh)|Макс. LTV (пример)',
  exampleApr: '示例年利率|Example APR|例示年利|예시 연이율|APR mẫu|APR ตัวอย่าง|APR contoh|APR contoh|Пример APR',
  openSim: '進入抵押試算|Open simulator|試算を開く|시뮬레이터 열기|Mở mô phỏng|เปิดเครื่องคำนวณ|Buka simulasi|Buka simulator|Открыть расчёт',
  entryFoot: '初始僅顯示歷史參考快照（非即時報價）；詳情頁可按單幣獨立刷新公開報價或切換至純假設試算案例。估值以 USD 計價，借款 USDT 假設 1 USDT ≈ 1 USD。|Initial values show historical reference snapshots (not live). In the detail view, refresh public quotes per asset or switch to a pure hypothetical example. Valuation is in USD; USDT borrow assumes 1 USDT ≈ 1 USD.|初期値は履歴参考スナップショット（リアルタイム不可）。詳細画面で資産ごとの公開価格を更新するか純仮定ケースに切替可能です。評価額は USD、借入 USDT は 1 USDT ≈ 1 USD を仮定します。|초기값은 과거 참고 스냅샷(실시간 아님)입니다. 상세 화면에서 자산별 공개 시세를 갱신하거나 순수 가정 사례로 전환할 수 있습니다. 평가는 USD, USDT 대출은 1 USDT ≈ 1 USD를 가정합니다.|Giá trị ban đầu là ảnh chụp lịch sử (không phải giá trực tiếp). Ở trang chi tiết có thể làm mới báo giá từng đồng hoặc chuyển sang trường hợp giả định thuần túy. Định giá bằng USD; vay USDT giả định 1 USDT ≈ 1 USD.|ค่าเริ่มต้นเป็นภาพอ้างอิงย้อนหลัง (ไม่ใช่ราคาสด) ในหน้ารายละเอียดสามารถรีเฟรชราคาแยกตามเหรียญหรือสลับเป็นกรณีสมมติล้วนได้ ประเมินมูลค่าเป็น USD และยอดกู้ USDT สมมติ 1 USDT ≈ 1 USD|Nilai awal ialah petikan rujukan sejarah (bukan langsung). Di halaman butiran anda boleh muat semula sebut harga setiap aset atau tukar ke kes andaian tulen. Penilaian dalam USD; pinjaman USDT mengandaikan 1 USDT ≈ 1 USD.|Nilai awal adalah cuplikan historis (bukan langsung). Di halaman detail, segarkan kuotasi tiap aset atau beralih ke contoh hipotesis murni. Valuasi dalam USD; pinjaman USDT mengasumsikan 1 USDT ≈ 1 USD.|Исходные цены — исторический снимок (не live). На странице расчёта можно обновить котировки по каждому активу или переключиться на чисто гипотетический пример. Оценка в USD; заём USDT предполагает 1 USDT ≈ 1 USD.',
  backBorrow: '← 返回抵押借貸|← Back to Borrow|← 担保借入へ戻る|← 담보 대출로 돌아가기|← Quay lại Vay thế chấp|← กลับไปหน้ากู้ยืม|← Kembali ke Pinjaman|← Kembali ke Pinjaman|← Назад к займам',
  detailTitle: '主流資產抵押試算詳情|Major Asset Collateral Simulator|主要資産の担保試算詳細|주요 자산 담보 시뮬레이션|Chi tiết mô phỏng thế chấp|รายละเอียดจำลองการค้ำประกัน|Butiran Simulasi Cagaran|Detail Simulasi Agunan|Калькулятор залога активов',
  warnTitle: '測試 / 預覽模式 · 該資產尚未正式支援主網抵押借貸|Test / Preview Mode · Not Yet Supported on Mainnet|テスト／プレビュー表示 · メインネット担保借入は未対応|테스트 / 미리보기 · 메인넷 담보 대출 미지원 자산|Chế độ Thử nghiệm / Xem trước · Chưa hỗ trợ trên Mainnet|โหมดทดสอบ / พรีวิว · ยังไม่รองรับบนเมนเน็ตจริง|Mod Ujian / Pratonton · Belum Disokong di Mainnet|Mode Uji / Pratinjau · Belum Didukung di Mainnet|Тест / Превью · Актив ещё не поддерживается в мейннете',
  warnBody: '所有參數（LTV、年利率、清算閾值）僅為試算示例，不代表已確定主網條款，亦未沿用原礦機 70% 抵押率。現時報價超過 15 分鐘、缺失或時間戳異常將自動暫停試算；估值以 USD 計價，借款 USDT 僅作 1 USDT ≈ 1 USD 近似換算。本頁純屬前端只讀模擬：不發起交易、不請求簽名或授權、不部署合約。|All LTV, APR, and liquidation numbers are illustrative examples—not mainnet terms and not copied from miner 70% ratios. Current-quote simulation pauses automatically if a quote is missing, invalid, or older than 15 minutes. Valuation is in USD; USDT borrowing assumes 1 USDT ≈ 1 USD. Read-only preview: no transactions, signing, approvals, or contract deployment.|すべてのパラメータは例示でありメインネット条件や採掘機の 70% ルールではありません。15 分超の古い価格・欠損・異常時刻は自動で試算を停止します。評価額は USD、借入 USDT は 1 USDT ≈ 1 USD の近似仮定です。取引・署名・承認・契約配備は行いません。|모든 LTV·연이율·청산 수치는 예시이며 메인넷 조건이나 채굴기 70% 규칙이 아닙니다. 시세가 15분을 초과하거나 누락·오류 시 현재가 시뮬레이션이 자동 중지됩니다. 평가는 USD 기준이며 USDT 대출은 1 USDT ≈ 1 USD로 가정합니다. 거래·서명·승인·컨트랙트 배포는 없습니다.|Mọi thông số chỉ là ví dụ minh họa, không phải điều khoản mainnet hay tỷ lệ 70% của máy đào. Báo giá thiếu, lỗi hoặc quá 15 phút sẽ tự động tạm dừng mô phỏng hiện tại. Định giá tính bằng USD; vay USDT giả định 1 USDT ≈ 1 USD. Chỉ xem trước, không gửi giao dịch hay ký ví.|ค่าทั้งหมดเป็นเพียงตัวอย่าง ไม่ใช่เงื่อนไขเมนเน็ตหรือสัดส่วน 70% ของเครื่องขุด หากราคาหาย ผิดพลาด หรือเก่าเกิน 15 นาที ระบบจะหยุดคำนวณราคาปัจจุบันอัตโนมัติ มูลค่าคิดเป็น USD และยอดกู้ USDT สมมติ 1 USDT ≈ 1 USD พรีวิวอ่านอย่างเดียว ไม่ส่งธุรกรรมหรือลงนาม|Semua parameter hanyalah contoh, bukan terma mainnet atau kadar 70% pelombong. Simulasi semasa dijeda jika sebut harga tiada, tidak sah atau melebihi 15 minit. Penilaian dalam USD; pinjaman USDT mengandaikan 1 USDT ≈ 1 USD. Pratonton baca sahaja tanpa transaksi atau tandatangan.|Semua parameter hanya contoh, bukan ketentuan mainnet atau rasio 70% penambang. Simulasi harga saat ini otomatis dijeda jika kuotasi hilang, tidak valid, atau lewat 15 menit. Valuasi dalam USD; pinjaman USDT mengasumsikan 1 USDT ≈ 1 USD. Hanya pratinjau tanpa transaksi atau tanda tangan.|Все параметры — примеры, а не условия мейннета и не копия 70% правил майнера. При отсутствии, ошибке или устаревании котировки (>15 мин) расчёт приостанавливается. Оценка в USD; заём USDT предполагает 1 USDT ≈ 1 USD. Только превью без транзакций и подписей.',
  modeLive: '現時公開報價試算|Current Public Quote|現在公開価格で試算|현재 공개 시세 시뮬레이션|Báo giá công khai hiện tại|คำนวณด้วยราคาสาธารณะปัจจุบัน|Sebut Harga Awam Semasa|Kuotasi Publik Saat Ini|Расчёт по текущей котировке',
  modeHyp: '純假設試算案例|Pure Hypothetical Case|純仮定ケース試算|순수 가정 사례 시뮬레이션|Trường hợp giả định thuần túy|กรณีสมมติล้วน|Kes Andaian Tulen|Contoh Hipotesis Murni|Чисто гипотетический пример',
  hypBannerTitle: '純假設試算案例（非即時市價 / 非真實報價）|Pure Hypothetical Example (Not Market Price / Not Live Quote)|純仮定ケース（リアルタイム市況ではありません）|순수 가정 시뮬레이션 (실시간 시세 아님)|Trường hợp giả định thuần túy (Không phải giá thị trường)|กรณีสมมติล้วน (ไม่ใช่ราคาตลาดจริง)|Kes Andaian Tulen (Bukan Harga Pasaran)|Contoh Hipotesis Murni (Bukan Harga Pasar)|Чисто гипотетический пример (Не рыночная цена)',
  hypBannerBody: '此模式使用您指定或歷史參考的假設 USD 價格進行情境演練，不代表當前市場報價，亦不構成主網借貸條款。|This mode uses a user-defined or historical hypothetical USD price for what-if exploration. It does not represent current market prices or live lending terms.|このモードは任意または過去の仮定 USD 価格によるシミュレーションです。現在の市場価格や実契約条件ではありません。|이 모드는 사용자 지정 또는 과거 참고용 가정 USD 가격으로 시나리오를 시험합니다. 현재 시장 시세나 실제 조건이 아닙니다.|Chế độ này dùng giá USD giả định (tự nhập hoặc tham chiếu lịch sử) để thử kịch bản, không phải giá thị trường hiện tại hay điều khoản thực.|โหมดนี้ใช้ราคา USD สมมติที่กำหนดเองหรืออ้างอิงย้อนหลังเพื่อทดลองสถานการณ์ ไม่ใช่ราคาตลาดปัจจุบันหรือเงื่อนไขจริง|Mod ini menggunakan harga USD andaian untuk latihan senario, bukan harga pasaran semasa atau terma sebenar.|Mode ini memakai harga USD hipotesis untuk simulasi skenario, bukan harga pasar saat ini atau ketentuan nyata.|Режим использует заданную или историческую гипотетическую цену USD для сценариев; это не текущая рыночная цена и не условия мейннета.',
  hypPriceLabel: '假設參考價（USD · 非即時行情）|Hypothetical price (USD · Not live)|仮定参考価格（USD・非リアルタイム）|가정 참고가 (USD · 실시간 아님)|Giá giả định (USD · Không trực tiếp)|ราคาสมมติ (USD · ไม่ใช่ราคาสด)|Harga andaian (USD · Bukan langsung)|Harga hipotesis (USD · Bukan langsung)|Гипотетическая цена (USD · Не live)',
  hypPriceSeedNote: '預設帶入歷史參考價（{time}），可自行調整假設價|Pre-filled from historical ref. ({time}); editable for what-if|履歴参考値（{time}）を初期設定（編集可）|과거 참고가({time}) 기본 입력, 직접 수정 가능|Mặc định từ giá lịch sử ({time}), có thể chỉnh sửa|ตั้งต้นจากราคาอ้างอิงย้อนหลัง ({time}) แก้ไขได้|Diisi daripada rujukan sejarah ({time}), boleh diubah|Diisi dari referensi historis ({time}), dapat diubah|Заполнено из истории ({time}), можно изменить',
  tagLive: '公開即時參考|Live Public Ref|公開リアルタイム|실시간 공개 참고|Trực tiếp công khai|อ้างอิงสดสาธารณะ|Rujukan Langsung|Referensi Langsung|Текущая котировка',
  tagSnapshot: '歷史參考快照（非即時）|Historical Ref. (Not Live)|履歴参考（非リアルタイム）|과거 참고 스냅샷 (비실시간)|Ảnh chụp lịch sử (Không trực tiếp)|ภาพย้อนหลัง (ไม่ใช่ราคาสด)|Petikan Sejarah (Bukan Langsung)|Cuplikan Historis (Bukan Live)|Исторический снимок (Не live)',
  tagStale: '報價過期（>15 分鐘）|Quote Stale (>15m)|価格期限切れ（15分超）|시세 만료 (15분 초과)|Báo giá hết hạn (>15 phút)|ราคาหมดอายุ (>15 นาที)|Sebut Harga Tamat (>15m)|Kuotasi Kedaluwarsa (>15m)|Котировка устарела (>15 мин)',
  tagUnavailable: '報價不可用|Quote Unavailable|価格取得不可|시세 사용 불가|Báo giá không khả dụng|ราคาไม่พร้อมใช้งาน|Sebut Harga Tiada|Kuotasi Tidak Tersedia|Котировка недоступна',
  tagHyp: '純假設案例|Hypothetical Only|純仮定のみ|순수 가정|Chỉ giả định|สมมติเท่านั้น|Andaian Sahaja|Hanya Hipotesis|Только гипотеза',
  pausedTitle: '現時報價不可用 · 已暫停現時試算|Current Quote Unavailable · Live Simulation Paused|現在価格が利用不可・現時試算を一時停止|현재 시세 사용 불가 · 실시간 시뮬레이션 일시 중지|Báo giá hiện tại không khả dụng · Tạm dừng mô phỏng|ราคาปัจจุบันไม่พร้อมใช้งาน · หยุดการคำนวณชั่วคราว|Sebut Harga Semasa Tiada · Simulasi Dijeda|Kuotasi Saat Ini Tidak Tersedia · Simulasi Dijeda|Текущая котировка недоступна · Расчёт приостановлен',
  reasonSnapshotStale: '當前僅有歷史參考快照（{time}，已超過 15 分鐘且非即時報價），已暫停現時試算。請刷新即時報價或切換至純假設試算案例。|Only a historical reference snapshot ({time}, >15m old, not live) is loaded. Current-quote simulation is paused. Refresh live quotes or switch to Pure Hypothetical Case.|履歴参考スナップショット（{time}、15分超・非リアルタイム）のみのため現時試算を停止しています。公開価格を更新するか純仮定ケースへ切り替えてください。|과거 참고 스냅샷({time}, 15분 초과·비실시간)만 있어 현재가 시뮬레이션이 중지되었습니다. 시세를 새로고침하거나 순수 가정 사례로 전환하세요.|Chỉ có ảnh chụp lịch sử ({time}, quá 15 phút, không phải trực tiếp), đã tạm dừng mô phỏng hiện tại. Hãy làm mới báo giá hoặc chuyển sang trường hợp giả định.|มีเพียงภาพอ้างอิงย้อนหลัง ({time}, เกิน 15 นาที ไม่ใช่ราคาสด) จึงหยุดคำนวณชั่วคราว โปรดรีเฟรชราคาหรือสลับไปกรณีสมมติล้วน|Hanya petikan rujukan sejarah ({time}, >15m, bukan langsung) tersedia. Simulasi semasa dijeda. Muat semula sebut harga atau tukar ke Kes Andaian Tulen.|Hanya cuplikan historis ({time}, >15m, bukan live) yang tersedia. Simulasi saat ini dijeda. Segarkan kuotasi atau beralih ke Contoh Hipotesis Murni.|Доступен лишь исторический снимок ({time}, старше 15 мин, не live). Расчёт приостановлен. Обновите котировки или откройте гипотетический пример.',
  reasonSnapshotNotLive: '當前僅有歷史參考快照（{time}，非即時報價），不會標示為 live。請刷新即時報價或切換至純假設試算案例。|Historical reference snapshot ({time}, not live) is loaded and never treated as live. Refresh public quotes or use Pure Hypothetical Case.|履歴参考スナップショット（{time}、非リアルタイム）のため live 扱いしません。公開価格を更新するか純仮定ケースをご利用ください。|과거 참고 스냅샷({time}, 비실시간)은 live로 간주하지 않습니다. 공개 시세를 새로고침하거나 순수 가정 사례를 사용하세요.|Ảnh chụp lịch sử ({time}, không phải trực tiếp) không được xem là live. Hãy làm mới báo giá hoặc dùng trường hợp giả định.|ภาพอ้างอิงย้อนหลัง ({time}) ไม่ถือเป็นราคาสด โปรดรีเฟรชราคาสาธารณะหรือใช้กรณีสมมติล้วน|Petikan sejarah ({time}) tidak dianggap langsung. Sila muat semula sebut harga atau guna Kes Andaian Tulen.|Cuplikan historis ({time}) tidak dianggap live. Segarkan kuotasi publik atau gunakan Contoh Hipotesis Murni.|Исторический снимок ({time}) не считается live. Обновите котировки или переключитесь на гипотетический пример.',
  reasonMissingPrice: '此幣種在最新回應中缺少有效 USD 報價，已獨立標記為不可用且不沿用舊價。|This asset is missing a valid USD price in the latest response; marked unavailable without reusing old prices.|この資産は最新応答に有効な USD 価格が含まれないため、旧価格を流用せず利用不可としました。|최신 응답에 이 자산의 유효한 USD 시세가 없어 이전 시세를 재사용하지 않고 사용 불가로 표시했습니다.|Tài sản này thiếu giá USD hợp lệ trong phản hồi mới nhất; đánh dấu không khả dụng và không dùng lại giá cũ.|เหรียญนี้ไม่มีราคา USD ที่ถูกต้องในการตอบกลับล่าสุด จึงตั้งเป็นไม่พร้อมใช้งานโดยไม่ใช้ราคาเก่า|Aset ini tiada harga USD sah dalam respons terkini; ditanda tidak tersedia tanpa mengguna semula harga lama.|Aset ini tidak memiliki harga USD valid pada respons terbaru; ditandai tidak tersedia tanpa memakai harga lama.|В ответе отсутствует корректная цена USD для этого актива; старая цена не переиспользуется.',
  reasonInvalidPrice: '此幣種回傳的 USD 報價無效（非正數或非數值），已暫停試算。|Invalid USD price received for this asset (non-positive or NaN); simulation paused.|無効な USD 価格（0 以下または非数値）のため試算を停止しました。|유효하지 않은 USD 시세(0 이하 또는 숫자가 아님)로 인해 시뮬레이션을 중지했습니다.|Giá USD trả về không hợp lệ (không dương hoặc NaN); đã tạm dừng mô phỏng.|ราคา USD ที่ได้รับไม่ถูกต้อง (ไม่เป็นบวกหรือ NaN) จึงหยุดการคำนวณ|Harga USD diterima tidak sah (bukan positif atau NaN); simulasi dijeda.|Harga USD yang diterima tidak valid (tidak positif atau NaN); simulasi dijeda.|Получена некорректная цена USD (не положительное число); расчёт приостановлен.',
  reasonMissingTs: '此幣種缺少有效的報價時間戳（last_updated_at），系統拒絕以當前時間補填，已暫停試算。|Missing valid quote timestamp (last_updated_at) for this asset; system never substitutes current time. Simulation paused.|この資産の価格タイムスタンプ（last_updated_at）が欠損しているため現在時刻での補完は行わず、試算を停止しました。|이 자산의 유효한 시세 타임스탬프(last_updated_at)가 누락되어 현재 시각으로 대체하지 않고 시뮬레이션을 중지했습니다.|Thiếu dấu thời gian báo giá (last_updated_at); hệ thống không dùng giờ hiện tại để thay thế và đã tạm dừng mô phỏng.|ไม่มีเวลาอ้างอิงราคา (last_updated_at) ที่ถูกต้อง ระบบไม่แทนด้วยเวลาปัจจุบันและหยุดการคำนวณ|Tiada cap masa sebut harga (last_updated_at) yang sah; sistem tidak menggantikan dengan masa semasa. Simulasi dijeda.|Stempel waktu kuotasi (last_updated_at) tidak tersedia; sistem tidak mengganti dengan waktu saat ini. Simulasi dijeda.|Отсутствует корректный timestamp котировки (last_updated_at); текущее время не подставляется, расчёт остановлен.',
  reasonFutureTs: '此幣種回傳未來時間戳（{time}），判定為無效資料並暫停試算。|Future timestamp detected ({time}) for this asset; rejected as invalid and simulation paused.|未来のタイムスタンプ（{time}）を検出したため無効扱いとし、試算を停止しました。|미래 타임스탬프({time})가 감지되어 무효 처리하고 시뮬레이션을 중지했습니다.|Phát hiện dấu thời gian trong tương lai ({time}); đã từ chối và tạm dừng mô phỏng.|ตรวจพบเวลาในอนาคต ({time}) จึงปฏิเสธข้อมูลและหยุดการคำนวณ|Cap masa masa hadapan dikesan ({time}); ditolak sebagai tidak sah dan simulasi dijeda.|Terdeteksi stempel waktu masa depan ({time}); ditolak sebagai tidak valid dan simulasi dijeda.|Обнаружен будущий timestamp ({time}); данные отклонены, расчёт приостановлен.',
  reasonStale: '此幣種報價時間（{time}）已超過 15 分鐘有效上限，已自動失效並暫停試算。|This asset quote ({time}) is older than the 15-minute freshness limit; expired and simulation paused.|この資産の価格時刻（{time}）は 15 分の上限を超えたため失効し、試算を停止しました。|이 자산 시세 시각({time})이 15분 유효 한도를 초과하여 만료되었고 시뮬레이션이 중지되었습니다.|Báo giá lúc {time} đã quá giới hạn 15 phút; đã hết hạn và tạm dừng mô phỏng.|ราคาเมื่อ {time} เกินขีดจำกัด 15 นาทีแล้ว จึงหมดอายุและหยุดการคำนวณ|Sebut harga ({time}) melebihi had 15 minit; tamat tempoh dan simulasi dijeda.|Kuotasi ({time}) melebihi batas 15 menit; kedaluwarsa dan simulasi dijeda.|Котировка ({time}) старше лимита 15 минут; признана устаревшей, расчёт приостановлен.',
  reasonFetchFailed: '外部公開報價刷新失敗，系統不保留舊價作為即時報價；請稍後重試或切換至純假設試算案例。|Public quote refresh failed; old prices are not treated as live. Retry later or switch to Pure Hypothetical Case.|外部公開価格の更新に失敗しました。旧価格をリアルタイム扱いにせず試算を停止しています。再試行または純仮定ケースへ切り替えてください。|외부 공개 시세 갱신에 실패하여 이전 시세를 실시간으로 유지하지 않습니다. 다시 시도하거나 순수 가정 사례로 전환하세요.|Làm mới báo giá thất bại; không giữ giá cũ làm giá trực tiếp. Hãy thử lại hoặc chuyển sang trường hợp giả định.|รีเฟรชราคาสาธารณะล้มเหลว ระบบไม่นำราคาเก่ามาแสดงเป็นราคาสด โปรดลองใหม่หรือสลับไปกรณีสมมติล้วน|Muat semula sebut harga gagal; harga lama tidak dianggap langsung. Cuba semula atau tukar ke Kes Andaian Tulen.|Penyegaran kuotasi publik gagal; harga lama tidak dianggap live. Coba lagi atau beralih ke Contoh Hipotesis Murni.|Не удалось обновить публичные котировки; старые цены не выдаются за live. Повторите попытку или перейдите к гипотетическому примеру.',
  switchToHypBtn: '使用純假設試算案例|Use Hypothetical Example|純仮定ケースで試算|순수 가정 사례로 전환|Dùng trường hợp giả định|ใช้กรณีสมมติล้วน|Guna Kes Andaian|Gunakan Contoh Hipotesis|Открыть гипотетический пример',
  histRefLine: '歷史參考快照：{price} USD（{time} · 非即時）|Historical ref. snapshot: {price} USD ({time} · Not live)|履歴参考スナップショット：{price} USD（{time}・非リアルタイム）|과거 참고 스냅샷: {price} USD ({time} · 비실시간)|Ảnh chụp lịch sử: {price} USD ({time} · Không trực tiếp)|ภาพอ้างอิงย้อนหลัง: {price} USD ({time} · ไม่ใช่ราคาสด)|Petikan sejarah: {price} USD ({time} · Bukan langsung)|Cuplikan historis: {price} USD ({time} · Bukan live)|Исторический снимок: {price} USD ({time} · Не live)',
  dataTime: '報價時間|Quote timestamp|価格時刻|시세 시각|Thời điểm báo giá|เวลาข้อมูลราคา|Masa sebut harga|Waktu kuotasi|Время котировки',
  refreshBtn: '刷新即時報價|Refresh live quote|公開価格を更新|실시간 시세 갱신|Làm mới báo giá|รีเฟรชราคาสด|Muat semula harga|Segarkan kuotasi|Обновить котировки',
  refreshing: '讀取中…|Refreshing…|更新中…|불러오는 중…|Đang tải…|กำลังโหลด…|Memuatkan…|Memuat…|Загрузка…',
  qtyLabel: '抵押資產數量|Collateral quantity|担保資産の数量|담보 자산 수량|Số lượng tài sản thế chấp|จำนวนสินทรัพย์ค้ำประกัน|Kuantiti aset cagaran|Jumlah aset agunan|Количество актива в залоге',
  estValUsd: '抵押品估值（USD）|Est. collateral value (USD)|担保評価額（USD）|담보 평가액 (USD)|Định giá thế chấp (USD)|มูลค่าค้ำประกัน (USD)|Nilai cagaran (USD)|Nilai agunan (USD)|Оценка залога (USD)',
  targetLtvLabel: '目標示例 LTV（非主網條款）|Target illustrative LTV (Not mainnet terms)|目標例示 LTV（メインネット条件ではありません）|목표 예시 LTV (메인넷 조건 아님)|LTV mục tiêu mẫu (Không phải điều khoản mainnet)|เป้าหมาย LTV ตัวอย่าง (ไม่ใช่เงื่อนไขเมนเน็ต)|Sasaran LTV contoh (Bukan terma mainnet)|Target LTV contoh (Bukan ketentuan mainnet)|Целевой пример LTV (Не условия мейннета)',
  borrowLabel: '試算借款額（USDT）|Simulated borrow amount (USDT)|試算借入額（USDT）|시뮬레이션 대출액 (USDT)|Số tiền vay mô phỏng (USDT)|ยอดกู้จำลอง (USDT)|Jumlah pinjaman simulasi (USDT)|Jumlah pinjaman simulasi (USDT)|Расчётная сумма займа (USDT)',
  parityNote: '估值以 USD 計價；借款額（USDT）試算假設 1 USDT ≈ 1 USD（不含脫錨或兌換滑點，非真實 USDT 淨抵押估值）。|Valuation is in USD; USDT borrow simulation assumes 1 USDT ≈ 1 USD (excludes depeg/slippage; USD quote is not net USDT collateral value).|評価額は USD 建て、USDT 借入試算は 1 USDT ≈ 1 USD の仮定です（デペグ・スリッページ未考慮、USD 価格を実 USDT 純評価額とは見なしません）。|담보 평가는 USD 기준이며 USDT 대출 시뮬레이션은 1 USDT ≈ 1 USD를 가정합니다(디페그·슬리피지 미반영, USD 시세를 실제 USDT 순평가액으로 보지 않습니다).|Định giá tính bằng USD; mô phỏng vay USDT giả định 1 USDT ≈ 1 USD (chưa tính mất neo/trượt giá, không xem báo giá USD là giá trị ròng USDT).|มูลค่าประเมินเป็น USD การคำนวณกู้ USDT สมมติ 1 USDT ≈ 1 USD (ไม่รวมความเสี่ยงหลุดเพ็ก/สลิปเพจ และไม่ถือราคา USD เป็นมูลค่าสุทธิ USDT)|Penilaian adalah dalam USD; simulasi pinjaman USDT mengandaikan 1 USDT ≈ 1 USD (tidak termasuk risiko nyahpautan/gelinciran, bukan nilai cagaran bersih USDT).|Valuasi dalam USD; simulasi pinjaman USDT mengasumsikan 1 USDT ≈ 1 USD (belum termasuk depeg/slippage, bukan valuasi bersih agunan USDT).|Оценка указана в USD; расчёт займа в USDT предполагает 1 USDT ≈ 1 USD (без учёта депега и проскальзывания; котировка USD не равна чистой оценке в USDT).',
  reverseHint: '按示例目標 LTV {ltv}% 回算所需抵押（1 USDT ≈ 1 USD）：|Required collateral at {ltv}% example LTV (1 USDT ≈ 1 USD):|例示 LTV {ltv}% で逆算した必要担保（1 USDT ≈ 1 USD）：|예시 LTV {ltv}% 기준 역산 필요 담보 (1 USDT ≈ 1 USD):|Tài sản cần thiết theo LTV mẫu {ltv}% (1 USDT ≈ 1 USD):|หลักประกันที่ต้องใช้ที่ LTV ตัวอย่าง {ltv}% (1 USDT ≈ 1 USD):|Cagaran diperlukan pada LTV contoh {ltv}% (1 USDT ≈ 1 USD):|Agunan dibutuhkan pada LTV contoh {ltv}% (1 USDT ≈ 1 USD):|Залог по обратному расчёту при LTV {ltv}% (1 USDT ≈ 1 USD):',
  reverseBtn: '按借款額回算數量|Reverse-calc qty|借入額から数量を逆算|대출액으로 수량 역산|Tính ngược số lượng|คำนวณจำนวนกลับ|Kira balik kuantiti|Hitung balik jumlah|Пересчитать залог',
  maxCap: '示例上限（1 USDT ≈ 1 USD）|Example cap (1 USDT ≈ 1 USD)|例示上限（1 USDT ≈ 1 USD）|예시 한도 (1 USDT ≈ 1 USD)|Giới hạn mẫu (1 USDT ≈ 1 USD)|เพดานตัวอย่าง (1 USDT ≈ 1 USD)|Had contoh (1 USDT ≈ 1 USD)|Batas contoh (1 USDT ≈ 1 USD)|Лимит примера (1 USDT ≈ 1 USD)',
  maxCapShort: '示例上限|Example max|例示上限|예시 한도|Giới hạn mẫu|เพดานตัวอย่าง|Had contoh|Batas contoh|Лимит',
  errInvalidQty: '請輸入大於 0 的有效抵押數量|Enter a valid collateral quantity greater than 0|0 より大きい有効な数量を入力してください|0보다 큰 유효한 담보 수량을 입력하세요|Nhập số lượng thế chấp hợp lệ lớn hơn 0|กรอกจำนวนหลักประกันที่มากกว่า 0|Masukkan kuantiti cagaran sah lebih daripada 0|Masukkan jumlah agunan valid lebih dari 0|Введите корректное количество больше 0',
  errInvalidBorrow: '請輸入大於 0 的有效借款額|Enter a valid borrow amount greater than 0|0 より大きい有効な借入額を入力してください|0보다 큰 유효한 대출액을 입력하세요|Nhập số tiền vay hợp lệ lớn hơn 0|กรอกยอดกู้ที่มากกว่า 0|Masukkan jumlah pinjaman sah lebih daripada 0|Masukkan jumlah pinjaman valid lebih dari 0|Введите корректную сумму займа больше 0',
  errInvalidHypPrice: '請輸入大於 0 的有效假設參考價（USD）|Enter a valid hypothetical USD price greater than 0|0 より大きい有効な仮定価格（USD）を入力してください|0보다 큰 유효한 가정 가격(USD)을 입력하세요|Nhập giá giả định USD hợp lệ lớn hơn 0|กรอกราคาสมมติ USD ที่มากกว่า 0|Masukkan harga andaian USD sah lebih daripada 0|Masukkan harga hipotesis USD valid lebih dari 0|Введите корректную гипотетическую цену USD больше 0',
  errOverLtv: '當前借款額對應 LTV ({cur}%) 超過示例上限 ({max}%)。請調低借款額或點擊「按借款額回算數量」。|Borrow LTV ({cur}%) exceeds illustrative max ({max}%). Reduce borrow amount or click "Reverse-calc qty".|現在の LTV ({cur}%) が例示上限 ({max}%) を超えています。借入額を下げるか数量を逆算してください。|현재 LTV ({cur}%)가 예시 한도({max}%)를 초과했습니다. 대출액을 줄이거나 수량을 역산하세요.|LTV hiện tại ({cur}%) vượt mức mẫu tối đa ({max}%). Hãy giảm số vay hoặc bấm tính ngược số lượng.|LTV ปัจจุบัน ({cur}%) เกินเพดานตัวอย่าง ({max}%) โปรดลดยอดกู้หรือกดคำนวณจำนวนกลับ|LTV semasa ({cur}%) melebihi had contoh ({max}%). Kurangkan pinjaman atau klik kira balik kuantiti.|LTV saat ini ({cur}%) melebihi batas contoh ({max}%). Kurangi pinjaman atau klik hitung balik jumlah.|Текущий LTV ({cur}%) выше лимита примера ({max}%). Уменьшите заём или пересчитайте залог.',
  walletConn: '已連接只讀地址|Connected read-only|読み取り接続中|읽기 전용 연결|Đã kết nối chỉ đọc|เชื่อมต่อแบบอ่านอย่างเดียว|Disambung baca sahaja|Terhubung hanya-baca|Подключён (только чтение)',
  walletNone: '未連接錢包 · 可直接離線試算|Wallet not connected · Simulate freely|未接続 · そのまま試算可能|지갑 미연결 · 바로 시뮬레이션 가능|Chưa kết nối ví · Mô phỏng trực tiếp|ยังไม่เชื่อมต่อกระเป๋า · ทดลองคำนวณได้ทันที|Dompet tidak disambung · Simulasi bebas|Dompet belum terhubung · Simulasi bebas|Кошелёк не подключён · Расчёт доступен',
  noSignTag: '預覽不簽名 · 不授權|Preview · No signing|プレビュー・署名なし|미리보기 · 서명 없음|Xem trước · Không ký|พรีวิว · ไม่ลงนาม|Pratonton · Tanpa tandatangan|Pratinjau · Tanpa tanda tangan|Превью · Без подписи',
  previewCta: '預覽抵押方案（不簽名 / 不上鏈）|Preview Loan Summary (No Signing / Off-Chain)|借入プランをプレビュー（署名・送信なし）|대출 시뮬레이션 미리보기 (서명/전송 없음)|Xem trước phương án (Không ký / Không lên chuỗi)|ดูตัวอย่างแผนกู้ยืม (ไม่ลงนาม / ไม่ออนเชน)|Pratonton Pelan (Tanpa Tandatangan / Luar Rantaian)|Pratinjau Rencana (Tanpa Tanda Tangan / Off-Chain)|Предпросмотр условий (Без подписи и отправки)',
  previewCtaHyp: '預覽純假設方案（非即時價 · 不簽名）|Preview Hypothetical Summary (Not Live · No Signing)|純仮定プランをプレビュー（非リアルタイム・署名なし）|순수 가정 시뮬레이션 미리보기 (비실시간 · 서명 없음)|Xem trước giả định (Không trực tiếp · Không ký)|ดูตัวอย่างแผนสมมติ (ไม่ใช่ราคาสด · ไม่ลงนาม)|Pratonton Andaian (Bukan Langsung · Tanpa Tandatangan)|Pratinjau Hipotesis (Bukan Live · Tanpa Tanda Tangan)|Превью гипотетического плана (Не live · Без подписи)',
  footDisclaimer: '僅供參數試算與界面展示 · 不觸發錢包簽名、不授權代幣、不發送鏈上交易|Simulation & UI preview only · Never requests wallet signatures, approvals, or transactions|試算・UI プレビュー専用 · 署名・承認・送金は一切行いません|시뮬레이션 및 UI 미리보기 전용 · 지갑 서명, 승인, 온체인 거래를 요청하지 않습니다|Chỉ mô phỏng & xem trước giao diện · Không yêu cầu ký ví, cấp quyền hay gửi giao dịch|เพื่อการจำลองและพรีวิวหน้าจอเท่านั้น · ไม่ขอลงนาม ไม่อนุมัติโทเคน ไม่ส่งธุรกรรม|Simulasi & pratonton UI sahaja · Tidak meminta tandatangan, kelulusan atau transaksi|Hanya simulasi & pratinjau UI · Tidak meminta tanda tangan, persetujuan, atau transaksi|Только расчёт и превью · Без подписей, апрувов и транзакций',
  riskTitle: '試算摘要與清算風險|Simulation Summary & Liquidation Risk|試算サマリーと清算リスク|시뮬레이션 요약 및 청산 위험|Tóm tắt mô phỏng & Rủi ro thanh lý|สรุปการจำลองและความเสี่ยงชำระบัญชี|Ringkasan Simulasi & Risiko Pembubaran|Ringkasan Simulasi & Risiko Likuidasi|Сводка расчёта и риск ликвидации',
  curLtv: '當前試算 LTV|Simulated LTV|試算 LTV|시뮬레이션 LTV|LTV mô phỏng|LTV จำลอง|LTV simulasi|LTV simulasi|Расчётный LTV',
  riskPaused: '— · 試算暫停|— · Paused|— · 一時停止|— · 일시 중지|— · Tạm dừng|— · หยุดชั่วคราว|— · Dijeda|— · Dijeda|— · Приостановлено',
  riskLow: '低風險（示例）|Low risk (example)|低リスク（例示）|낮은 위험 (예시)|Rủi ro thấp (mẫu)|ความเสี่ยงต่ำ (ตัวอย่าง)|Risiko rendah (contoh)|Risiko rendah (contoh)|Низкий риск (пример)',
  riskMid: '中等風險（示例）|Moderate risk (example)|中リスク（例示）|중간 위험 (예시)|Rủi ro trung bình (mẫu)|ความเสี่ยงปานกลาง (ตัวอย่าง)|Risiko sederhana (contoh)|Risiko sedang (contoh)|Средний риск (пример)',
  riskHigh: '高風險 · 臨近清算|High risk · Near liquidation|高リスク・清算接近|높은 위험 · 청산 근접|Rủi ro cao · Gần thanh lý|ความเสี่ยงสูง · ใกล้ชำระบัญชี|Risiko tinggi · Hampir dibubar|Risiko tinggi · Dekat likuidasi|Высокий риск · Близко к ликвидации',
  riskOver: '超出示例上限|Exceeds example cap|例示上限超過|예시 한도 초과|Vượt giới hạn mẫu|เกินเพดานตัวอย่าง|Melebihi had contoh|Melebihi batas contoh|Выше лимита примера',
  aprRow: '示例借款年利率|Illustrative borrow APR|例示借入年利|예시 대출 연이율|Lãi suất vay mẫu (APR)|อัตราดอกเบี้ยกู้ตัวอย่าง|APR pinjaman contoh|APR pinjaman contoh|Пример годовой ставки',
  int30: '估算 30 天利息（示例）|Est. 30-day interest (example)|30 日利息目安（例示）|예상 30일 이자 (예시)|Lãi 30 ngày ước tính (mẫu)|ดอกเบี้ย 30 วันโดยประมาณ|Anggaran faedah 30 hari|Estimasi bunga 30 hari|Проценты за 30 дн. (пример)',
  intYear: '估算 1 年利息（示例）|Est. yearly interest (example)|年間利息目安（例示）|예상 1년 이자 (예시)|Lãi 1 năm ước tính (mẫu)|ดอกเบี้ย 1 ปีโดยประมาณ|Anggaran faedah 1 tahun|Estimasi bunga 1 tahun|Проценты за год (пример)',
  liqLtvRow: '示例清算觸發 LTV|Illustrative liquidation LTV|例示清算トリガー LTV|예시 청산 기준 LTV|LTV kích hoạt thanh lý (mẫu)|LTV ชำระบัญชี (ตัวอย่าง)|LTV pembubaran contoh|LTV likuidasi contoh|Порог ликвидации LTV (пример)',
  liqPriceRow: '估算清算參考價（USD）|Est. liquidation price (USD)|推定清算参考価格（USD）|예상 청산 참고가 (USD)|Giá thanh lý ước tính (USD)|ราคาชำระบัญชีโดยประมาณ (USD)|Anggaran harga pembubaran (USD)|Estimasi harga likuidasi (USD)|Ориентир цены ликвидации (USD)',
  dropBuffer: '距清算跌幅緩衝|Price drop buffer|清算までの下落余地|청산까지 하락 여유|Biên độ giảm giá an toàn|ระยะกันชนก่อนถูกชำระบัญชี|Penampan penurunan harga|Batas penurunan harga|Запас падения цены',
  dropBreached: '已達示例清算線|At/beyond example liq.|例示清算ライン到達|예시 청산선 도달|Chạm ngưỡng thanh lý mẫu|ถึงเกณฑ์ชำระบัญชีตัวอย่าง|Mencapai garis pembubaran|Mencapai batas likuidasi|Порог ликвидации достигнут',
  healthFactor: '示例健康係數|Illustrative health factor|例示ヘルスファクター|예시 건전성 지수|Hệ số sức khỏe (mẫu)|ค่าสุขภาพสินเชื่อ (ตัวอย่าง)|Faktor kesihatan (contoh)|Faktor kesehatan (contoh)|Коэффициент здоровья (пример)',
  formulaToggle: '試算公式與風險說明|Calculation formulas & risk notes|計算式とリスク説明|계산식 및 위험 안내|Công thức tính & lưu ý rủi ro|สูตรคำนวณและคำเตือนความเสี่ยง|Formula pengiraan & nota risiko|Rumus perhitungan & catatan risiko|Формулы расчёта и риски',
  formula1: '抵押品估值（USD）= 資產數量 × 有效參考價（USD）|Collateral value (USD) = quantity × valid reference price (USD)|担保評価額（USD）= 数量 × 有効参考価格（USD）|담보 평가액(USD) = 수량 × 유효 참고가(USD)|Định giá (USD) = số lượng × giá tham khảo hợp lệ (USD)|มูลค่าค้ำประกัน (USD) = จำนวน × ราคาอ้างอิงที่ถูกต้อง (USD)|Nilai cagaran (USD) = kuantiti × harga rujukan sah (USD)|Nilai agunan (USD) = jumlah × harga referensi valid (USD)|Оценка залога (USD) = количество × корректная цена (USD)',
  formula2: '當前 LTV = 借款額（USDT，按 1 USDT ≈ 1 USD 假設）÷ 抵押品估值（USD）× 100%|Current LTV = borrow (USDT, assuming 1 USDT ≈ 1 USD) ÷ collateral value (USD) × 100%|現在 LTV = 借入額（USDT、1 USDT ≈ 1 USD 仮定）÷ 担保評価額（USD）× 100%|현재 LTV = 대출액(USDT, 1 USDT ≈ 1 USD 가정) ÷ 담보 평가액(USD) × 100%|LTV hiện tại = khoản vay (USDT, giả định 1 USDT ≈ 1 USD) ÷ định giá (USD) × 100%|LTV ปัจจุบัน = ยอดกู้ (USDT สมมติ 1 USDT ≈ 1 USD) ÷ มูลค่าค้ำประกัน (USD) × 100%|LTV semasa = pinjaman (USDT, andaian 1 USDT ≈ 1 USD) ÷ nilai cagaran (USD) × 100%|LTV saat ini = pinjaman (USDT, asumsi 1 USDT ≈ 1 USD) ÷ nilai agunan (USD) × 100%|Текущий LTV = заём (USDT при 1 USDT ≈ 1 USD) ÷ оценка залога (USD) × 100%',
  formula3: '估算清算參考價（USD）= 借款額（按 1 USDT ≈ 1 USD）÷ (資產數量 × 示例清算 LTV)|Est. liquidation price (USD) = borrow (assuming 1 USDT ≈ 1 USD) ÷ (quantity × illustrative liquidation LTV)|推定清算価格（USD）= 借入額（1 USDT ≈ 1 USD 仮定）÷ (数量 × 例示清算 LTV)|예상 청산가(USD) = 대출액(1 USDT ≈ 1 USD 가정) ÷ (수량 × 예시 청산 LTV)|Giá thanh lý ước tính (USD) = khoản vay (giả định 1 USDT ≈ 1 USD) ÷ (số lượng × LTV thanh lý mẫu)|ราคาชำระบัญชีโดยประมาณ (USD) = ยอดกู้ (สมมติ 1 USDT ≈ 1 USD) ÷ (จำนวน × LTV ชำระบัญชีตัวอย่าง)|Anggaran harga pembubaran (USD) = pinjaman (andaian 1 USDT ≈ 1 USD) ÷ (kuantiti × LTV pembubaran)|Estimasi harga likuidasi (USD) = pinjaman (asumsi 1 USDT ≈ 1 USD) ÷ (jumlah × LTV likuidasi)|Цена ликвидации (USD) = заём (при 1 USDT ≈ 1 USD) ÷ (кол-во × порог LTV)',
  formula4: '示例單利 = 借款額 × 示例 APR × 天數 ÷ 365；實際利率、預言機、USDT/USD 匯差與清算罰金須以未來審計主網合約為準。|Simple interest example = borrow × illustrative APR × days ÷ 365. Live rates, oracles, USDT/USD spread, and penalties require audited mainnet contracts.|単利例 = 借入額 × 例示 APR × 日数 ÷ 365。実際の条件や USDT/USD 差は将来の監査済み契約で確定します。|단리 예시 = 대출액 × 예시 APR × 일수 ÷ 365. 실제 금리·오라클·USDT/USD 환율차·청산 페널티는 감사된 메인넷 컨트랙트 기준입니다.|Lãi đơn mẫu = khoản vay × APR mẫu × ngày ÷ 365. Điều khoản thực tế, oracle và chênh lệch USDT/USD phụ thuộc hợp đồng mainnet đã kiểm toán.|ดอกเบี้ยตัวอย่าง = ยอดกู้ × APR ตัวอย่าง × วัน ÷ 365 เงื่อนไขจริงและส่วนต่าง USDT/USD ต้องรอสัญญาเมนเน็ตที่ผ่านการตรวจสอบ|Faedah mudah = pinjaman × APR contoh × hari ÷ 365. Terma sebenar dan perbezaan USDT/USD tertakluk kepada kontrak mainnet diaudit.|Bunga sederhana = pinjaman × APR contoh × hari ÷ 365. Ketentuan nyata, oracle, dan selisih USDT/USD mengikuti kontrak mainnet teraudit.|Простые проценты = заём × пример APR × дни ÷ 365. Реальные условия, оракулы и курс USDT/USD определяются контрактами после аудита.',
  chainCardTitle: '網絡與 Wrapped Token 狀態|Network & Wrapped Token Status|ネットワーク・ラップド資産の状況|네트워크 및 래핑 토큰 상태|Trạng thái Mạng & Wrapped Token|สถานะเครือข่ายและ Wrapped Token|Status Rangkaian & Wrapped Token|Status Jaringan & Wrapped Token|Сеть и статус Wrapped Token',
  selectedNetRow: '頁面當前所選網絡|Selected UI network|現在選択中のネットワーク|현재 선택된 네트워크|Mạng đang chọn trên trang|เครือข่ายที่เลือกบนหน้าเว็บ|Rangkaian UI dipilih|Jaringan UI terpilih|Выбранная сеть в UI',
  nativeNet: '資產原生網絡|Asset native network|資産ネイティブネットワーク|자산 네이티브 네트워크|Mạng gốc của tài sản|เครือข่ายหลักของสินทรัพย์|Rangkaian asal aset|Jaringan asli aset|Нативная сеть актива',
  wrappedRow: '跨鏈 / 封裝狀態|Bridge / Wrapped status|ブリッジ・ラップド状況|브리지 / 래핑 상태|Trạng thái cầu nối / bọc|สถานะบริดจ์ / Wrapped|Status jambatan / dibungkus|Status bridge / wrapped|Мост / статус обёртки',
  contractRow: '主網抵押合約|Mainnet collateral contract|メインネット担保契約|메인넷 담보 컨트랙트|Hợp đồng thế chấp mainnet|สัญญาค้ำประกันเมนเน็ต|Kontrak cagaran mainnet|Kontrak agunan mainnet|Контракт залога в мейннете',
  contractNone: '尚未部署（無有效合約地址）|Not deployed (No contract address)|未配備（有効な契約アドレスなし）|미배포 (유효 컨트랙트 주소 없음)|Chưa triển khai (Không có địa chỉ hợp đồng)|ยังไม่ดีพลอย (ไม่มีที่อยู่สัญญา)|Belum dilancarkan (Tiada alamat kontrak)|Belum dideploy (Belum ada alamat kontrak)|Не развёрнут (адреса контракта нет)',
  chainMismatchBnb: '當前頁頭所選網絡為 {net}，與 BNB 原生鏈（BSC · 56）不符；且所有網絡均未部署主流資產抵押合約。|Header network is set to {net}, which differs from BNB native chain (BSC · 56). No mainstream lending contract is deployed on any network.|ヘッダーのネットワークは {net} であり BNB ネイティブ（BSC・56）と一致しません。またいずれのネットワークにも担保契約は未配備です。|상단 네트워크가 {net}(으)로 선택되어 BNB 네이티브 체인(BSC · 56)과 다릅니다. 어느 네트워크에도 대출 컨트랙트는 미배포입니다.|Mạng đang chọn là {net}, khác với mạng gốc BNB (BSC · 56). Chưa có hợp đồng thế chấp tài sản chính nào được triển khai.|เครือข่ายที่เลือกคือ {net} ซึ่งต่างจากเครือข่ายหลักของ BNB (BSC · 56) และยังไม่มีสัญญาค้ำประกันบนเครือข่ายใด|Rangkaian dipilih ialah {net}, berbeza daripada rantaian asal BNB (BSC · 56). Tiada kontrak cagaran dilancarkan di mana-mana rangkaian.|Jaringan terpilih adalah {net}, berbeda dari jaringan asli BNB (BSC · 56). Belum ada kontrak agunan di jaringan mana pun.|Выбранная сеть {net} отличается от нативной сети BNB (BSC · 56). Контракты залога ни в одной сети не развёрнуты.',
  chainMismatchOther: '當前頁頭所選網絡為 {net}，與 {sym} 原生鏈不同；本站暫未接入跨鏈橋，亦未於任何網絡部署抵押借貸合約。|Header network is set to {net}, which differs from {sym} native network. No cross-chain bridge or collateral contract is deployed on any network.|ヘッダー選択中の {net} は {sym} ネイティブチェーンと異なります。ブリッジおよび担保契約はいずれのネットワークにも未配備です。|현재 선택된 {net} 네트워크는 {sym} 네이티브 체인과 다릅니다. 브리지나 담보 대출 컨트랙트가 배포되지 않았습니다.|Mạng đang chọn là {net}, khác với mạng gốc của {sym}. Chưa tích hợp cầu nối hay triển khai hợp đồng thế chấp trên bất kỳ mạng nào.|เครือข่ายที่เลือกคือ {net} ซึ่งต่างจากเครือข่ายหลักของ {sym} ยังไม่มีบริดจ์หรือสัญญาค้ำประกันบนเครือข่ายใด|Rangkaian dipilih ialah {net}, berbeza daripada rangkaian asal {sym}. Tiada jambatan rentas rantaian atau kontrak cagaran dilancarkan.|Jaringan terpilih adalah {net}, berbeda dari jaringan asli {sym}. Tidak ada bridge lintas jaringan atau kontrak agunan.|Выбранная сеть {net} отличается от нативной сети {sym}. Кроссчейн-мост и контракты залога не развёрнуты.',
  chainBtc: 'Bitcoin（原生 UTXO，非 EVM）|Bitcoin (Native UTXO, Non-EVM)|Bitcoin（ネイティブ UTXO・非 EVM）|Bitcoin (네이티브 UTXO, 비EVM)|Bitcoin (UTXO gốc, không EVM)|Bitcoin (UTXO ดั้งเดิม ไม่ใช่ EVM)|Bitcoin (UTXO asal, Bukan EVM)|Bitcoin (UTXO asli, Non-EVM)|Bitcoin (UTXO, не EVM)',
  wrapBtc: '在 BSC/EVM 使用需依賴封裝映射代幣（如 BTCB/WBTC）；本站暫未接入跨鏈橋，亦未核定任何封裝合約地址。|EVM/BSC use requires a wrapped representation (e.g., BTCB/WBTC). No bridge or verified wrapped contract is integrated yet.|BSC/EVM ではラップド資産（BTCB/WBTC 等）が必要ですが、ブリッジや検証済み契約は未統合です。|BSC/EVM에서는 래핑 자산(BTCB/WBTC 등)이 필요하나, 현재 브리지 및 검증된 컨트랙트가 연동되지 않았습니다.|Dùng trên BSC/EVM cần token bọc (như BTCB/WBTC). Hiện chưa tích hợp cầu nối hay xác minh hợp đồng bọc nào.|ใช้งานบน BSC/EVM ต้องใช้โทเคนแบบห่อหุ้ม (เช่น BTCB/WBTC) ปัจจุบันยังไม่ได้เชื่อมบริดจ์หรือยืนยันสัญญา|Penggunaan di BSC/EVM memerlukan token dibungkus (seperti BTCB/WBTC). Tiada jambatan atau kontrak disahkan lagi.|Penggunaan di BSC/EVM membutuhkan token wrapped (seperti BTCB/WBTC). Belum ada bridge atau kontrak terverifikasi.|Для BSC/EVM нужен обёрнутый токен (BTCB/WBTC). Мост и контракты пока не подключены.',
  evmBtc: '原生非 EVM · 跨鏈封裝未接入|Non-EVM native · Wrapped unintegrated|非 EVM · ラップド未統合|비EVM · 래핑 미연동|Không EVM · Chưa tích hợp bọc|ไม่ใช่ EVM · ยังไม่เชื่อม Wrapped|Bukan EVM · Wrapped belum disambung|Non-EVM · Wrapped belum terhubung|Не EVM · Обёртка не подключена',
  chainEth: 'Ethereum Mainnet（原生 EVM）|Ethereum Mainnet (Native EVM)|Ethereum メインネット（ネイティブ EVM）|Ethereum 메인넷 (네이티브 EVM)|Ethereum Mainnet (EVM gốc)|Ethereum Mainnet (EVM ดั้งเดิม)|Ethereum Mainnet (EVM asal)|Ethereum Mainnet (EVM asli)|Ethereum Mainnet (нативный EVM)',
  wrapEth: '跨鏈至 BSC 需使用封裝 ETH；Base 雖原生使用 ETH，但本協議抵押借貸合約尚未於 Ethereum / BSC / Base 部署。|BSC requires bridged/wrapped ETH. Base uses native ETH, but no TAPEDEFI lending contract is deployed on Ethereum, BSC, or Base.|BSC ではブリッジ版 ETH が必要です。Base はネイティブ ETH 対応ですが、いずれのチェーンにも借入契約は未配備です。|BSC에서는 브리지된 ETH가 필요하며 Base는 네이티브 ETH를 쓰지만, 어느 네트워크에도 대출 컨트랙트가 배포되지 않았습니다.|Trên BSC cần ETH đã cầu nối; Base dùng ETH gốc nhưng hợp đồng vay chưa triển khai trên Ethereum, BSC hay Base.|บน BSC ต้องใช้ ETH ที่บริดจ์มา ส่วน Base ใช้ ETH ดั้งเดิม แต่ยังไม่มีสัญญาปล่อยกู้บนเครือข่ายใด|BSC memerlukan ETH dibungkus; Base menggunakan ETH asal tetapi tiada kontrak pinjaman di Ethereum, BSC atau Base.|BSC butuh ETH wrapped; Base memakai ETH asli namun kontrak pinjaman belum dideploy di Ethereum, BSC, atau Base.|Для BSC нужен обёрнутый ETH; Base использует нативный ETH, но контракты займов нигде не развёрнуты.',
  evmEth: '原生 EVM · BSC 需封裝 ETH（未部署）|Native EVM · BSC wrapped pending|ネイティブ EVM · BSC ラップド未配備|네이티브 EVM · BSC 래핑 미배포|EVM gốc · BSC cần ETH bọc (chưa mở)|EVM ดั้งเดิม · BSC ต้องใช้ Wrapped (ยังไม่เปิด)|EVM asal · BSC perlu wrapped (belum aktif)|EVM asli · BSC perlu wrapped (belum aktif)|Нативный EVM · Обёртка BSC не развёрнута',
  chainBnb: 'BNB Smart Chain（Chain ID 56，原生 Gas）|BNB Smart Chain (Chain ID 56, Native Gas)|BNB Smart Chain（Chain ID 56・ネイティブ）|BNB Smart Chain (Chain ID 56, 네이티브 가스)|BNB Smart Chain (Chain ID 56, Gas gốc)|BNB Smart Chain (Chain ID 56 เหรียญหลัก)|BNB Smart Chain (Chain ID 56, Gas asal)|BNB Smart Chain (Chain ID 56, Gas asli)|BNB Smart Chain (Chain ID 56, нативный)',
  wrapBnb: 'BSC 主網原生資產，智能合約抵押通常需封裝為 WBNB；本協議主流資產借貸合約尚未部署，不提供真實存借。|Native asset on BSC (lending contracts typically wrap to WBNB). Mainstream collateral contracts are not deployed yet.|BSC ネイティブ資産（通常は契約内で WBNB 化）。主要資産向け借入契約は未配備のため実取引不可。|BSC 네이티브 자산(스마트 컨트랙트 담보는 보통 WBNB 래핑 사용). 주요 자산 대출 컨트랙트는 아직 미배포 상태입니다.|Tài sản gốc trên BSC (hợp đồng vay thường bọc thành WBNB). Hợp đồng thế chấp tài sản chính chưa triển khai.|สินทรัพย์หลักบน BSC (สัญญามักใช้ WBNB) ปัจจุบันยังไม่มีการดีพลอยสัญญาค้ำประกันสินทรัพย์หลัก|Aset asal di BSC (kontrak biasanya membungkus ke WBNB). Kontrak cagaran aset utama belum dilancarkan.|Aset asli di BSC (kontrak biasanya membungkus ke WBNB). Kontrak agunan aset utama belum dideploy.|Нативный актив BSC (в контрактах обычно используется WBNB). Контракты залога ещё не развёрнуты.',
  evmBnb: 'BSC 原生（合約需 WBNB · 未部署）|BSC Native (WBNB pending · Preview)|BSC ネイティブ（WBNB 未配備）|BSC 네이티브 (WBNB 미배포)|BSC gốc (WBNB chưa triển khai)|BSC ดั้งเดิม (WBNB ยังไม่เปิด)|BSC Asal (WBNB belum aktif)|BSC Asli (WBNB belum aktif)|Нативный BSC (WBNB не развёрнут)',
  chainSol: 'Solana（原生非 EVM）|Solana (Native Non-EVM)|Solana（ネイティブ非 EVM）|Solana (네이티브 비EVM)|Solana (Gốc không EVM)|Solana (ดั้งเดิม ไม่ใช่ EVM)|Solana (Asal bukan EVM)|Solana (Asli Non-EVM)|Solana (нативная, не EVM)',
  wrapSol: 'Solana 與當前 EVM 錢包及 BSC 不互通；未接入任何跨鏈橋或封裝 SOL（Wrapped SOL），無合約地址。|Solana is non-EVM and incompatible with the current EVM wallet/BSC setup. No bridge, wrapped SOL, or contract address exists here.|Solana は非 EVM のため現在の EVM ウォレット/BSC と非互換です。ブリッジ・ラップド SOL・契約アドレスはありません。|Solana는 비EVM 체인으로 현재 EVM 지갑 및 BSC와 호환되지 않습니다. 브리지나 래핑 SOL, 컨트랙트 주소가 없습니다.|Solana không phải EVM nên không tương thích ví EVM/BSC hiện tại. Không có cầu nối, Wrapped SOL hay địa chỉ hợp đồng.|Solana ไม่ใช่ EVM จึงไม่รองรับกระเป๋า EVM/BSC ปัจจุบัน ไม่มีบริดจ์ Wrapped SOL หรือที่อยู่สัญญา|Solana bukan EVM dan tidak serasi dengan dompet EVM/BSC semasa. Tiada jambatan, Wrapped SOL atau alamat kontrak.|Solana non-EVM dan tidak kompatibel dengan dompet EVM/BSC saat ini. Tidak ada bridge, Wrapped SOL, atau alamat kontrak.|Solana не относится к EVM и несовместима с текущим EVM-кошельком/BSC. Моста, Wrapped SOL и контракта нет.',
  evmSol: '非 EVM 鏈 · 無跨鏈橋與封裝合約|Non-EVM · No bridge or wrapped contract|非 EVM · ブリッジ・ラップド契約なし|비EVM · 브리지 및 래핑 컨트랙트 없음|Không EVM · Không cầu nối/hợp đồng bọc|ไม่ใช่ EVM · ไม่มีบริดจ์หรือสัญญา|Bukan EVM · Tiada jambatan/kontrak|Non-EVM · Tanpa bridge/kontrak|Не EVM · Нет моста и контракта',
  modalTitle: '抵押試算預覽（不簽名 / 不上鏈）|Collateral Preview (No Signing / Off-Chain)|担保試算プレビュー（署名・送信なし）|담보 시뮬레이션 미리보기 (서명/전송 없음)|Xem trước thế chấp (Không ký / Không gửi)|พรีวิวการค้ำประกัน (ไม่ลงนาม / ไม่ออนเชน)|Pratonton Cagaran (Tanpa Tandatangan)|Pratinjau Agunan (Tanpa Tanda Tangan)|Превью залога (Без подписи)',
  modalTitleHyp: '純假設試算預覽（非即時價 · 不簽名）|Hypothetical Preview (Not Live · No Signing)|純仮定プレビュー（非リアルタイム・署名なし）|순수 가정 미리보기 (비실시간 · 서명 없음)|Xem trước giả định (Không trực tiếp · Không ký)|พรีวิวกรณีสมมติ (ไม่ใช่ราคาสด · ไม่ลงนาม)|Pratonton Andaian (Bukan Langsung · Tanpa Tandatangan)|Pratinjau Hipotesis (Bukan Live · Tanpa Tanda Tangan)|Гипотетическое превью (Не live · Без подписи)',
  modalWarn: '此畫面僅供試算核對：估值為 USD，USDT 借款假設 1 USDT ≈ 1 USD；未調用任何錢包簽名、未請求代幣授權、未發送交易、未部署或交互主網借貸合約。|Summary preview only: valuation is in USD and USDT borrowing assumes 1 USDT ≈ 1 USD. No wallet signature requested, no token approval, no transaction broadcast, and no mainnet contract interaction.|確認用プレビューです。評価額は USD、USDT 借入は 1 USDT ≈ 1 USD を仮定。署名・承認・送金・メインネット契約実行は一切行われません。|확인용 미리보기입니다. 평가는 USD 기준이며 USDT 대출은 1 USDT ≈ 1 USD를 가정합니다. 지갑 서명, 토큰 승인, 거래 전송 및 메인넷 컨트랙트 호출이 발생하지 않습니다.|Chỉ để đối chiếu mô phỏng: định giá bằng USD và vay USDT giả định 1 USDT ≈ 1 USD. Không gọi chữ ký ví, không cấp quyền token, không gửi giao dịch hay gọi hợp đồng mainnet.|เพื่อตรวจสอบการจำลองเท่านั้น มูลค่าคิดเป็น USD และยอดกู้ USDT สมมติ 1 USDT ≈ 1 USD ไม่ขอลงนาม ไม่อนุมัติโทเคน ไม่ส่งธุรกรรม และไม่โต้ตอบสัญญาเมนเน็ต|Ringkasan pratonton sahaja: penilaian dalam USD dan pinjaman USDT mengandaikan 1 USDT ≈ 1 USD. Tiada tandatangan, kelulusan token, transaksi atau kontrak mainnet.|Hanya ringkasan pratinjau: valuasi dalam USD dan pinjaman USDT mengasumsikan 1 USDT ≈ 1 USD. Tanpa tanda tangan, persetujuan token, transaksi, atau kontrak mainnet.|Только сводка расчёта: оценка в USD, заём USDT предполагает 1 USDT ≈ 1 USD. Без подписи, апрува токенов, отправки транзакций и контрактов.',
  modeRow: '試算模式|Simulation mode|試算モード|시뮬레이션 모드|Chế độ mô phỏng|โหมดจำลอง|Mod simulasi|Mode simulasi|Режим расчёта',
  closeBtn: '關閉預覽|Close preview|閉じる|닫기|Đóng|ปิด|Tutup|Tutup|Закрыть',
  heroPreviewLabel: '預覽|Preview|試算|미리보기|Xem trước|พรีวิว|Pratonton|Pratinjau|Превью',
  assetRow: '抵押資產|Collateral asset|担保資産|담보 자산|Tài sản thế chấp|สินทรัพย์ค้ำประกัน|Aset cagaran|Aset agunan|Залоговый актив'
};

const T = (k, vars) => {
  let s = (COPY[k] || '').split('|')[lang] || (COPY[k] || '').split('|')[0] || k;
  if (vars) for (const [key, v] of Object.entries(vars)) s = s.replace('{' + key + '}', String(v));
  return s;
};

const fmtNum = (n, max = 4) => typeof n === 'number' && Number.isFinite(n) ? n.toLocaleString('en-US', { maximumFractionDigits: max }) : '—';
const fmtUsd = (n, dec = 2) => typeof n === 'number' && Number.isFinite(n) ? '$' + n.toLocaleString('en-US', { minimumFractionDigits: dec, maximumFractionDigits: dec }) : '—';
const fmtUsdCode = (n, dec = 2) => typeof n === 'number' && Number.isFinite(n) ? '$' + n.toLocaleString('en-US', { minimumFractionDigits: dec, maximumFractionDigits: dec }) + ' USD' : '—';
const fmtUsdt = (n, dec = 2) => typeof n === 'number' && Number.isFinite(n) ? n.toLocaleString('en-US', { minimumFractionDigits: dec, maximumFractionDigits: dec }) + ' USDT' : '—';

function formatTimestamp(ms) {
  if (typeof ms !== 'number' || !Number.isFinite(ms) || ms <= 0) return '—';
  const d = new Date(ms);
  if (Number.isNaN(d.getTime())) return '—';
  return d.toISOString().replace('T', ' ').slice(0, 19) + ' UTC';
}

function parsePositive(str) {
  const clean = String(str ?? '').trim().replace(/,/g, '');
  if (!/^\d{1,12}(\.\d{0,8})?$/.test(clean)) return NaN;
  const v = Number(clean);
  return Number.isFinite(v) && v > 0 ? v : NaN;
}

// Evaluate an asset's independent quote against `nowMs`.
// Strict rules:
// - Historical snapshots are NEVER marked live and never drive live current-quote calculation.
// - Missing price, invalid price, missing timestamp, future timestamp (>60s skew), or age >15 min => usable: false.
function evaluateQuote(asset, nowMs = Date.now()) {
  const q = asset.quote || { value: null, source: 'unavailable', timestampMs: null, reason: 'missing_price' };
  const tsOk = typeof q.timestampMs === 'number' && Number.isFinite(q.timestampMs) && q.timestampMs > 0;
  const priceOk = typeof q.value === 'number' && Number.isFinite(q.value) && q.value > 0;

  if (q.source === 'unavailable') {
    return {
      usable: false,
      status: q.reason === 'stale' ? 'stale' : 'unavailable',
      source: 'unavailable',
      price: null,
      timestampMs: tsOk ? q.timestampMs : null,
      reason: q.reason || 'missing_price'
    };
  }

  if (!priceOk) {
    return { usable: false, status: 'unavailable', source: 'unavailable', price: null, timestampMs: tsOk ? q.timestampMs : null, reason: 'invalid_price' };
  }
  if (!tsOk) {
    return { usable: false, status: 'unavailable', source: 'unavailable', price: null, timestampMs: null, reason: 'missing_timestamp' };
  }
  if (q.timestampMs > nowMs + FUTURE_SKEW_MS) {
    return { usable: false, status: 'unavailable', source: 'unavailable', price: null, timestampMs: q.timestampMs, reason: 'future_timestamp' };
  }

  const ageMs = nowMs - q.timestampMs;

  if (q.source === 'snapshot') {
    return {
      usable: false,
      status: ageMs > STALE_MS ? 'stale' : 'snapshot',
      source: 'snapshot',
      price: null, // Never feed historical snapshot into live current-quote calculation.
      historicalPrice: q.value,
      timestampMs: q.timestampMs,
      reason: ageMs > STALE_MS ? 'snapshot_stale' : 'snapshot_not_live'
    };
  }

  // q.source === 'live'
  if (ageMs > STALE_MS) {
    return {
      usable: false,
      status: 'stale',
      source: 'live',
      price: null,
      timestampMs: q.timestampMs,
      reason: 'stale'
    };
  }

  return {
    usable: true,
    status: 'live',
    source: 'live',
    price: q.value,
    timestampMs: q.timestampMs,
    reason: ''
  };
}

// Parse CoinGecko response strictly per asset.
// Never shares timestamps across assets, never substitutes Date.now(), never carries over old snapshot as live.
function applyPublicPricePayload(data, nowMs = Date.now()) {
  for (const a of ASSETS) {
    const entry = data && typeof data === 'object' ? data[a.cgId] : null;
    if (!entry || typeof entry !== 'object' || entry.usd === undefined || entry.usd === null || entry.usd === '') {
      a.quote = { value: null, source: 'unavailable', timestampMs: null, reason: 'missing_price' };
      continue;
    }
    const rawPrice = Number(entry.usd);
    if (typeof entry.usd === 'boolean' || !Number.isFinite(rawPrice) || rawPrice <= 0) {
      a.quote = { value: null, source: 'unavailable', timestampMs: null, reason: 'invalid_price' };
      continue;
    }
    if (entry.last_updated_at === undefined || entry.last_updated_at === null || entry.last_updated_at === '' || typeof entry.last_updated_at === 'boolean') {
      a.quote = { value: null, source: 'unavailable', timestampMs: null, reason: 'missing_timestamp' };
      continue;
    }
    const rawTs = Number(entry.last_updated_at);
    if (!Number.isFinite(rawTs) || rawTs <= 0) {
      a.quote = { value: null, source: 'unavailable', timestampMs: null, reason: 'missing_timestamp' };
      continue;
    }
    const tsMs = rawTs * 1000;
    if (tsMs > nowMs + FUTURE_SKEW_MS) {
      a.quote = { value: null, source: 'unavailable', timestampMs: tsMs, reason: 'future_timestamp' };
      continue;
    }
    if (nowMs - tsMs > STALE_MS) {
      a.quote = { value: null, source: 'unavailable', timestampMs: tsMs, reason: 'stale' };
      continue;
    }
    a.quote = { value: rawPrice, source: 'live', timestampMs: tsMs, reason: '' };
  }
}

function markAllRefreshFailed() {
  for (const a of ASSETS) {
    a.quote = { value: null, source: 'unavailable', timestampMs: null, reason: 'fetch_failed' };
  }
}

function reasonText(qEval) {
  const time = formatTimestamp(qEval.timestampMs);
  switch (qEval.reason) {
    case 'snapshot_stale': return T('reasonSnapshotStale', { time });
    case 'snapshot_not_live': return T('reasonSnapshotNotLive', { time });
    case 'missing_price': return T('reasonMissingPrice');
    case 'invalid_price': return T('reasonInvalidPrice');
    case 'missing_timestamp': return T('reasonMissingTs');
    case 'future_timestamp': return T('reasonFutureTs', { time });
    case 'stale': return T('reasonStale', { time });
    case 'fetch_failed': return T('reasonFetchFailed');
    default: return T('reasonMissingPrice');
  }
}

function statusPill(qEval, isHyp) {
  if (isHyp) return { cls: 'hyp', text: T('tagHyp') };
  if (qEval.status === 'live') return { cls: 'live', text: T('tagLive') };
  if (qEval.status === 'snapshot') return { cls: '', text: T('tagSnapshot') };
  if (qEval.status === 'stale') return { cls: 'stale', text: qEval.source === 'snapshot' ? T('tagSnapshot') : T('tagStale') };
  return { cls: 'unavailable', text: T('tagUnavailable') };
}

let priceRefreshing = false;

// Per-asset simulator state (kept in memory; never persisted as real positions).
const state = Object.fromEntries(ASSETS.map(a => {
  const qty = a.defaultQty;
  const targetLtv = a.defaultLtv;
  const borrow = +(qty * a.hypotheticalPrice * targetLtv / 100).toFixed(2);
  return [a.id, {
    mode: 'live', // 'live' (current quote; pauses if unavailable/stale) | 'hypothetical' (pure hypothetical example)
    qtyStr: String(qty),
    borrowStr: String(borrow),
    targetLtv,
    hypPriceStr: String(a.hypotheticalPrice)
  }];
}));

function activeAssetId() {
  const m = /^#collateral-(btc|eth|bnb|sol)$/.exec(location.hash);
  return m ? m[1] : 'btc';
}

function getAsset(id) {
  return ASSETS.find(a => a.id === id) || ASSETS[0];
}

// Compute simulation outputs.
// Strictly returns NaN (rendered as "—", never 0) whenever quote is unavailable/stale or any input is invalid.
function compute(asset, st, nowMs = Date.now()) {
  const qEval = evaluateQuote(asset, nowMs);
  const isHyp = st.mode === 'hypothetical';
  const activePrice = isHyp ? parsePositive(st.hypPriceStr) : (qEval.usable ? qEval.price : NaN);
  const priceReady = Number.isFinite(activePrice) && activePrice > 0;

  if (!priceReady) {
    return {
      qEval,
      isHyp,
      priceReady: false,
      activePrice: NaN,
      qty: NaN,
      borrow: NaN,
      valuationUsd: NaN,
      maxBorrowUsdt: NaN,
      curLtv: NaN,
      liqPriceUsd: NaN,
      dropBuffer: NaN,
      healthFactor: NaN,
      interest30: NaN,
      interestYear: NaN,
      reverseQty: NaN,
      riskLevel: 'none',
      riskKey: 'riskPaused',
      valid: false
    };
  }

  const qty = parsePositive(st.qtyStr);
  const borrow = parsePositive(st.borrowStr);
  const valuationUsd = Number.isFinite(qty) ? qty * activePrice : NaN;
  // Explicit 1 USDT ≈ 1 USD approximation for borrow cap / LTV / liquidation calculation.
  const maxBorrowUsdt = Number.isFinite(valuationUsd) ? valuationUsd * (asset.maxLtv / 100) : NaN;
  const curLtv = Number.isFinite(valuationUsd) && valuationUsd > 0 && Number.isFinite(borrow) ? (borrow / valuationUsd) * 100 : NaN;
  const liqPriceUsd = Number.isFinite(qty) && qty > 0 && Number.isFinite(borrow) ? borrow / (qty * (asset.liqLtv / 100)) : NaN;
  const dropBuffer = Number.isFinite(liqPriceUsd) ? (1 - liqPriceUsd / activePrice) * 100 : NaN;
  const healthFactor = Number.isFinite(valuationUsd) && Number.isFinite(borrow) && borrow > 0 ? (valuationUsd * (asset.liqLtv / 100)) / borrow : NaN;
  const summaryReady = Number.isFinite(qty) && Number.isFinite(borrow);
  const interest30 = summaryReady ? borrow * (asset.apr / 100) * 30 / 365 : NaN;
  const interestYear = summaryReady ? borrow * (asset.apr / 100) : NaN;
  const reverseQty = Number.isFinite(borrow) && st.targetLtv > 0 ? borrow / (activePrice * (st.targetLtv / 100)) : NaN;

  let riskLevel = 'none';
  let riskKey = 'riskPaused';
  if (Number.isFinite(curLtv)) {
    if (curLtv > asset.maxLtv + 1e-6) { riskLevel = 'high'; riskKey = 'riskOver'; }
    else if (curLtv >= asset.maxLtv * 0.85) { riskLevel = 'high'; riskKey = 'riskHigh'; }
    else if (curLtv >= asset.maxLtv * 0.62) { riskLevel = 'mid'; riskKey = 'riskMid'; }
    else { riskLevel = 'low'; riskKey = 'riskLow'; }
  }

  const valid = Number.isFinite(qty) && Number.isFinite(borrow) && Number.isFinite(curLtv) && curLtv <= asset.maxLtv + 1e-6;
  return {
    qEval,
    isHyp,
    priceReady: true,
    activePrice,
    qty,
    borrow,
    valuationUsd,
    maxBorrowUsdt,
    curLtv,
    liqPriceUsd,
    dropBuffer,
    healthFactor,
    interest30,
    interestYear,
    reverseQty,
    riskLevel,
    riskKey,
    valid
  };
}

function formatDropBuffer(calc) {
  if (!calc.priceReady || !Number.isFinite(calc.dropBuffer)) return '—';
  if (calc.dropBuffer <= 0) return T('dropBreached');
  return '-' + calc.dropBuffer.toFixed(2) + '%';
}

function errorForCalc(asset, st, calc) {
  if (!calc.priceReady) {
    return calc.isHyp ? T('errInvalidHypPrice') : '';
  }
  if (!Number.isFinite(calc.qty)) return T('errInvalidQty');
  if (!Number.isFinite(calc.borrow)) return T('errInvalidBorrow');
  if (calc.curLtv > asset.maxLtv + 1e-6) return T('errOverLtv', { cur: calc.curLtv.toFixed(2), max: asset.maxLtv });
  return '';
}

function chainMismatchNote(asset) {
  const netInfo = networks[network] || { chainName: 'Chain ' + network };
  const netLabel = netInfo.chainName + ' · ' + network;
  if (asset.id === 'bnb' && network !== 56) {
    return T('chainMismatchBnb', { net: netLabel });
  }
  if (asset.id !== 'bnb') {
    return T('chainMismatchOther', { net: netLabel, sym: asset.symbol });
  }
  return '';
}

/* ---------- 1. Hero Floating Miner -> BTC/ETH/BNB/SOL Morph Controller ---------- */
const artEl = document.querySelector('.hero .art');
const heroMorphEl = $('heroMorph');
const reducedMotionQuery = window.matchMedia ? window.matchMedia('(prefers-reduced-motion: reduce)') : { matches: false };
let morphStep = 0;
let morphPaused = false;
let morphTimer = null;

function renderHeroMorphMarkup() {
  if (!heroMorphEl) return;
  const coins = ASSETS.map(a =>
    '<div class="morphCoin" data-morph-coin="' + a.id + '" style="--accent:' + a.accent + '" aria-hidden="true">' +
      '<div class="coinPlate"><img src="' + a.icon + '" alt="' + a.symbol + '"></div>' +
      '<span class="coinTag"><i></i>' + a.symbol + ' · ' + T('heroPreviewLabel') + '</span>' +
    '</div>'
  ).join('');
  const dock = ASSETS.map(a =>
    '<a href="#collateral-' + a.id + '" data-dock="' + a.id + '" style="--accent:' + a.accent + '">' +
      '<img src="' + a.icon + '" alt="" width="18" height="18">' + a.symbol +
    '</a>'
  ).join('') + '<span class="dockTag">' + T('previewBadge') + '</span>';

  heroMorphEl.innerHTML =
    '<div class="morphStage">' +
      '<div class="morphHalo" aria-hidden="true"></div>' +
      '<div class="morphRing" aria-hidden="true"></div>' +
      coins +
    '</div>' +
    '<div class="morphDock" role="navigation" aria-label="BTC ETH BNB SOL">' + dock + '</div>';

  heroMorphEl.querySelectorAll('[data-dock]').forEach(link => {
    const id = link.dataset.dock;
    const idx = ASSETS.findIndex(a => a.id === id);
    link.addEventListener('mouseenter', () => { morphPaused = true; morphStep = idx; applyHeroMorphState(); });
    link.addEventListener('mouseleave', () => { morphPaused = false; });
    link.addEventListener('focus', () => { morphPaused = true; morphStep = idx; applyHeroMorphState(); });
    link.addEventListener('blur', () => { morphPaused = false; });
  });

  applyHeroMorphState();
}

function applyHeroMorphState() {
  if (!artEl || !heroMorphEl) return;
  const reduced = !!reducedMotionQuery.matches;
  const current = reduced ? null : (morphStep < ASSETS.length ? ASSETS[morphStep] : null);
  artEl.classList.toggle('morph-active', !!current);
  if (current) artEl.setAttribute('data-morph', current.id);
  else artEl.removeAttribute('data-morph');

  heroMorphEl.querySelectorAll('[data-morph-coin]').forEach(el => {
    el.classList.toggle('on', reduced || (current && el.dataset.morphCoin === current.id));
  });
  heroMorphEl.querySelectorAll('[data-dock]').forEach(el => {
    el.classList.toggle('on', !!current && el.dataset.dock === current.id);
  });
}

function startHeroMorphLoop() {
  clearInterval(morphTimer);
  if (reducedMotionQuery.matches) {
    applyHeroMorphState();
    return;
  }
  morphTimer = setInterval(() => {
    if (document.hidden || morphPaused || reducedMotionQuery.matches) return;
    morphStep = (morphStep + 1) % (ASSETS.length + 1);
    applyHeroMorphState();
  }, 3000);
}

if (reducedMotionQuery.addEventListener) {
  reducedMotionQuery.addEventListener('change', () => { startHeroMorphLoop(); applyHeroMorphState(); });
}

/* ---------- 2. Borrow Section 4-Asset Entry Cards (#majorEntry) ---------- */
function renderMajorEntry() {
  const host = $('majorEntry');
  if (!host) return;
  const nowMs = Date.now();
  host.innerHTML =
    '<div class="mjEntryHead">' +
      '<div>' +
        '<div class="tag">' + glyph56('coin') + T('entryTag') + '</div>' +
        '<h4>' + T('entryTitle') + ' <span class="mjPreviewPill">' + T('notLiveBadge') + '</span></h4>' +
        '<p>' + T('entryDesc') + '</p>' +
      '</div>' +
    '</div>' +
    '<div class="mjEntryGrid">' +
      ASSETS.map(a => {
        const qEval = evaluateQuote(a, nowMs);
        const pill = statusPill(qEval, false);
        const displayPrice = qEval.usable ? fmtUsdCode(qEval.price) : (qEval.source === 'snapshot' ? fmtUsdCode(qEval.historicalPrice) : '—');
        const tsText = qEval.timestampMs ? formatTimestamp(qEval.timestampMs) : '—';
        return '<a class="mjAssetCard" href="#collateral-' + a.id + '" style="--accent:' + a.accent + '">' +
          '<div class="mjAssetTop">' +
            '<img src="' + a.icon + '" alt="' + a.symbol + '">' +
            '<div><b>' + a.symbol + ' <span class="mjPreviewPill ' + pill.cls + '">' + pill.text + '</span></b><small>' + a.name + '</small></div>' +
          '</div>' +
          '<div class="mjAssetMeta">' +
            '<div><span>' + T('refPrice') + '</span><strong>' + displayPrice + '</strong></div>' +
            '<div><span>' + T('exampleLtv') + '</span><strong>' + a.maxLtv + '%</strong></div>' +
            '<div><span>' + T('exampleApr') + '</span><strong>' + a.apr.toFixed(2) + '%</strong></div>' +
          '</div>' +
          '<p class="mjAssetTime ' + (qEval.usable ? '' : 'bad') + '">' + T('dataTime') + ': ' + tsText + '</p>' +
          '<p class="mjChainNote">' + T(a.evmSupportKey) + '</p>' +
          '<span class="mjCardAction"><span>' + T('openSim') + '</span><span>→</span></span>' +
        '</a>';
      }).join('') +
    '</div>' +
    '<div class="mjEntryFoot"><span>' + T('entryFoot') + '</span></div>';
}

/* ---------- 3. Dedicated Collateral Detail & Simulator Page (#majorView) ---------- */
function escapeAttr(s) {
  return String(s ?? '').replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;');
}

function renderMajorView() {
  const host = $('majorView');
  if (!host || host.hidden) return;
  const nowMs = Date.now();
  const id = activeAssetId();
  const asset = getAsset(id);
  const st = state[id];
  const calc = compute(asset, st, nowMs);
  const qEval = calc.qEval;
  const pill = statusPill(qEval, calc.isHyp);

  const ltvPresets = [...new Set([25, 40, Math.min(50, asset.maxLtv), asset.maxLtv])];
  const netName = (networks[network]?.chainName || 'BSC') + ' · ' + network;
  const walletLine = wallet
    ? '<span>' + T('walletConn') + ': <code>' + short(wallet) + '</code> · ' + netName + '</span>'
    : '<span>' + T('walletNone') + ' · ' + netName + '</span>';

  const errorMsg = errorForCalc(asset, st, calc);
  const meterPct = calc.priceReady && Number.isFinite(calc.curLtv) ? Math.min(100, Math.max(0, calc.curLtv)) : 0;
  const mismatch = chainMismatchNote(asset);

  const priceDisplay = calc.isHyp
    ? (Number.isFinite(calc.activePrice) ? fmtUsdCode(calc.activePrice) : '—')
    : (qEval.usable ? fmtUsdCode(qEval.price) : '—');
  const priceMeta = calc.isHyp
    ? T('hypPriceSeedNote', { time: formatTimestamp(asset.snapshotTimeMs) })
    : (T('dataTime') + ': ' + (qEval.timestampMs ? formatTimestamp(qEval.timestampMs) : '—'));

  const quotePausedHtml = !calc.isHyp && !qEval.usable
    ? '<div class="mjQuoteAlert" id="mjQuoteAlert" role="status">' +
        '<b>' + T('pausedTitle') + '</b>' +
        '<div>' + reasonText(qEval) + '</div>' +
        (qEval.source === 'snapshot' ? '<div style="margin-top:6px;color:#ffd788">' + T('histRefLine', { price: fmtUsd(qEval.historicalPrice), time: formatTimestamp(qEval.timestampMs) }) + '</div>' : '') +
        '<div class="mjQuoteActions">' +
          '<button type="button" class="mjBtnLive" id="mjAlertRefreshBtn" ' + (priceRefreshing ? 'disabled' : '') + '>' + (priceRefreshing ? T('refreshing') : '↻ ' + T('refreshBtn')) + '</button>' +
          '<button type="button" class="mjBtnHyp" data-mode="hypothetical">' + T('switchToHypBtn') + '</button>' +
        '</div>' +
      '</div>'
    : '';

  const hypBannerHtml = calc.isHyp
    ? '<div class="mjBanner hyp" role="note">' + glyph56('alert') + '<div><b>' + T('hypBannerTitle') + '</b><p>' + T('hypBannerBody') + '</p></div></div>'
    : '';

  const hypPriceFieldHtml = calc.isHyp
    ? '<div class="mjFieldGroup">' +
        '<div class="mjLabelRow"><label for="mjHypPrice">' + T('hypPriceLabel') + '</label><strong>USD</strong></div>' +
        '<div class="mjInputWrap"><input id="mjHypPrice" type="text" inputmode="decimal" autocomplete="off" value="' + escapeAttr(st.hypPriceStr) + '" placeholder="0.00"><span class="mjUnit">USD</span></div>' +
      '</div>'
    : '';

  host.innerHTML =
    '<div class="mjTopBar">' +
      '<a class="mjBack" href="#borrow">' + T('backBorrow') + '</a>' +
      '<span class="mjBadge">' + glyph56('circuit') + ' TAPEDEFI / ' + asset.symbol + ' PREVIEW</span>' +
    '</div>' +
    '<h1>' + T('detailTitle') + ' <span class="mjPreviewPill">' + T('notLiveBadge') + '</span></h1>' +
    '<div class="mjBanner" role="note">' +
      glyph56('alert') +
      '<div><b>' + T('warnTitle') + '</b><p>' + T('warnBody') + '</p></div>' +
    '</div>' +
    '<div class="mjTabs" role="tablist" aria-label="BTC ETH BNB SOL">' +
      ASSETS.map(a => {
        const aq = evaluateQuote(a, nowMs);
        const ap = statusPill(aq, false);
        const sub = aq.usable ? fmtUsdCode(aq.price) : ap.text;
        return '<a class="mjTab ' + (a.id === id ? 'on' : '') + '" href="#collateral-' + a.id + '" style="--accent:' + a.accent + '" role="tab" aria-selected="' + String(a.id === id) + '">' +
          '<img src="' + a.icon + '" alt="' + a.symbol + '">' +
          '<div><b>' + a.symbol + '</b><small>' + sub + '</small></div>' +
        '</a>';
      }).join('') +
    '</div>' +
    '<div class="mjModeBar" role="group" aria-label="' + T('modeRow') + '">' +
      '<button type="button" data-mode="live" aria-pressed="' + String(!calc.isHyp) + '">' + T('modeLive') + '</button>' +
      '<button type="button" data-mode="hypothetical" aria-pressed="' + String(calc.isHyp) + '">' + T('modeHyp') + '</button>' +
    '</div>' +
    hypBannerHtml +
    '<div class="mjGrid">' +
      '<div class="mjCard">' +
        '<div class="mjAssetHero">' +
          '<div class="mjAssetId">' +
            '<img src="' + asset.icon + '" alt="' + asset.symbol + '">' +
            '<div><h2>' + asset.name + ' (' + asset.symbol + ') <span class="mjPreviewPill ' + pill.cls + '" id="mjQuotePill">' + pill.text + '</span></h2><span>' + T(asset.evmSupportKey) + '</span></div>' +
          '</div>' +
          '<div class="mjPriceBox">' +
            '<b id="mjPriceVal" class="' + (calc.priceReady ? '' : 'muted') + '">' + priceDisplay + '</b>' +
            '<small id="mjPriceMeta">' + priceMeta + '</small>' +
            (!calc.isHyp ? '<button type="button" class="mjRefresh" id="mjRefreshBtn" ' + (priceRefreshing ? 'disabled' : '') + '>' + (priceRefreshing ? T('refreshing') : '↻ ' + T('refreshBtn')) + '</button>' : '') +
          '</div>' +
        '</div>' +

        quotePausedHtml +
        hypPriceFieldHtml +

        '<div class="mjFieldGroup">' +
          '<div class="mjLabelRow"><label for="mjQty">' + T('qtyLabel') + '</label><strong id="mjValInline">' + T('estValUsd') + ': ' + (calc.priceReady && Number.isFinite(calc.valuationUsd) ? fmtUsdCode(calc.valuationUsd) : '—') + '</strong></div>' +
          '<div class="mjInputWrap"><input id="mjQty" type="text" inputmode="decimal" autocomplete="off" value="' + escapeAttr(st.qtyStr) + '" placeholder="0.00"><span class="mjUnit"><img src="' + asset.icon + '" alt="">' + asset.symbol + '</span></div>' +
          '<div class="mjPresets">' +
            asset.presets.map(p => '<button type="button" data-qty="' + p + '" aria-pressed="' + String(Number(st.qtyStr) === p) + '">' + p + ' ' + asset.symbol + '</button>').join('') +
          '</div>' +
        '</div>' +

        '<div class="mjFieldGroup">' +
          '<div class="mjLabelRow"><label for="mjLtv">' + T('targetLtvLabel') + '</label><strong id="mjLtvVal">' + st.targetLtv + '% (' + T('maxCapShort') + ' ' + asset.maxLtv + '%)</strong></div>' +
          '<div class="mjSliderWrap">' +
            '<input id="mjLtv" type="range" min="5" max="' + asset.maxLtv + '" step="1" value="' + Math.min(asset.maxLtv, Math.max(5, Math.round(st.targetLtv))) + '">' +
            '<div class="mjSliderScale"><span>5%</span><span>' + Math.round(asset.maxLtv / 2) + '%</span><span>' + T('maxCapShort') + ' ' + asset.maxLtv + '%</span></div>' +
          '</div>' +
          '<div class="mjPresets">' +
            ltvPresets.map(p => '<button type="button" data-ltv="' + p + '" aria-pressed="' + String(Math.round(st.targetLtv) === p) + '">' + (p === asset.maxLtv ? T('maxCapShort') + ' ' + p + '%' : p + '%') + '</button>').join('') +
          '</div>' +
        '</div>' +

        '<div class="mjFieldGroup">' +
          '<div class="mjLabelRow"><label for="mjBorrow">' + T('borrowLabel') + '</label><strong id="mjCapInline">' + T('maxCap') + ': ' + (calc.priceReady && Number.isFinite(calc.maxBorrowUsdt) ? fmtUsdt(calc.maxBorrowUsdt) : '—') + '</strong></div>' +
          '<div class="mjInputWrap"><input id="mjBorrow" type="text" inputmode="decimal" autocomplete="off" value="' + escapeAttr(st.borrowStr) + '" placeholder="0.00"><span class="mjUnit"><img src="./icons/usdt.svg" alt="">USDT</span></div>' +
          '<small class="mjParityNote">' + T('parityNote') + '</small>' +
          '<div class="mjReverseBar">' +
            '<span id="mjRevText">' + T('reverseHint', { ltv: st.targetLtv }) + ' <strong>' + (calc.priceReady && Number.isFinite(calc.reverseQty) ? fmtNum(calc.reverseQty, 6) + ' ' + asset.symbol : '—') + '</strong></span>' +
            '<button type="button" id="mjReverseBtn" ' + (calc.priceReady && Number.isFinite(calc.reverseQty) ? '' : 'disabled') + '>' + T('reverseBtn') + '</button>' +
          '</div>' +
          '<div class="mjErr" id="mjErr" role="alert">' + errorMsg + '</div>' +
        '</div>' +

        '<div class="mjWalletBar">' + walletLine + '<span class="mjNoSign">' + T('noSignTag') + '</span></div>' +
        '<button type="button" class="mjPrimary" id="mjPreviewBtn" ' + (calc.valid ? '' : 'disabled') + '>' + (calc.isHyp ? T('previewCtaHyp') : T('previewCta')) + '</button>' +
        '<small class="mjFootNote">' + T('footDisclaimer') + '</small>' +
      '</div>' +

      '<div>' +
        '<div class="mjCard">' +
          '<h3>' + glyph56('trend') + T('riskTitle') + '</h3>' +
          '<div class="mjKpis">' +
            '<div class="mjKpi"><span>' + T('estValUsd') + '</span><b id="mjOutVal">' + (calc.priceReady && Number.isFinite(calc.valuationUsd) ? fmtUsdCode(calc.valuationUsd) : '—') + '</b></div>' +
            '<div class="mjKpi accent"><span>' + T('borrowLabel') + '</span><b id="mjOutBorrow">' + (calc.priceReady && Number.isFinite(calc.qty) && Number.isFinite(calc.borrow) ? fmtUsdt(calc.borrow) : '—') + '</b><small>1 USDT ≈ 1 USD</small></div>' +
          '</div>' +
          '<div class="mjRiskBox">' +
            '<div class="mjRiskHead"><span>' + T('curLtv') + ': <strong id="mjOutLtv">' + (calc.priceReady && Number.isFinite(calc.curLtv) ? calc.curLtv.toFixed(2) + '%' : '—') + '</strong></span><span class="mjRiskTag ' + calc.riskLevel + '" id="mjRiskTag">' + T(calc.riskKey) + '</span></div>' +
            '<div class="mjMeter"><i id="mjMeterBar" class="' + calc.riskLevel + '" style="width:' + meterPct + '%"></i></div>' +
            '<div class="mjMeterTicks"><span>0%</span><span>' + T('maxCapShort') + ' ' + asset.maxLtv + '%</span><span>' + T('liqLtvRow') + ' ' + asset.liqLtv + '%</span></div>' +
          '</div>' +
          '<div class="mjRow"><span>' + T('aprRow') + '</span><strong>' + asset.apr.toFixed(2) + '% (' + T('heroPreviewLabel') + ')</strong></div>' +
          '<div class="mjRow"><span>' + T('int30') + '</span><strong id="mjOutInt30">' + (calc.priceReady && Number.isFinite(calc.interest30) ? fmtUsdt(calc.interest30) : '—') + '</strong></div>' +
          '<div class="mjRow"><span>' + T('intYear') + '</span><strong id="mjOutIntYear">' + (calc.priceReady && Number.isFinite(calc.interestYear) ? fmtUsdt(calc.interestYear) : '—') + '</strong></div>' +
          '<div class="mjRow"><span>' + T('liqLtvRow') + '</span><strong class="warn">' + asset.liqLtv + '%</strong></div>' +
          '<div class="mjRow"><span>' + T('liqPriceRow') + '</span><strong id="mjOutLiqPrice" class="' + (calc.riskLevel === 'high' ? 'danger' : 'warn') + '">' + (calc.priceReady && Number.isFinite(calc.liqPriceUsd) ? fmtUsdCode(calc.liqPriceUsd) + ' / ' + asset.symbol : '—') + '</strong></div>' +
          '<div class="mjRow"><span>' + T('dropBuffer') + '</span><strong id="mjOutDrop">' + formatDropBuffer(calc) + '</strong></div>' +
          '<div class="mjRow"><span>' + T('healthFactor') + '</span><strong id="mjOutHealth">' + (calc.priceReady && Number.isFinite(calc.healthFactor) ? calc.healthFactor.toFixed(2) : '—') + '</strong></div>' +
          '<details><summary>' + T('formulaToggle') + '</summary><ul class="mjFormulaList">' +
            '<li>' + T('formula1') + '</li><li>' + T('formula2') + '</li><li>' + T('formula3') + '</li><li>' + T('formula4') + '</li>' +
          '</ul></details>' +
        '</div>' +

        '<div class="mjCard mjChainCard">' +
          '<h3>' + glyph56('circuit') + T('chainCardTitle') + '</h3>' +
          '<div class="mjRow"><span>' + T('selectedNetRow') + '</span><strong>' + netName + '</strong></div>' +
          '<div class="mjRow"><span>' + T('nativeNet') + '</span><strong>' + T(asset.nativeChainKey) + '</strong></div>' +
          '<div class="mjRow"><span>' + T('contractRow') + '</span><strong class="warn">' + T('contractNone') + '</strong></div>' +
          '<div class="mjRow" style="display:block;border-bottom:0;padding-bottom:0"><span style="display:block;margin-bottom:6px">' + T('wrappedRow') + '</span><p style="color:#d0e5dd;font-size:13px;line-height:1.6">' + T(asset.wrappedStatusKey) + '</p>' +
          (mismatch ? '<div class="mjChainWarn" id="mjChainWarn">' + mismatch + '</div>' : '') +
          '</div>' +
        '</div>' +
      '</div>' +
    '</div>' +
    '<dialog id="mjDialog"></dialog>';
}

function syncOutputs(asset, st) {
  const calc = compute(asset, st, Date.now());
  const set = (id, text) => { const el = $(id); if (el) el.textContent = text; };
  const ok = calc.priceReady;

  if (calc.isHyp) {
    const pv = $('mjPriceVal');
    if (pv) {
      pv.textContent = ok ? fmtUsdCode(calc.activePrice) : '—';
      pv.classList.toggle('muted', !ok);
    }
  }

  set('mjValInline', T('estValUsd') + ': ' + (ok && Number.isFinite(calc.valuationUsd) ? fmtUsdCode(calc.valuationUsd) : '—'));
  set('mjCapInline', T('maxCap') + ': ' + (ok && Number.isFinite(calc.maxBorrowUsdt) ? fmtUsdt(calc.maxBorrowUsdt) : '—'));
  set('mjLtvVal', st.targetLtv + '% (' + T('maxCapShort') + ' ' + asset.maxLtv + '%)');
  set('mjOutVal', ok && Number.isFinite(calc.valuationUsd) ? fmtUsdCode(calc.valuationUsd) : '—');
  set('mjOutBorrow', ok && Number.isFinite(calc.qty) && Number.isFinite(calc.borrow) ? fmtUsdt(calc.borrow) : '—');
  set('mjOutLtv', ok && Number.isFinite(calc.curLtv) ? calc.curLtv.toFixed(2) + '%' : '—');
  set('mjOutInt30', ok && Number.isFinite(calc.interest30) ? fmtUsdt(calc.interest30) : '—');
  set('mjOutIntYear', ok && Number.isFinite(calc.interestYear) ? fmtUsdt(calc.interestYear) : '—');
  set('mjOutLiqPrice', ok && Number.isFinite(calc.liqPriceUsd) ? fmtUsdCode(calc.liqPriceUsd) + ' / ' + asset.symbol : '—');
  set('mjOutDrop', formatDropBuffer(calc));
  set('mjOutHealth', ok && Number.isFinite(calc.healthFactor) ? calc.healthFactor.toFixed(2) : '—');

  const revText = $('mjRevText');
  if (revText) revText.innerHTML = T('reverseHint', { ltv: st.targetLtv }) + ' <strong>' + (ok && Number.isFinite(calc.reverseQty) ? fmtNum(calc.reverseQty, 6) + ' ' + asset.symbol : '—') + '</strong>';
  const revBtn = $('mjReverseBtn');
  if (revBtn) revBtn.disabled = !(ok && Number.isFinite(calc.reverseQty));

  const tag = $('mjRiskTag');
  if (tag) { tag.className = 'mjRiskTag ' + calc.riskLevel; tag.textContent = T(calc.riskKey); }
  const bar = $('mjMeterBar');
  if (bar) {
    bar.className = calc.riskLevel;
    bar.style.width = (ok && Number.isFinite(calc.curLtv) ? Math.min(100, Math.max(0, calc.curLtv)) : 0) + '%';
  }
  const liqEl = $('mjOutLiqPrice');
  if (liqEl) liqEl.className = calc.riskLevel === 'high' ? 'danger' : 'warn';

  set('mjErr', errorForCalc(asset, st, calc));

  const prevBtn = $('mjPreviewBtn');
  if (prevBtn) prevBtn.disabled = !calc.valid;

  const host = $('majorView');
  if (host) {
    host.querySelectorAll('[data-qty]').forEach(b => b.setAttribute('aria-pressed', String(Number(b.dataset.qty) === Number(st.qtyStr))));
    host.querySelectorAll('[data-ltv]').forEach(b => b.setAttribute('aria-pressed', String(Number(b.dataset.ltv) === Math.round(st.targetLtv))));
  }
}

function openPreviewModal(asset, st) {
  const dlg = $('mjDialog');
  if (!dlg) return;
  const calc = compute(asset, st, Date.now());
  if (!calc.valid) return;
  const modeLabel = calc.isHyp ? T('tagHyp') : T('tagLive');
  const tsLabel = calc.isHyp ? '— (' + T('tagHyp') + ')' : formatTimestamp(calc.qEval.timestampMs);
  dlg.innerHTML =
    '<h2><img src="' + asset.icon + '" alt="" width="26" height="26" style="border-radius:50%"><span>' + (calc.isHyp ? T('modalTitleHyp') : T('modalTitle')) + '</span></h2>' +
    '<div class="mjBanner ' + (calc.isHyp ? 'hyp' : '') + '" role="note">' + glyph56('alert') + '<div><p>' + T('modalWarn') + '</p></div></div>' +
    '<div class="mjRow"><span>' + T('modeRow') + '</span><strong>' + modeLabel + '</strong></div>' +
    '<div class="mjRow"><span>' + T('assetRow') + '</span><strong>' + fmtNum(calc.qty, 6) + ' ' + asset.symbol + '</strong></div>' +
    '<div class="mjRow"><span>' + T('refPrice') + '</span><strong>' + fmtUsdCode(calc.activePrice) + '</strong></div>' +
    '<div class="mjRow"><span>' + T('dataTime') + '</span><strong>' + tsLabel + '</strong></div>' +
    '<div class="mjRow"><span>' + T('estValUsd') + '</span><strong>' + fmtUsdCode(calc.valuationUsd) + '</strong></div>' +
    '<div class="mjRow"><span>' + T('borrowLabel') + '</span><strong style="color:var(--g)">' + fmtUsdt(calc.borrow) + ' (1 USDT ≈ 1 USD)</strong></div>' +
    '<div class="mjRow"><span>' + T('curLtv') + '</span><strong>' + calc.curLtv.toFixed(2) + '% (' + T('maxCapShort') + ' ' + asset.maxLtv + '%)</strong></div>' +
    '<div class="mjRow"><span>' + T('aprRow') + '</span><strong>' + asset.apr.toFixed(2) + '%</strong></div>' +
    '<div class="mjRow"><span>' + T('liqPriceRow') + '</span><strong class="warn">' + fmtUsdCode(calc.liqPriceUsd) + ' / ' + asset.symbol + '</strong></div>' +
    '<div class="mjRow"><span>' + T('nativeNet') + '</span><strong>' + T(asset.nativeChainKey) + '</strong></div>' +
    '<div class="mjRow"><span>' + T('contractRow') + '</span><strong class="warn">' + T('contractNone') + '</strong></div>' +
    '<div class="mjDialogActions"><button type="button" class="primary" data-close-mj>' + T('closeBtn') + '</button></div>';
  dlg.showModal();
  dlg.scrollTop = 0;
}

async function refreshPublicPrices() {
  if (priceRefreshing) return;
  priceRefreshing = true;
  renderMajorView();
  try {
    const ctl = new AbortController();
    const timer = setTimeout(() => ctl.abort(), 8000);
    const res = await fetch(COINGECKO_API, { signal: ctl.signal });
    clearTimeout(timer);
    if (!res.ok) throw new Error('HTTP ' + res.status);
    const data = await res.json();
    if (!data || typeof data !== 'object' || Array.isArray(data)) throw new Error('Invalid JSON');
    const nowMs = Date.now();
    applyPublicPricePayload(data, nowMs);
    // For any asset with a fresh live quote, sync default borrow if user hasn't entered a positive borrow yet.
    for (const a of ASSETS) {
      const ev = evaluateQuote(a, nowMs);
      const st = state[a.id];
      if (ev.usable && st.mode === 'live' && !Number.isFinite(parsePositive(st.borrowStr))) {
        const qty = parsePositive(st.qtyStr);
        if (Number.isFinite(qty)) st.borrowStr = String(+(qty * ev.price * (st.targetLtv / 100)).toFixed(2));
      }
    }
  } catch {
    markAllRefreshFailed();
  } finally {
    priceRefreshing = false;
    renderMajorEntry();
    renderMajorView();
  }
}

/* Event delegation on #majorView */
const majorHost = $('majorView');
if (majorHost) {
  majorHost.addEventListener('input', e => {
    const id = activeAssetId();
    const asset = getAsset(id);
    const st = state[id];
    const calcBefore = compute(asset, st, Date.now());

    if (e.target.id === 'mjHypPrice') {
      st.hypPriceStr = e.target.value;
      const p = parsePositive(st.hypPriceStr);
      const qty = parsePositive(st.qtyStr);
      if (Number.isFinite(p) && Number.isFinite(qty)) {
        st.borrowStr = String(+(qty * p * (st.targetLtv / 100)).toFixed(2));
        const bInput = $('mjBorrow');
        if (bInput) bInput.value = st.borrowStr;
      }
      syncOutputs(asset, st);
    } else if (e.target.id === 'mjQty') {
      st.qtyStr = e.target.value;
      const qty = parsePositive(st.qtyStr);
      if (calcBefore.priceReady && Number.isFinite(qty)) {
        st.borrowStr = String(+(qty * calcBefore.activePrice * (st.targetLtv / 100)).toFixed(2));
        const bInput = $('mjBorrow');
        if (bInput) bInput.value = st.borrowStr;
      }
      syncOutputs(asset, st);
    } else if (e.target.id === 'mjLtv') {
      st.targetLtv = Number(e.target.value);
      const qty = parsePositive(st.qtyStr);
      if (calcBefore.priceReady && Number.isFinite(qty)) {
        st.borrowStr = String(+(qty * calcBefore.activePrice * (st.targetLtv / 100)).toFixed(2));
        const bInput = $('mjBorrow');
        if (bInput) bInput.value = st.borrowStr;
      }
      syncOutputs(asset, st);
    } else if (e.target.id === 'mjBorrow') {
      st.borrowStr = e.target.value;
      const qty = parsePositive(st.qtyStr);
      const borrow = parsePositive(st.borrowStr);
      if (calcBefore.priceReady && Number.isFinite(qty) && Number.isFinite(borrow) && qty * calcBefore.activePrice > 0) {
        const derivedLtv = (borrow / (qty * calcBefore.activePrice)) * 100;
        const clamped = Math.min(asset.maxLtv, Math.max(5, Math.round(derivedLtv)));
        if (derivedLtv <= asset.maxLtv) {
          st.targetLtv = clamped;
          const slider = $('mjLtv');
          if (slider) slider.value = String(clamped);
        }
      }
      syncOutputs(asset, st);
    }
  });

  majorHost.addEventListener('click', e => {
    const btn = e.target.closest('button');
    if (!btn) return;
    if ('closeMj' in btn.dataset) { $('mjDialog')?.close(); return; }
    const id = activeAssetId();
    const asset = getAsset(id);
    const st = state[id];

    if (btn.id === 'mjRefreshBtn' || btn.id === 'mjAlertRefreshBtn') { refreshPublicPrices(); return; }
    if ('mode' in btn.dataset) {
      st.mode = btn.dataset.mode === 'hypothetical' ? 'hypothetical' : 'live';
      const c = compute(asset, st, Date.now());
      if (c.priceReady && !Number.isFinite(parsePositive(st.borrowStr))) {
        const q = parsePositive(st.qtyStr);
        if (Number.isFinite(q)) st.borrowStr = String(+(q * c.activePrice * (st.targetLtv / 100)).toFixed(2));
      }
      renderMajorView();
      return;
    }
    if (btn.id === 'mjPreviewBtn') { openPreviewModal(asset, st); return; }
    const calcNow = compute(asset, st, Date.now());
    if (btn.id === 'mjReverseBtn') {
      if (!calcNow.priceReady) return;
      const borrow = parsePositive(st.borrowStr);
      if (Number.isFinite(borrow) && st.targetLtv > 0) {
        const reqQty = borrow / (calcNow.activePrice * (st.targetLtv / 100));
        st.qtyStr = String(Number(reqQty.toFixed(6)));
        const qInput = $('mjQty');
        if (qInput) qInput.value = st.qtyStr;
        syncOutputs(asset, st);
      }
      return;
    }
    if ('qty' in btn.dataset) {
      st.qtyStr = btn.dataset.qty;
      const qty = Number(st.qtyStr);
      if (calcNow.priceReady) {
        st.borrowStr = String(+(qty * calcNow.activePrice * (st.targetLtv / 100)).toFixed(2));
        const bInput = $('mjBorrow');
        if (bInput) bInput.value = st.borrowStr;
      }
      const qInput = $('mjQty');
      if (qInput) qInput.value = st.qtyStr;
      syncOutputs(asset, st);
      return;
    }
    if ('ltv' in btn.dataset) {
      st.targetLtv = Number(btn.dataset.ltv);
      const slider = $('mjLtv');
      if (slider) slider.value = String(st.targetLtv);
      const qty = parsePositive(st.qtyStr);
      if (calcNow.priceReady && Number.isFinite(qty)) {
        st.borrowStr = String(+(qty * calcNow.activePrice * (st.targetLtv / 100)).toFixed(2));
        const bInput = $('mjBorrow');
        if (bInput) bInput.value = st.borrowStr;
      }
      syncOutputs(asset, st);
    }
  });
}

function renderAll() {
  renderHeroMorphMarkup();
  renderMajorEntry();
  renderMajorView();
}

window.addEventListener('hashchange', renderMajorView);
window.addEventListener('savingsContext', renderMajorView);
new MutationObserver(renderAll).observe(document.documentElement, { attributes: true, attributeFilter: ['lang'] });

// Periodically enforce the 15-minute staleness cutoff on live quotes.
setInterval(() => {
  if (document.hidden) return;
  const anyLive = ASSETS.some(a => a.quote.source === 'live');
  if (!anyLive) return;
  const nowMs = Date.now();
  let expired = false;
  for (const a of ASSETS) {
    if (a.quote.source === 'live' && nowMs - a.quote.timestampMs > STALE_MS) {
      a.quote = { value: null, source: 'unavailable', timestampMs: a.quote.timestampMs, reason: 'stale' };
      expired = true;
    }
  }
  if (expired) {
    renderMajorEntry();
    renderMajorView();
  }
}, 15000);

renderAll();
startHeroMorphLoop();
})();
