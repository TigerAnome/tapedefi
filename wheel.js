// Keep the form controls as the source of truth for quotes and previews.
(()=>{
  const dialog=document.createElement('dialog');
  dialog.id='picker';
  dialog.setAttribute('aria-labelledby','pickTitle');
  dialog.innerHTML='<div class="pickTop"><button type="button" class="dismiss">×</button><strong id="pickTitle"></strong><button type="button" class="accept">✓</button></div><div class="drum" tabindex="0" role="listbox" aria-labelledby="pickTitle"><div class="guide"></div></div>';
  document.body.append(dialog);
  const drum=dialog.querySelector('.drum'), ok=dialog.querySelector('.accept'), cancel=dialog.querySelector('.dismiss');
  const forms=['rig','currency','asset'];
  const icon=(key)=>{
    if(key==='BEM')return '<span class="coinIcon" aria-hidden="true"><svg class="bemMark" viewBox="0 0 134 143" aria-hidden="true"><use href="#ic-bem"/></svg></span>';
    if(key==='A'||key==='B')return '<span aria-hidden="true" class="miniRig type'+key+'"><img src="./bem.webp" alt=""><i>'+key+'</i></span>';
    return '<img class="assetMark" alt="" src="./icons/'+key.toLowerCase()+'.svg">';
  };
  const trigger={};
  let items=[],index=0,apply,origin,drag=null,last=0,offset=0;
  const wrap=i=>(i%items.length+items.length)%items.length;
  const rows=Array.from({length:5},(_,k)=>{
    const node=document.createElement('div');node.className='reelItem';node.id='reel'+k;node.setAttribute('role','option');drum.append(node);return node;
  });
  const info=document.createElement('div');
  info.id='rigPreview';info.hidden=true;dialog.append(info);
  function paint(){
    info.hidden=origin!==trigger.rig;
    if(!info.hidden){
      const {v,rates,bem,quote}=VaultDemo;
      const value=quote(index);
      info.replaceChildren();
      for(const text of [
        tr('模擬試算')+' · '+($('rig').options[index].dataset.vault?v('mining'):v('only')),
        v('daily')+' · '+bem(rates[index]),
        tr('抵押估值（示例）')+' · '+fmt(value)+' USDT',
        tr('最高可借')+' · '+fmt(value*market.ltv)+' USDT',
        '2026-12-23 10:53 · BSC'
      ]){
        const line=document.createElement('div');line.textContent=text;info.append(line);
      }
    }
    rows.forEach((node,k)=>{
      const pos=k-2, entry=items[wrap(index+pos)];
      node.innerHTML=entry.icon+'<span></span>';
      node.lastChild.textContent=entry.text;
      node.setAttribute('aria-selected',String(!pos));
      node.setAttribute('aria-hidden',String(Math.abs(pos)>1||(items.length===2&&pos<0)));
    });
    drum.setAttribute('aria-activedescendant',rows[2].id);
  }
  function project(shift){
    rows.forEach((node,k)=>{
      const p=k-2+shift,d=Math.abs(p);
      node.style.transform='translateY('+(100*p)+'%) rotateX('+(-p*29)+'deg) scaleY('+(1-.09*d)+')';
      node.style.opacity=Math.max(0,1-.32*d-.52*Math.max(0,d-1));
    });
  }
  function move(n){
    index=wrap(index+n);paint();
    drum.classList.add('instant');project(n+offset);drum.getBoundingClientRect();
    drum.classList.remove('instant');offset=0;project(0);
  }
  function finish(){dialog.close();apply(index)}
  function open(button,title,values,selected,callback){
    drum.classList.toggle('tokens',button===trigger.currency||button===trigger.asset);
    origin=button;items=values;index=selected;apply=callback;drag=null;offset=0;last=0;
    $('pickTitle').textContent=title;
    cancel.setAttribute('aria-label',tr('取消'));
    ok.setAttribute('aria-label',['確定','Confirm','決定','확인','Xác nhận','ยืนยัน','Sahkan','Konfirmasi','Готово'][lang]);
    origin.setAttribute('aria-expanded','true');
    drum.classList.add('instant');paint();project(0);dialog.showModal();drum.focus({preventScroll:true});
  }
  cancel.onclick=()=>dialog.close();ok.onclick=finish;
  dialog.onclose=()=>{origin.setAttribute('aria-expanded','false');drag=null};
  dialog.addEventListener('click',e=>{
    if(e.target!==dialog)return;
    const r=dialog.getBoundingClientRect();
    if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)dialog.close();
  });
  drum.onkeydown=e=>{
    if(['ArrowDown','ArrowUp','Enter',' '].includes(e.key)){
      e.preventDefault();if(e.key.startsWith('Arrow'))move(e.key==='ArrowDown'?1:-1);else finish();
    }
  };
  drum.addEventListener('wheel',e=>{
    e.preventDefault();if(e.deltaY&&Date.now()-last>145){move(Math.sign(e.deltaY));last=Date.now()}
  },{passive:false});
  drum.onpointerdown=e=>{
    if(!e.isPrimary||e.button!==0)return;
    drum.setPointerCapture(e.pointerId);drag={start:e.clientY,y:e.clientY,moved:false};
  };
  drum.onpointermove=e=>{
    if(!drag||!e.isPrimary)return;
    if(Math.abs(e.clientY-drag.start)>5)drag.moved=true;
    if(!drag.moved)return;
    offset+=(e.clientY-drag.y)/(drum.clientHeight/3);drag.y=e.clientY;
    const delta=Math.round(offset);
    if(delta){index=wrap(index-delta);offset-=delta;paint()}
    drum.classList.add('instant');project(offset);
  };
  drum.onpointercancel=()=>{drag=null;move(0)};
  drum.onpointerup=e=>{
    if(!drag||!e.isPrimary)return;
    const moved=drag.moved;drag=null;
    if(moved){move(0);return}
    const n=Math.floor((e.clientY-drum.getBoundingClientRect().top)/(drum.clientHeight/3))-1;
    if(n)move(Math.sign(n));else finish();
  };
  function configure(b){
    b.setAttribute('aria-haspopup','dialog');b.setAttribute('aria-expanded','false');b.setAttribute('aria-controls','picker');
  }
  const options=s=>Array.from(s.options,(o,i)=>({text:o.textContent,icon:icon(s.id==='rig'?'AB'[i]:o.value)}));
  function refresh(){
    for(const id of forms){
      const s=$(id),b=trigger[id],choice=options(s)[s.selectedIndex];
      b.innerHTML=choice.icon+'<span class="picked"></span><span class="arrows" aria-hidden="true"></span>';
      b.querySelector('.picked').textContent=choice.text;
      b.setAttribute('aria-label',s.getAttribute('aria-label')+' · '+choice.text);
    }
  }
  for(const id of forms){
    const s=$(id),b=trigger[id]=document.createElement('button');
    b.type='button';b.className='pickTrigger';configure(b);
    s.hidden=true;s.after(b);
    b.onclick=()=>open(b,s.getAttribute('aria-label'),options(s),s.selectedIndex,i=>{
      if(s.selectedIndex!==i){s.selectedIndex=i;s.dispatchEvent(new Event('input',{bubbles:true}));s.dispatchEvent(new Event('change',{bubbles:true}))}
      refresh();
    });
  }
  refresh();
  $('choices').addEventListener('click',refresh);
  $('rig').addEventListener('change',refresh);
})();
