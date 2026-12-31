const glyph56=name=>'<svg class="glyph" viewBox="0 0 '+(name==='bem'?'134 143':'24 24')+'" aria-hidden="true"><use href="#ic-'+name+'"/></svg>'
const $=id=>document.getElementById(id),show=(id,t)=>$(id).textContent=t
let wallet='',serial=0
const root=document.querySelector('main')
const connected=()=>!!wallet
function loadWallet(id){
 if(wallet!==id&&wallet){selected='';field.value=''}
 wallet=id
 window.dispatchEvent(new Event("savingsContext"))
 $('address').textContent=id||''
 toolbar()
 refreshLive()
}
  const valid=id=>typeof id==='string'&&/^0x[0-9a-f]{40}$/i.test(id);
  
  const short=a=>a.slice(0,5)+'…'+a.slice(-4);
  const buttons=['current','chainBtn'];
  let provider=null,busy=false,timer;
  function closeMenus(){
    for(const id of buttons){
      $(id).setAttribute('aria-expanded','false');
      $($(id).getAttribute('aria-controls')).hidden=true;
    }
  }
  for(const id of buttons)$(id).onclick=()=>{
    const pane=$($(id).getAttribute('aria-controls')),open=pane.hidden;
    closeMenus();
    if(open){pane.hidden=false;$(id).setAttribute('aria-expanded','true')}
  };
  document.addEventListener('click',e=>{if(!e.target.closest('#tools .drop'))closeMenus()});
  document.addEventListener('keydown',e=>{
    if(e.key!=='Escape')return;
    const id=buttons.find(id=>$(id).getAttribute('aria-expanded')==='true');
    if(id){closeMenus();$(id).focus()}
  });
  function notify(message,sticky=false){
    clearTimeout(timer);show('toast',message);$('toast').hidden=false;
    if(!sticky)timer=setTimeout(()=>$('toast').hidden=true,4500);
  }
  function toolbar(){
    const n=networks[network],on=connected();
    $('chainBtn').innerHTML=$('net'+network).querySelector('svg').outerHTML;
    $('chainBtn').classList.toggle('xl',network===196);
    $('chainBtn').title=n.chainName;
    $('chainBtn').setAttribute('aria-label',tr('切換網絡')+' · '+n.chainName);
    for(const id of Object.keys(networks).map(Number))$('net'+id).setAttribute('aria-pressed',String(network===id));
    $('walletBtn').innerHTML=on?wallet.slice(-4):'<svg class="glyph" aria-hidden="true" viewBox="0 0 24 24"><use href="#ic-wallet"/></svg>'+tr('連接');
    $('walletBtn').setAttribute('aria-label',on?tr('斷開連接')+' '+wallet:tr('連接錢包'));
    $('walletBtn').title=on?tr('斷開連接')+' · '+wallet:tr('連接錢包');
    show('demoLabel','· '+n.chainName);
    show('netHint',on?tr('已連接錢包'):'BSC / X Layer / Base');

  }
  $('choices').innerHTML=names.map((n,i)=>'<button lang="'+(i?codes[i]:'zh-HK')+'" aria-label="'+n+'">'+flag(i)+n+'</button>').join('');
  Array.from($('choices').children).forEach((b,i)=>b.onclick=()=>{
    lang=i;remember('language',codes[i]);closeMenus();
    $('toast').hidden=true;show('notice','');applyLanguage();loadWallet(wallet);$('current').focus();
  });
  function useNetwork(id,account){
    if(network!==id){selected='';field.value=''}
    network=id;remember('network',String(id));loadWallet(account);
  }
  const injected=()=>({bitget:window.bitkeep?.ethereum||window.bitget?.ethereum,okx:window.okxwallet,injected:window.ethereum});
  let reconnect=saved('reconnect');
  function restore(){
    if(!reconnect||busy||connected())return;
    const p=injected()[reconnect];
    if(p?.request){listen(p);sync(p)}
  }
  function forget(){
    ++epoch;reconnect='';remember('reconnect','');closeMenus();$('toast').hidden=true;loadWallet('')
  }
  function listen(p){
    if(provider===p)return;
    provider=p;
    p.on?.('connect',()=>sync(p));
    p.on?.('accountsChanged',()=>sync(p));
    p.on?.('chainChanged',()=>sync(p));
    p.on?.('disconnect',()=>{if(provider===p){++epoch;loadWallet('')}});
  }
  let epoch=0;
  async function sync(p){
    if(busy||(!connected()&&!reconnect)||provider!==p)return;
    const version=++epoch;
    try{
      const [ids,chain]=await Promise.all([p.request({method:'eth_accounts'}),p.request({method:'eth_chainId'})]);
      if(busy||(!connected()&&!reconnect)||version!==epoch)return;
      const id=Number(chain);
      if(valid(ids[0])&&networks[id]){if(id!==network||wallet!==ids[0].toLowerCase())useNetwork(id,ids[0].toLowerCase())}
      else if(connected()){loadWallet('');notify(tr(networks[id]?'錢包未連接':'不支持此網絡'))}
    }catch{if(version===epoch&&!busy&&connected()){loadWallet('');notify(tr('錢包未連接'))}}
  }
  async function switchTo(p,id){
    const chain=networks[id];
    const change=()=>p.request({method:'wallet_switchEthereumChain',params:[{chainId:chain.chainId}]});
    try{await change()}catch(e){
      if(Number(e.code)!==4902)throw e;
      await p.request({method:'wallet_addEthereumChain',params:[chain]});
      if(Number(await p.request({method:'eth_chainId'}))!==id)await change();
    }
    if(Number(await p.request({method:'eth_chainId'}))!==id)throw Error('chain');
  }
  async function requestWallet(id){
    if(busy)return;
    closeMenus();
    const p=connected()?provider:(window.bitkeep?.ethereum||window.bitget?.ethereum||window.okxwallet||window.ethereum);
    if(!p?.request){notify(tr('請在錢包瀏覽器中打開本站'));return}
    const switching=connected();busy=true;++epoch;notify(tr('請在錢包中確認'),true);
    const lockButtons=['walletBtn','chainBtn','current'];
    lockButtons.forEach(x=>$(x).disabled=true);
    try{
      if(!switching)await p.request({method:'eth_requestAccounts'});
      if(Number(await p.request({method:'eth_chainId'}))!==id)await switchTo(p,id);
      const [ids,c]=await Promise.all([p.request({method:'eth_accounts'}),p.request({method:'eth_chainId'})]);
      if(!valid(ids[0])||Number(c)!==id)throw Error('mismatch');
      listen(p);
      if(!switching){
        reconnect=Object.keys(injected()).find(k=>injected()[k]===p)||'';
        remember('reconnect',reconnect);if(!atDesk()&&!atMajor())location.hash='account'
      }
      useNetwork(id,ids[0].toLowerCase());notify(tr('已連接錢包')+' · '+networks[id].chainName);
    }catch{
      notify(tr(switching?'網絡未切換':'錢包未連接'));
    }finally{
      busy=false;lockButtons.forEach(x=>$(x).disabled=false);
      if(connected())sync(p);
    }
  }

  $('walletBtn').onclick=()=>{if(connected()){forget()}else requestWallet(network)};
  for(const id of Object.keys(networks).map(Number))$('net'+id).onclick=()=>{
    closeMenus();if(network===id)return;
    if(connected())requestWallet(id);
    else{useNetwork(id,wallet);notify('BSC / X Layer / Base'+' · '+networks[id].chainName)}
  };
  function atDesk(){return ['#c2c','#c2c-lend','#c2c-market'].includes(location.hash)}
  function atMajor(){return /^#collateral(?:-(?:btc|eth|bnb|sol))?$/.test(location.hash)}
  function route(){
    const active=['#account','#vaults'].includes(location.hash);
    
    $('desk').hidden=!atDesk();$('majorView').hidden=!atMajor();root.hidden=active||atDesk()||atMajor();
    if(atDesk()||atMajor())window.scrollTo({top:0,behavior:'instant'});
    $('account').hidden=!active;document.body.classList.toggle('center',active);
    updateNavigation();
    if(active){if(location.hash==='#vaults')$('vaults').scrollIntoView({behavior:'instant'});else window.scrollTo({top:0,behavior:'instant'})}
    else if(['#save','#borrow','#home'].includes(location.hash))$(location.hash.slice(1)).scrollIntoView();
  }
function updateNavigation(){
  const inAccount=['#account','#vaults'].includes(location.hash);
  const bottom=scrollY+innerHeight>=document.body.offsetHeight-5;
  const item=atMajor()?1:atDesk()?2:inAccount?4:scrollY<20?0:$('save').getBoundingClientRect().top<innerHeight*.45||bottom?3:$('borrow').getBoundingClientRect().top<innerHeight*.45?1:0;
  document.querySelectorAll('nav .flex a').forEach((a,i)=>{
    a.classList.toggle('active',item===i);
    if(item===i)a.setAttribute('aria-current','location');else a.removeAttribute('aria-current');
  });
}
addEventListener('scroll',updateNavigation,{passive:true});
addEventListener('resize',updateNavigation);
const copy={
 payInterest:'支付利息|You pay interest|支払う利息|내는 이자|Lãi phải trả|ดอกเบี้ยที่จ่าย|Faedah dibayar|Bunga dibayar|Вы платите проценты',
 earnInterest:'收取利息|You earn interest|受け取る利息|받는 이자|Lãi nhận được|ดอกเบี้ยที่ได้รับ|Faedah diterima|Bunga diterima|Вы получаете проценты',
 intro:'BSC 主網 · 只讀查詢|BSC mainnet · Read only|BSC メインネット · 読み取り専用|BSC 메인넷 · 읽기 전용|BSC mainnet · Chỉ đọc|BSC mainnet · อ่านอย่างเดียว|BSC mainnet · Baca sahaja|BSC mainnet · Hanya baca|BSC · Только чтение',
 threshold:'回收觸發線|Recovery threshold|回収基準|회수 기준|Ngưỡng thu hồi|เกณฑ์เรียกคืน|Ambang pemulihan|Ambang pemulihan|Порог выкупа',
 output:'挖礦產出|Mining output|採掘報酬|채굴 보상|Sản lượng|ผลผลิต|Hasil perlombongan|Hasil tambang|Добыча',
 plan:'計劃條款 · 主網借款尚未開放。|Proposed terms · Mainnet borrowing is closed.|予定条件 · 借入開始前|예정 조건 · 대출 미개시|Điều khoản dự kiến · Chưa mở vay|เงื่อนไขที่เสนอ · ยังไม่เปิดกู้|Syarat cadangan · Pinjaman belum dibuka|Ketentuan usulan · Pinjaman belum dibuka|Проект условий · Займы пока недоступны',
 saving:'定期儲蓄 · 本息以 USDT 結算|Term savings · Principal and interest in USDT|定期預金 · 元利金は USDT|정기 예금 · 원리금 USDT|Tiết kiệm kỳ hạn · Gốc và lãi bằng USDT|ฝากประจำ · เงินต้นและดอกเบี้ย USDT|Simpanan tetap · Pokok dan faedah dalam USDT|Simpanan berjangka · Pokok dan bunga USDT|Срочные вклады · Выплаты в USDT',
 locked:'主網交易尚未開放。|Mainnet transactions are not enabled.|メインネット取引は未開始です。|메인넷 거래 미개시|Chưa mở giao dịch|ยังไม่เปิดธุรกรรม|Transaksi belum dibuka|Transaksi belum dibuka|Операции пока недоступны',
 search:'查詢礦機|Check miner|照会|조회|Tra cứu|ตรวจสอบ|Semak|Periksa|Проверить',
 hint:'輸入 TapeOut 小礦機編號，核對持有人及產能。|Enter a TapeOut NFT ID to check its owner and output.|NFT ID で所有者と産出量を確認|NFT ID로 소유자 및 생산량 조회|Nhập ID NFT để kiểm tra|กรอก NFT ID|Masukkan ID NFT|Masukkan ID NFT|Введите ID NFT',
 daily:'預計日產|Est. daily output|推定日産|예상 일일 생산량|Ước tính mỗi ngày|ต่อวันโดยประมาณ|Anggaran harian|Estimasi harian|Прогноз за сутки',
 stale:'資料過期或暫時無法讀取|Stale or unavailable|更新失敗|갱신 실패|Dữ liệu cũ|ข้อมูลเก่า|Data lapuk|Data usang|Данные устарели',
 match:'持有人符合|Owner matches|所有者一致|소유자 일치|Đúng chủ sở hữu|เจ้าของตรงกัน|Pemilik sepadan|Pemilik cocok|Владелец совпадает',
 other:'持有人與錢包不同|Different owner|所有者不一致|소유자 불일치|Khác chủ sở hữu|เจ้าของต่างกัน|Pemilik berbeza|Pemilik berbeda|Другой владелец',
 quote:'近期成交及流動性待核實，暫無認可估值。|No collateral quote until sales and liquidity are verified.|評価額は検証待ち|평가액 검증 대기|Chưa xác minh định giá|รอตรวจสอบราคา|Penilaian belum disahkan|Valuasi belum terverifikasi|Оценка не подтверждена',
 active:'挖礦中|Mining|採掘中|채굴 중|Đang đào|กำลังขุด|Melombong|Menambang|Добыча',
 verified:'驗證池|Verified pool|検証済み|검증 풀|Đã xác minh|ยืนยันแล้ว|Disahkan|Terverifikasi|Проверенный пул',
 pending:'PoD 已記帳待領|PoD pending (stored)|PoD 未受取|PoD 미수령|PoD chưa nhận|PoD รอรับ|PoD tertunda|PoD tertunda|PoD к получению'
}
const L=k=>copy[k].split('|')[lang]
const collection='0xb1024b89886B9a34Aa4ff5F31C411D708b20a14C'
const box=document.createElement('div')
box.id='livePanel'
box.innerHTML='<div class="tag">'+glyph56('chip')+' TAPEOUT / BSC · 56</div><form><input aria-label="TapeOut NFT ID" inputmode="numeric" maxlength="19" placeholder="NFT #"><button class="primary" data-live="search"></button></form><div id="owned"></div><div id="readout" aria-live="polite"></div>'
const field=box.querySelector('input')
let selected='',context,cache,delta,lastHeight=0n,loading=false
function place(){(root.hidden?$('vaults'):$('podMonitor')).append(box);$('vaults').classList.add('panel')}
function nav(){route();place()}
const fmtB=n=>(Number(n)/1e8).toFixed(8)
const row56=(label,val)=>'<div class="liveRow"><span>'+label+'</span><strong>'+val+'</strong></div>'
const nftLink=(id)=>'<a target="_blank" rel="noopener" href="https://bscscan.com/nft/'+collection+'/'+id+'">#'+id+' ↗</a>'
const metric56=(ic,title,value)=>'<div>'+glyph56(ic)+'<span>'+title+'</span><b>'+value+'</b></div>'
function draw(s,failed=false){
 const r=$('readout')
 if(!s){r.textContent=failed?L('stale'):'…';return}
 const {m,id,time,block,daily,v,u,bps}=s
 const stale=failed||Date.now()-time>120000
 const header='<small class="'+(stale?'bad':'')+'">'+glyph56('time')+' '+(stale?L('stale')+' · ':'')+'<a target="_blank" rel="noopener" href="https://bscscan.com/block/'+block+'">#'+block+' ↗</a> · '+new Date(time).toLocaleString(lang?codes[lang]:'zh-HK',{timeZone:'Asia/Kuala_Lumpur',hour12:false})+' MYT'+'</small>'
 const text=(cn,en)=>lang===0?cn:en
 const line=(ic,label,val)=>row56(glyph56(ic)+label,val)
 const expanded=new Set([...r.querySelectorAll('details[open]')].map(d=>d.dataset.group))
 const group=(key,ic,title,rows)=>'<details data-group="'+key+'" '+(expanded.has(key)?'open':'')+'><summary>'+glyph56(ic)+title+'</summary>'+rows+'</details>'
 let body='',spec=''
 const title=['礦機概覽','Miner overview','マイナー概要','채굴기 개요','Tổng quan máy đào','ภาพรวมเครื่องขุด','Ringkasan pelombong','Ringkasan penambang','Обзор майнера'][lang]
 const heading=(name,badge)=>'<div class="fundTitle"><b>'+name+'</b><small>'+badge+'</small></div>'
 if(!id)body+=heading(title,'PoD')+'<div class="metrics56 pair">'+metric56('bem',text('全網日產','Network / day'),fmtB(daily)+' BEM')+metric56('stack',L('verified'),v.toLocaleString()+' H')+'</div>'
 if(wallet){
  const count=line('wallet','TapeOut NFT · '+short(wallet),s.count??'—')
  if(id)spec+=count;else body+=count
  if(s.count&&!id)body+='<small>'+text('僅自動查找最近 5,000 個區塊的轉入記錄。其他礦機請輸入編號。','Auto-detection covers the last 5,000 blocks. Enter the NFT ID for older transfers.')+'</small>'
 }
 if(id){
  body+=heading(nftLink(id),glyph56(m?.s[9]===1n?'bolt':'alert')+' '+!m?L('stale'):m.s[9]===1n?L('active'):text(['未啟動','','已撤銷','冷卻','已停止'],['Idle','','Revoked','Cooling','Stopped'])[Number(m.s[9])])
  if(m){
   const owner='<a target="_blank" rel="noopener" href="https://bscscan.com/address/'+m.owner+'">'+short(m.owner)+' ↗</a>'
   spec+=line('stack',L('verified'),m.h+' H · '+(10000-Number(bps))/100+'%')+line('stack',text('未驗證池','Unverified pool'),m.j+' H · '+Number(bps)/100+'%')
   spec+=line('circuit','NAND / Latch',m.s[11]+' / '+m.s[12])+line('trend',text('最優設計 / 額外權重','Optimal / bonus'),(m.s[15]?'✓':'×')+' / '+m.s[14]+' H')
   body+='<div class="metrics56 pair">'+metric56('bem',L('daily'),fmtB(m.output)+' BEM')+metric56('coin',L('pending'),fmtB(m.pending)+' BEM')+'</div>'
   body+=line('chip',text('有效算力','Power'),(m.h+m.j)+' H')
   body+=line(wallet&&m.owner!==wallet?'alert':'wallet',wallet?(m.owner===wallet?L('match'):L('other')):text('持有人','Owner'),owner)

  }
 }
 if(id){
  spec+=line('chip',text('礦機合約','NFT contract'),'<a target="_blank" rel="noopener" href="https://bscscan.com/address/'+collection+'">'+short(collection)+' ↗</a>')
  body+=group('miner','chip',text('礦機參數','Miner details'),spec)
 }
 const network=(id?line('bem',text('全網日產','Network / day'),fmtB(daily)+' BEM')+line('stack',L('verified'),v.toLocaleString()+' H'):'')+
  line('stack',text('未驗證池','Unverified pool'),u.toLocaleString()+' H')+line('trend',text('算力變化','Power change'),delta==null?'—':String(delta)+' H')
 const valuation=line('vault',text('認可估值','Collateral value'),'—')+line('percent','LTV 70% · '+tr('最高可借'),'—')+line('alert','80% · '+L('threshold'),'—')
 r.innerHTML=body+group('network','circuit',text('全網算力','Network power'),network)+group('value','vault',text('抵押估值','Valuation'),valuation+'<small>'+L('quote')+'</small>')+header
 r.classList.toggle('old',stale)
}
function rpc56(url,signal){
 let queue=[],scheduled=false
 async function flush(){
  scheduled=false
  const batch=queue;queue=[]
  try{
   const res=await fetch(url,{method:'POST',signal,headers:{'Content-Type':'application/json'},body:JSON.stringify(batch.map(({method,params},id)=>({jsonrpc:'2.0',method,params,id})))})
   const data=await res.json()
   if(!Array.isArray(data))throw Error('RPC')
   for(const [id,q] of batch.entries()){
    const item=data.find(d=>d.id===id)
    if(item?.result==null)q.reject(Error('RPC'))
    else q.resolve(item.result)
   }
  }catch(e){batch.forEach(q=>q.reject(e))}
 }
 return (method,...params)=>new Promise((resolve,reject)=>{
  queue.push({method,params,resolve,reject})
  if(!scheduled){scheduled=true;queueMicrotask(flush)}
 })
}
async function holdings(rpc,s,addr){
 const tag='0x'+s.block.toString(16),owner=addr.slice(2).padStart(64,'0')
 const call=data=>rpc('eth_call',{to:collection,data},tag)
 const count=await call('0x70a08231'+owner)
 if(!/^0x[0-9a-f]{64}$/i.test(count))return
 s.count=BigInt(count)
 if(!s.count||s.id)return
 try{
  const logs=await rpc('eth_getLogs',{address:collection,fromBlock:'0x'+(s.block-4999n).toString(16),toBlock:tag,topics:['0xddf252ad1be2c89b69c2b068fc378daa952ba7f163c4a11628f55a4df523b3ef',null,'0x'+owner]})
  const ids=[...new Set(logs.filter(x=>!x.removed&&/^0x[0-9a-f]{64}$/i.test(x.topics[3])).map(x=>x.topics[3]))].reverse().slice(0,8)
  const results=await Promise.all(ids.map(async id=>(await call('0x6352211e'+id.slice(2)).catch(()=>'' )).toLowerCase()==='0x'+owner?String(BigInt(id)):null))
  s.ids=results.filter(Boolean)
 }catch{}
}
async function refreshLive(){
 const key=[network,wallet,selected].join('/')
 if(context!==key){
  cache=null;delta=null;context=key;$('owned').replaceChildren();$('readout').replaceChildren()
 }
 const n=++serial
 for(const x of document.querySelectorAll('[data-live]'))x.textContent=L(x.dataset.live)
 $('scope').textContent='BNB Smart Chain · 56';field.title=L('hint')
 const away=network!==56
 document.body.classList.toggle('away56',away)
 $('saveChain').hidden=!away
 box.querySelector('form').hidden=away
 if(away){
  $('scope').textContent=networks[network].chainName+' · '+L('locked')
  const hint=['切換至 BSC 查看礦機與儲蓄','Switch to BSC for miners and savings','マイナーと貯蓄は BSC で表示','채굴기와 예금은 BSC에서 확인','Chuyển sang BSC để xem máy đào và tiết kiệm','เปลี่ยนเป็น BSC เพื่อดูเครื่องขุดและเงินออม','Tukar ke BSC untuk pelombong dan simpanan','Beralih ke BSC untuk penambang dan tabungan','Перейдите в BSC для просмотра майнеров и вкладов'][lang]
  $('readout').innerHTML='<p>'+hint+'</p><button type="button" class="btn">BNB Smart Chain ↗</button>'
  $('readout').querySelector('button').onclick=()=>$('net56').click()
  field.disabled=true;loading=false;return
 }
 field.disabled=false;box.querySelector('button').disabled=false
 loading=true
 draw(cache)
 for(const url of ['https://bsc-rpc.publicnode.com','https://bsc-dataseed.bnbchain.org']){
  const ctl=new AbortController(),timer=setTimeout(()=>ctl.abort(),19000)
  try{
   const rpc=rpc56(url,ctl.signal)
   const s=await podSnapshot(rpc,selected)
   if(n!==serial)return
   if(wallet)await holdings(rpc,s,wallet).catch(()=>{})
   if(n!==serial)return
   if(s.block<lastHeight||Date.now()-s.time>120000||s.time>Date.now()+60000)throw Error('stale')
   if(selected&&!s.m&&url.includes('publicnode'))throw Error('miner')
   if(selected&&!s.m&&cache?.m)throw Error('miner')
   if(wallet&&s.count==null&&cache?.count!=null)throw Error('balance')
   delta=cache?s.v+s.u-cache.v-cache.u:null
   cache=s;lastHeight=s.block;draw(s);loading=false
   $('owned').replaceChildren()
   for(const id of s.ids||[]){
    const b=document.createElement('button');b.type='button';b.textContent='#'+id
    b.onclick=()=>{field.value=selected=id;refreshLive()};$('owned').append(b)
   }
   if(s.ids?.length===1&&s.count===1n){field.value=selected=s.ids[0];refreshLive()}
   return
  }catch{}finally{clearTimeout(timer)}
 }
 if(n===serial){loading=false;draw(cache,true)}
}
box.querySelector('form').onsubmit=e=>{
 e.preventDefault()
 if(!/^[1-9]\d{0,18}$/.test(field.value)){field.focus();notify(L('hint'));return}
 selected=field.value;refreshLive()
}
field.oninput=()=>{if(selected!==field.value){++serial;selected='';loading=false;cache=null;$('readout').textContent='—'}}
applyLanguage();nav();loadWallet('')
addEventListener('hashchange',nav)
setInterval(()=>{if(!document.hidden&&!loading&&(!field.value||selected))refreshLive()},45000)
document.addEventListener('visibilitychange',()=>{if(!document.hidden)refreshLive()})

addEventListener('storage',e=>{if(e.key==='tapedefi.reconnect'&&!e.newValue)forget()})
addEventListener('ethereum#initialized',restore)
addEventListener('pageshow',restore)
document.addEventListener('visibilitychange',()=>{if(!document.hidden)restore()})
for(const ms of [0,350,1200,3500])setTimeout(restore,ms)
