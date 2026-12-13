(() => {
  const $ = (id) => document.getElementById(id);
  const esc = (value) => String(value ?? "").replace(/[&<>"']/g, ch => ({
    "&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"
  }[ch]));
  const style = document.createElement("style");
  style.textContent = `
    .friends-head{display:flex;align-items:center;justify-content:space-between;gap:12px;margin-bottom:14px}
    .friends-count{font-size:11px;color:var(--muted);border:1px solid var(--line);padding:6px 10px;border-radius:30px}
    .friend-add{display:flex;gap:8px;margin:12px 0 16px}
    .friend-add input{flex:1;min-width:0;margin:0}
    .friend-add button{width:auto;white-space:nowrap;padding:0 16px}
    .friend-row{display:flex;align-items:center;gap:11px;padding:12px 0;border-bottom:1px solid var(--line)}
    .friend-row:last-child{border-bottom:0}
    .friend-avatar{width:38px;height:38px;flex:0 0 38px;border-radius:13px;background:linear-gradient(145deg,#354638,#202a22);display:grid;place-items:center;color:var(--accent);font:700 14px Manrope}
    .friend-meta{min-width:0;flex:1}
    .friend-meta b{display:block;font-size:13px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
    .friend-meta small{display:block;color:var(--muted);font-size:11px;margin-top:3px}
    .friend-actions{display:flex;gap:6px;align-items:center}
    .friend-action{background:var(--panel2);border:1px solid var(--line);color:var(--text);border-radius:9px;padding:8px 10px;font-size:11px}
    .friend-action.primary-friend{background:var(--accent);color:#182019;border-color:var(--accent);font-weight:700}
    .friend-action.remove{color:var(--danger)}
    .friend-empty{color:var(--muted);font-size:12px;text-align:center;padding:18px 8px}
    .friend-subhead{font:700 12px Manrope;margin:18px 0 5px;color:var(--muted);letter-spacing:.3px}
    .friend-hint{font-size:11px;color:var(--muted);line-height:1.5;margin:8px 0 0}
    @media(max-width:390px){.friend-action{padding:8px 7px;font-size:10px}.friend-add{gap:6px}.friend-add button{padding:0 11px}}
  `;
  document.head.appendChild(style);

  function install() {
    const profile = $("profile");
    if (!profile || $("friendsPanel")) return;
    const panel = document.createElement("div");
    panel.className = "card";
    panel.id = "friendsPanel";
    panel.innerHTML = `
      <div class="friends-head"><div><h2 style="margin:0;font:700 16px Manrope">Друзья</h2><p class="notice" style="margin:5px 0 0">Добавляйте знакомых и зовите их за свой стол.</p></div><span class="friends-count" id="friendsCount">0 друзей</span></div>
      <form class="friend-add" id="friendAddForm">
        <input class="field" id="friendUsername" maxlength="65" autocomplete="off" placeholder="@telegram_username" aria-label="Telegram username">
        <button class="primary" type="submit">Добавить</button>
      </form>
      <p class="friend-hint">Игрок должен хотя бы один раз открыть DurakMaster, чтобы его можно было найти.</p>
      <div id="incomingFriends"></div>
      <div class="friend-subhead">Мои друзья</div>
      <div id="friendsList"><div class="friend-empty">Загружаем список…</div></div>
    `;
    const first = profile.querySelector(".card");
    if (first) first.after(panel); else profile.appendChild(panel);
    $("friendAddForm").addEventListener("submit", addFriend);
    loadFriends();
  }

  async function loadFriends() {
    const list = $("friendsList");
    if (!list) return;
    try {
      const data = await api("/friends");
      $("friendsCount").textContent = data.friends.length + " друзей";
      $("incomingFriends").innerHTML = data.incoming.length
        ? '<div class="friend-subhead">Входящие заявки</div>' + data.incoming.map(friend => `
          <div class="friend-row">
            <div class="friend-avatar">${esc((friend.first_name || friend.username || "?").slice(0,1).toUpperCase())}</div>
            <div class="friend-meta"><b>${esc(friend.first_name || "Игрок")}</b><small>@${esc(friend.username || friend.tg_id)}</small></div>
            <div class="friend-actions"><button class="friend-action primary-friend" onclick="acceptFriend(${Number(friend.tg_id)})">Принять</button></div>
          </div>`).join("")
        : "";
      list.innerHTML = data.friends.length ? data.friends.map(friend => `
        <div class="friend-row">
          <div class="friend-avatar">${esc((friend.first_name || friend.username || "?").slice(0,1).toUpperCase())}</div>
          <div class="friend-meta"><b>${esc(friend.first_name || "Игрок")}</b><small>@${esc(friend.username || friend.tg_id)}</small></div>
          <div class="friend-actions">
            <button class="friend-action primary-friend" onclick="inviteFriend(${Number(friend.tg_id)})">Позвать</button>
            <button class="friend-action remove" aria-label="Удалить из друзей" onclick="removeFriend(${Number(friend.tg_id)})">×</button>
          </div>
        </div>`).join("") : '<div class="friend-empty">Пока никого нет. Добавьте первого друга выше.</div>';
      if (data.outgoing.length) {
        list.insertAdjacentHTML("beforeend", '<div class="friend-subhead">Ожидают ответа</div>' + data.outgoing.map(friend =>
          '<div class="friend-row"><div class="friend-meta"><b>' + esc(friend.first_name || "Игрок") + '</b><small>@' + esc(friend.username || friend.tg_id) + ' · заявка отправлена</small></div></div>'
        ).join(""));
      }
    } catch (error) {
      list.innerHTML = '<div class="friend-empty">' + esc(error.message) + '</div>';
    }
  }

  async function addFriend(event) {
    event.preventDefault();
    const input = $("friendUsername");
    const username = input.value.trim().replace(/^@/, "");
    if (!username) return toast("Введите Telegram username");
    const button = event.submitter;
    if (button) button.disabled = true;
    try {
      await api("/friends/request", "POST", {username});
      input.value = "";
      toast("Заявка отправлена");
      loadFriends();
    } catch (error) { toast(error.message); }
    finally { if (button) button.disabled = false; }
  }

  window.acceptFriend = async (id) => {
    try { await api("/friends/" + id + "/accept", "POST", {}); toast("Теперь вы друзья"); loadFriends(); }
    catch (error) { toast(error.message); }
  };
  window.removeFriend = async (id) => {
    try { await api("/friends/" + id, "DELETE"); toast("Друг удалён"); loadFriends(); }
    catch (error) { toast(error.message); }
  };
  window.inviteFriend = async (id) => {
    let lobby = window.dmCurrentLobbyId || sessionStorage.getItem("dm_current_lobby") || "";
    if (!lobby) lobby = prompt("Введите ID созданного вами стола");
    if (!lobby) return;
    try {
      await api("/lobbies/" + encodeURIComponent(lobby.trim()) + "/invite/" + id, "POST", {});
      toast("Приглашение отправлено");
    } catch (error) { toast(error.message); }
  };

  const originalShowPage = window.showPage;
  if (typeof originalShowPage === "function") {
    window.showPage = function(page) {
      originalShowPage(page);
      if (page === "profile") { install(); loadFriends(); }
    };
  }
  window.addEventListener("DOMContentLoaded", install);
  if (document.readyState !== "loading") install();
})();