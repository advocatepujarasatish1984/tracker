// Hands the page the public Supabase settings that Vercel holds as environment variables.
// Only the project URL and the public (anon / publishable) key are returned, never a secret key.
// Names are matched by their ending, so variables added with a prefix (for example STORAGE_SUPABASE_URL) work too.
function pick(env, endings) {
  var names = Object.keys(env);
  for (var i = 0; i < endings.length; i++) {
    for (var j = 0; j < names.length; j++) {
      var n = names[j];
      if (n.slice(-endings[i].length) === endings[i] && env[n] && !/SERVICE|SECRET|JWT/.test(n)) return env[n];
    }
  }
  return "";
}
module.exports = function (req, res) {
  res.setHeader("Cache-Control", "no-store");
  res.status(200).json({
    url: pick(process.env, ["SUPABASE_URL"]),
    key: pick(process.env, ["SUPABASE_ANON_KEY", "SUPABASE_PUBLISHABLE_KEY", "SUPABASE_PUBLISHABLE_DEFAULT_KEY"])
  });
};
