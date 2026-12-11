/* Админ-панель: платежи, выводы, реквизиты, платёжные API, заявки, настройки */
const A={tab:'deposits',filter:'review',wf:'pending',reqs:{}};
const TABS=[['deposits','Платежи'],['withdrawals','Выводы'],['requisites','Реквизиты'],['api','Платёжные API'],['requests','Заявки'],['settings','Настройки']];
const KIND={bonus_credit:'Начисление бонусов',bonus_debit:'Списание бонусов'};
const who=d=>d.username?'@'+d.username:(d.first_name||d.tg_id);

function adminTabs(){$('adminTabs').innerHTML=TABS.map(([k,l])=>`<button class="tab ${A.tab===k?'on':''}" onclick="adminTab('${k}')">${l}</button>`).join('')}
function adminTab(k){A.tab=k;loadAdmin()}
async function loadAdmin(){
  adminTabs();$('adminBody').innerHTML='<div class="sk"></div><div class="sk"></div>';
  const f={deposits:aDeposits,withdrawals:aWd,requisites:aReqs,api:aApi,requests:aRequests,settings:aSettings}[A.tab];
  try{await f()}catch(e){$('adminBody').innerHTML=`<div class="empty">${esc(e.message==='Admin only'?'Нет доступа администратора':e.message)}</div>`}
}

/* ── платежи (пополнения) ── */
async function aDeposits(){
  const [list,s]=await Promise.all([api('/admin/deposits?status='+A.filter),api('/admin/pay/stats')]);
  $('adminBody').innerHTML=`<div class="stats"><div><small>На проверке</small><b>${s.review}</b></div><div><small>За 24 часа</small><b>${fmt(s.today)} ₽</b></div><div><small>Всего</small><b>${fmt(s.total)} ₽</b></div></div>
  <div class="chips">${[['review','На проверке'],['all','Все']].map(([k,l])=>`<button class="chip ${A.filter===k?'on':''}" onclick="A.filter='${k}';loadAdmin()">${l}</button>`).join('')}</div>
  ${list.map(depRow).join('')||'<div class="empty">Платежей нет.</div>'}`;
}
function depRow(d){
  const manual=d.method==='transfer'&&['pending','review','expired'].includes(d.status);
  return `<div class="card"><div class="row between"><b>${fmt(d.amount)} ₽ <span class="muted">· ${MET[d.method][0]}</span></b>${pill(d.status)}</div>
  <div class="notice">${esc(who(d))} · ID ${d.tg_id}<br>Код: ${esc(d.code)}${d.note?'<br>Отправитель: '+esc(d.note):''}<br>${dt(d.created_at)}</div>
  ${manual?`<div class="row"><button class="primary sm" onclick="aResolve('${d.id}','approved',${d.units})">Зачислить ${fmt(d.units)}</button><button class="secondary sm" onclick="aResolve('${d.id}','rejected')">Отклонить</button></div>`:''}</div>`;
}
async function aResolve(id,status,units){
  if(status==='approved'&&!confirm(`Зачислить ${fmt(units)} ед.? Убедитесь, что деньги пришли.`))return;
  try{await api(`/admin/deposits/${id}/resolve`,'POST',{status});toast(status==='approved'?'Зачислено':'Отклонено');loadAdmin()}catch(e){toast(e.message)}
}

/* ── выводы ── */
async function aWd(){
  const [r,b]=await Promise.all([api('/admin/withdrawals?status='+A.wf),api('/admin/withdraw/balances')]);const s=r.stats;
  const bal=(n,l)=>`<span>${l}: <b>${l&&b[n]?(b[n].map(x=>`${esc(x.amount)} ${esc(x.asset)}`).join(' · ')||'0'):'недоступно'}</b></span>`;
  $('adminBody').innerHTML=`<div class="stats"><div><small>В очереди</small><b>${s.queue}</b></div><div><small>Выплачено 24ч</small><b>${fmt(s.today)} ₽</b></div><div><small>Всего</small><b>${fmt(s.total)} ₽</b></div></div>
  <div class="card bal"><h2>Баланс приложений для выплат</h2>${bal('cryptobot','CryptoBot')}${bal('xrocket','xRocket')}<span class="notice">Если средств не хватает, выплата отклонится, а баланс игрока вернётся автоматически.</span></div>
  <div class="chips">${[['pending','В очереди'],['all','Все']].map(([k,l])=>`<button class="chip ${A.wf===k?'on':''}" onclick="A.wf='${k}';loadAdmin()">${l}</button>`).join('')}</div>
  ${r.items.map(wdRow).join('')||'<div class="empty">Заявок нет.</div>'}`;
}
function wdRow(w){
  const btn=w.status==='pending'?`<button class="primary sm" onclick="aWdDo('${w.id}','approved','${fmt(w.pay_amount)} ${esc(w.pay_asset)}')">Выплатить</button><button class="secondary sm" onclick="aWdDo('${w.id}','rejected')">Отклонить</button>`
    :w.status==='processing'?`<button class="primary sm" onclick="aWdDo('${w.id}','approved','${fmt(w.pay_amount)} ${esc(w.pay_asset)}')">Повторить выплату</button>`:'';
  return `<div class="card"><div class="row between"><b>${w.pay_amount} ${esc(w.pay_asset)} <span class="muted">· ${MET[w.method][0]}</span></b>${pillW(w.status)}</div>
  <div class="notice">${esc(who(w))} · ID ${w.tg_id}<br>Списано ${fmt(w.units)} ед. (≈ ${fmt(w.rub)} ₽) · ${dt(w.created_at)}${w.error?`<br><span class="danger">${esc(w.error)}</span>`:''}</div>${btn?`<div class="row">${btn}</div>`:''}</div>`;
}
async function aWdDo(id,status,label){
  if(status==='approved'&&!confirm(`Отправить ${label} игроку через API? Деньги будут списаны с вашего кошелька.`))return;
  try{const r=await api(`/admin/withdrawals/${id}/resolve`,'POST',{status});toast(status==='rejected'?'Отклонено, средства возвращены':r.ok?'✅ Выплачено':(r.status==='failed'?'⚠️ Ошибка: '+(r.error||''):'⚠️ Нужна проверка: '+(r.error||'')));loadAdmin()}catch(e){toast(e.message)}
}

/* ── реквизиты ── */
async function aReqs(){
  const list=await api('/admin/requisites');A.reqs=Object.fromEntries(list.map(r=>[r.id,r]));
  $('adminBody').innerHTML=`<p class="notice">Эти реквизиты показываются игрокам при оплате переводом. Если активных несколько — выдаются случайно.</p>
  ${list.map(r=>`<div class="card"><div class="row between"><b>${esc(r.title)}</b><label class="sw"><input type="checkbox" ${r.active?'checked':''} onchange="aReqToggle(${r.id},this.checked)"><i></i></label></div>
  <div class="notice">${esc(r.bank)}<br>${esc(r.details)}<br>${esc(r.holder)}</div>
  <div class="row"><button class="secondary sm" onclick="aReqEdit(${r.id})">Изменить</button><button class="secondary sm danger" onclick="aReqDel(${r.id})">Удалить</button></div></div>`).join('')||'<div class="empty">Реквизитов пока нет — добавьте первые.</div>'}
  <div class="card" id="reqForm"><h2 id="rqHead">Новые реквизиты</h2><input type="hidden" id="rqId">
  <label class="label">Название</label><input id="rqTitle" class="field" placeholder="Карта Сбербанк">
  <label class="label">Банк</label><input id="rqBank" class="field" placeholder="Сбербанк">
  <label class="label">Номер карты / телефона</label><input id="rqDetails" class="field" placeholder="2202 2000 0000 0000">
  <label class="label">Получатель</label><input id="rqHolder" class="field" placeholder="Иван И.">
  <button class="primary" onclick="aReqSave()">Сохранить</button></div>`;
}
function aReqEdit(id){const r=A.reqs[id];$('rqHead').textContent='Редактирование';$('rqId').value=id;$('rqTitle').value=r.title;$('rqBank').value=r.bank;$('rqDetails').value=r.details;$('rqHolder').value=r.holder;$('reqForm').scrollIntoView({behavior:'smooth'})}
async function aReqSave(){try{await api('/admin/requisites','POST',{id:+$('rqId').value||null,title:$('rqTitle').value,bank:$('rqBank').value,details:$('rqDetails').value,holder:$('rqHolder').value,active:true});toast('Сохранено');loadAdmin()}catch(e){toast(e.message)}}
async function aReqToggle(id,on){try{await api('/admin/requisites','POST',{...A.reqs[id],active:on});A.reqs[id].active=on?1:0;toast(on?'Включено':'Отключено')}catch(e){toast(e.message)}}
async function aReqDel(id){if(!confirm('Удалить реквизиты?'))return;try{await api('/admin/requisites/'+id,'DELETE');loadAdmin()}catch(e){toast(e.message)}}

/* ── платёжные API и правила вывода ── */
async function aApi(){
  const {cfg,secrets}=await api('/admin/pay/config');
  const sw=(k,l)=>`<div class="row between swrow"><span>${l}</span><label class="sw"><input type="checkbox" data-k="${k}" ${cfg[k]==='1'?'checked':''}><i></i></label></div>`;
  const inp=(k,l,ph='')=>`<label class="label">${l}</label><input class="field" data-k="${k}" value="${esc(cfg[k]??'')}" placeholder="${ph}">`;
  const sec=(k,l)=>{const s=secrets[k];return `<label class="label">${l} ${s.set?`<span class="st ok">задан ${esc(s.hint)}</span>`:'<span class="st mute">не задан</span>'}</label><input class="field" data-k="${k}" type="password" autocomplete="off" placeholder="${s.set?'Пусто — оставить текущий':'Вставьте токен'}">${s.set?`<button class="secondary sm" style="margin:-6px 0 12px" onclick="aClear('${k}')">Удалить сохранённый</button>`:''}`};
  const save=(id,test)=>`<div class="row"><button class="primary" onclick="aSave('${id}')">Сохранить</button>${test?`<button class="secondary" onclick="aTest('${test}')">Проверить</button>`:''}</div>`;
  $('adminBody').innerHTML=`
  <div class="card" id="c_wd"><h2>Правила вывода</h2>${sw('withdraw_enabled','Вывод включён')}
  ${inp('withdraw_min_deposit','Мин. сумма пополнений для открытия вывода, ₽')}${inp('withdraw_min_rub','Минимум одного вывода, ₽')}${inp('withdraw_max_rub','Максимум одного вывода, ₽')}${inp('withdraw_fee_pct','Комиссия вывода, %')}
  ${sw('withdraw_auto','Автовыплата без проверки')}${inp('withdraw_auto_max_rub','Автовыплата до, ₽ (больше — вручную)')}
  <p class="notice">Вывод становится доступен игроку, когда сумма его оплаченных пополнений ≥ первого поля (по умолчанию 200 ₽). Игрок видит это условие и прогресс в кошельке.</p>${save('c_wd')}</div>
  <div class="card" id="c_gen"><h2>Общие настройки</h2><p class="notice">Курс: сколько игровых единиц за 1 ₽ (для пополнения и вывода).</p>
  ${inp('units_per_rub','Единиц за 1 ₽')}${inp('pay_min','Мин. пополнение, ₽')}${inp('pay_max','Макс. пополнение, ₽')}${inp('pay_ttl_min','Время на оплату, мин')}${save('c_gen')}</div>
  <div class="card" id="c_tr"><h2>Перевод по реквизитам</h2>${sw('transfer_enabled','Включено')}${inp('transfer_note','Подсказка игроку')}<p class="notice">Реквизиты — во вкладке «Реквизиты».</p>${save('c_tr')}</div>
  <div class="card" id="c_cb"><h2>CryptoBot (Crypto Pay)</h2><p class="notice">@CryptoBot → Crypto Pay → Create App → API Token. Для вывода включите в настройках приложения «Переводы» и пополните его баланс.</p>
  ${sw('cryptobot_enabled','Приём платежей')}${sw('cryptobot_withdraw','Вывод средств')}${sec('cryptobot_token','API-токен')}${sw('cryptobot_testnet','Тестовая сеть (@CryptoTestnetBot)')}
  ${inp('cryptobot_asset','Валюта выплаты','USDT')}${inp('cryptobot_rub_rate','Курс выплаты: ₽ за 1 единицу валюты','95')}${save('c_cb','cryptobot')}</div>
  <div class="card" id="c_xr"><h2>xRocket (Pay)</h2><p class="notice">@xRocket → Rocket Pay → Create App → API Key. Для вывода на балансе приложения должны быть средства. Валюта и курс общие для приёма и вывода.</p>
  ${sw('xrocket_enabled','Приём платежей')}${sw('xrocket_withdraw','Вывод средств')}${sec('xrocket_key','API-ключ')}${inp('xrocket_asset','Валюта','USDT')}${inp('xrocket_rub_rate','Курс: ₽ за 1 единицу валюты','95')}${save('c_xr','xrocket')}</div>`;
}
async function aSave(id){
  const body={};document.querySelectorAll(`#${id} [data-k]`).forEach(e=>body[e.dataset.k]=e.type==='checkbox'?(e.checked?'1':'0'):e.value);
  try{await api('/admin/pay/config','POST',body);toast('Сохранено');loadAdmin()}catch(e){toast(e.message)}
}
async function aClear(k){if(!confirm('Удалить сохранённый ключ?'))return;try{await api('/admin/pay/config','POST',{[k]:'__clear__'});loadAdmin()}catch(e){toast(e.message)}}
async function aTest(p){try{const r=await api('/admin/pay/test/'+p,'POST',{});toast((r.ok?'✅ ':'⚠️ ')+r.info)}catch(e){toast(e.message)}}

/* ── заявки на бонусы ── */
async function aRequests(){
  const a=await api('/admin/overview');
  $('adminBody').innerHTML=`<div class="stats"><div><small>Игроков</small><b>${a.users}</b></div><div><small>Открытых столов</small><b>${a.waiting_lobbies}</b></div><div><small>Заявок</small><b>${a.pending_requests}</b></div></div>
  ${a.requests.map(r=>`<div class="lobby"><div><b>${KIND[r.kind]||r.kind} · ${fmt(r.amount)}</b><small>ID ${r.tg_id} · ${esc(r.note||'')}</small></div><div><button class="join" onclick="aReq('${r.id}','approved')">OK</button> <button class="join" onclick="aReq('${r.id}','rejected')">×</button></div></div>`).join('')||'<div class="empty">Нет заявок.</div>'}`;
}
async function aReq(id,status){try{await api(`/admin/requests/${id}/resolve`,'POST',{status});loadAdmin()}catch(e){toast(e.message)}}

/* ── общие настройки ── */
async function aSettings(){
  const s=await api('/admin/settings');
  $('adminBody').innerHTML=`<div class="card" id="c_set"><h2>Платформа</h2>
  <label class="label">Реферальный бонус</label><input class="field" data-k="referral_bonus" type="number" value="${esc(s.referral_bonus)}">
  <label class="label">Ежедневный бонус</label><input class="field" data-k="daily_bonus" type="number" value="${esc(s.daily_bonus)}">
  <label class="label">Приветствие</label><input class="field" data-k="welcome_text" value="${esc(s.welcome_text)}">
  <div class="row between swrow"><span>Технические работы</span><label class="sw"><input type="checkbox" data-k="maintenance" ${s.maintenance==='1'?'checked':''}><i></i></label></div>
  <button class="primary" onclick="aSaveSettings()">Сохранить</button></div>`;
}
async function aSaveSettings(){
  try{for(const e of document.querySelectorAll('#c_set [data-k]'))await api('/admin/settings','POST',{key:e.dataset.k,value:e.type==='checkbox'?(e.checked?'1':'0'):e.value});toast('Сохранено')}catch(e){toast(e.message)}
}
