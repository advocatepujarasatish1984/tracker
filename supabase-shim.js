/* Connects the tracker page to Supabase.
   The page talks to window.claude.use("db" | "user" | "downloads"); this file provides those on a normal
   website: the shared data in the Supabase table "docs", and plain browser downloads.
   The tracker page itself is the artifact's page, unchanged. There is no sign-in: anyone with the address has full access. */
(function () {
  "use strict";
  var done, ready = new Promise(function (r) { done = r; });   // resolves {sb, role} or null
  var parts = {};
  window.claude = {
    use: function (name) {
      return ready.then(function (ctx) {
        if (!ctx || !make[name]) return null;
        return parts[name] || (parts[name] = make[name](ctx));
      });
    }
  };

  /* ---------- settings: Vercel environment variables, served by /api/config ---------- */
  function getConfig() {
    if (window.TRACKER_SUPABASE && window.TRACKER_SUPABASE.url) return Promise.resolve(window.TRACKER_SUPABASE);
    if (location.protocol === "file:") return Promise.resolve(null);
    return fetch("/api/config", { cache: "no-store" })
      .then(function (r) { return r.ok ? r.json() : null; })
      .then(function (c) { return c && c.url && c.key ? c : null; })
      .catch(function () { return null; });
  }

  /* ---------- sign-in screen ---------- */
  var gate = null;
  function showGate(sb, message, signedIn) {
    if (!gate) {
      gate = document.createElement("div");
      gate.style.cssText = "position:fixed;inset:0;z-index:100;display:flex;align-items:center;justify-content:center;padding:16px;background:var(--bg,#f3f5f9);color:var(--ink,#111827);overflow:auto";
      document.body.appendChild(gate);
    }
    var box = "width:min(380px,100%);background:var(--surface,#fff);border:1px solid var(--line,#e3e7ee);border-radius:12px;padding:24px;display:flex;flex-direction:column;gap:14px";
    var inp = "background:var(--soft,#f7f8fb);border:1px solid var(--line,#e3e7ee);border-radius:7px;padding:10px 12px;font-size:15px;width:100%;color:inherit";
    gate.innerHTML =
      '<form id="gForm" style="' + box + '">' +
      '<div><div style="font-size:19px;font-weight:700">Adv. Satish Pujara</div><div style="color:var(--muted,#6b7280)">Task Tracker</div></div>' +
      (signedIn ? "" :
        '<label>Email<input id="gEmail" type="email" autocomplete="username" required style="' + inp + '"></label>' +
        '<label>Password<input id="gPass" type="password" autocomplete="current-password" required style="' + inp + '"></label>') +
      '<div id="gMsg" role="alert" style="color:var(--late,#b91c1c);font-size:13.5px;min-height:1.2em"></div>' +
      (sb ? '<button class="btn primary" type="submit" style="padding:10px 12px;font-size:15px">' + (signedIn ? "Sign out" : "Sign in") + "</button>" : "") + "</form>";
    gate.hidden = false;
    var msg = gate.querySelector("#gMsg"), form = gate.querySelector("#gForm"), btn = form.querySelector("button");
    msg.textContent = message || "";
    if (!sb) { form.addEventListener("submit", function (e) { e.preventDefault(); }); return; }
    form.addEventListener("submit", function (e) {
      e.preventDefault();
      btn.disabled = true;
      if (signedIn) { sb.auth.signOut().then(function () { location.reload(); }); return; }
      msg.textContent = "";
      sb.auth.signInWithPassword({ email: gate.querySelector("#gEmail").value.trim(), password: gate.querySelector("#gPass").value })
        .then(function (r) {
          if (r.error) { btn.disabled = false; msg.textContent = /invalid/i.test(r.error.message) ? "Wrong email or password." : "Couldn't sign in. Check your connection and try again."; return; }
          enter(sb);
        }, function () { btn.disabled = false; msg.textContent = "Couldn't sign in. Check your connection and try again."; });
    });
  }
  function enter(sb) {
    sb.from("members").select("role").maybeSingle().then(function (r) {
      if (r.error) { showGate(sb, "The database is not set up yet. Run supabase/schema.sql in Supabase, then reload.", true); return; }
      if (!r.data) { showGate(sb, "This email is not on the tracker's staff list. Ask the owner to add it.", true); return; }
      if (gate) gate.hidden = true;
      done({ sb: sb, role: r.data.role });
    }, function () { showGate(sb, "Couldn't reach the database. Check your connection and reload.", true); });
  }

  /* ---------- the three things the page asks for ---------- */
  var make = {
    user: function (ctx) {
      var yes = function () { return Promise.resolve(true); };
      return { isOwner: function () { return Promise.resolve(ctx.role === "owner"); }, can: yes, canEdit: function () { return Promise.resolve(ctx.role === "owner"); } };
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
    db: function (ctx) { return makeDb(ctx.sb, ctx.viaSite); }
  };

  function makeDb(sb, viaSite) {
    var cache = {}, subs = {}, loaded = {}, loading = {}, ver = {};
    function clone(v) { return JSON.parse(JSON.stringify(v)); }
    function fail(error) {
      var denied = error && (error.code === "42501" || error.status === 401 || error.status === 403);
      return { code: denied ? "not_granted" : "unavailable", message: (error && error.message) || "write failed" };
    }
    function emit(name) { (subs[name] || []).forEach(function (s) { s.fire(); }); }
    function load(name) {
      if (loading[name]) return loading[name];
      var rows = [], from = 0, v = ver[name] || 0;
      function page() {
        return sb.from("docs").select("id,data").eq("collection", name).order("id").range(from, from + 999).then(function (r) {
          if (r.error) throw r.error;
          rows = rows.concat(r.data);
          if (r.data.length === 1000) { from += 1000; return page(); }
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
      var q = data === null
        ? sb.from("docs").delete().eq("collection", name).eq("id", id)
        : sb.from("docs").upsert({ collection: name, id: id, data: data, updated_at: new Date().toISOString() });
      return q.then(function (r) {
        ver[name]++;
        if (r.error) { load(name); throw fail(r.error); }
      });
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

    /* other people's changes: live through Supabase Realtime, with a refresh every minute as a safety net */
    if (!viaSite) try {
      sb.channel("tracker-docs").on("postgres_changes", { event: "*", schema: "public", table: "docs" }, function (p) {
        var row = p.eventType === "DELETE" ? p.old : p.new;
        if (!row || !row.collection || !loaded[row.collection]) return;
        if (p.eventType === "DELETE") delete cache[row.collection][row.id]; else cache[row.collection][row.id] = row.data;
        emit(row.collection);
      }).subscribe();
    } catch (e) { /* realtime is optional */ }
    function refresh() { if (document.visibilityState !== "hidden") Object.keys(subs).forEach(function (n) { if (loaded[n]) load(n); }); }
    setInterval(refresh, viaSite ? 15000 : 60000);
    document.addEventListener("visibilitychange", refresh);
    window.addEventListener("online", refresh);

    return {
      collection: function (name) { return query(name); },
      doc: function (path) { var p = path.split("/"); return docRef(p[0], p[1]); }
    };
  }

  /* ---------- start ---------- */
  getConfig().then(function (cfg) {
    if (location.protocol === "file:") { done(null); return; }
    if (!cfg || !window.supabase || !window.supabase.createClient) {
      showGate(null, "The database is not connected yet. Add SUPABASE_URL and SUPABASE_ANON_KEY in Vercel (Settings > Environment Variables), redeploy, then reload this page.", true);
      return;
    }
    // No sign-in: everyone who opens the site works with full (owner) access.
    // Some networks block supabase.co, so requests go through this site's own address (/sb); direct is only the backup.
    function tryConnect(url, viaSite) {
      var sb = window.supabase.createClient(url, cfg.key, { auth: { persistSession: false, autoRefreshToken: false } });
      return sb.from("docs").select("id").eq("collection", "config").range(0, 0).then(function (r) {
        if (r.error && !r.error.code) throw r.error;                    // could not reach it at all
        return { sb: sb, error: r.error, viaSite: viaSite };
      });
    }
    function within(ms, promise) {
      return Promise.race([promise, new Promise(function (_, no) { setTimeout(function () { no(new Error("no answer in " + ms / 1000 + "s")); }, ms); })]);
    }
    var BUILD = "7", notes = [];
    function note(route, e) { notes.push(route + ": " + ((e && e.code) ? e.code + " " : "") + String((e && e.message) || e || "failed").slice(0, 140)); }
    function details() { return " [Details for support: build " + BUILD + " | " + location.host + " | " + notes.join(" | ") + "]"; }
    // Every computer uses the site's own address first, so all of them behave the same whatever their network allows.
    within(12000, tryConnect(location.origin + "/sb", true))
      .then(function (c) { if (c.error) throw c.error; return c; })
      .catch(function (e) { note("site route", e); return within(12000, tryConnect(cfg.url, false)); })
      .then(function (c) {
        if (c.error) { note("direct", c.error); showGate(null, "The database did not accept the request. Send a screenshot of this message." + details(), true); return; }
        done({ sb: c.sb, role: "owner", viaSite: c.viaSite });
      }, function (e) { note("direct", e); showGate(null, "Couldn't reach the database. Check the internet connection and reload. If it keeps happening, send a screenshot of this message." + details(), true); });
  });
})();
