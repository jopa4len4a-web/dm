/* Кошелёк: пополнение, вывод, история */
const $=id=>document.getElementById(id);
const fmt=n=>Number(n).toLocaleString('ru-RU',{maximumFractionDigits:2});
const dt=ts=>new Date(ts*1000).toLocaleString('ru-RU',{day:'2-digit',month:'short',hour:'2-digit',minute:'2-digit'});
const W={tab:'in',methods:null,sel:null,amount:null,dep:null,pin:null,wd:null,wsel:null,wamount:null,wpin:null,wcur:null,list:{},wlist:{},timer:null,poll:null};
const ST={pending:['Ожидает оплаты','warn'],review:['На проверке','info'],paid:['Зачислено','ok'],rejected:['Отклонено','bad'],expired:['Истекло','mute']};
const STW={pending:['На проверке','info'],processing:['Выплачивается','warn'],paid:['Выплачено','ok'],rejected:['Отклонено','bad'],failed:['Не удалось','bad'],cancelled:['Отменено','mute']};
const mkPill=M=>s=>{const [l,c]=M[s]||[s,'mute'];return `<span class="st ${c}">${l}</span>`};
const pill=mkPill(ST),pillW=mkPill(STW);
const SV=p=>`<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round">${p}</svg>`;
const ICO={transfer:SV('<rect x="3" y="6" width="18" height="12" rx="2"/><path d="M3 10h18M7 15h3"/>'),cryptobot:SV('<circle cx="12" cy="12" r="8"/><path d="M9.5 9.5h4a1.5 1.5 0 0 1 0 3h-4m0 0h4.5a1.5 1.5 0 0 1 0 3H9.5M12 7.5v1.5m0 6v1.5"/>'),xrocket:SV('<path d="M12 3c3 2 5 5 5 9l-2 3H9l-2-3c0-4 2-7 5-9Z"/><circle cx="12" cy="10" r="1.5"/><path d="M9 15l-2 4m8-4 2 4"/>'),
  down:SV('<path d="M12 5v14m0 0-5-5m5 5 5-5"/>'),up:SV('<path d="M12 19V5m0 0-5 5m5-5 5 5"/>'),lock:SV('<rect x="5" y="11" width="14" height="9" rx="2"/><path d="M8 11V8a4 4 0 0 1 8 0v3"/>'),check:SV('<circle cx="12" cy="12" r="9"/><path d="m8 12.5 2.8 2.8L16 9.5"/>'),copy:SV('<rect x="9" y="9" width="11" height="11" rx="2"/><path d="M5 15V6a2 2 0 0 1 2-2h8"/>')};
const MET={transfer:['Перевод по реквизитам','Карта или СБП · зачисление после проверки'],cryptobot:['CryptoBot','USDT, TON, BTC и др. · зачисление сразу'],xrocket:['xRocket','Криптоплатёж в Telegram · зачисление сразу']};
function stopTimers(){clearInterval(W.timer);clearInterval(W.poll);W.timer=W.poll=null}
const copyRow=(l,v)=>v?`<button class="copy" data-v="${esc(v)}" onclick="copyText(this.dataset.v)"><span><small>${l}</small><b>${esc(v)}</b></span>${ICO.copy}</button>`:'';
async function copyText(v){try{await navigator.clipboard.writeText(v);toast('Скопировано')}catch(_){toast(v)}}
function openPay(u){if(/^https:\/\/t\.me\//.test(u)&&tg?.openTelegramLink)tg.openTelegramLink(u);else window.open(u,'_blank')}
async function refreshBalance(){try{const m=await api('/me');$('walletBalance').textContent=fmt(m.balance)}catch(e){}}

/* ── каркас ── */
function openWallet(tab){W.tab=tab;W.dep=W.wcur=null;showPage('wallet')}
function walletTab(t){W.tab=t;W.dep=W.wcur=null;loadWallet()}
async function loadWallet(){
  stopTimers();
  $('walletBody').innerHTML=`<div class="seg"><button class="${W.tab==='in'?'on':''}" onclick="walletTab('in')">Пополнить</button><button class="${W.tab==='out'?'on':''}" onclick="walletTab('out')">Вывести</button></div><div id="wTab"><div class="sk"></div><div class="sk"></div></div>`;
  refreshBalance();loadHistory();
  if(W.tab==='in')await renderDeposit();else await renderWithdraw();
}

/* ── пополнение ── */
async function renderDeposit(){
  try{W.methods=await api('/pay/methods')}catch(e){$('wTab').innerHTML=`<div class="empty">${esc(e.message)}</div>`;return}
  const pinned=W.pin?W.list[W.pin]:null;W.pin=null;
  if(pinned)return showDeposit(pinned);
  if(W.dep&&['pending','review'].includes(W.dep.status))return showDeposit(W.dep);
  renderPicker();
}
function renderPicker(){
  stopTimers();W.dep=null;const m=W.methods,el=$('wTab');
  if(!m.methods.length){el.innerHTML='<div class="empty">Пополнение временно недоступно.<br>Попробуйте позже.</div>';return}
  if(!m.methods.includes(W.sel))W.sel=m.methods[0];
  const quick=[200,500,1000,5000].filter(x=>x>=m.min&&x<=m.max);
  el.innerHTML=`<div class="card"><label class="label">Сумма, ₽</label>
  <input id="payAmount" class="field" type="number" inputmode="numeric" min="${m.min}" max="${m.max}" value="${W.amount||Math.max(m.min,500)}" oninput="payPreview()">
  <div class="chips">${quick.map(x=>`<button class="chip" onclick="setAmt(${x})">${fmt(x)} ₽</button>`).join('')}</div><div class="notice" id="payPreview"></div></div>
  <div class="section"><h2>Способ оплаты</h2></div>
  ${m.methods.map(k=>`<button class="method ${k===W.sel?'on':''}" onclick="selMethod('${k}')">${ICO[k]}<div><b>${MET[k][0]}</b><small>${MET[k][1]}</small></div><span class="dot"></span></button>`).join('')}
  <button class="primary" onclick="startDeposit()">Продолжить</button>`;
  payPreview();
}
function setAmt(x){$('payAmount').value=x;payPreview()}
function selMethod(k){W.sel=k;renderPicker()}
function payPreview(){
  const m=W.methods,a=+($('payAmount')?.value||0),el=$('payPreview');if(!el)return;W.amount=a;
  el.textContent=(a>=m.min&&a<=m.max)?`Вы получите ${fmt(Math.round(a*m.units_per_rub))} ед. на игровой баланс`:`Сумма от ${fmt(m.min)} до ${fmt(m.max)} ₽`;
}
async function startDeposit(){try{const d=await api('/pay/deposit','POST',{method:W.sel,amount:Math.round(W.amount)});showDeposit(d);loadHistory()}catch(e){toast(e.message)}}

function showDeposit(d){
  stopTimers();W.dep=d;W.list[d.id]=d;const m=W.methods,el=$('wTab'),open=['pending','review'].includes(d.status);
  let h=`<button class="back" onclick="renderPicker()">← Назад</button><div class="card"><div class="row between"><b>Пополнение ${fmt(d.amount)} ₽</b>${pill(d.status)}</div><div class="notice">Вы получите ${fmt(d.units)} ед. · ${MET[d.method][0]}</div>`;
  if(d.status==='paid')h+=`<div class="ok-big">${ICO.check}<b>Баланс пополнен</b></div>`;
  else if(d.status==='rejected')h+='<p class="notice">Платёж отклонён администратором. Если вы уверены, что оплатили, напишите в поддержку.</p>';
  else if(d.status==='expired')h+='<p class="notice">Время на оплату истекло. Создайте новое пополнение.</p>';
  else if(d.method==='transfer'){
    const r=d.requisite||{};
    h+=`${copyRow('Банк',r.bank)}${copyRow(r.title||'Реквизиты',r.details)}${copyRow('Получатель',r.holder)}${copyRow('Сумма (точно)',d.amount+' ₽')}${copyRow('Комментарий к переводу',d.code)}<p class="notice">${esc(m?.note||'')}</p>`;
    if(d.status==='pending')h+=`<div class="cd" id="cd"></div><div class="notice" style="text-align:center">осталось на оплату</div><label class="label" style="margin-top:14px">Имя отправителя или последние 4 цифры карты</label><input id="sender" class="field" placeholder="Например: Иван И. или 4242"><button class="primary" onclick="sentDeposit()">Я оплатил(а)</button>`;
    else h+='<p class="notice">Перевод передан на проверку. Обычно это занимает несколько минут — мы пришлём уведомление в Telegram.</p>';
  }else{
    h+=`<p class="notice">Сумма к оплате: <b>${d.pay_asset==='RUB'?fmt(d.amount)+' ₽':d.pay_amount+' '+esc(d.pay_asset)}</b></p><div class="cd" id="cd"></div><div class="notice" style="text-align:center">счёт действует</div><button class="primary" style="margin-top:14px" onclick="openPay('${esc(d.pay_url)}')">Оплатить через ${MET[d.method][0]}</button><button class="secondary" style="margin-top:9px" onclick="checkDep(true)">Проверить оплату</button><p class="notice">Баланс пополнится автоматически сразу после оплаты.</p>`;
  }
  el.innerHTML=h+'</div>';
  if(open&&$('cd')){tick();W.timer=setInterval(tick,1000)}
  if(open&&d.method!=='transfer')W.poll=setInterval(()=>checkDep(false),5000);
}
function tick(){const d=W.dep,el=$('cd');if(!d||!el)return;const s=d.expires_at-Math.floor(Date.now()/1000);if(s<=0){el.textContent='время истекло';return}el.textContent=`${Math.floor(s/60)}:${String(s%60).padStart(2,'0')}`}
async function sentDeposit(){try{const d=await api(`/pay/deposits/${W.dep.id}/sent`,'POST',{sender:$('sender').value});toast('Отправлено на проверку');showDeposit(d);loadHistory()}catch(e){toast(e.message)}}
async function checkDep(manual){
  if(!W.dep)return;
  try{const d=await api(`/pay/deposits/${W.dep.id}/check`,'POST',{});
    if(d.status!==W.dep.status){showDeposit(d);loadHistory();if(d.status==='paid'){toast('Баланс пополнен');loadMe();refreshBalance()}}
    else if(manual)toast('Оплата пока не найдена')}catch(e){if(manual)toast(e.message)}
}

/* ── вывод ── */
async function renderWithdraw(){
  const el=$('wTab');let i;
  try{i=W.wd=await api('/pay/withdraw/info')}catch(e){el.innerHTML=`<div class="empty">${esc(e.message)}</div>`;return}
  const pinned=W.wpin?W.wlist[W.wpin]:null;W.wpin=null;
  if(pinned)return showWithdrawal(pinned);
  if(W.wcur&&['pending','processing'].includes(W.wcur.status))return showWithdrawal(W.wcur);
  if(!i.enabled||!i.methods.length){el.innerHTML='<div class="empty">Вывод временно недоступен.</div>';return}
  if(!i.eligible){
    const pct=Math.min(100,Math.round(i.deposited/Math.max(1,i.required)*100));
    el.innerHTML=`<div class="card lock"><div class="lk">${ICO.lock}</div><div><b>Вывод пока закрыт</b><p class="notice">Чтобы выводить средства, нужно пополнить баланс в сумме на ${fmt(i.required)} ₽ или больше.</p></div></div>
    <div class="card"><div class="row between"><span class="notice">Внесено</span><b>${fmt(i.deposited)} / ${fmt(i.required)} ₽</b></div><div class="prog"><i style="width:${pct}%"></i></div><button class="primary" onclick="walletTab('in')">Пополнить баланс</button></div>`;return}
  if(i.open){el.innerHTML='<div class="card lock"><div class="lk">'+ICO.up+'</div><div><b>Заявка уже в работе</b><p class="notice">Дождитесь завершения предыдущего вывода — он показан в истории ниже.</p></div></div>';return}
  if(!i.methods.find(m=>m.id===W.wsel))W.wsel=i.methods[0].id;
  el.innerHTML=`<div class="card"><div class="row between"><label class="label">Сумма вывода, ед.</label><span class="notice">Доступно: <b>${fmt(i.balance)}</b></span></div>
  <input id="wdAmount" class="field" type="number" inputmode="numeric" value="${W.wamount||''}" placeholder="0" oninput="wdPreview()">
  <div class="chips">${[[.25,'25%'],[.5,'50%'],[1,'Всё']].map(([f,l])=>`<button class="chip" onclick="wdSet(${f})">${l}</button>`).join('')}</div><div class="notice" id="wdPrev"></div></div>
  <div class="section"><h2>Куда вывести</h2></div>
  ${i.methods.map(m=>`<button class="method ${m.id===W.wsel?'on':''}" onclick="wdSel('${m.id}')">${ICO[m.id]}<div><b>${MET[m.id][0]}</b><small>Выплата в ${esc(m.asset)} · по курсу ${fmt(m.rate)} ₽</small></div><span class="dot"></span></button>`).join('')}
  <button class="primary" id="wdBtn" onclick="startWithdraw()">Вывести</button>
  <p class="notice">Деньги придут на ваш кошелёк в выбранном боте в Telegram — бот должен быть запущен (кнопка Start). Заявку можно отменить, пока она не обработана.</p>`;
  wdPreview();
}
function wdSet(f){$('wdAmount').value=Math.floor(W.wd.balance*f);wdPreview()}
function wdSel(id){W.wsel=id;renderWithdraw()}
function wdPreview(){
  const i=W.wd,a=+($('wdAmount')?.value||0),el=$('wdPrev'),btn=$('wdBtn');if(!el)return;W.wamount=a||null;
  const m=i.methods.find(x=>x.id===W.wsel),rub=a/i.units_per_rub,pay=Math.floor(rub*(1-i.fee_pct/100)/m.rate*100)/100;let ok=true,msg;
  if(!a){ok=false;msg=`От ${fmt(i.min_rub)} до ${fmt(i.max_rub)} ₽ за один вывод`}
  else if(a>i.balance){ok=false;msg='Недостаточно средств на балансе'}
  else if(rub<i.min_rub||rub>i.max_rub){ok=false;msg=`Сумма вывода от ${fmt(i.min_rub)} до ${fmt(i.max_rub)} ₽`}
  else msg=`К получению ≈ <b>${pay} ${esc(m.asset)}</b>${i.fee_pct?` · комиссия ${i.fee_pct}%`:''}`;
  el.innerHTML=msg;btn.disabled=!ok;
}
async function startWithdraw(){
  try{const w=await api('/pay/withdraw','POST',{method:W.wsel,amount:Math.round(W.wamount)});W.wamount=null;showWithdrawal(w);loadHistory();refreshBalance();loadMe();toast('Заявка создана')}catch(e){toast(e.message)}
}
function showWithdrawal(w){
  stopTimers();W.wcur=w;W.wlist[w.id]=w;
  const bad=['failed','rejected','cancelled'].includes(w.status),d={pending:1,processing:2,paid:3}[w.status]||1;
  const tl=['Заявка','Проверка','Выплата'].map((s,k)=>`<div class="${bad&&k===1?'fail':(k<(bad?1:d)?'done':'')}">${s}</div>`).join('');
  const text={pending:'Заявка принята и ожидает проверки. Мы пришлём уведомление в Telegram.',
    processing:w.error?'Выплата требует проверки администратором — средства не потеряны.':'Выплата отправляется…',
    paid:`Выплата отправлена на ваш кошелёк ${MET[w.method][0]}.`,
    failed:`Выплата не выполнена: ${esc(w.error||'ошибка провайдера')}. Средства возвращены на баланс. Убедитесь, что бот запущен.`,
    rejected:'Заявка отклонена администратором. Средства возвращены на баланс.',cancelled:'Вы отменили заявку. Средства возвращены на баланс.'}[w.status];
  $('wTab').innerHTML=`<button class="back" onclick="W.wcur=null;renderWithdraw()">← Назад</button><div class="card"><div class="row between"><b>Вывод ${fmt(w.units)} ед.</b>${pillW(w.status)}</div>
  <div class="notice">К получению: <b>${w.pay_amount} ${esc(w.pay_asset)}</b> · ${MET[w.method][0]}</div>
  ${w.status==='paid'?`<div class="ok-big">${ICO.check}<b>Выплачено</b></div>`:`<div class="tl">${tl}</div>`}
  <p class="notice">${text}</p>${w.status==='pending'?'<button class="secondary" onclick="cancelWd()">Отменить заявку</button>':''}</div>`;
  if(['pending','processing'].includes(w.status))W.poll=setInterval(pollWd,6000);
}
async function pollWd(){
  try{const a=await api('/pay/withdrawals');a.forEach(x=>W.wlist[x.id]=x);const n=a.find(x=>x.id===W.wcur?.id);
    if(n&&(n.status!==W.wcur.status||n.error!==W.wcur.error)){showWithdrawal(n);loadHistory();refreshBalance();loadMe()}}catch(e){}
}
async function cancelWd(){try{const w=await api(`/pay/withdrawals/${W.wcur.id}/cancel`,'POST',{});showWithdrawal(w);loadHistory();refreshBalance();loadMe();toast('Заявка отменена')}catch(e){toast(e.message)}}

/* ── история ── */
function openDep(id){W.tab='in';W.pin=id;loadWallet()}
function openWd(id){W.tab='out';W.wpin=id;loadWallet()}
async function loadHistory(){
  try{const [d,w]=await Promise.all([api('/pay/deposits'),api('/pay/withdrawals')]);
    d.forEach(x=>W.list[x.id]=x);w.forEach(x=>W.wlist[x.id]=x);
    const rows=[...d.map(x=>({ts:x.created_at,h:`<button class="lobby hist" onclick="openDep('${x.id}')"><span class="hi in">${ICO.down}</span><div><b>Пополнение · ${MET[x.method][0]}</b><small>${dt(x.created_at)}</small></div><div class="hr"><b class="pos">+${fmt(x.units)}</b>${pill(x.status)}</div></button>`})),
      ...w.map(x=>({ts:x.created_at,h:`<button class="lobby hist" onclick="openWd('${x.id}')"><span class="hi out">${ICO.up}</span><div><b>Вывод · ${MET[x.method][0]}</b><small>${dt(x.created_at)}</small></div><div class="hr"><b class="neg">−${fmt(x.units)}</b>${pillW(x.status)}</div></button>`}))]
      .sort((a,b)=>b.ts-a.ts).slice(0,30);
    $('walletHistory').innerHTML=rows.map(r=>r.h).join('')||'<div class="empty">Операций пока нет.</div>'}catch(e){}
}

/* кнопки на главной карточке баланса */
(()=>{const t=document.querySelector('.topup');if(!t)return;t.onclick=()=>openWallet('in');
  const g=document.createElement('button');g.className='topup ghost';g.textContent='Вывести';g.onclick=()=>openWallet('out');t.after(g)})();
