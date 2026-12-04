// Hands the page the public Supabase settings that Vercel holds as environment variables.
// Only the project URL and the public (anon / publishable) key are returned, never a secret key.
module.exports = function (req, res) {
  var e = process.env;
  res.setHeader("Cache-Control", "no-store");
  res.status(200).json({
    url: e.SUPABASE_URL || e.NEXT_PUBLIC_SUPABASE_URL || e.VITE_SUPABASE_URL || "",
    key:
      e.SUPABASE_ANON_KEY || e.NEXT_PUBLIC_SUPABASE_ANON_KEY || e.VITE_SUPABASE_ANON_KEY ||
      e.SUPABASE_PUBLISHABLE_KEY || e.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ||
      e.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_DEFAULT_KEY || ""
  });
};
