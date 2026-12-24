/* The installed app: card labels on phones, opening PDFs, the "no internet" bar, staying up to date, and the install card in Settings. */
(function () {
  "use strict";
  var standalone = (window.matchMedia && matchMedia("(display-mode: standalone)").matches) || navigator.standalone === true;
  var ios = /iPad|iPhone|iPod/.test(navigator.userAgent) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
  var main = document.querySelector("main"), started = Date.now();
  function el(id) { return document.getElementById(id); }

  if ("serviceWorker" in navigator && /^https?:$/.test(location.protocol)) navigator.serviceWorker.register("/sw.js").catch(function () { /* the site works without it */ });

  /* ---------- phones: name each table cell after its column ---------- */
  function label() {
    Array.prototype.forEach.call(main.querySelectorAll("table"), function (t) {
      var h = t.tHead && t.tHead.rows[0]; if (!h) return;
      var names = Array.prototype.map.call(h.cells, function (c) { return c.firstChild ? String(c.firstChild.textContent).trim() : ""; });
      Array.prototype.forEach.call(t.tBodies, function (b) {
        Array.prototype.forEach.call(b.rows, function (r) {
          var lead = false, whole = r.cells.length !== names.length;
          Array.prototype.forEach.call(r.cells, function (c, i) {
            if (c.colSpan > 1 || whole) { c.classList.add("wideCell"); return; }
            var n = names[i];
            if (n === "#" || c.classList.contains("n")) return;
            if (!lead) { lead = true; c.classList.add("lead"); return; }
            var s = c.textContent.trim();
            if ((s === "" || s === "—") && !c.querySelector("select,input,button,a")) c.classList.add("blank");
            else if (n) c.setAttribute("data-l", n);
            else c.classList.add("wideCell");
          });
        });
      });
    });
  }
  var queued = false;
  new MutationObserver(function () { if (queued) return; queued = true; Promise.resolve().then(function () { queued = false; label(); }); }).observe(main, { childList: true, subtree: true });
  label();
  el("filtBtn").onclick = function () { var on = el("p-tasks").classList.toggle("showfilt"); this.setAttribute("aria-expanded", String(on)); };

  /* ---------- PDFs inside the installed app: new tabs do not work well there, so offer Open / Share and Save ---------- */
  window.trackerApp = {
    standalone: standalone,
    offer: function (blob, name) {
      var old = el("offer"); if (old) old.remove();
      name = (name || "document.pdf").replace(/[\\/:*?"<>|]/g, "-"); if (!/\.pdf$/i.test(name)) name += ".pdf";
      var file = null; try { file = new File([blob], name, { type: "application/pdf" }); } catch (e) { /* old phone */ }
      var share = !!(file && navigator.canShare && navigator.canShare({ files: [file] }));
      var box = document.createElement("div"), t = document.createElement("b"), row = document.createElement("div"); box.id = "offer"; t.textContent = "📄 " + name;
      function add(text, primary, fn) { var b = document.createElement("button"); b.type = "button"; b.className = "btn" + (primary ? " primary" : ""); b.textContent = text; b.onclick = fn; row.appendChild(b); }
      if (share) add(ios ? "Open / Share" : "Share", ios, function () { navigator.share({ files: [file] }).then(function () { box.remove(); }, function () { /* closed by the user */ }); });
      if (!share || !ios) add("Save PDF", true, function () {
        var url = URL.createObjectURL(blob), a = document.createElement("a"); a.href = url; a.download = name; document.body.appendChild(a); a.click(); a.remove(); setTimeout(function () { URL.revokeObjectURL(url); }, 600000); box.remove();
      });
      add("Close", false, function () { box.remove(); });
      box.appendChild(t); box.appendChild(row);
      (document.querySelector("dialog[open]") || document.body).appendChild(box);   // an open form covers everything outside it
    }
  };

  /* ---------- no internet ---------- */
  function net() { document.body.classList.toggle("offline", navigator.onLine === false); }
  window.addEventListener("online", net); window.addEventListener("offline", net); net();

  /* ---------- an app left open for hours loads the newest version when opened again, unless something is being filled in ---------- */
  document.addEventListener("visibilitychange", function () {
    if (!standalone || document.visibilityState !== "visible" || navigator.onLine === false || Date.now() - started < 4 * 3600000) return;
    if (document.querySelector("dialog[open],#offer") || !el("newRow").hidden || (window.trackerBusy && window.trackerBusy())) return;
    var a = document.activeElement; if (a && /^(INPUT|TEXTAREA|SELECT)$/.test(a.tagName)) return;
    location.reload();
  });

  /* ---------- Settings: how to install ---------- */
  var android = /Android/i.test(navigator.userAgent), dlg = el("appDlg"), now = el("appNow"), get = el("getApp");
  var ask = null, card = el("appCard"), how = el("appHow"), btn = el("appBtn");
  function show() {
    if (standalone) { card.hidden = get.hidden = true; return; }
    btn.hidden = now.hidden = !ask;
    how.textContent = ask ? "Install the tracker on this device. It opens like any other app and is always up to date."
      : ios ? "On iPhone or iPad: open this site in Safari, tap the Share button, then “Add to Home Screen”."
      : "On Android: open this site in Chrome, tap the ⋮ menu, then “Install app” or “Add to Home screen”. On iPhone: open it in Safari, tap Share, then “Add to Home Screen”.";
  }
  window.addEventListener("beforeinstallprompt", function (e) { e.preventDefault(); ask = e; show(); });
  window.addEventListener("appinstalled", function () { ask = null; card.hidden = get.hidden = true; if (dlg.open) dlg.close(); });
  function install() { if (!ask) return; ask.prompt(); ask.userChoice.then(function (r) { ask = null; if (r && r.outcome === "accepted" && dlg.open) dlg.close(); show(); }); }
  btn.onclick = install; now.onclick = install;

  /* ---------- "Get app" at the top: installs at once on Android, otherwise shows the steps ---------- */
  get.onclick = function () {
    if (ask && android) { install(); return; }
    el("appAnd").hidden = ios; el("appIos").hidden = android; el("appUrl").textContent = location.origin;
    dlg.showModal();
  };
  show();
})();
