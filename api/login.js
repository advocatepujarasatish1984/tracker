// Checks the office password and hands back a sign-in pass that lasts 30 days.
var auth = require("./_auth");
module.exports = async function (req, res) {
  res.setHeader("Cache-Control", "no-store");
  if (req.method !== "POST") { res.status(405).json({ message: "not allowed" }); return; }
  var s = auth.settings(), p = auth.problem(s);
  if (p) { res.status(503).json({ message: p }); return; }
  var given = req.body && typeof req.body === "object" ? req.body.password : "";
  if (typeof given !== "string" || !given || given.length > 200 || !auth.samePassword(s, given)) {
    await new Promise(function (r) { setTimeout(r, 1000); });   // slows down guessing
    res.status(401).json({ message: "Wrong password. Please try again." });
    return;
  }
  res.status(200).json({ pass: auth.makePass(s) });
};
