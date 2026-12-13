(() => {
const $=id=>document.getElementById(id);
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const dt=n=>n?new Date(n*1000).toLocaleString():'—';
let tab='overview';
const names=[['overview','Обзор'],['players','Игроки'],['tables','Столы'],['audit','Журнал'],['settings','Настройки']];
function nav(){ $('adminTabs').innerHTML=names.map(x=>'<button class="pill '+(tab===x[0]?'active':'')+'" data-tab="'+x[0]+'">'+x[1]+'</button>').join('');$('adminTabs').querySelectorAll('[data-tab]').forEach(b=>b.onclick=()=>{tab=b.dataset.tab;render()});}
async function req(p,m='GET',d){return api(p,m,d);}
async function overview(){
 const d=await req('/admin/overview');
 $('adminBody').innerHTML='<div class="admin-stats">'+[['Игроки',d.users],['Ожидают',d.waiting_lobbies],['Идут партии',d.playing_lobbies],['Завершённые столы',d.finished_lobbies],['Записей партий',d.games]].map(x=>'<div class="card"><small>'+x[0]+'</small><b>'+x[1]+'</b></div>').join('')+'</div><div class="card"><h2>Состояние проекта</h2><p class="notice">Бесплатная игра без денежных операций.</p><button class="secondary" id="reloadOverview">Обновить</button></div>';
 $('reloadOverview').onclick=overview;
}
async function players(){
 $('adminBody').innerHTML='<div class="card"><label class="label">Поиск по Telegram ID или username</label><div class="row"><input id="userQuery" class="field" placeholder="ID или username"><button id="userSearch" class="primary" style="width:auto">Найти</button></div><div id="userResults"></div></div>';
 const run=async()=>{try{
  const q=$('userQuery').value.trim();const rows=await req('/admin/users?q='+encodeURIComponent(q));
  $('userResults').innerHTML=rows.length?rows.map(u=>'<div class="lobby"><div><b>'+esc(u.first_name||u.username||'Игрок')+'</b><small>@'+esc(u.username||'—')+' · ID '+esc(u.tg_id)+'<br>Регистрация: '+dt(u.created_at)+'<br>'+(u.is_banned?'Заблокирован: '+esc(u.ban_reason||'без причины'):'Активен')+'</small></div><button class="secondary" style="width:auto" data-user-action="'+(u.is_banned?'unban':'ban')+'" data-user-id="'+u.tg_id+'">'+(u.is_banned?'Разблокировать':'Заблокировать')+'</button></div>').join(''):'<div class="empty">Игроки не найдены.</div>';
  $('userResults').querySelectorAll('[data-user-action]').forEach(b=>b.onclick=async()=>{
   const id=b.dataset.userId,action=b.dataset.userAction;
   const reason=action==='ban'?(window.prompt('Причина блокировки','Нарушение правил')||'Нарушение правил'):'';
   b.disabled=true;
   try{await req('/admin/users/'+id+'/'+action,'POST',action==='ban'?{reason}:{});toast(action==='ban'?'Игрок заблокирован':'Игрок разблокирован');await run();}
   catch(e){toast(e.message);b.disabled=false;}
  });
 }catch(e){$('userResults').innerHTML='<div class="empty">'+esc(e.message)+'</div>'}};
 $('userSearch').onclick=run;$('userQuery').onkeydown=e=>{if(e.key==='Enter')run()};run();
}
async function tables(){
 $('adminBody').innerHTML='<div class="card"><div class="section"><h2>Игровые столы</h2><button id="reloadTables" class="secondary" style="width:auto">Обновить</button></div><div id="tableResults"></div></div>';
 const run=async()=>{try{
  const rows=await req('/admin/lobbies');
  $('tableResults').innerHTML=rows.length?rows.map(l=>'<div class="lobby"><div><b>'+esc(l.title)+'</b><small>'+esc(l.id)+' · '+(l.rules==='transfer'?'Переводной':'Подкидной')+' · '+l.deck+' карт · '+l.players+'/'+l.max_players+'<br>'+({waiting:'Ожидает',playing:'Идёт партия',finished:'Завершена',cancelled:'Отменён'}[l.status]||esc(l.status))+' · '+dt(l.created_at)+'</small></div>'+(l.status==='waiting'?'<button class="secondary" style="width:auto" data-close-lobby="'+esc(l.id)+'">Закрыть</button>':'<span class="pill">'+(l.private?'Приватный':'Публичный')+'</span>')+'</div>').join(''):'<div class="empty">Столов пока нет.</div>';
  $('tableResults').querySelectorAll('[data-close-lobby]').forEach(b=>b.onclick=async()=>{if(!window.confirm('Закрыть ожидающий стол?'))return;b.disabled=true;try{await req('/admin/lobbies/'+encodeURIComponent(b.dataset.closeLobby)+'/close','POST',{});toast('Стол закрыт');await run()}catch(e){toast(e.message);b.disabled=false}});
 }catch(e){$('tableResults').innerHTML='<div class="empty">'+esc(e.message)+'</div>'}};
 $('reloadTables').onclick=run;run();
}
async function audit(){
 $('adminBody').innerHTML='<div class="card"><div class="section"><h2>Последние действия</h2><button id="reloadAudit" class="secondary" style="width:auto">Обновить</button></div><div id="auditResults"></div></div>';
 const run=async()=>{try{const rows=await req('/admin/audit');$('auditResults').innerHTML=rows.length?rows.map(x=>'<div class="lobby"><div><b>'+esc(({user_ban:'Блокировка игрока',user_unban:'Разблокировка игрока',lobby_close:'Закрытие стола'}[x.action]||x.action))+'</b><small>Администратор '+esc(x.admin_id)+' · цель '+esc(x.target)+'<br>'+esc(x.details||'—')+' · '+dt(x.created_at)+'</small></div></div>').join(''):'<div class="empty">Действий пока нет.</div>'}catch(e){$('auditResults').innerHTML='<div class="empty">'+esc(e.message)+'</div>'}};
 $('reloadAudit').onclick=run;run();
}
async function settings(){
 const s=await req('/admin/settings');
 $('adminBody').innerHTML='<div class="card"><h2>Настройки проекта</h2><label class="label">Режим обслуживания</label><select id="maintenance" class="field"><option value="0" '+(s.maintenance==='0'?'selected':'')+'>Выключен</option><option value="1" '+(s.maintenance==='1'?'selected':'')+'>Включён</option></select><label class="label">Текст приветствия</label><textarea id="welcomeText" class="field" rows="3">'+esc(s.welcome_text||'')+'</textarea><button id="saveSettings" class="primary">Сохранить</button><p id="saveState" class="notice"></p></div>';
 $('saveSettings').onclick=async()=>{const b=$('saveSettings');b.disabled=true;try{await req('/admin/settings','POST',{key:'maintenance',value:$('maintenance').value});await req('/admin/settings','POST',{key:'welcome_text',value:$('welcomeText').value});$('saveState').textContent='Настройки сохранены';toast('Настройки сохранены')}catch(e){$('saveState').textContent=e.message;toast(e.message)}finally{b.disabled=false}};
}
async function render(){
 nav();$('adminBody').innerHTML='<div class="empty">Загрузка…</div>';
 try{if(tab==='overview')await overview();else if(tab==='players')await players();else if(tab==='tables')await tables();else if(tab==='audit')await audit();else await settings();}
 catch(e){$('adminBody').innerHTML='<div class="card"><b>Ошибка загрузки</b><p class="notice">'+esc(e.message)+'</p><button class="secondary" id="retryAdmin">Повторить</button></div>';$('retryAdmin').onclick=render;}
}
window.loadAdmin=()=>{tab='overview';return render();};
const st=document.createElement('style');st.textContent='#adminTabs{display:flex;gap:7px;overflow:auto;padding:4px 0 12px}#adminTabs button{background:var(--panel);color:var(--muted);border:1px solid var(--line);white-space:nowrap}#adminTabs button.active{background:#173b56;color:#e7f5ff;border-color:#3686ba}.admin-stats{display:grid;grid-template-columns:1fr 1fr;gap:8px}.admin-stats .card{margin:0}.admin-stats small{display:block;color:var(--muted);font-size:11px}.admin-stats b{display:block;font:800 23px Manrope;margin-top:7px}#adminBody .row{align-items:center}';document.head.appendChild(st);
})();