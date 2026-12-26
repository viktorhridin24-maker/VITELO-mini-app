// Экраны «итоги года», «мои карты» и «вход со второго аккаунта» во вкладке «ещё».
// Подключать в index.html ПОСЛЕ extra.js и jars.js. Стили берёт из extra.js (.mcard .back .box .xin .mini .codebig).
(function () {
  let screen = null;          // null | "recap" | "cards" | "linked"
  let linked = "";            // токен входа в другой кошелёк: только в памяти, никуда не сохраняется
  let otpSent = false;        // ждём одноразовый код

  const SCREENS = {recap: viewRecap, cards: viewCards, linked: viewLinked};
  const COLORS = {"чёрный":"#111", "белый":"#f2f2f2", "красный":"#d32f2f", "оранжевый":"#ef6c00", "жёлтый":"#f9c80e",
    "зелёный":"#2e7d32", "синий":"#1e4fbf", "фиолетовый":"#6a1b9a", "розовый":"#d81b78"};
  const LIGHT = ["белый", "жёлтый"];

  // окно итогов: 11 декабря - 5 января по Москве (окончательно решает сервер)
  function recapOpen() {
    const d = new Date(Date.now() + 3 * 3600 * 1000), m = d.getUTCMonth(), day = d.getUTCDate();
    return (m === 11 && day >= 11) || (m === 0 && day <= 5);
  }

  // как api() из index.html, но с дополнительными заголовками и кодом ответа в ошибке
  async function call(path, body, headers) {
    const r = await fetch(API_URL + path, {
      method: body ? "POST" : "GET",
      headers: Object.assign({"X-Init-Data": tg.initData, "Content-Type": "application/json", "ngrok-skip-browser-warning": "1"}, headers),
      body: body ? JSON.stringify(body) : undefined
    });
    const j = await r.json().catch(() => ({}));
    if (!r.ok) {
      const e = new Error(typeof j.detail === "string" ? j.detail : "ошибка " + r.status);
      e.status = r.status;
      throw e;
    }
    return j;
  }

  const haptic = () => tg.HapticFeedback && tg.HapticFeedback.notificationOccurred("success");
  const confirmBox = text => new Promise(res => tg.showConfirm ? tg.showConfirm(text, res) : res(window.confirm(text)));
  const num = s => Math.round(parseFloat(String(s || "").replace(",", ".")) * 100) / 100;
  const fail = (box, e) => { if (box.isConnected) box.innerHTML = `<div class="empty">${esc(e.message)}</div>`; };
  const open = name => { tab = "more"; screen = name; render(); };

  // ---- подмена render ----
  const baseRender = render;
  render = function () {
    baseRender();
    const nav = document.querySelector("nav");
    const body = nav && nav.nextElementSibling;
    if (!body) return;
    if (tab === "wallet" && recapOpen()) {
      body.insertAdjacentHTML("afterbegin",
        `<button class="mcard"><span class="ic">🎄</span><span><div class="t">итоги года</div><div class="s">твой Vitelo Recap открыт до 5 января</div></span></button>`);
      body.firstElementChild.onclick = () => open("recap");
    }
    if (tab !== "more") return;
    if (screen && !body.querySelector("#sub")) return show(body);
    screen = null;
    const first = body.querySelector('.mcard[data-s="news"]');
    if (!first) return;
    [["recap", "итоги", "итоги года", "Vitelo Recap: с 11 декабря по 5 января"],
     ["cards", "м. карты", "мои карты", "ВИТЕ-Карточки, деньги общие с кошельком"],
     ["linked", "вход", "вход со второго аккаунта", "кошелёк основного аккаунта"]].forEach(([key, icon, title, sub]) => {
      const b = document.createElement("button");
      b.className = "mcard";
      b.innerHTML = `<span class="ic">${icon}</span><span><div class="t">${title}</div><div class="s">${sub}</div></span>`;
      b.onclick = () => open(key);
      body.insertBefore(b, first);
    });
    const ai = document.createElement("button");
    ai.className = "mcard";
    ai.innerHTML = `<span class="ic">🤖</span><span><div class="t">VITai</div><div class="s">чат с ИИ про твою кашолку</div></span>`;
    ai.onclick = () => { location.href = "ai.html" + location.hash; };   // hash несёт данные Telegram
    body.insertBefore(ai, first);
    const help = document.createElement("button");
    help.className = "mcard";
    help.innerHTML = `<span class="ic">🆘</span><span><div class="t">центр помощи</div><div class="s">частые трудности и статьи</div></span>`;
    help.onclick = () => { location.href = "help.html" + location.hash; };
    body.insertBefore(help, first);
  };

  // нажатие на вкладку сверху закрывает наш экран
  document.addEventListener("click", e => { if (e.target.closest && e.target.closest("nav button")) screen = null; }, true);

  function show(body) {
    body.innerHTML = `<button class="back">← назад</button><div><div class="empty">загружаю…</div></div>`;
    body.querySelector(".back").onclick = () => { screen = null; render(); };
    SCREENS[screen](body.lastElementChild);
  }

  // ---- итоги года ----
  async function viewRecap(box) {
    try {
      const r = await call("/api/recap");
      if (!box.isConnected) return;
      if (!r.active) {
        box.innerHTML = `<div class="box"><div class="t">Vitelo Recap</div><div class="s">открыт только с 11 декабря по 5 января. приходи потом.</div></div>`;
        return;
      }
      const row = (label, value) => `<div class="row"><div class="grow s">${label}</div><div class="t">${value}</div></div>`;
      const n = x => Number(x) || 0;
      const fav = r.favorite, from = r.favorite_sender;
      box.innerHTML = `
        <div class="hero"><div class="who">Vitelo Recap ${n(r.year)}</div><div class="bal">${fmt(r.sent_sum)}</div>
          <div class="unit">виткоинов ты перевёл людям за год</div></div>
        <div class="h">переводы</div><div class="box">
          ${row("переводил, раз", n(r.sent_count))}
          ${row("разных получателей", n(r.people))}
          ${row("самый жирный перевод", fmt(r.biggest) + " в.")}
          ${row("тебе переводили, раз", n(r.received_count))}
          ${row("тебе перевели всего", fmt(r.received_sum) + " в.")}</div>
        <div class="box"><div class="s">любимый человек по переводам</div>
          <div class="t">${fav ? `${esc(fav.name)} · ${n(fav.count)} раз, ${fmt(fav.sum)} в.` : "пока нет"}</div>
          ${from ? `<div class="s" style="margin-top:8px">чаще всех переводил тебе</div><div class="t">${esc(from.name)} · ${n(from.count)} раз</div>` : ""}</div>
        <div class="h">игры и покупки</div><div class="box">
          ${row("игр в рулетку", n(r.roulette_games))}
          ${row("побед в рулетке с наградой", n(r.roulette_wins))}
          ${row("побед в дуэлях с наградой", n(r.duel_wins))}
          ${row("покупок в магазине", n(r.purchases))}
          ${row("потрачено в магазине", fmt(r.spent_in_shop) + " в.")}</div>`;
    } catch (e) {
      // сервер показывает рекап только после входа по приватному коду
      if (e.status === 403 && /приватный код/.test(e.message)) return unlockForm(box);
      fail(box, e);
    }
  }

  function unlockForm(box) {
    if (!box.isConnected) return;
    box.innerHTML = `<div class="box"><div class="t">🔒 разблокируй кошелёк</div>
      <div class="s">итоги года видны только после ввода приватного кода.</div>
      <input class="xin" type="password" inputmode="numeric" maxlength="20" placeholder="приватный код" autocomplete="off">
      <div class="s" style="color:#ffb0b0"></div>
      <button class="send">разблокировать</button></div>`;
    const input = box.querySelector("input"), btn = box.querySelector(".send"), msg = input.nextElementSibling;
    btn.onclick = async () => {
      btn.disabled = true;
      const code = input.value;
      input.value = "";
      try {
        const r = await call("/api/gate/unlock", {code});
        try { localStorage.setItem("vitelo_session", r.session); } catch (e) {}   // токен устройства, как в extra.js
        render();
      } catch (e) { msg.textContent = e.message; btn.disabled = false; }
    };
  }

  // ---- мои карты ----
  async function viewCards(box) {
    try {
      const [d, w] = await Promise.all([call("/api/cards"), call("/api/wallet")]);
      if (!box.isConnected) return;
      const full = d.cards.length >= d.max;
      const card = c => `<div class="box" style="background:${COLORS[c.color] || "#444"};color:${LIGHT.includes(c.color) ? "#111" : "#fff"}">
        <div class="t">${esc(c.name)}</div>
        <div style="font-size:12px">${esc(c.kind_name)} · ${esc(c.color)}</div>
        <div class="codebig" style="font-size:19px">${esc(c.number)}</div>
        ${c.kind === "business" ? `<div style="font-size:12px;margin-bottom:6px">открывает лавку: «ещё» → «моя лавка»</div>` : ""}
        <button class="mini" data-close="${Number(c.id)}">закрыть карту</button></div>`;
      box.innerHTML = `
        <div class="s" style="margin-bottom:8px">карт: ${d.cards.length} из ${Number(d.max)}. деньги на всех общие: это твой кошелёк (${fmt(state.balance)} в.).</div>
        ${d.cards.map(card).join("") || `<div class="empty">карт пока нет</div>`}
        <div class="box"><div class="s">общественный код кошелька (для переводов тебе):</div><div class="codebig">${esc(w.public_code)}</div></div>
        ${full ? `<div class="s">больше ${Number(d.max)} карт нельзя. закрой ненужную.</div>` : `
        <div class="box"><div class="t">новая карта</div>
          <select class="xin" data-f="kind">${Object.entries(d.kinds).map(([k, n]) => `<option value="${esc(k)}">${esc(n)}</option>`).join("")}</select>
          <div data-f="custom" style="display:none">
            <input class="xin" data-f="name" maxlength="30" placeholder="название" autocomplete="off">
            <select class="xin" data-f="color">${d.colors.map(c => `<option value="${esc(c)}">${esc(c)}</option>`).join("")}</select></div>
          <button class="send" data-f="ok" ${state.is_banned ? "disabled" : ""}>создать карту</button></div>`}`;

      box.querySelectorAll("[data-close]").forEach(b => b.onclick = async () => {
        if (!await confirmBox("закрыть эту карту? деньги останутся в кошельке.")) return;
        b.disabled = true;
        try { await call("/api/cards/close", {id: Number(b.dataset.close)}); haptic(); render(); }
        catch (e) { b.disabled = false; tg.showAlert(e.message); }
      });
      const f = k => box.querySelector(`[data-f="${k}"]`);
      if (!f("ok")) return;
      f("kind").onchange = () => { f("custom").style.display = f("kind").value === "custom" ? "block" : "none"; };
      f("ok").onclick = async () => {
        const kind = f("kind").value, custom = kind === "custom";
        const name = custom ? f("name").value.trim() : "";
        if (custom && !name) { tg.showAlert("дай кастомной карте название"); return; }
        f("ok").disabled = true;
        try { await call("/api/cards/create", {kind, name, color: custom ? f("color").value : ""}); haptic(); render(); }
        catch (e) { f("ok").disabled = false; tg.showAlert(e.message); }
      };
    } catch (e) { fail(box, e); }
  }

  // ---- вход со второго аккаунта ----
  function viewLinked(box) {
    if (linked) return viewOther(box);
    box.innerHTML = `
      <div class="box"><div class="t">🔐 вход в кошелёк основного аккаунта</div>
        <div class="s">открой это со ВТОРОГО аккаунта. на основной придёт одноразовый код (действует 5 минут). с чужого входа можно перевести не больше 5000 в. в сутки (по Москве).</div>
        ${otpSent ? `
          <input class="xin" data-f="otp" inputmode="numeric" maxlength="6" placeholder="код из лички основного аккаунта" autocomplete="one-time-code">
          <button class="send" data-f="confirm">войти</button>
          <button class="back" data-f="again">начать заново</button>` : `
          <input class="xin" data-f="pub" inputmode="numeric" maxlength="20" placeholder="общественный код (12 цифр)" autocomplete="off">
          <input class="xin" data-f="priv" type="password" inputmode="numeric" maxlength="20" placeholder="приватный код (12 цифр)" autocomplete="off">
          <button class="send" data-f="start">прислать код</button>`}
        <div class="s" data-f="msg" style="color:#ffb0b0"></div>
        <div class="s" style="margin-top:8px">коды не подсказывай никому, даже «поддержке». не пришёл код: напиши @mynameisviktor1502.</div></div>
      <div class="box"><div class="t">это твой основной аккаунт?</div>
        <div class="s">можно закрыть все входы в свой кошелёк с других аккаунтов.</div>
        <button class="mini alt" data-f="all">закрыть все входы</button></div>`;
    const f = k => box.querySelector(`[data-f="${k}"]`);
    const msg = t => { f("msg").textContent = t; };

    f("all").onclick = async () => {
      if (!await confirmBox("закрыть все входы в твой кошелёк?")) return;
      try { const r = await call("/api/login/close_all", {}); tg.showAlert("закрыто входов: " + Number(r.closed)); }
      catch (e) { tg.showAlert(e.message); }
    };
    if (otpSent) {
      f("again").onclick = () => { otpSent = false; render(); };
      f("confirm").onclick = async () => {
        f("confirm").disabled = true;
        msg("");
        try {
          const r = await call("/api/login/confirm", {code: f("otp").value});
          linked = r.linked_session; otpSent = false; haptic(); render();
        } catch (e) { f("confirm").disabled = false; msg(e.message); }
      };
    } else {
      f("start").onclick = async () => {
        const body = {public_code: f("pub").value, private_code: f("priv").value};
        if (body.public_code.replace(/\D/g, "").length !== 12 || body.private_code.replace(/\D/g, "").length !== 12) {
          msg("нужны два кода по 12 цифр"); return;
        }
        f("priv").value = "";     // приватный код не держим на экране и нигде не сохраняем
        f("start").disabled = true;
        msg("");
        try { await call("/api/login/start", body); otpSent = true; render(); }
        catch (e) { f("start").disabled = false; msg(e.message); }
      };
    }
  }

  async function viewOther(box) {
    const head = {"X-Linked-Session": linked};
    const lost = e => { if (e.status !== 403) return false; linked = ""; tg.showAlert(e.message); render(); return true; };
    try {
      const v = await call("/api/linked", null, head);
      if (!box.isConnected) return;
      box.innerHTML = `
        <div class="hero"><div class="who">чужой вход: кошелёк ${esc(v.name)}</div>
          <div class="bal">${fmt(v.balance)}</div><div class="unit">виткоинов · карт: ${v.cards.length}</div></div>
        <div class="box" style="margin-top:10px"><div class="t">перевести из этого кошелька</div>
          ${v.day_limit ? `<div class="s">лимит на сегодня: осталось ${fmt(v.day_left)} из ${fmt(v.day_limit)} в. (обновится в 00:00 по Москве)</div>` : ""}
          <input class="xin" data-f="to" maxlength="64" placeholder="@ник или общественный код" autocomplete="off">
          <input class="xin" data-f="amount" type="number" inputmode="decimal" step="0.01" min="0.01" placeholder="сколько виткоинов">
          <button class="send" data-f="send">перевести</button></div>
        <button class="mini alt" data-f="out">выйти из этого кошелька</button>
        <div class="h">последние операции</div>
        ${v.transactions.map(t => `<div class="row"><div class="grow"><div class="t">${esc(t.note)}</div>
          <div class="s">${new Date(t.ts * 1000).toLocaleString("ru-RU")}</div></div>
          <div class="${t.amount >= 0 ? "plus" : "minus"}">${t.amount >= 0 ? "+" : ""}${fmt(t.amount)}</div></div>`).join("") || `<div class="s">операций нет</div>`}`;
      const f = k => box.querySelector(`[data-f="${k}"]`);
      f("send").onclick = async () => {
        const to = f("to").value.trim(), amount = num(f("amount").value);
        if (!to || !(amount >= 0.01 && amount <= v.balance)) { tg.showAlert("укажи получателя и сумму не больше баланса"); return; }
        f("send").disabled = true;
        if (!await confirmBox(`перевести ${fmt(amount)} в. из кошелька ${v.name} игроку ${to}?`)) { f("send").disabled = false; return; }
        try {
          const r = await call("/api/linked/transfer", {to, amount}, head);
          haptic(); tg.showAlert(`готово! ${fmt(amount)} в. переведены игроку ${r.to}`); render();
        } catch (e) { if (!lost(e)) { tg.showAlert(e.message); render(); } }
      };
      f("out").onclick = async () => {
        try { await call("/api/linked/logout", {}, head); linked = ""; render(); }
        catch (e) { if (!lost(e)) tg.showAlert(e.message); }
      };
    } catch (e) { if (!lost(e)) fail(box, e); }
  }

  // если кошелёк уже нарисован до загрузки этого файла, перерисовываем
  if (state) render();
})();
