/* جُمل — phrasebook app */
(function () {
  "use strict";

  var LANGS = window.LANGS, CATS = window.CATS, PHRASES = window.PHRASES;
  var LS_LANG = "gomal.lang", LS_CAT = "gomal.cat";

  var state = {
    lang: localStorage.getItem(LS_LANG) || "en",
    cat: localStorage.getItem(LS_CAT) || "all",
    suggest: null,
    listening: false
  };
  if (!LANGS.some(function (l) { return l.code === state.lang; })) state.lang = "en";

  var $ = function (id) { return document.getElementById(id); };
  var langsEl = $("langs"), catsEl = $("cats"), listEl = $("list");
  var card = $("card"), cardAr = $("cardAr"), cardForeign = $("cardForeign");
  var micBtn = $("mic"), micHint = $("michint"), toastEl = $("toast"), installBtn = $("install");

  var player = new Audio();
  var current = null;

  /* ---------- helpers ---------- */
  function lang() {
    for (var i = 0; i < LANGS.length; i++) if (LANGS[i].code === state.lang) return LANGS[i];
    return LANGS[0];
  }
  function byId(id) {
    for (var i = 0; i < PHRASES.length; i++) if (PHRASES[i].id === id) return PHRASES[i];
    return null;
  }
  var toastTimer = null;
  function toast(msg, ms) {
    toastEl.textContent = msg;
    toastEl.hidden = false;
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { toastEl.hidden = true; }, ms || 3200);
  }

  /* ---------- speech out ---------- */
  function speak(p) {
    if (!p) return;
    var src = "audio/" + state.lang + "/" + p.id + ".mp3";
    try { player.pause(); } catch (e) {}
    player = new Audio(src);
    var pr = player.play();
    if (pr && pr.catch) pr.catch(function () { fallbackTTS(p); });
  }
  function fallbackTTS(p) {
    if (!window.speechSynthesis) { toast("الصوت مش متاح على الجهاز ده"); return; }
    var text = p[state.lang];
    var u = new SpeechSynthesisUtterance(text);
    u.lang = lang().tts;
    u.rate = 0.92;
    var voices = window.speechSynthesis.getVoices() || [];
    for (var i = 0; i < voices.length; i++) {
      if (voices[i].lang && voices[i].lang.toLowerCase().indexOf(state.lang) === 0) { u.voice = voices[i]; break; }
    }
    window.speechSynthesis.cancel();
    window.speechSynthesis.speak(u);
  }

  /* ---------- rendering ---------- */
  function renderLangs() {
    langsEl.innerHTML = "";
    LANGS.forEach(function (l) {
      var b = document.createElement("button");
      b.className = "lang" + (l.code === state.lang ? " on" : "");
      b.type = "button";
      b.innerHTML = '<span class="nat" dir="ltr">' + l.native + '</span><span class="lbl">' + l.label + "</span>";
      b.setAttribute("aria-label", l.label);
      b.onclick = function () {
        state.lang = l.code;
        state.suggest = null;
        localStorage.setItem(LS_LANG, l.code);
        renderLangs(); renderList();
      };
      langsEl.appendChild(b);
    });
  }

  function renderCats() {
    catsEl.innerHTML = "";
    var all = [{ id: "all", label: "الكل", icon: "★" }].concat(CATS);
    all.forEach(function (c) {
      var b = document.createElement("button");
      b.type = "button";
      b.className = "cat" + (c.id === state.cat ? " on" : "");
      b.innerHTML = "<span>" + c.icon + "</span><span>" + c.label + "</span>";
      b.onclick = function () {
        state.cat = c.id;
        state.suggest = null;
        localStorage.setItem(LS_CAT, c.id);
        renderCats(); renderList();
      };
      catsEl.appendChild(b);
    });
  }

  function renderList() {
    listEl.innerHTML = "";
    var items;
    if (state.suggest) {
      items = state.suggest.map(byId).filter(Boolean);
      var head = document.createElement("div");
      head.className = "suggest-head";
      head.innerHTML = '<span>مش متأكد من الجملة. يمكن تقصد دي:</span>';
      var back = document.createElement("button");
      back.type = "button";
      back.className = "backall";
      back.textContent = "كل الجمل";
      back.onclick = function () { state.suggest = null; renderList(); };
      head.appendChild(back);
      listEl.appendChild(head);
    } else {
      items = PHRASES.filter(function (p) { return state.cat === "all" || p.cat === state.cat; });
    }
    items.forEach(function (p) {
      var row = document.createElement("button");
      row.type = "button";
      row.className = "row";
      row.setAttribute("data-id", p.id);
      row.innerHTML =
        '<span class="row-ar">' + p.ar + "</span>" +
        '<span class="row-fr" dir="ltr">' + p[state.lang] + "</span>" +
        '<span class="row-play">🔊</span>';
      row.onclick = function () { openCard(p); };
      listEl.appendChild(row);
    });
  }

  function openCard(p) {
    current = p;
    cardAr.textContent = p.ar;
    cardForeign.textContent = p[state.lang];
    card.hidden = false;
    document.body.classList.add("cardopen");
    speak(p);
  }
  function closeCard() {
    card.hidden = true;
    document.body.classList.remove("cardopen");
    try { player.pause(); } catch (e) {}
  }

  $("close").onclick = closeCard;
  $("speakAgain").onclick = function () { if (current) speak(current); };
  card.addEventListener("click", function (e) { if (e.target === card) closeCard(); });

  /* ---------- speech in (Arabic) ---------- */
  var STOP = {};
  ("فين وين عايز عاوز اريد أريد محتاج محتاجه انا أنا من فضلك لو سمحت ممكن عندي عندكم فى في الى إلى على بتاعي ده دي مش مع هو هي ايه إيه اروح").split(" ").forEach(function (w) { STOP[w] = 1; });

  function normAr(s) {
    return (s || "")
      .replace(/[\u064B-\u065F\u0670\u0640]/g, "")
      .replace(/[أإآٱ]/g, "ا").replace(/ى/g, "ي").replace(/ؤ/g, "و").replace(/ئ/g, "ي").replace(/ة/g, "ه")
      .replace(/[^\u0621-\u064A0-9\s]/g, " ")
      .replace(/\s+/g, " ").trim();
  }
  function tokens(s) {
    return normAr(s).split(" ").map(function (w) {
      return w.indexOf("ال") === 0 && w.length > 3 ? w.slice(2) : w;
    }).filter(function (w) { return w.length > 1; });
  }
  function uniq(a) {
    var o = {}, r = [];
    a.forEach(function (x) { if (!o[x]) { o[x] = 1; r.push(x); } });
    return r;
  }
  function dice(a, b) {
    if (!a || !b) return 0;
    if (a === b) return 1;
    if (a.length < 2 || b.length < 2) return 0;
    var m = {};
    for (var i = 0; i < a.length - 1; i++) {
      var g = a.substr(i, 2);
      m[g] = (m[g] || 0) + 1;
    }
    var hits = 0;
    for (var j = 0; j < b.length - 1; j++) {
      var h = b.substr(j, 2);
      if (m[h]) { m[h]--; hits++; }
    }
    return (2 * hits) / (a.length - 1 + b.length - 1);
  }

  var IDF = {};
  (function buildIndex() {
    var df = {}, N = PHRASES.length;
    PHRASES.forEach(function (p) {
      p.k = (window.KEYS && window.KEYS[p.id]) || [];
      p._t = uniq(tokens(p.ar).concat(tokens(p.k.join(" "))));
      p._t.forEach(function (t) { df[t] = (df[t] || 0) + 1; });
    });
    PHRASES.forEach(function (p) {
      p._t.forEach(function (t) { IDF[t] = Math.log((N + 1) / (df[t] + 1)) + 0.1; });
    });
  })();

  function wOf(t) { return (IDF[t] || 2.5) * (STOP[t] ? 0.2 : 1); }

  function score(q, p) {
    var qt = uniq(tokens(q));
    if (!qt.length) return 0;
    var num = 0, den = 0;
    qt.forEach(function (t) {
      var w = wOf(t);
      den += w;
      if (p._t.indexOf(t) >= 0) { num += w; return; }
      for (var i = 0; i < p._t.length; i++) {
        var pt = p._t[i];
        if (t.length > 2 && pt.length > 2 && (pt.indexOf(t.slice(0, 3)) === 0 || t.indexOf(pt.slice(0, 3)) === 0)) {
          num += w * 0.45;
          return;
        }
      }
    });
    if (!den) return 0;
    var s = num / den;
    var d = dice(normAr(q), normAr(p.ar));
    return s * 0.9 + d * 0.1;
  }

  function findMatch(q) {
    var ranked = PHRASES.map(function (p) { return { p: p, s: score(q, p) }; });
    ranked.sort(function (a, b) { return b.s - a.s; });
    var best = ranked[0];
    var second = ranked[1] ? ranked[1].s : 0;
    return { best: best.p, score: best.s, second: second, top: ranked.slice(0, 3) };
  }

  var SR = window.SpeechRecognition || window.webkitSpeechRecognition;
  var rec = null;
  if (SR) {
    rec = new SR();
    rec.lang = "ar-EG";
    rec.interimResults = true;
    rec.maxAlternatives = 3;
    rec.continuous = false;

    rec.onstart = function () {
      state.listening = true;
      micBtn.classList.add("on");
      micHint.textContent = "بتسمع… اتكلم عادي";
    };
    rec.onerror = function (e) {
      state.listening = false;
      micBtn.classList.remove("on");
      micHint.textContent = "دوس واتكلم… أو اختار جملة من تحت";
      if (e.error === "not-allowed" || e.error === "service-not-allowed") {
        toast("المايك مرفوض. اسمح للموقع بالميكروفون من إعدادات المتصفح");
      } else if (e.error === "network") {
        toast("المايك محتاج نت. من غير نت اختار الجملة من القائمة");
      } else if (e.error !== "aborted" && e.error !== "no-speech") {
        toast("حصلت مشكلة في المايك، جرب تاني");
      }
    };
    rec.onend = function () {
      state.listening = false;
      micBtn.classList.remove("on");
      micHint.textContent = "دوس واتكلم… أو اختار جملة من تحت";
    };
    rec.onresult = function (ev) {
      var texts = [];
      for (var i = ev.resultIndex; i < ev.results.length; i++) {
        var res = ev.results[i];
        for (var j = 0; j < res.length; j++) {
          if (res[j] && res[j].transcript) texts.push(res[j].transcript);
        }
      }
      var said = texts.join(" ").trim();
      if (!said) return;
      var isFinal = ev.results[ev.results.length - 1].isFinal;
      micHint.textContent = "سمعت: " + said;
      if (!isFinal) return;
      handleSaid(said);
    };
  } else {
    micBtn.disabled = true;
    micHint.textContent = "المايك مش متاح في المتصفح ده. اختار الجملة من القائمة";
  }

  function handleSaid(said) {
    var m = findMatch(said);
    if (m.best && m.score >= 0.55 && m.score - m.second >= 0.06) {
      state.suggest = null;
      if (state.cat !== "all" && m.best.cat !== state.cat) { state.cat = "all"; localStorage.setItem(LS_CAT, "all"); renderCats(); }
      renderList();
      openCard(m.best);
      return;
    }
    state.suggest = m.top.map(function (t) { return t.p.id; });
    renderList();
    toast("مش لاقي الجملة دي بالظبط — دي أقرب جمل", 4200);
  }

  micBtn.onclick = function () {
    if (!SR) return;
    if (state.listening) { try { rec.stop(); } catch (e) {} return; }
    if (!navigator.onLine) {
      toast("المايك محتاج نت. من غير نت اختار الجملة من القائمة");
      return;
    }
    try { rec.start(); } catch (e) { try { rec.stop(); } catch (e2) {} }
  };

  /* ---------- offline warm-up of the audio ---------- */
  function warmAudio() {
    var urls = [];
    PHRASES.forEach(function (p) {
      LANGS.forEach(function (l) { urls.push("audio/" + l.code + "/" + p.id + ".mp3"); });
    });
    var i = 0;
    function next() {
      if (i >= urls.length) return;
      var batch = urls.slice(i, i + 6);
      i += 6;
      Promise.all(batch.map(function (u) {
        return fetch(u, { cache: "default" }).catch(function () {});
      })).then(function () {
        setTimeout(next, 250);
      });
    }
    next();
  }

  /* ---------- install + service worker ---------- */
  var deferredPrompt = null;
  window.addEventListener("beforeinstallprompt", function (e) {
    e.preventDefault();
    deferredPrompt = e;
    installBtn.hidden = false;
  });
  installBtn.onclick = function () {
    if (!deferredPrompt) { installBtn.hidden = true; return; }
    deferredPrompt.prompt();
    deferredPrompt.userChoice.then(function () {
      deferredPrompt = null;
      installBtn.hidden = true;
    });
  };
  window.addEventListener("appinstalled", function () { installBtn.hidden = true; });

  if ("serviceWorker" in navigator) {
    window.addEventListener("load", function () {
      navigator.serviceWorker.register("sw.js").then(function () {
        setTimeout(warmAudio, 2500);
      }).catch(function () {});
    });
  }

  window.addEventListener("offline", function () { toast("بقيت من غير نت — كل حاجة شغالة عادي", 2500); });

  var sheet = $("sheet");
  $("help").onclick = function () { sheet.hidden = false; };
  $("sheetClose").onclick = function () { sheet.hidden = true; };
  sheet.addEventListener("click", function (e) { if (e.target === sheet) sheet.hidden = true; });

  window.__gomal = { findMatch: findMatch, handleSaid: handleSaid };

  /* ---------- boot ---------- */
  renderLangs();
  renderCats();
  renderList();
  if (window.speechSynthesis) {
    window.speechSynthesis.onvoiceschanged = function () {};
  }
})();
