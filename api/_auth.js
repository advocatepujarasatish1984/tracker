// Shared by login.js and sb.js: the office password and the sign-in pass. (Vercel does not serve files starting with "_".)
var crypto = require("crypto");
var DAYS = 30, MIN = 12;

function pick(endings) {
  var names = Object.keys(process.env);
  for (var i = 0; i < endings.length; i++) for (var j = 0; j < names.length; j++) {
    if (names[j].slice(-endings[i].length) === endings[i] && process.env[names[j]]) return process.env[names[j]].trim();
  }
  return "";
}
// url and the secret key stay on the server; they are never sent to the page.
function settings() {
  return {
    password: (process.env.TRACKER_PASSWORD || "").trim(),
    url: pick(["SUPABASE_URL"]).replace(/\/+$/, ""),
    key: pick(["SUPABASE_SECRET_KEY", "SUPABASE_SERVICE_ROLE_KEY"])
  };
}
// Names what is missing in Vercel, or "" when all is set. Without it the tracker stays shut.
function problem(s) {
  if (!s.password) return "TRACKER_PASSWORD is not set in Vercel (Settings > Environment Variables). Add it and redeploy.";
  if (s.password.length < MIN) return "TRACKER_PASSWORD in Vercel is too short. Use at least " + MIN + " characters and redeploy.";
  if (!s.url) return "SUPABASE_URL is not set in Vercel.";
  if (!s.key) return "SUPABASE_SERVICE_ROLE_KEY is not set in Vercel (Settings > Environment Variables). Add it and redeploy.";
  return "";
}
function hash(v) { return crypto.createHash("sha256").update(String(v)).digest(); }
function samePassword(s, given) { return crypto.timingSafeEqual(hash(s.password), hash(String(given).trim())); }
// Signed with the password and the secret key, so changing the password signs everybody out.
function sign(s, exp) { return crypto.createHmac("sha256", hash(s.password + "\n" + s.key)).update("tracker:" + exp).digest("hex"); }
function makePass(s) { var exp = Date.now() + DAYS * 86400000; return exp + "." + sign(s, exp); }
function validPass(s, pass) {
  var m = /^(\d{13})\.([0-9a-f]{64})$/.exec(String(pass || ""));
  return !!m && +m[1] > Date.now() && crypto.timingSafeEqual(Buffer.from(m[2], "hex"), Buffer.from(sign(s, m[1]), "hex"));
}
module.exports = { settings: settings, problem: problem, samePassword: samePassword, makePass: makePass, validPass: validPass };
