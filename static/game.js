(() => {
  const style = document.createElement('style');
  style.textContent = `
  #dmGame{position:fixed;inset:0;z-index:30;display:none;overflow:auto;overscroll-behavior:contain;color:#edf5ff;font-family:Manrope,Arial,sans-serif;background:radial-gradient(ellipse at 50% 24%,#123b60 0%,#071a31 43%,#030b18 100%)}
  #dmGame:before{content:"";position:fixed;inset:0;pointer-events:none;opacity:.15;background-image:url('/static/game-pattern.svg'),radial-gradient(circle at 15% 18%,transparent 0 22px,#1c4c78 23px 24px,transparent 25px),radial-gradient(circle at 85% 65%,transparent 0 28px,#1c4c78 29px 30px,transparent 31px);background-size:360px 520px,190px 220px,230px 250px;background-position:center top,0 0,100% 100%}
  #dmGame.open{display:block}.dm-game-wrap{position:relative;z-index:1;width:100%;max-width:760px;min-height:100%;margin:auto;padding:14px 16px calc(22px + env(safe-area-inset-bottom));display:flex;flex-direction:column}
  .dm-game-top{display:grid;grid-template-columns:54px 1fr auto;align-items:center;gap:10px;min-height:54px}
  .dm-game-back{width:52px;height:48px;border:1px solid #294968;background:linear-gradient(145deg,#0b2038,#061326);color:#eaf4ff;border-radius:17px;font-size:22px;box-shadow:0 7px 22px #0006,inset 0 1px #ffffff18}
  .dm-game-top>div:nth-child(2){text-align:center}.dm-game-title{font-size:12px;letter-spacing:2.6px;color:#d9eaff;font-weight:800}.dm-game-meta{font-size:11px;color:#8eaac7}.dm-game-top #dmDeckMeta{max-width:82px;text-align:right;line-height:1.4}
  .dm-felt{position:relative;margin:clamp(20px,5vh,48px) 0 20px;min-height:clamp(280px,39vh,390px);border:1px solid #28608b;border-radius:30px;background:radial-gradient(ellipse at 50% 44%,#16476a 0%,#0b2a49 58%,#071a32 100%);box-shadow:0 0 0 1px #54bfff18,inset 0 0 65px #020d20aa,0 0 38px #168bd744,0 24px 55px #0008;padding:18px 13px;display:flex;flex-direction:column;justify-content:space-between;overflow:hidden}
  .dm-felt:before{content:"";position:absolute;inset:9px;border:1px solid #7acaff18;border-radius:23px;pointer-events:none}
  .dm-opponents{position:relative;z-index:1;display:flex;justify-content:center;gap:10px;flex-wrap:wrap}
  .dm-player{position:relative;min-width:104px;text-align:center;padding:9px 14px 8px;border:1px solid #3d78a6;border-radius:17px;background:linear-gradient(145deg,#102c4b,#071a31);box-shadow:0 8px 24px #0006,inset 0 1px #ffffff1a}
  .dm-player:before{content:"";position:absolute;inset:-4px;border:1px solid #3bb8ff28;border-radius:20px;filter:blur(2px)}
  .dm-player b{position:relative;display:block;font-size:12px;color:#f0f7ff}.dm-player small{position:relative;font-size:10px;color:#9db8d3}
  .dm-center{position:relative;z-index:1;display:flex;align-items:center;justify-content:center;gap:clamp(10px,3vw,24px);min-height:150px;width:100%}
  .dm-center>div:first-child{flex:0 0 56px;display:flex;flex-direction:column;align-items:center}
  .dm-pile{width:54px;height:78px;border-radius:10px;background:repeating-linear-gradient(45deg,#165b62 0 5px,#0d414f 5px 10px);border:2px solid #b8eaff;box-shadow:0 0 0 2px #2f9fc955,0 7px 18px #0008;display:grid;place-items:center;color:#e1f6ff;font-weight:800;font-size:9px;text-shadow:0 1px 3px #000}
  .dm-trump{flex:0 0 58px;display:flex;align-items:center;justify-content:center;margin:0;transform:none}
  .dm-trump .dm-card{transform:none}
  .dm-table{display:flex;gap:clamp(4px,1.4vw,10px);flex-wrap:wrap;justify-content:center;align-items:center;max-width:calc(100% - 125px);min-width:0}
  .dm-pair{display:flex;position:relative;width:clamp(60px,17vw,78px);height:clamp(82px,23vw,100px);flex:0 0 auto}
  .dm-pair .dm-card{position:absolute;width:clamp(49px,14vw,58px);height:clamp(70px,20vw,82px)}
  .dm-pair .dm-card:nth-child(2){left:15px;top:13px;box-shadow:0 5px 16px #0008}
  .dm-card{width:56px;height:80px;flex:0 0 auto;border-radius:10px;background:linear-gradient(145deg,#fffefa,#e7eaf0);color:#17283c;border:1px solid #cbd8e5;box-shadow:0 7px 16px #0007,0 0 0 1px #ffffff55;display:flex;flex-direction:column;justify-content:space-between;padding:6px 7px;font:700 16px Georgia;position:relative;user-select:none}
  .dm-card:after{content:"";position:absolute;inset:3px;border:1px solid #d7e0e9;border-radius:7px;pointer-events:none}
  .dm-card.red{color:#c52d48}.dm-card small{font:700 10px Arial}
  .dm-card.back{background:repeating-linear-gradient(135deg,#155a61 0 5px,#0e414f 5px 10px);border:2px solid #b8eaff;box-shadow:0 5px 16px #0008,0 0 14px #36bfff55}
  .dm-status{position:relative;z-index:1;align-self:center;max-width:95%;font-size:12px;text-align:center;color:#dceeff;min-height:20px;margin:8px 0 0;padding:9px 16px;border:1px solid #3875a3;border-radius:30px;background:#061a30d9;box-shadow:0 0 18px #1596df33}
  .dm-hand{display:flex;justify-content:center;align-items:flex-end;gap:0;padding:20px 8px 8px;overflow-x:auto;overflow-y:visible;min-height:clamp(116px,19vh,165px);scrollbar-width:none}
  .dm-hand::-webkit-scrollbar{display:none}.dm-hand .dm-card{width:clamp(48px,14vw,62px);height:clamp(72px,20vw,91px);flex:0 0 clamp(48px,14vw,62px);margin-left:clamp(-19px,-4vw,-11px);cursor:pointer;transition:transform .16s ease,filter .16s ease;box-shadow:0 10px 22px #0008}
  .dm-hand .dm-card:first-child{margin-left:0}.dm-hand .dm-card:nth-child(odd){transform:rotate(-3deg) translateY(3px)}.dm-hand .dm-card:nth-child(even){transform:rotate(2deg)}
  .dm-hand .dm-card.selected{transform:translateY(-17px) rotate(0);outline:2px solid #36e99a;box-shadow:0 0 0 4px #20df8a25,0 0 24px #1de99b66;z-index:3}
  .dm-controls{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:8px;margin-top:12px}
  .dm-controls button{min-width:0;min-height:52px;border:1px solid #315b80;border-radius:15px;background:linear-gradient(145deg,#102b49,#081a30);color:#dcecff;padding:11px 4px;font-weight:800;font-size:clamp(10px,2.8vw,12px);box-shadow:0 7px 18px #0005,inset 0 1px #ffffff18}
  .dm-controls button.main{background:linear-gradient(180deg,#eaf5ff,#b8d8f4);color:#071b31;border-color:#f2f8ff;box-shadow:0 7px 24px #299ee955}
  .dm-controls button:disabled{opacity:.32;filter:saturate(.45);box-shadow:none}
  .dm-hint{font-size:10px;color:#7f9cba;text-align:center;margin:12px auto 0;line-height:1.55;max-width:480px}
  #dmResumeGame{border-color:#315b80!important;background:#0b2540!important;color:#dcecff!important}
  @media(max-width:420px){.dm-game-wrap{padding-left:12px;padding-right:12px}.dm-felt{padding:15px 9px;min-height:270px;border-radius:25px}.dm-center{gap:8px;min-height:132px}.dm-center>div:first-child{flex-basis:48px}.dm-pile{width:47px;height:69px}.dm-trump{flex-basis:48px}.dm-table{max-width:calc(100% - 108px);gap:3px}.dm-pair{width:58px;height:82px}.dm-pair .dm-card{width:47px;height:68px;padding:5px}.dm-pair .dm-card:nth-child(2){left:11px;top:11px}.dm-hand{min-height:112px;padding-top:16px}.dm-controls{gap:6px}.dm-controls button{min-height:49px;border-radius:13px}}
  @media(max-height:690px){.dm-felt{margin-top:14px;min-height:245px}.dm-hand{min-height:105px}.dm-game-wrap{padding-top:9px}}

  style.textContent += "\n  .dm-hand .dm-card{touch-action:none;cursor:grab}\n  .dm-card.dragging{opacity:.18}\n  .dm-drag-ghost{position:fixed;z-index:1000;pointer-events:none;transform:translate(-50%,-65%) rotate(-5deg) scale(1.08);filter:drop-shadow(0 15px 22px #000b)}\n  .dm-table.drop-ready{outline:2px dashed #4bd5ff;outline-offset:4px;background:#27b9ff18;box-shadow:0 0 22px #1ca8e755}\n  .dm-pile.drop-ready{outline:2px solid #4bd5ff;box-shadow:0 0 24px #1ca8e7aa}\n  .dm-controls button{min-height:44px}\n";
  document.head.appendChild(style);
  const root = document.createElement('div');
  root.id = 'dmGame';
  root.innerHTML = `<div class="dm-game-wrap">
    <div class="dm-game-top"><button class="dm-game-back" id="dmBack">← Назад</button><div><div class="dm-game-title">DURAKMASTER</div><div class="dm-game-meta" id="dmGameMeta">Онлайн-партия</div></div><div class="dm-game-meta" id="dmDeckMeta">Колода: —</div></div>
    <div class="dm-felt"><div class="dm-opponents" id="dmOpponents"></div><div class="dm-center"><div><div class="dm-pile" id="dmDeck">КОЛОДА</div><div class="dm-game-meta" style="text-align:center;margin-top:7px" id="dmDeckCount">—</div></div><div class="dm-trump" id="dmTrump"></div><div class="dm-table" id="dmTable"></div></div><div class="dm-status" id="dmStatus">Подключаемся к столу…</div></div>
    <div class="dm-game-meta" style="text-align:center">ВАШИ КАРТЫ</div><div class="dm-hand" id="dmHand"></div>
    <div class="dm-controls"><button class="main" id="dmAttack">Подкинуть</button><button id="dmTake">Взять</button><button id="dmPass">Пас</button><button id="dmTransfer">Перевести</button></div>
    <div class="dm-hint">Выберите карту в руке. Для защиты сначала выберите карту соперника на столе, затем свою карту.</div>
  </div>`;
  document.body.appendChild(root);
  const resume = document.createElement('button');
  resume.id = 'dmResumeGame';
  resume.className = 'secondary';
  resume.textContent = 'Вернуться к текущей партии';
  resume.style.cssText = 'display:none;margin:0 0 14px;width:100%';
  resume.onclick = () => window.openGame(sessionStorage.getItem('dm_current_lobby'));
  const home = document.getElementById('home');
  if (home) home.insertBefore(resume, home.querySelector('.section'));
  if (sessionStorage.getItem('dm_current_lobby')) resume.style.display = 'block';
  let lobbyId = null, selected = null, target = null, snapshot = null, timer = null, busy = false;
  const $ = id => document.getElementById(id);
  const suit = s => ({'♠':'♠','♥':'♥','♦':'♦','♣':'♣'}[s] || s);
  const isRed = c => c && (c.suit === '♥' || c.suit === '♦');
  function card(c, extra='') {
    if (!c) return '';
    return `<div class="dm-card ${isRed(c)?'red':''} ${extra}" data-card="${c.id}"><div>${c.rank}<br><small>${suit(c.suit)}</small></div><div style="align-self:flex-end">${suit(c.suit)}</div></div>`;
  }
  function render(s) {
    snapshot = s;
    $('dmGameMeta').textContent = s.status === 'finished' ? 'Партия завершена' : (s.phase === 'attack' ? 'Ход атаки' : 'Защита');
    $('dmDeckCount').textContent = s.deck_count + ' карт';
    $('dmDeckMeta').textContent = 'Козырь: ' + (s.trump_suit || '—');
    $('dmTrump').innerHTML = s.trump ? card(s.trump, 'dm-card') : '';
    $('dmOpponents').innerHTML = s.players.filter(p=>!p.is_you).map(p=>'<div class="dm-player"><b>Соперник</b><small>'+p.cards+' карт</small></div>').join('');
    $('dmTable').innerHTML = s.table.map(pair=>'<div class="dm-pair">'+card(pair.attack)+(pair.defense?card(pair.defense):'')+'</div>').join('');
    $('dmTable').querySelectorAll('.dm-card').forEach(el=>{
      const pair=s.table.find(x=>x.attack.id===el.dataset.card);
      if(pair && !pair.defense) el.addEventListener('click',()=>{target=pair.attack.id;render(s)});
      if(pair && target===pair.attack.id) el.style.outline='2px solid #d7c79f';
    });
    $('dmHand').innerHTML = s.hand.map(c=>card(c, selected===c.id?'selected':'')).join('');
    $('dmHand').querySelectorAll('.dm-card').forEach(el=>el.addEventListener('click',()=>{if(Date.now()<suppressCardClickUntil)return;selected=selected===el.dataset.card?null:el.dataset.card;render(s)}));
    $('dmStatus').textContent = s.status==='finished' ? (s.loser===s.players.find(p=>p.is_you)?.id?'Вы остались с картами — вы проиграли':(s.winner===s.players.find(p=>p.is_you)?.id?'Вы выиграли':'Ничья')) : (s.message || 'Ваш ход');
    const me=s.players.find(p=>p.is_you), defender=s.defender===me?.id;
    $('dmAttack').disabled=!selected || defender || s.status!=='playing';
    $('dmAttack').textContent=defender?'Отбить':'Подкинуть';
    $('dmTake').disabled=!defender || !s.table.some(x=>!x.defense) || s.status!=='playing';
    $('dmPass').disabled=defender || !s.table.length || s.status!=='playing';
    $('dmTransfer').disabled=!defender || s.rules!=='transfer' || !selected || !s.table.length || s.table.some(x=>x.defense) || s.status!=='playing';
  }
  async function refresh() {
    if(!lobbyId || busy)return;
    try { const s=await api('/game/'+encodeURIComponent(lobbyId)+'/state'); render(s); }
    catch(e){$('dmStatus').textContent=e.message}
  }
  async function action(data) {
    if(busy)return;busy=true;
    try{const s=await api('/game/'+encodeURIComponent(lobbyId)+'/action','POST',data);selected=null;target=null;render(s)}
    catch(e){toast(e.message)}
    finally{busy=false}
  }

  let dragState = null, suppressCardClickUntil = 0;
  const handNode = $('dmHand');
  handNode.addEventListener('pointerdown', e => {
    const el = e.target.closest('.dm-card[data-card]');
    if (!el || !snapshot || busy) return;
    const item = snapshot.hand.find(c => c.id === el.dataset.card);
    if (!item) return;
    dragState = {id:item.id, el, x:e.clientX, y:e.clientY, pointerId:e.pointerId, moved:false};
    try { el.setPointerCapture(e.pointerId); } catch (_) {}
  });
  root.addEventListener('pointermove', e => {
    if (!dragState || dragState.pointerId !== e.pointerId) return;
    const dx=e.clientX-dragState.x, dy=e.clientY-dragState.y;
    if (!dragState.moved && Math.hypot(dx,dy)<7) return;
    dragState.moved=true;
    dragState.el.classList.add('dragging');
    if (!dragState.ghost) {
      dragState.ghost=dragState.el.cloneNode(true);
      dragState.ghost.classList.remove('dragging','selected');
      dragState.ghost.classList.add('dm-drag-ghost');
      document.body.appendChild(dragState.ghost);
    }
    dragState.ghost.style.left=e.clientX+'px';
    dragState.ghost.style.top=e.clientY+'px';
    const over=document.elementFromPoint(e.clientX,e.clientY);
    $('dmTable').classList.toggle('drop-ready',!!over?.closest('#dmTable'));
    $('dmDeck').classList.toggle('drop-ready',!!over?.closest('#dmDeck'));
    e.preventDefault();
  }, {passive:false});
  root.addEventListener('pointerup', e => {
    if (!dragState || dragState.pointerId !== e.pointerId) return;
    const d=dragState, over=document.elementFromPoint(e.clientX,e.clientY);
    if (d.ghost) d.ghost.remove();
    d.el.classList.remove('dragging');
    dragState=null;
    $('dmTable').classList.remove('drop-ready');
    $('dmDeck').classList.remove('drop-ready');
    if (!d.moved) return;
    suppressCardClickUntil=Date.now()+450;
    if (over?.closest('#dmDeck') && snapshot?.defender===snapshot?.players.find(p=>p.is_you)?.id) {
      action({action:'take'}); return;
    }
    const defender=snapshot?.defender===snapshot?.players.find(p=>p.is_you)?.id;
    if (defender) {
      const attackCard=over?.closest('#dmTable .dm-card[data-card]');
      if (attackCard) {
        const pair=snapshot.table.find(x=>x.attack.id===attackCard.dataset.card);
        if (pair && !pair.defense) { action({action:'defend',card:d.id,target:pair.attack.id}); return; }
      }
      if (snapshot.rules==='transfer' && over?.closest('#dmTable')) { action({action:'transfer',card:d.id}); return; }
      toast('Для отбоя перетащите карту прямо на карту атаки');
    } else if (over?.closest('#dmTable')) {
      action({action:'attack',card:d.id});
    } else {
      toast('Перетащите карту на стол, чтобы подкинуть');
    }
  });
  root.addEventListener('pointercancel', () => {
    if (!dragState) return;
    if (dragState.ghost) dragState.ghost.remove();
    dragState.el.classList.remove('dragging');
    dragState=null;
    $('dmTable').classList.remove('drop-ready');
    $('dmDeck').classList.remove('drop-ready');
  });

  $('dmAttack').onclick=()=>{
    if(!selected)return;
    const me=snapshot?.players.find(p=>p.is_you),def=snapshot?.defender===me?.id;
    if(def){if(!target)return toast('Сначала выберите карту для отбоя');action({action:'defend',card:selected,target})}
    else action({action:'attack',card:selected});
  };
  $('dmTake').onclick=()=>action({action:'take'});
  $('dmPass').onclick=()=>action({action:'pass'});
  $('dmTransfer').onclick=()=>{if(selected)action({action:'transfer',card:selected})};
  $('dmBack').onclick=()=>{root.classList.remove('open');if(timer)clearInterval(timer);timer=null};
  window.openGame=async id=>{
    lobbyId=id||window.dmCurrentLobbyId||sessionStorage.getItem('dm_current_lobby');
    if(!lobbyId)return toast('Сначала создайте или выберите стол');
    sessionStorage.setItem('dm_current_lobby', lobbyId);
    if (resume) resume.style.display = 'block';
    selected=null;target=null;root.classList.add('open');$('dmStatus').textContent='Подключаемся к столу…';
    await refresh();if(timer)clearInterval(timer);timer=setInterval(refresh,1300);
  };
})();