// Passes database requests from the page on to Supabase, only for people who signed in with the office password.
// The secret key is added here and opens everything, so only the "docs" table can be reached through this file.
var auth = require("./_auth");
var PASS = ["content-type", "prefer", "accept"];
var BACK = ["content-type", "content-range", "preference-applied"];
var METHODS = ["GET", "POST", "DELETE"];
module.exports = async function (req, res) {
  res.setHeader("Cache-Control", "no-store");
  var s = auth.settings(), p = auth.problem(s);
  if (p) { res.status(503).json({ message: p }); return; }
  if (!auth.validPass(s, req.headers["x-tracker-pass"])) { res.status(401).json({ code: "signin", message: "Please sign in." }); return; }
  var u = new URL(req.url, "http://local");
  var path = u.pathname.indexOf("/sb/") === 0 ? u.pathname.slice(4) : (u.searchParams.get("p") || "");
  // The /sb rewrite adds the path as extra parameters; they are not meant for the database.
  Array.from(u.searchParams.keys()).forEach(function (k) {
    if (k === "p" || u.searchParams.getAll(k).indexOf(path) >= 0) u.searchParams.delete(k);
  });
  if (path !== "rest/v1/docs" || METHODS.indexOf(req.method) < 0) { res.status(404).json({ message: "not found" }); return; }
  var headers = { apikey: s.key };
  if (s.key.indexOf("sb_") !== 0) headers.authorization = "Bearer " + s.key;   // older keys need both
  PASS.forEach(function (h) { if (req.headers[h]) headers[h] = req.headers[h]; });
  var init = { method: req.method, headers: headers };
  if (req.method === "POST" && req.body != null && req.body !== "") {
    init.body = typeof req.body === "string" || Buffer.isBuffer(req.body) ? req.body : JSON.stringify(req.body);
  }
  try {
    var qs = u.searchParams.toString();
    var r = await fetch(s.url + "/" + path + (qs ? "?" + qs : ""), init);
    BACK.forEach(function (h) { var v = r.headers.get(h); if (v) res.setHeader(h, v); });
    // A refusal by the database is a set-up fault, not a wrong password: 401 is kept for "sign in again".
    res.status(r.status === 401 ? 502 : r.status).send(Buffer.from(await r.arrayBuffer()));
  } catch (e) {
    res.status(502).json({ message: "The database could not be reached from the server." });
  }
};
