(() => {
  const style = document.createElement('style');
  style.textContent = `
  #dmGame{position:fixed;inset:0;z-index:30;background:#0d1712;color:#f0eee4;display:none;overflow:auto;font-family:Manrope,Arial,sans-serif}
  #dmGame.open{display:block}.dm-game-wrap{max-width:760px;min-height:100%;margin:auto;padding:16px 14px 30px;display:flex;flex-direction:column}
  .dm-game-top{display:flex;align-items:center;justify-content:space-between;gap:12px}.dm-game-back{border:1px solid #425548;background:#17251c;color:#d8ddcf;border-radius:11px;padding:10px 13px}
  .dm-game-title{font-size:12px;letter-spacing:2px;color:#b6c4b1;font-weight:800}.dm-game-meta{font-size:11px;color:#8fa092}
  .dm-felt{margin:22px 0 14px;min-height:300px;border:1px solid #47634e;border-radius:28px;background:radial-gradient(ellipse at center,#285638 0%,#173c29 56%,#10291d 100%);box-shadow:inset 0 0 55px #071b11,0 20px 50px #0005;padding:18px;position:relative;display:flex;flex-direction:column;justify-content:space-between}
  .dm-opponents{display:flex;justify-content:center;gap:12px;flex-wrap:wrap}.dm-player{background:#10251bcc;border:1px solid #58715a;border-radius:13px;padding:8px 12px;min-width:95px;text-align:center}.dm-player b{display:block;font-size:12px}.dm-player small{font-size:10px;color:#b6c4b1}
  .dm-center{display:flex;align-items:center;justify-content:center;gap:22px;min-height:145px}.dm-pile{width:55px;height:78px;border-radius:9px;background:repeating-linear-gradient(45deg,#d7d1bb,#d7d1bb 4px,#aaa48f 4px,#aaa48f 7px);border:2px solid #eee8d5;box-shadow:0 5px 12px #0005;display:grid;place-items:center;color:#24362a;font-weight:800;font-size:10px}
  .dm-trump{transform:rotate(90deg);margin-left:-32px}.dm-trump .dm-card{transform:rotate(-90deg)}.dm-table{display:flex;gap:9px;flex-wrap:wrap;justify-content:center;align-items:center;max-width:100%}
  .dm-pair{display:flex;position:relative;width:76px;height:92px}.dm-pair .dm-card{position:absolute}.dm-pair .dm-card:nth-child(2){left:20px;top:18px}
  .dm-card{width:58px;height:82px;border-radius:9px;background:#f4f0e5;color:#20271f;border:1px solid #d5d0c3;box-shadow:0 4px 9px #0005;display:flex;flex-direction:column;justify-content:space-between;padding:5px 6px;font:700 15px Georgia;position:relative;user-select:none}
  .dm-card.red{color:#b43d37}.dm-card small{font:700 10px Arial}.dm-card.back{background:repeating-linear-gradient(135deg,#293c30,#293c30 5px,#1b2a22 5px,#1b2a22 10px);border:2px solid #d6d0bd}
  .dm-status{font-size:12px;text-align:center;color:#d4dfd1;min-height:20px;margin:8px 0}
  .dm-hand{display:flex;justify-content:center;align-items:flex-end;gap:0;padding:12px 2px 4px;overflow-x:auto;min-height:112px}
  .dm-hand .dm-card{flex:0 0 58px;margin-left:-12px;transition:transform .15s;cursor:pointer}.dm-hand .dm-card:first-child{margin-left:0}.dm-hand .dm-card.selected{transform:translateY(-14px);outline:2px solid #d6c59c}
  .dm-controls{display:grid;grid-template-columns:repeat(4,1fr);gap:8px;margin-top:12px}.dm-controls button{border:1px solid #536a55;border-radius:12px;background:#1b2b20;color:#e8eadf;padding:13px 8px;font-weight:700;font-size:12px}.dm-controls button.main{background:#c9bd9e;color:#172018;border-color:#c9bd9e}.dm-controls button:disabled{opacity:.35}
  .dm-hint{font-size:10px;color:#8fa092;text-align:center;margin-top:12px;line-height:1.5}
  @media(max-width:420px){.dm-felt{min-height:270px;padding:13px}.dm-hand .dm-card{flex-basis:54px;width:54px;height:77px;margin-left:-17px}.dm-card{width:54px;height:77px}.dm-pair{width:69px}.dm-center{gap:13px}}
  `;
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
    $('dmHand').querySelectorAll('.dm-card').forEach(el=>el.addEventListener('click',()=>{selected=selected===el.dataset.card?null:el.dataset.card;render(s)}));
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