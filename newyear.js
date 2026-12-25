// Новый год: снег и подарок. Подключать в index.html ПОСЛЕ bank.js.
(function () {
  // ---------- снег ----------
  (function snow() {
    const calm = window.matchMedia ? window.matchMedia("(prefers-reduced-motion: reduce)") : null;
    const cv = document.createElement("canvas");
    const ctx = cv.getContext && cv.getContext("2d");
    if (!ctx) return;
    cv.id = "snow";
    cv.setAttribute("aria-hidden", "true");
    // pointer-events:none: снег не перехватывает касания. z-index ниже всплывающих окон
    cv.style.cssText = "position:fixed;left:0;top:0;width:100%;height:100%;pointer-events:none;z-index:5";
    document.body.appendChild(cv);

    let flakes = [], w = 0, h = 0, raf = 0, last = 0;
    const make = y => ({x: Math.random() * w, y, r: 1 + Math.random() * 2, v: 20 + Math.random() * 35, p: Math.random() * 6.3});
    function size() {
      w = cv.width = window.innerWidth;       // без учёта плотности экрана: так дешевле для телефона
      h = cv.height = window.innerHeight;
      flakes = Array.from({length: Math.min(45, Math.round(w / 9))}, () => make(Math.random() * h));
    }
    function frame(t) {
      raf = requestAnimationFrame(frame);
      if (t - last < 33) return;              // не чаще 30 кадров в секунду
      const dt = Math.min(0.1, (t - last) / 1000);
      last = t;
      ctx.clearRect(0, 0, w, h);
      ctx.fillStyle = "rgba(255,255,255,.7)";
      ctx.beginPath();
      for (const f of flakes) {
        f.y += f.v * dt;
        f.x += Math.sin(f.p + t / 1500) * 12 * dt;
        if (f.y > h + 4) Object.assign(f, make(-4));
        ctx.moveTo(f.x + f.r, f.y);
        ctx.arc(f.x, f.y, f.r, 0, 6.2832);
      }
      ctx.fill();
    }
    function toggle() {
      cancelAnimationFrame(raf);              // в свёрнутой вкладке браузер сам останавливает кадры
      const off = !!(calm && calm.matches);
      cv.style.display = off ? "none" : "block";
      if (!off) { size(); raf = requestAnimationFrame(frame); }
    }
    let lastW = window.innerWidth;
    window.addEventListener("resize", () => {
      if (cv.style.display === "none") return;
      // клавиатура меняет только высоту: снежинки не пересоздаём
      if (window.innerWidth !== lastW) { lastW = window.innerWidth; size(); }
      else h = cv.height = window.innerHeight;
    });
    if (calm && calm.addEventListener) calm.addEventListener("change", toggle);
    toggle();
  })();

  // ---------- подарок ----------
  let gift = null, loading = false;

  function place() {
    if (!gift || !gift.available || tab !== "wallet" || document.querySelector("#gift")) return;
    const nav = document.querySelector("nav");
    const body = nav && nav.nextElementSibling;
    if (!body) return;
    const box = document.createElement("div");
    box.id = "gift";
    box.style.cssText = "background:var(--deep);border:2px solid var(--gold);border-radius:14px;padding:14px;margin-bottom:10px;text-align:center";
    box.innerHTML = `<div class="t">🎁 новогодний подарок: ${fmt(gift.amount)} виткоинов</div>
      <div class="s" style="margin:4px 0 8px">один раз, до 5 января включительно (по Москве)</div>
      <button class="send" ${state.is_banned ? "disabled" : ""}>забрать</button>`;
    body.prepend(box);
    const btn = box.querySelector("button");
    btn.onclick = async () => {
      btn.disabled = true;
      try {
        const r = await api("/api/gift/claim", {});
        gift = {available: false};
        box.remove();
        tg.HapticFeedback && tg.HapticFeedback.notificationOccurred("success");
        await load();
        tg.showAlert(`с новым годом! +${fmt(r.amount)} виткоинов в кашолке.`);
      } catch (e) {
        tg.showAlert(e.message);
        gift = null;          // переспросим у сервера, доступен ли ещё подарок
        box.remove();
        ask();
      }
    };
  }

  // старый API (без подарка) ответит ошибкой: тогда просто ничего не показываем
  async function ask() {
    if (gift || loading) return place();
    loading = true;
    try { gift = await api("/api/gift"); } catch (e) {}
    loading = false;
    if (state) place();
  }

  const baseRender = render;
  render = function () {
    baseRender();
    if (tab === "wallet") ask();
  };
  if (state) render();
})();
