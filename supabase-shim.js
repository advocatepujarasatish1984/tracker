/* Connects the tracker page to Supabase.
   The page talks to window.claude.use("db" | "user" | "downloads"); this file provides those on a normal
   website: the shared data in the Supabase table "docs", and plain browser downloads.
   The tracker page itself is the artifact's page, unchanged. People sign in with one office password, checked by /api/login.
   Requests are plain fetch calls through this site's own server (/sb), so the tracker also works in browsers that block cookies and site storage. */
(function () {
  "use strict";
  var BUILD = "10";
  var done, ready = new Promise(function (r) { done = r; });   // resolves {rest} or null
  var parts = {};
  window.claude = {
    use: function (name) {
      return ready.then(function (ctx) {
        if (!ctx || !make[name]) return null;
        return parts[name] || (parts[name] = make[name](ctx));
      });
    }
  };

  /* ---------- the sign-in pass: remembered on this device where the browser allows it ---------- */
  var KEY = "tracker_pass", pass = "";
  try { pass = localStorage.getItem(KEY) || ""; } catch (e) { /* storage blocked: asks again on each visit */ }
  function setPass(v) { pass = v; try { if (v) localStorage.setItem(KEY, v); else localStorage.removeItem(KEY); } catch (e) { /* storage blocked */ } }
  window.trackerSignOut = function () { setPass(""); location.reload(); };

  /* ---------- full-screen message when the database cannot be used ---------- */
  function showMessage(text) {
    var gate = document.createElement("div");
    gate.style.cssText = "position:fixed;inset:0;z-index:100;display:flex;align-items:center;justify-content:center;padding:16px;background:var(--bg,#f3f5f9);color:var(--ink,#111827);overflow:auto";
    var box = document.createElement("div");
    box.style.cssText = "width:min(420px,100%);background:var(--surface,#fff);border:1px solid var(--line,#e3e7ee);border-radius:12px;padding:24px;display:flex;flex-direction:column;gap:12px";
    var h = document.createElement("div"); h.style.cssText = "font-size:19px;font-weight:700"; h.textContent = "Adv. Satish Pujara";
    var s = document.createElement("div"); s.style.cssText = "color:var(--muted,#6b7280);margin-top:-10px"; s.textContent = "Task Tracker";
    var m = document.createElement("div"); m.id = "gMsg"; m.setAttribute("role", "alert"); m.style.cssText = "color:var(--late,#b91c1c);font-size:13.5px;overflow-wrap:anywhere"; m.textContent = text;
    var b = document.createElement("button"); b.type = "button"; b.className = "btn primary"; b.textContent = "Try again";
    b.addEventListener("click", function () { location.reload(); });
    box.appendChild(h); box.appendChild(s); box.appendChild(m); box.appendChild(b); gate.appendChild(box); document.body.appendChild(gate);
  }

  /* ---------- password screen: one at a time; resolves when signed in ---------- */
  var asking = null;
  function signIn() {
    if (asking) return asking;
    asking = new Promise(function (ok) {
      // A <dialog> opened as modal sits above any other dialog of the page and keeps the page behind it out of reach.
      var d = document.createElement("dialog"), f = document.createElement("form");
      d.setAttribute("aria-label", "Sign in");
      d.style.cssText = "position:fixed;inset:0;width:100%;height:100%;max-width:none;max-height:none;margin:0;border:0;padding:16px;box-sizing:border-box;background:var(--bg,#f3f5f9);color:var(--ink,#111827)";
      f.style.cssText = "width:min(380px,100%);margin:12vh auto 0;box-sizing:border-box;background:var(--surface,#fff);border:1px solid var(--line,#e3e7ee);border-radius:12px;padding:24px;display:flex;flex-direction:column;gap:14px";
      f.innerHTML = '<div><div style="font-size:19px;font-weight:700">Adv. Satish Pujara</div><div style="color:var(--muted,#6b7280)">Task Tracker</div></div>' +
        '<input type="text" name="username" autocomplete="username" value="office" hidden>' +
        '<label style="display:flex;flex-direction:column;gap:6px">Office password<input type="password" name="password" autocomplete="current-password" required maxlength="200" style="font-size:16px"></label>' +
        '<div role="alert" style="color:var(--late,#b91c1c);font-size:13.5px;overflow-wrap:anywhere"></div><button type="submit" class="btn primary">Sign in</button>';
      d.appendChild(f); document.body.appendChild(d);
      var box = f.elements.password, msg = f.querySelector("[role=alert]"), btn = f.querySelector("button");
      d.addEventListener("cancel", function (e) { e.preventDefault(); });
      d.addEventListener("keydown", function (e) { if (e.key === "Escape") e.preventDefault(); });
      d.addEventListener("close", function () { if (asking) d.showModal(); });
      f.addEventListener("submit", function (e) {
        e.preventDefault(); e.stopPropagation(); msg.textContent = ""; btn.disabled = true; btn.textContent = "Checking…";
        within(20000, fetch("/api/login", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ password: box.value }), cache: "no-store" })
          .then(function (r) { return r.json(); })).then(function (j) {
            if (!j.pass) throw { shown: j.message || "Could not sign in. Please try again." };
            setPass(j.pass); asking = null; d.remove(); ok();
          }).catch(function (x) {
            msg.textContent = (x && x.shown) || "Couldn't reach the tracker. Check the internet connection and try again.";
            btn.disabled = false; btn.textContent = "Sign in"; box.select();
          });
      });
      d.showModal(); box.focus();
    });
    return asking;
  }

  /* ---------- one request to the data API; asks for the password when needed, then carries on ---------- */
  function rest(method, query, body, prefer) {
    if (!pass) return signIn().then(function () { return rest(method, query, body, prefer); });
    var used = pass, headers = { "x-tracker-pass": used, Accept: "application/json" };
    if (body !== undefined) headers["Content-Type"] = "application/json";
    if (prefer) headers.Prefer = prefer;
    return fetch("/sb/rest/v1/docs" + query, { method: method, headers: headers, body: body === undefined ? undefined : JSON.stringify(body), cache: "no-store" })
      .then(function (r) {
        return r.text().then(function (t) {
          var j = null; try { j = t ? JSON.parse(t) : null; } catch (e) { /* not JSON */ }
          if (r.ok) return j;
          if (r.status === 401 && j && j.code === "signin") { if (pass === used) setPass(""); return rest(method, query, body, prefer); }
          var err = new Error((j && j.message) || ("HTTP " + r.status + " " + t.slice(0, 80)));
          err.status = r.status; err.pg = (j && j.code) || ""; throw err;
        });
      });
  }
  function within(ms, promise) {
    return Promise.race([promise, new Promise(function (_, no) { setTimeout(function () { no(new Error("no answer in " + ms / 1000 + "s")); }, ms); })]);
  }

  /* ---------- the three things the page asks for ---------- */
  var make = {
    user: function () {
      var yes = function () { return Promise.resolve(true); };
      return { isOwner: yes, can: yes, canEdit: yes };
    },
    downloads: function () {
      return {
        save: function (o) {
          try {
            var blob = o.data instanceof Blob ? o.data : new Blob([o.data]);
            var a = document.createElement("a"), url = URL.createObjectURL(blob);
            a.href = url; a.download = o.filename || "download"; document.body.appendChild(a); a.click(); a.remove();
            setTimeout(function () { URL.revokeObjectURL(url); }, 10000);
            return Promise.resolve({ status: "saved" });
          } catch (e) { return Promise.reject({ code: "failed", message: String(e) }); }
        }
      };
    },
    db: function (ctx) { return makeDb(ctx.rest); },
    /* attached files (PDF pieces): read and written one at a time, never loaded with the rest of the data */
    files: function (ctx) {
      var rest = ctx.rest, q = encodeURIComponent;
      return {
        put: function (id, data) { return rest("POST", "?on_conflict=collection,id", { collection: "files", id: id, data: data, updated_at: new Date().toISOString() }, "resolution=merge-duplicates,return=minimal"); },
        get: function (id) { return rest("GET", "?select=data&collection=eq.files&id=eq." + q(id)).then(function (r) { return r && r[0] ? r[0].data : null; }); },
        del: function (id) { return rest("DELETE", "?collection=eq.files&id=eq." + q(id)); }
      };
    }
  };

  function makeDb(rest) {
    var cache = {}, subs = {}, loaded = {}, loading = {}, ver = {};
    function clone(v) { return JSON.parse(JSON.stringify(v)); }
    function q(v) { return encodeURIComponent(v); }
    function fail(e) {
      var denied = e && (e.pg === "42501" || e.status === 401 || e.status === 403);
      return { code: denied ? "not_granted" : "unavailable", message: (e && e.message) || "request failed" };
    }
    function emit(name) { (subs[name] || []).forEach(function (s) { s.fire(); }); }
    function load(name) {
      if (loading[name]) return loading[name];
      var rows = [], from = 0, v = ver[name] || 0;
      function page() {
        return rest("GET", "?select=id,data&collection=eq." + q(name) + "&order=id.asc&offset=" + from + "&limit=1000").then(function (data) {
          data = data || []; rows = rows.concat(data);
          if (data.length === 1000) { from += 1000; return page(); }
        });
      }
      loading[name] = page().then(function () {
        loading[name] = null;
        if ((ver[name] || 0) !== v) return load(name);          // something was written meanwhile: read again
        var o = {}; rows.forEach(function (r) { o[r.id] = r.data; });
        cache[name] = o; loaded[name] = true; emit(name);
      }, function (e) {
        loading[name] = null;
        if (!loaded[name]) (subs[name] || []).forEach(function (s) { if (s.error) s.error(fail(e)); });
      });
      return loading[name];
    }
    function watch(name, fire, error) {
      var s = { fire: function () { if (loaded[name]) fire(); }, error: error };
      (subs[name] = subs[name] || []).push(s);
      if (loaded[name]) s.fire(); else load(name);
      return function () { subs[name] = subs[name].filter(function (x) { return x !== s; }); };
    }
    function write(name, id, data) {
      cache[name] = cache[name] || {};
      ver[name] = (ver[name] || 0) + 1;
      if (data === null) delete cache[name][id]; else cache[name][id] = clone(data);
      emit(name);
      var req = data === null
        ? rest("DELETE", "?collection=eq." + q(name) + "&id=eq." + q(id))
        : rest("POST", "?on_conflict=collection,id", { collection: name, id: id, data: data, updated_at: new Date().toISOString() }, "resolution=merge-duplicates,return=minimal");
      return req.then(function () { ver[name]++; }, function (e) { ver[name]++; load(name); throw fail(e); });
    }
    function docSnap(name, id) {
      var v = (cache[name] || {})[id];
      return { id: id, exists: v !== undefined, data: function () { return v === undefined ? undefined : clone(v); }, metadata: { fromCache: false, hasPendingWrites: false } };
    }
    function docRef(name, id) {
      return {
        id: id, path: name + "/" + id,
        set: function (data) { return write(name, id, data); },
        update: function (data) { return write(name, id, Object.assign({}, (cache[name] || {})[id] || {}, data)); },
        delete: function () { return write(name, id, null); },
        get: function () { return load(name).then(function () { return docSnap(name, id); }); },
        onSnapshot: function (next, error) { return watch(name, function () { next(docSnap(name, id)); }, error); }
      };
    }
    function query(name, order, lim) {
      function snap() {
        var docs = Object.keys(cache[name] || {}).map(function (id) { return docSnap(name, id); });
        if (order) docs.sort(function (a, b) {
          var x = a.data()[order.f], y = b.data()[order.f], c = x === y ? 0 : (x == null ? -1 : y == null ? 1 : x < y ? -1 : 1);
          return order.d === "desc" ? -c : c;
        });
        if (lim) docs = docs.slice(0, lim);
        return { docs: docs, size: docs.length, empty: !docs.length, metadata: { fromCache: false, hasPendingWrites: false } };
      }
      return {
        path: name,
        orderBy: function (f, d) { return query(name, { f: f, d: d || "asc" }, lim); },
        limit: function (n) { return query(name, order, n); },
        where: function () { return query(name, order, lim); },
        get: function () { return load(name).then(snap); },
        onSnapshot: function (next, error) { return watch(name, function () { next(snap()); }, error); },
        doc: function (id) { return docRef(name, id || (Date.now().toString(36) + Math.random().toString(36).slice(2, 10))); },
        add: function (data) { var r = this.doc(); return r.set(data).then(function () { return r; }); }
      };
    }

    /* other people's changes: checked every 15 seconds, and whenever the tab is opened again */
    function refresh() { if (document.visibilityState !== "hidden") Object.keys(subs).forEach(function (n) { if (loaded[n]) load(n); }); }
    setInterval(refresh, 15000);
    document.addEventListener("visibilitychange", refresh);
    window.addEventListener("online", refresh);

    return {
      collection: function (name) { return query(name); },
      doc: function (path) { var p = path.split("/"); return docRef(p[0], p[1]); }
    };
  }

  /* ---------- start ---------- */
  if (location.protocol === "file:") { done(null); return; }
  (pass ? Promise.resolve() : signIn()).then(function () {
    return rest("GET", "?select=id&collection=eq.config&offset=0&limit=1");
  }).then(function () { done({ rest: rest }); }, function (e) {
    showMessage("Couldn't open the database. Check the internet connection and try again. If it keeps happening, send a screenshot of this message. [Details for support: build " +
      BUILD + " | " + location.host + " | " + (e && e.pg ? e.pg + " " : "") + String((e && e.message) || e || "failed").slice(0, 200) + "]");
  });
})();
