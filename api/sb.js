// Passes database requests from the page on to Supabase, for networks that cannot reach supabase.co directly.
// Only the "docs" table (rest/v1/docs) is passed on, with the caller's own public key; no secret key is added here.
function supabaseUrl(env) {
  var names = Object.keys(env);
  for (var i = 0; i < names.length; i++) if (/SUPABASE_URL$/.test(names[i]) && env[names[i]]) return env[names[i]].replace(/\/+$/, "");
  return "";
}
var PASS = ["apikey", "authorization", "content-type", "prefer", "range", "range-unit", "accept", "accept-profile", "content-profile", "x-client-info"];
var BACK = ["content-type", "content-range", "preference-applied", "location"];
module.exports = async function (req, res) {
  var base = process.env.SB_PROXY_TARGET || supabaseUrl(process.env);
  var u = new URL(req.url, "http://local");
  var path = u.pathname.indexOf("/sb/") === 0 ? u.pathname.slice(4) : (u.searchParams.get("p") || "");
  // The /sb rewrite adds the path as extra parameters; they are not meant for the database.
  Array.from(u.searchParams.keys()).forEach(function (k) {
    if (k === "p" || u.searchParams.getAll(k).indexOf(path) >= 0) u.searchParams.delete(k);
  });
  res.setHeader("Cache-Control", "no-store");
  if (!base || path !== "rest/v1/docs") { res.status(404).json({ message: "not found" }); return; }
  var headers = {};
  PASS.forEach(function (h) { if (req.headers[h]) headers[h] = req.headers[h]; });
  var init = { method: req.method, headers: headers };
  if (req.method !== "GET" && req.method !== "HEAD" && req.body != null && req.body !== "") {
    init.body = typeof req.body === "string" || Buffer.isBuffer(req.body) ? req.body : JSON.stringify(req.body);
  }
  try {
    var qs = u.searchParams.toString();
    var r = await fetch(base + "/" + path + (qs ? "?" + qs : ""), init);
    BACK.forEach(function (h) { var v = r.headers.get(h); if (v) res.setHeader(h, v); });
    res.status(r.status).send(Buffer.from(await r.arrayBuffer()));
  } catch (e) {
    res.status(502).json({ message: "The database could not be reached from the server." });
  }
};
