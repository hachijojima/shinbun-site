(() => {
  
  const Feed = (() => {
    let D = null;
    const KEY = "swipe.saved";
    const load = (url) => fetch(url).then((r) => r.json()).then((j) => (D = j));
    const byId = (id) => D.kiji.find((c) => c.id === id) || D.toku.find((c) => c.id === id) || null;
    const saved = () => { try { return JSON.parse(localStorage.getItem(KEY) || "[]"); } catch (e) { return []; } };
    const isSaved = (id) => saved().includes(id);
    const toggle = (id) => {
      let s = saved();
      s = s.includes(id) ? s.filter((x) => x !== id) : [id, ...s];
      try { localStorage.setItem(KEY, JSON.stringify(s)); } catch (e) {}
      return s.includes(id);
    };
    
    const osusume = (kiji, withToku) => {
      const pool = kiji.slice(), toku = withToku ? D.toku.slice() : [], out = [];
      while (pool.length) {
        if (toku.length && out.length % 5 === 4) { out.push(toku.shift()); continue; }
        const last = out.slice(-2).map((c) => c.g);
        let i = pool.slice(0, 6).findIndex((c) => !last.includes(c.g));
        out.push(pool.splice(i < 0 ? 0 : i, 1)[0]);
      }
      return out.concat(toku);
    };
    const list = (tab, g) => {
      if (tab === "saved") return saved().map(byId).filter(Boolean);
      if (tab === "tokushu") return D.toku.slice();
      const kiji = g ? D.kiji.filter((c) => c.g === g) : D.kiji;
      return tab === "shinchaku" ? kiji.slice() : osusume(kiji, !g);
    };
    return { load, list, byId, isSaved, toggle };
  })();

  
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => Array.from(r.querySelectorAll(s));
  const sw = $("#sw"), feed = $("#feed"), toast = $("#toast"), sheet = $("#gsheet");
  const calm = matchMedia("(prefers-reduced-motion: reduce)");
  const WEEK = "日月火水木金土";
  const esc = (t) => String(t || "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const hiduke = (iso) => {
    if (!iso) return "";
    const d = new Date(iso + "T00:00:00+09:00");
    return `${d.getMonth() + 1}月${d.getDate()}日（${WEEK[d.getDay()]}）`;
  };
  const st = { tab: "osusume", g: "", list: [], shown: 0, cur: 0, typeN: 0 };

  const acts = (c) => {
    const on = Feed.isSaved(c.id);
    return `<div class="acts"><a class="more" href="${esc(c.url)}">${c.k === "toku" ? "特集を読む" : "全文を読む"}</a>` +
      `<button type="button" class="act" data-save="${esc(c.id)}" aria-pressed="${on}">${on ? "保存済み" : "保存"}</button>` +
      `<button type="button" class="act" data-share="${esc(c.id)}">共有</button></div>`;
  };
  const meta = (c) => `<p class="meta"><span class="g">${esc(c.g)}</span><span>${c.k === "toku" ? "更新 " : ""}${hiduke(c.date)}</span></p>`;
  const head = (c, tag) => `<${tag} class="h"><a href="${esc(c.url)}">${esc(c.h)}</a></${tag}>`;

  const card = (c) => {
    const el = document.createElement("article");
    el.className = "card";
    el.dataset.id = c.id;
    el.setAttribute("aria-label", c.h);
    const im = c.img;
    if (c.t === "discover") {
      el.classList.add("discover");
      const pic = !im ? "" : im.crop ? `<img class="bg" data-src="${esc(im.src)}" alt="${esc(im.alt)}">`
        : `<figure class="fig"><img data-src="${esc(im.src)}" alt="${esc(im.alt)}"></figure>`;
      if (im && !im.crop) el.classList.add("frame");
      el.innerHTML = pic + `<div class="in"><p class="kicker">特集</p>${head(c, "h2")}<p class="d">${esc(c.d)}</p>` +
        `<p class="meta"><span>${hiduke(c.date)} 更新</span></p>${acts(c)}</div>`;
    } else if (c.t === "photo" && im) {
      el.classList.add("photo");
      if (!im.crop) el.classList.add("frame");
      const pic = im.crop ? `<img class="bg" data-src="${esc(im.src)}" alt="${esc(im.alt)}">`
        : `<figure class="fig"><img data-src="${esc(im.src)}" alt="${esc(im.alt)}"></figure>`;
      el.innerHTML = pic + `<div class="in">${meta(c)}${head(c, "h2")}<p class="d">${esc(c.d)}</p>${acts(c)}</div>`;
    } else {
      el.classList.add("type", "c" + (st.typeN++ % 4));
      el.innerHTML = `<div class="in">${meta(c)}${c.num ? `<p class="num" aria-hidden="true">${esc(c.num)}</p>` : '<span class="rule"></span>'}` +
        `${head(c, "h2")}<p class="d">${esc(c.d)}</p>${acts(c)}</div>`;
    }
    return el;
  };

  const endCard = (empty) => {
    const el = document.createElement("article");
    el.className = "card end";
    if (empty && st.tab === "saved") {
      el.innerHTML = `<div class="in"><p class="big">保存した記事は、まだありません。</p><p>カードの「保存」を押すと、ここに集まります。この端末のブラウザの中だけに残ります。</p>` +
        `<button type="button" class="more" data-tab-go="osusume">おすすめを見る</button></div>`;
    } else if (empty) {
      el.innerHTML = `<div class="in"><p class="big">この分野の記事は、まだありません。</p><button type="button" class="more" data-g-go="">すべての分野を見る</button></div>`;
    } else {
      el.innerHTML = `<div class="in"><p class="big">ここまで、すべてめくりました。</p><p>これまでの号は、バックナンバーから読めます。</p>` +
        `<a class="more" href="/archive/">バックナンバーへ</a></div>`;
    }
    return el;
  };

  
  const imgIO = new IntersectionObserver((es) => es.forEach((e) => {
    if (!e.isIntersecting) return;
    $$("img[data-src]", e.target).forEach((i) => { i.src = i.dataset.src; i.removeAttribute("data-src"); });
    imgIO.unobserve(e.target);
  }), { root: feed, rootMargin: "300% 0px" });

  let urlT = 0;
  const saveUrl = () => {
    clearTimeout(urlT);
    urlT = setTimeout(() => {
      const c = st.list[st.cur], q = new URLSearchParams();
      if (st.tab !== "osusume") q.set("tab", st.tab);
      if (st.g && st.tab !== "saved" && st.tab !== "tokushu") q.set("g", st.g);
      if (c) q.set("id", c.id);
      history.replaceState(null, "", "/swipe/" + (q.toString() ? "?" + q : ""));
    }, 150);
  };
  const nowIO = new IntersectionObserver((es) => es.forEach((e) => {
    if (!e.isIntersecting) return;
    $$(".card.on", feed).forEach((x) => x !== e.target && x.classList.remove("on"));
    e.target.classList.add("on");
    sw.classList.toggle("light", e.target.matches(".type.c1,.type.c2,.photo.frame"));
    const i = $$(".card", feed).indexOf(e.target);
    if (i >= 0 && i < st.list.length) { st.cur = i; saveUrl(); }
    if (i >= st.shown - 4) more(12);
  }), { root: feed, threshold: 0.6 });

  const more = (n) => {
    if (st.shown >= st.list.length) return;
    const end = Math.min(st.list.length, st.shown + n), f = document.createDocumentFragment();
    for (let i = st.shown; i < end; i++) { const el = card(st.list[i]); f.appendChild(el); imgIO.observe(el); nowIO.observe(el); }
    st.shown = end;
    const old = $(".card.end", feed);
    if (old) old.remove();
    feed.appendChild(f);
    if (st.shown >= st.list.length) { const el = endCard(false); feed.appendChild(el); nowIO.observe(el); }
  };

  const ui = () => {
    $$(".tabs button").forEach((b) => b.setAttribute("aria-pressed", String(b.dataset.tab === st.tab)));
    $("#b-saved").setAttribute("aria-pressed", String(st.tab === "saved"));
    sw.classList.toggle("saved-mode", st.tab === "saved");
    const gOk = st.tab === "osusume" || st.tab === "shinchaku";
    $("#b-g").hidden = !gOk;
    $("#g-name").textContent = st.g || "分野";
    $("#b-g").classList.toggle("on", !!st.g);
    $$(".chips button").forEach((b) => b.setAttribute("aria-pressed", String(b.dataset.g === st.g)));
  };

  const show = (focusId) => {
    st.list = Feed.list(st.tab, st.g);
    if (focusId && !st.list.some((c) => c.id === focusId)) {
      const c = Feed.byId(focusId);
      if (c) st.list.unshift(c);
    }
    st.shown = 0; st.cur = 0; st.typeN = 0;
    feed.textContent = "";
    ui();
    if (!st.list.length) { const el = endCard(true); feed.appendChild(el); nowIO.observe(el); saveUrl(); return; }
    const at = Math.max(0, st.list.findIndex((c) => c.id === focusId));
    more(Math.max(12, at + 6));
    st.cur = at;
    feed.scrollTop = at * feed.clientHeight;
    saveUrl();
  };

  const go = (i) => {
    const cs = $$(".card", feed);
    i = Math.max(0, Math.min(cs.length - 1, i));
    if (cs[i]) cs[i].scrollIntoView({ behavior: calm.matches ? "auto" : "smooth", block: "start" });
  };

  const say = (t) => {
    toast.textContent = t; toast.hidden = false;
    clearTimeout(say.t); say.t = setTimeout(() => (toast.hidden = true), 2200);
  };

  const share = async (c) => {
    const url = location.origin + "/swipe/?id=" + encodeURIComponent(c.id);
    if (navigator.share) {
      try { await navigator.share({ title: c.h + "｜八丈島新聞", url }); return; } catch (e) { if (e && e.name === "AbortError") return; }
    }
    try { await navigator.clipboard.writeText(url); say("リンクをコピーしました"); }
    catch (e) { say(url); }
  };

  const openSheet = (on) => {
    sheet.hidden = !on;
    $("#b-g").setAttribute("aria-expanded", String(on));
    if (on) { const b = $('.chips button[aria-pressed="true"]', sheet); if (b) b.focus(); }
  };

  document.addEventListener("click", (e) => {
    const t = e.target.closest("button,a");
    if (!sheet.hidden && !e.target.closest("#gsheet,#b-g")) openSheet(false);
    if (!t) return;
    if (t.dataset.tab) { st.tab = t.dataset.tab; show(); feed.focus({ preventScroll: true }); return; }
    if (t.id === "b-saved") { st.tab = st.tab === "saved" ? "osusume" : "saved"; show(); return; }
    if (t.id === "b-g") { openSheet(sheet.hidden); return; }
    if (t.dataset.g !== undefined) { st.g = t.dataset.g; openSheet(false); show(); $("#b-g").focus(); return; }
    if (t.dataset.tabGo) { st.tab = t.dataset.tabGo; show(); return; }
    if (t.dataset.gGo !== undefined) { st.g = ""; show(); return; }
    if (t.dataset.save) {
      const on = Feed.toggle(t.dataset.save);
      t.setAttribute("aria-pressed", String(on)); t.textContent = on ? "保存済み" : "保存";
      say(on ? "保存しました。右上の「保存」から読めます" : "保存を外しました");
      return;
    }
    if (t.dataset.share) { const c = Feed.byId(t.dataset.share); if (c) share(c); return; }
    if (t.matches("a.more,.h a")) sw.classList.add("leave");
  });

  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape" && !sheet.hidden) { openSheet(false); $("#b-g").focus(); return; }
    if (e.altKey || e.ctrlKey || e.metaKey || !sheet.hidden) return;
    const tag = (e.target.tagName || "").toLowerCase();
    const k = e.key;
    if (["ArrowDown", "PageDown", "j"].includes(k) || (k === " " && tag !== "button" && tag !== "a" && !e.shiftKey)) { e.preventDefault(); go(st.cur + 1); }
    else if (["ArrowUp", "PageUp", "k"].includes(k) || (k === " " && e.shiftKey && tag !== "button")) { e.preventDefault(); go(st.cur - 1); }
    else if (k === "Home" && tag !== "input") { e.preventDefault(); go(0); }
    else if (k === "End" && tag !== "input") { e.preventDefault(); more(st.list.length); go(st.list.length); }
  });

  
  let acc = 0, lock = 0, quiet = 0;
  feed.addEventListener("wheel", (e) => {
    if (Math.abs(e.deltaY) < Math.abs(e.deltaX)) return;
    e.preventDefault();
    clearTimeout(quiet);
    quiet = setTimeout(() => { lock = 0; acc = 0; }, 180);
    if (lock) return;
    acc += e.deltaMode === 1 ? e.deltaY * 30 : e.deltaY;
    if (Math.abs(acc) > 30) { go(st.cur + (acc > 0 ? 1 : -1)); lock = 1; acc = 0; }
  }, { passive: false });

  let rz = 0;
  addEventListener("resize", () => { clearTimeout(rz); rz = setTimeout(() => { feed.scrollTop = st.cur * feed.clientHeight; }, 120); });
  addEventListener("pageshow", () => sw.classList.remove("leave"));

  const q = new URLSearchParams(location.search);
  const tab = q.get("tab");
  st.tab = ["osusume", "shinchaku", "tokushu", "saved"].includes(tab) ? tab : "osusume";
  st.g = ["町政", "くらし", "産業", "教育", "文化"].includes(q.get("g")) ? q.get("g") : "";
  Feed.load(sw.dataset.feed).then(() => show(q.get("id")))
    .catch(() => { feed.innerHTML = '<article class="card end on"><div class="in"><p class="big">読み込めませんでした。</p><p>通信の具合を確かめて、もう一度開いてください。</p><a class="more" href="/swipe/">読み直す</a></div></article>'; });
})();
