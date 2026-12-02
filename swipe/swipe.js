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
    const eds = {};
    const body = (c) => {
      const m = c.url.match(/^\/(\d{4})\/(\d{2})\/(\d{2})\//);
      if (!m) return Promise.reject(new Error("no edition"));
      const u = `/${m[1]}/${m[2]}/${m[3]}/edition.json`;
      eds[u] = eds[u] || fetch(u).then((r) => { if (!r.ok) throw new Error(r.status); return r.json(); });
      return eds[u].then((ed) => [ed.top, ...(ed.side || []), ...(ed.shorts || [])].find((a) => a && a.id === c.id) || Promise.reject(new Error("no article")));
    };
    const tk = {};
    const toku = (c) => {
      tk[c.url] = tk[c.url] || fetch(c.url).then((r) => { if (!r.ok) throw new Error(r.status); return r.text(); }).then((t) => {
        const doc = new DOMParser().parseFromString(t, "text/html"), art = doc.querySelector("article.kiji");
        if (!art) throw new Error("no article");
        art.querySelectorAll("script,.hd,.kp,button").forEach((x) => x.remove());
        art.querySelectorAll(".chizu").forEach((m) => {
          const f = m.closest("figure") || m, ch = f.querySelector(".ch"), n = doc.createElement("p");
          n.className = "nomap";
          n.innerHTML = `地図「${esc(ch ? ch.textContent : "")}」は<a href="${esc(c.url)}">特集のページ</a>で見られます。`;
          f.replaceWith(n);
        });
        const src = [...doc.querySelectorAll("details.tatami")].find((d) => /出典/.test(d.querySelector("summary")?.textContent || ""));
        art.querySelectorAll("details.tatami").forEach((d) => d.remove());
        art.querySelectorAll("img").forEach((i) => { i.loading = "lazy"; });
        return { html: art.innerHTML, src: src ? src.outerHTML : "" };
      });
      return tk[c.url];
    };
    return { load, list, byId, isSaved, toggle, body, toku };
  })();

  
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => Array.from(r.querySelectorAll(s));
  const sw = $("#sw"), feed = $("#feed"), toast = $("#toast"), sheet = $("#gsheet");
  const calm = matchMedia("(prefers-reduced-motion: reduce)");
  const WEEK = "日月火水木金土";
  const esc = (t) => String(t || "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  
  const SEG = typeof Intl !== "undefined" && Intl.Segmenter ? new Intl.Segmenter("ja", { granularity: "word" }) : null;
  const midashi = (t) => {
    if (!SEG) return esc(t);
    const o = [];
    for (const { segment: w } of SEG.segment(String(t || ""))) {
      const p = o[o.length - 1];
      if (p && /[ぁ-ゟ、。，」』）!?！？]$/.test(p) && !/^[ぁ-ゟー、。，．・」』）!?！？…]/.test(w)) o.push(w); else if (p) o[o.length - 1] += w; else o.push(w);
    }
    return o.map(esc).join("<wbr>");
  };
  const hiduke = (iso) => {
    if (!iso) return "";
    const d = new Date(iso + "T00:00:00+09:00");
    return `${d.getMonth() + 1}月${d.getDate()}日（${WEEK[d.getDay()]}）`;
  };
  const st = { tab: "osusume", g: "", list: [], shown: 0, cur: 0, typeN: 0 };

  const acts = (c) => {
    const on = Feed.isSaved(c.id);
    return `<div class="acts"><a class="more" href="${esc(c.url)}">${c.k === "toku" ? "特集を読む" : "本文を読む"}</a>` +
      `<button type="button" class="act" data-save="${esc(c.id)}" aria-pressed="${on}">${on ? "保存済み" : "保存"}</button>` +
      `<button type="button" class="act" data-share="${esc(c.id)}">共有</button></div>`;
  };
  const meta = (c) => `<p class="meta"><span class="g">${esc(c.g)}</span><span>${c.k === "toku" ? "更新 " : ""}${hiduke(c.date)}</span></p>`;
  const head = (c, tag) => `<${tag} class="h"><a href="${esc(c.url)}">${midashi(c.h)}</a></${tag}>`;

  const card = (c) => {
    const el = document.createElement("article");
    el.className = "card";
    el.dataset.id = c.id;
    el.setAttribute("aria-label", c.h);
    const im = c.img;
    if (c.t === "discover") {
      el.classList.add("discover");
      const pic = !im ? "" : im.crop ? `<img class="bg" data-src="${esc(im.src)}" data-lo="${esc(im.lo || "")}" alt="${esc(im.alt)}">`
        : `<figure class="fig"><img data-src="${esc(im.src)}" data-lo="${esc(im.lo || "")}" alt="${esc(im.alt)}"></figure>`;
      if (im && !im.crop) el.classList.add("frame");
      el.innerHTML = pic + `<div class="in"><p class="kicker">特集</p>${head(c, "h2")}<p class="d">${esc(c.d)}</p>` +
        `<p class="meta"><span>${hiduke(c.date)} 更新</span></p>${acts(c)}</div>`;
    } else if (c.t === "photo" && im) {
      el.classList.add("photo");
      if (!im.crop) el.classList.add("frame");
      const pic = im.crop ? `<img class="bg" data-src="${esc(im.src)}" data-lo="${esc(im.lo || "")}" alt="${esc(im.alt)}">`
        : `<figure class="fig"><img data-src="${esc(im.src)}" data-lo="${esc(im.lo || "")}" alt="${esc(im.alt)}"></figure>`;
      el.innerHTML = pic + `<div class="in">${meta(c)}${head(c, "h2")}<p class="d">${esc(c.d)}</p>${acts(c)}</div>`;
    } else {
      el.classList.add("type", "c" + (st.typeN++ % 4));
      el.innerHTML = `<div class="in">${meta(c)}${c.num ? `<p class="num" aria-hidden="true">${esc(c.num)}</p>` : '<span class="rule"></span>'}` +
        `${head(c, "h2")}<p class="d">${esc(c.d)}</p>${acts(c)}</div>`;
    }
    return el;
  };

  
  const KIRI = ["k3", "k2", "k0", "kf"];
  const fit = (el) => {
    const n = el.querySelector(".num");
    if (n) {
      n.style.fontSize = "";
      let fs = parseFloat(getComputedStyle(n).fontSize);
      while (n.scrollWidth > n.clientWidth + 1 && fs > 24) { fs -= 2; n.style.fontSize = fs + "px"; }
    }
    const inn = el.querySelector(".in");
    if (!inn || el.classList.contains("end")) return;
    el.classList.remove(...KIRI);
    const ok = () => {
      const r = el.getBoundingClientRect(), b = inn.getBoundingClientRect(), cs = getComputedStyle(el);
      return b.top >= r.top + parseFloat(cs.paddingTop) - 1 && b.bottom <= r.bottom - parseFloat(cs.paddingBottom) + 1;
    };
    for (const k of KIRI) { if (ok()) return; el.classList.add(k); }
  };
  const fitAll = () => feed.querySelectorAll(".card").forEach(fit);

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
    $$("img[data-src]", e.target).forEach((i) => {
      const full = i.dataset.src, lo = i.dataset.lo;
      i.removeAttribute("data-src");
      if (!lo) { i.src = full; return; }
      i.src = lo;
      const f = new Image();
      f.onload = () => { i.src = full; };
      f.src = full;
    });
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
  
  const ga = (n, p) => { try { if (window.gtag) gtag("event", n, p); } catch (x) {} };
  const seen = new Set();
  let seenT = 0;
  const looked = (i) => {
    clearTimeout(seenT);
    seenT = setTimeout(() => {
      const c = st.list[i];
      if (!c || st.cur !== i || seen.has(c.id)) return;
      seen.add(c.id);
      ga("swipe_card", { card_id: c.id, card_kind: c.k, genre: c.g, position: i + 1, tab: st.tab });
    }, 600);
  };
  const nowIO = new IntersectionObserver((es) => es.forEach((e) => {
    if (!e.isIntersecting) return;
    $$(".card.on", feed).forEach((x) => x !== e.target && x.classList.remove("on"));
    e.target.classList.add("on");
    sw.classList.toggle("light", e.target.matches(".type.c1,.type.c2,.photo.frame"));
    const i = $$(".card", feed).indexOf(e.target);
    if (i >= 0 && i < st.list.length) { st.cur = i; saveUrl(); looked(i); }
    if (i >= st.shown - 4) more(12);
  }), { root: feed, threshold: 0.6 });

  const more = (n) => {
    if (st.shown >= st.list.length) return;
    const end = Math.min(st.list.length, st.shown + n), f = document.createDocumentFragment();
    for (let i = st.shown; i < end; i++) { const el = card(st.list[i]); f.appendChild(el); imgIO.observe(el); nowIO.observe(el); }
    st.shown = end;
    const old = $(".card.end", feed);
    if (old) old.remove();
    const added = [...f.children];
    feed.appendChild(f);
    added.forEach(fit);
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

  
  const rd = $("#rd"), rdIn = $("#rd-in"), rdBar = $("#rd-bar");
  const R = { open: false, c: null };
  const para = (t) => `<p>${esc(t)}</p>`;
  const fillToku = (c, t) => {
    const im = c.img;
    rdIn.innerHTML = `<p class="meta"><span class="g">特集</span><span>${hiduke(c.date)} 更新</span></p>` +
      `<h2 class="rh tk-h" id="rd-h" tabindex="-1">${midashi(c.h)}</h2>` +
      (im ? `<figure class="rf"><img src="${esc(im.src)}" alt="${esc(im.alt)}"></figure>` : "") +
      `<div class="rb tk">${t ? t.html : '<p class="wait">本文を読み込んでいます…</p>'}</div>` + (t && t.src ? `<div class="src tk-src">${t.src}</div>` : "") +
      `<div class="rend"><a class="more" href="${esc(c.url)}">特集のページで開く</a><button type="button" class="act" data-next>次へ</button></div>`;
  };
  const fill = (c, a) => {
    if (c.k === "toku") return fillToku(c, a);
    const im = c.img || (a && a.photo && a.photo.src ? { src: a.photo.src, alt: a.photo.caption || c.h } : null);
    const src = (a && a.sources) || [];
    rdIn.innerHTML = `<p class="meta"><span class="g">${esc(c.g)}</span><span>${hiduke(c.date)}</span></p>` +
      `<h2 class="rh" id="rd-h" tabindex="-1">${midashi(a ? a.headline : c.h)}</h2>` +
      (im ? `<figure class="rf"><img src="${esc(im.src)}" alt="${esc(im.alt)}"></figure>` : "") +
      `<div class="rb">${a ? (Array.isArray(a.body) ? a.body : [String(a.body || "")]).map(para).join("") : '<p class="wait">本文を読み込んでいます…</p>'}</div>` +
      (src.length ? `<details class="src"><summary>出典</summary><ul>${src.map((x) => `<li><a href="${esc(x.url)}" target="_blank" rel="noopener">${esc(x.label || x.url)}</a></li>`).join("")}</ul></details>` : "") +
      `<div class="rend"><a class="more" href="${esc(c.url)}">記事のページで開く</a><button type="button" class="act" data-next>次の記事へ</button></div>`;
  };
  const prog = () => { const h = rd.scrollHeight - rd.clientHeight; rdBar.style.transform = `scaleX(${h > 0 ? Math.min(1, rd.scrollTop / h) : 1})`; };
  rd.addEventListener("scroll", prog, { passive: true });
  const openRd = (c, push = true) => {
    if (!c) return;
    R.open = true; R.c = c;
    ga("swipe_read", { card_id: c.id, card_kind: c.k, genre: c.g });
    fill(c, null); rd.scrollTop = 0; prog();
    rd.hidden = false; rd.style.transform = ""; void rd.offsetWidth;
    sw.classList.add("reading"); rd.setAttribute("aria-hidden", "false");
    if (push) history.pushState({ rd: c.id }, "", location.href.split("#")[0] + "#read");
    (c.k === "toku" ? Feed.toku(c) : Feed.body(c)).then((a) => { if (R.c === c) { fill(c, a); prog(); } })
      .catch(() => { if (R.c === c) $(".rb", rdIn).innerHTML = `<p class="wait">本文を読み込めませんでした。<a href="${esc(c.url)}">${c.k === "toku" ? "特集" : "記事"}のページ</a>でお読みください。</p>`; });
    setTimeout(() => { const h = $("#rd-h"); if (h) h.focus({ preventScroll: true }); }, 60);
  };
  const closeRd = (pop = false) => {
    if (!R.open) return;
    R.open = false;
    sw.classList.remove("reading"); rd.style.transform = ""; rd.setAttribute("aria-hidden", "true");
    setTimeout(() => { if (!R.open) rd.hidden = true; }, calm.matches ? 0 : 320);
    if (!pop && history.state && history.state.rd) history.back();
    const b = $(".card.on a.more"); if (b) b.focus({ preventScroll: true });
  };
  addEventListener("popstate", () => { if (R.open) closeRd(true); });

  
  const swipe = (el, onMove, onEnd) => {
    let x0 = 0, y0 = 0, t0 = 0, ax = "";
    el.addEventListener("touchstart", (e) => {
      if (e.touches.length !== 1) return;
      const sc = e.target.closest && e.target.closest(".tw,.narabi");   
      if (sc && sc.scrollWidth > sc.clientWidth) { ax = "n"; return; }
      x0 = e.touches[0].clientX; y0 = e.touches[0].clientY; t0 = Date.now(); ax = "";
    }, { passive: true });
    el.addEventListener("touchmove", (e) => {
      const dx = e.touches[0].clientX - x0, dy = e.touches[0].clientY - y0;
      if (ax === "n") return;
      if (!ax && Math.hypot(dx, dy) > 10) ax = Math.abs(dx) > Math.abs(dy) * 1.2 ? "x" : "y";
      if (ax === "x") { e.preventDefault(); onMove(dx); }
    }, { passive: false });
    el.addEventListener("touchend", (e) => {
      if (ax !== "x") return;
      const dx = e.changedTouches[0].clientX - x0, v = dx / Math.max(1, Date.now() - t0);
      onEnd(dx, v); ax = "";
    });
  };
  const W = () => sw.clientWidth;
  swipe(feed, (dx) => {
    if (dx >= 0) return;
    const c = st.list[st.cur];
    if (!c) return;
    if (!R.c || R.c !== c || rd.hidden) { R.c = c; fill(c, null); rd.hidden = false; }
    rd.style.transition = "none"; rd.style.transform = `translateX(${Math.max(0, W() + dx)}px)`;
  }, (dx, v) => {
    $$(".card.on").forEach((x) => (x.style.transform = ""));
    rd.style.transition = "";
    const c = st.list[st.cur];
    if (c && (dx < -W() * 0.25 || v < -0.5)) openRd(c);
    else { rd.style.transform = ""; if (!R.open) setTimeout(() => { if (!R.open) rd.hidden = true; }, 320); }
  });
  swipe(rd, (dx) => { if (dx > 0) { rd.style.transition = "none"; rd.style.transform = `translateX(${dx}px)`; } },
    (dx, v) => { rd.style.transition = ""; if (dx > W() * 0.25 || v > 0.5) closeRd(); else rd.style.transform = ""; });

  const say = (t) => {
    toast.textContent = t; toast.hidden = false;
    clearTimeout(say.t); say.t = setTimeout(() => (toast.hidden = true), 2200);
  };

  const share = async (c) => {
    const url = location.origin + "/swipe/c/" + encodeURIComponent(c.id) + "/";   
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
    if (t.matches(".logo") && !(e.metaKey || e.ctrlKey || e.shiftKey)) {   
      e.preventDefault(); closeRd(); st.tab = "osusume"; st.g = ""; show(); return;
    }
    if (t.id === "rd-back") { closeRd(); return; }
    if (t.dataset.next !== undefined) { closeRd(); setTimeout(() => go(st.cur + 1), 340); return; }
    if (t.matches(".card a.more,.card .h a") && !(e.metaKey || e.ctrlKey || e.shiftKey)) {
      const c = Feed.byId(t.closest(".card").dataset.id);
      if (c) { e.preventDefault(); openRd(c); return; }
    }
    if (t.matches("a.more,.h a") && !t.closest("#rd")) sw.classList.add("leave");
  });

  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape" && !sheet.hidden) { openSheet(false); $("#b-g").focus(); return; }
    if (e.key === "Escape" && !aSheet.hidden) { openApp(false); bApp.focus(); return; }
    if (R.open) { if (e.key === "Escape" || e.key === "ArrowLeft") { e.preventDefault(); closeRd(); } return; }
    if (e.key === "ArrowRight" && !e.altKey && sheet.hidden) { e.preventDefault(); openRd(st.list[st.cur]); return; }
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
    if (R.open) return;
    e.preventDefault();
    clearTimeout(quiet);
    quiet = setTimeout(() => { lock = 0; acc = 0; }, 180);
    if (lock) return;
    acc += e.deltaMode === 1 ? e.deltaY * 30 : e.deltaY;
    if (Math.abs(acc) > 30) { go(st.cur + (acc > 0 ? 1 : -1)); lock = 1; acc = 0; }
  }, { passive: false });

  let rz = 0;
  addEventListener("resize", () => { clearTimeout(rz); rz = setTimeout(() => { fitAll(); feed.scrollTop = st.cur * feed.clientHeight; }, 120); });
  if (document.fonts) document.fonts.ready.then(fitAll);
  addEventListener("pageshow", () => sw.classList.remove("leave"));

  const q = new URLSearchParams(location.search);
  const tab = q.get("tab");
  st.tab = ["osusume", "shinchaku", "tokushu", "saved"].includes(tab) ? tab : "osusume";
  st.g = ["町政", "くらし", "産業", "教育", "文化"].includes(q.get("g")) ? q.get("g") : "";
  
  const bApp = $("#b-app"), aSheet = $("#asheet");
  const app = matchMedia("(display-mode: standalone)").matches || navigator.standalone === true;
  const ios = /iP(hone|ad|od)/.test(navigator.userAgent) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
  let ask = null;
  if (!app && ios) bApp.hidden = false;
  addEventListener("beforeinstallprompt", (e) => { e.preventDefault(); ask = e; if (!app) bApp.hidden = false; });
  addEventListener("appinstalled", () => { bApp.hidden = true; aSheet.hidden = true; say("ホーム画面に置きました"); });
  
  const ua = navigator.userAgent;
  const naka = /Line\/|Instagram|FBAN|FBAV|Twitter|GSA\//.test(ua);
  const v26 = /Version\/(2[6-9]|[3-9]\d)/.test(ua) || /OS (2[6-9]|[3-9]\d)_/.test(ua);
  $("#a-steps").innerHTML = (naka
    ? ["右下か右上の「…」などから「ブラウザで開く」「Safariで開く」を選ぶ", "Safari で開いたら、もう一度この「アプリ」を押す"]
    : v26
      ? ["画面の<b>いちばん下、右端の「…」</b>を押す（記事の「共有」ではありません）", "「共有」を押す", "下へずらして「ホーム画面に追加」を押し、「追加」"]
      : ["画面の<b>いちばん下の真ん中、四角に上向きの矢印</b>を押す（記事の「共有」ではありません）", "下へずらして「ホーム画面に追加」を押す", "右上の「追加」を押す"]
  ).map((x) => `<li>${x}</li>`).join("");
  aSheet.classList.toggle("ios", ios && !naka);
  aSheet.classList.toggle("v26", v26);
  const openApp = (on) => { aSheet.hidden = !on; bApp.setAttribute("aria-expanded", String(on)); if (on) $("#a-ok").focus(); };
  bApp.addEventListener("click", async (e) => {
    e.stopPropagation();
    if (ask) { ask.prompt(); const r = await ask.userChoice; ask = null; if (r.outcome === "accepted") bApp.hidden = true; return; }
    openApp(aSheet.hidden);
  });
  $("#a-ok").addEventListener("click", () => { openApp(false); bApp.focus(); });
  document.addEventListener("click", (e) => { if (!aSheet.hidden && !e.target.closest("#asheet,#b-app")) openApp(false); });
  if ("serviceWorker" in navigator) addEventListener("load", () => navigator.serviceWorker.register("/swipe/sw.js", { scope: "/swipe/" }).catch(() => {}));

  const hint = () => {
    try { if (localStorage.getItem("swipe.hint")) return; localStorage.setItem("swipe.hint", "1"); } catch (e) { return; }
    setTimeout(() => say("上へめくって次へ。左へ払うと本文"), 900);
  };
  if (location.hash === "#read") history.replaceState(null, "", location.href.split("#")[0]);
  if (q.get("from") === "share" && q.get("id")) ga("swipe_share_open", { card_id: q.get("id") });
  Feed.load(sw.dataset.feed).then(() => { show(q.get("id")); hint(); })
    .catch(() => { feed.innerHTML = '<article class="card end on"><div class="in"><p class="big">読み込めませんでした。</p><p>通信の具合を確かめて、もう一度開いてください。</p><a class="more" href="/swipe/">読み直す</a></div></article>'; });
})();
