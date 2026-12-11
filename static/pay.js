/* Кошелёк: пополнение переводом / CryptoBot / xRocket */
const $=id=>document.getElementById(id);
const fmt=n=>Number(n).toLocaleString('ru-RU');
const W={methods:null,sel:null,amount:null,dep:null,list:{},timer:null,poll:null};
const ST={pending:['Ожидает оплаты','warn'],review:['На проверке','info'],paid:['Зачислено','ok'],rejected:['Отклонено','bad'],expired:['Истекло','mute']};
const pill=s=>{const [l,c]=ST[s]||[s,'mute'];return `<span class="st ${c}">${l}</span>`};
const SV=p=>`<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round">${p}</svg>`;
const ICO={transfer:SV('<rect x="3" y="6" width="18" height="12" rx="2"/><path d="M3 10h18M7 15h3"/>'),cryptobot:SV('<circle cx="12" cy="12" r="8"/><path d="M9.5 9.5h4a1.5 1.5 0 0 1 0 3h-4m0 0h4.5a1.5 1.5 0 0 1 0 3H9.5M12 7.5v1.5m0 6v1.5"/>'),xrocket:SV('<path d="M12 3c3 2 5 5 5 9l-2 3H9l-2-3c0-4 2-7 5-9Z"/><circle cx="12" cy="10" r="1.5"/><path d="M9 15l-2 4m8-4 2 4"/>')};
const MET={transfer:['Перевод по реквизитам','Карта или СБП · зачисление после проверки'],cryptobot:['CryptoBot','USDT, TON, BTC и др. · зачисление сразу'],xrocket:['xRocket','Криптоплатёж в Telegram · зачисление сразу']};

function stopTimers(){clearInterval(W.timer);clearInterval(W.poll);W.timer=W.poll=null}

async function loadWallet(){
  stopTimers();
  try{W.methods=await api('/pay/methods');const m=await api('/me');$('walletBalance').textContent=fmt(m.balance)}catch(e){return toast(e.message)}
  if(W.dep&&['pending','review'].includes(W.dep.status))showDeposit(W.dep);else renderPicker();
  loadHistory();
}

function renderPicker(){
  W.dep=null;const m=W.methods,el=$('walletBody');
  if(!m.methods.length){el.innerHTML='<div class="empty">Пополнение временно недоступно.<br>Попробуйте позже.</div>';return}
  if(!m.methods.includes(W.sel))W.sel=m.methods[0];
  const quick=[200,500,1000,5000].filter(x=>x>=m.min&&x<=m.max);
  el.innerHTML=`<div class="card"><label class="label">Сумма, ₽</label>
  <input id="payAmount" class="field" type="number" inputmode="numeric" min="${m.min}" max="${m.max}" value="${W.amount||Math.max(m.min,500)}" oninput="payPreview()">
  <div class="chips">${quick.map(x=>`<button class="chip" onclick="setAmt(${x})">${fmt(x)} ₽</button>`).join('')}</div>
  <div class="notice" id="payPreview"></div></div>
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
async function startDeposit(){
  try{const d=await api('/pay/deposit','POST',{method:W.sel,amount:Math.round(W.amount)});W.list[d.id]=d;showDeposit(d);loadHistory()}catch(e){toast(e.message)}
}

const copyRow=(l,v)=>v?`<button class="copy" data-v="${esc(v)}" onclick="copyText(this.dataset.v)"><span><small>${l}</small><b>${esc(v)}</b></span>${SV('<rect x="9" y="9" width="11" height="11" rx="2"/><path d="M5 15V6a2 2 0 0 1 2-2h8"/>')}</button>`:'';
async function copyText(v){try{await navigator.clipboard.writeText(v);toast('Скопировано')}catch(_){toast(v)}}
function openPay(u){if(/^https:\/\/t\.me\//.test(u)&&tg?.openTelegramLink)tg.openTelegramLink(u);else window.open(u,'_blank')}

function showDeposit(d){
  stopTimers();W.dep=d;W.list[d.id]=d;const m=W.methods,el=$('walletBody'),open=['pending','review'].includes(d.status);
  let h=`<button class="back" onclick="stopTimers();renderPicker()">← Назад</button><div class="card"><div class="row between"><b>Пополнение ${fmt(d.amount)} ₽</b>${pill(d.status)}</div><div class="notice">Вы получите ${fmt(d.units)} ед. · ${MET[d.method][0]}</div>`;
  if(d.status==='paid')h+=`<div class="ok-big">${SV('<circle cx="12" cy="12" r="9"/><path d="m8 12.5 2.8 2.8L16 9.5"/>')}<b>Баланс пополнен</b></div>`;
  else if(d.status==='rejected')h+='<p class="notice">Платёж отклонён администратором. Если вы уверены, что оплатили — напишите в поддержку.</p>';
  else if(d.status==='expired')h+='<p class="notice">Время на оплату истекло. Создайте новое пополнение.</p>';
  else if(d.method==='transfer'){
    const r=d.requisite||{};
    h+=`${copyRow('Банк',r.bank)}${copyRow(r.title||'Реквизиты',r.details)}${copyRow('Получатель',r.holder)}${copyRow('Сумма (точно)',d.amount+' ₽')}${copyRow('Комментарий к переводу',d.code)}<p class="notice">${esc(m?.note||'')}</p>`;
    if(d.status==='pending')h+=`<div class="cd" id="cd"></div><div class="notice" style="text-align:center">осталось на оплату</div><label class="label" style="margin-top:14px">Имя отправителя или последние 4 цифры карты</label><input id="sender" class="field" placeholder="Например: Иван И. или 4242"><button class="primary" onclick="sentDeposit()">Я оплатил(а)</button>`;
    else h+='<p class="notice">Перевод получен на проверку. Обычно это занимает несколько минут — мы пришлём уведомление в Telegram.</p>';
  }else{
    h+=`<p class="notice">Сумма к оплате: <b>${d.pay_asset==='RUB'?fmt(d.amount)+' ₽':d.pay_amount+' '+esc(d.pay_asset)}</b></p><div class="cd" id="cd"></div><div class="notice" style="text-align:center">счёт действует</div><button class="primary" style="margin-top:14px" onclick="openPay('${esc(d.pay_url)}')">Оплатить через ${MET[d.method][0]}</button><button class="secondary" style="margin-top:9px" onclick="checkDep(true)">Проверить оплату</button><p class="notice">Баланс пополнится автоматически сразу после оплаты.</p>`;
  }
  el.innerHTML=h+'</div>';
  if(open&&$('cd')){tick();W.timer=setInterval(tick,1000)}
  if(open&&d.method!=='transfer')W.poll=setInterval(()=>checkDep(false),5000);
}
function tick(){
  const d=W.dep,el=$('cd');if(!d||!el)return;const s=d.expires_at-Math.floor(Date.now()/1000);
  if(s<=0){el.textContent='время истекло';return}el.textContent=`${Math.floor(s/60)}:${String(s%60).padStart(2,'0')}`;
}
async function sentDeposit(){
  try{const d=await api(`/pay/deposits/${W.dep.id}/sent`,'POST',{sender:$('sender').value});toast('Отправлено на проверку');showDeposit(d);loadHistory()}catch(e){toast(e.message)}
}
async function checkDep(manual){
  if(!W.dep)return;
  try{const d=await api(`/pay/deposits/${W.dep.id}/check`,'POST',{});
    if(d.status!==W.dep.status){showDeposit(d);loadHistory();if(d.status==='paid'){toast('Баланс пополнен');loadMe();const m=await api('/me');$('walletBalance').textContent=fmt(m.balance)}}
    else if(manual)toast('Оплата пока не найдена')}catch(e){if(manual)toast(e.message)}
}
async function loadHistory(){
  try{const a=await api('/pay/deposits');a.forEach(d=>W.list[d.id]=d);
    $('walletHistory').innerHTML=a.map(d=>`<button class="lobby hist" onclick="showDeposit(W.list['${d.id}'])"><div><b>${fmt(d.amount)} ₽ · ${MET[d.method][0]}</b><small>${new Date(d.created_at*1000).toLocaleString('ru-RU')}</small></div>${pill(d.status)}</button>`).join('')||'<div class="empty">Пополнений пока не было.</div>'}catch(e){}
}
