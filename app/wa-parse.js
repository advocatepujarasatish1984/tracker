/* Reads the text of a WhatsApp message and finds the boxes of the task form in it. Plain rules only: nothing is sent anywhere.
   Used by the "Paste from WhatsApp" button in index.html. No regex lookbehind here: older iPhones do not know it. */
(function (root) {
  "use strict";
  var MON = "jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec", MONS = MON.split("|");
  var DAYS = ["sunday", "monday", "tuesday", "wednesday", "thursday", "friday", "saturday"];
  var OWNER = "Owner (Adv. Satish Pujara)";

  /* words -> Work, Revenue type, Document, task name. First match wins. The names must be the ones in index.html (checked by the test). */
  var RW = "Revenue Work", RG = "Registration Work", NR = "Non Registration Work", NW = "Notary Work", OW = "Other Work", CR = "Criminal Case", MC = "Matrimonial Case", CC = "Civil Case", RC = "Revenue Case";
  var WORKS = [
    [/agreement (?:for|to) sale|sale agreement|bana?khat|બાનાખત/i, RW, RG, "Agreement for Sale"],
    [/cancell?ation deed/i, RW, RG, "Cancellation Deed"],
    [/rectification(?: deed)?/i, RW, RG, "Rectification Deed"],
    [/release deed|ha(?:q|kk?) kami|હક્?ક? ?કમી/i, RW, RG, "Release Deed (Haq Kami)"],
    [/gift deed|bakshis(?: lekh)?|બક્ષિસ(?: લેખ)?/i, RW, RG, "Gift Deed"],
    [/mortgage(?: deed)?/i, RW, RG, "Mortgage Deed"],
    [/partition suit/i, CC, "", "Partition Suit"],
    [/partition deed/i, RW, RG, "Partition Deed"],
    [/exchange deed/i, RW, RG, "Exchange Deed"],
    [/trust deed/i, RW, RG, "Trust Deed"],
    [/adoption deed/i, RW, RG, "Adoption Deed"],
    [/development agreement/i, RW, RG, "Development Agreement"],
    [/partnership deed/i, RW, NR, "Partnership Deed"],
    [/divorce deed/i, RW, RG, "Divorce Deed"],
    [/sale deed|(?:vechan )?dastavej|(?:વેચાણ )?દસ્તાવેજ/i, RW, RG, "Sale Deed"],
    [/notar(?:y|ised|ized) (?:power of attorney|poa)/i, NW, "", "Power of Attorney"],
    [/power of attorney|\bpoa\b|kul ?mukhtyar(?:nam[au])?|કુલમુખત્યાર(?:નામું)?/i, RW, RG, "Power of Attorney (Registered)"],
    [/leave (?:&|and|n) licen[sc]e(?: agreement)?|\bl ?& ?l\b/i, NW, "", "Leave and License Agreement"],
    [/lease deed/i, RW, RG, "Lease Deed"],
    [/rent agreement|bhada ?karar|ભાડા ?કરાર/i, RW, NR, "Rent Agreement"],
    [/title (?:search|clear(?:ance)?|report)(?: report| certificate)?/i, "Title Search Report", "", ""],
    [/public notice|jaher notice|જાહેર નોટિસ/i, RW, NR, "Public Notice"],
    [/reply (?:to|of) (?:the )?(?:legal )?notice|notice reply/i, OW, "", "Reply to Legal Notice"],
    [/legal notice|નોટિસ/i, OW, "", "Legal Notice"],
    [/legal opinion/i, OW, "", "Legal Opinion"],
    [/consultation/i, OW, "", "Consultation"],
    [/indemnity(?: bond)?/i, NW, "", "Indemnity Bond"],
    [/affidavit|sogandh?nam[au]|સોગંદનામ(?:ું|ા|ુ)/i, NW, "", "Affidavit"],
    [/true copy/i, NW, "", "True Copy Attestation"],
    [/attestation/i, NW, "", "Attestation of Documents"],
    [/\bnoc\b|no objection(?: certificate)?/i, RW, NR, "No Objection Certificate (NOC)"],
    [/undertaking/i, RW, NR, "Undertaking"],
    [/declaration suit/i, CC, "", "Declaration Suit"],
    [/declaration/i, NW, "", "Declaration"],
    [/(?:cheque|check|chq) (?:bounce|return)|\b138\b(?: case| ni act)/i, CR, "", "Cheque Bounce (Sec 138 NI Act)"],
    [/anticipatory bail/i, CR, "", "Anticipatory Bail"],
    [/(?:regular )?\bbail\b/i, CR, "", "Regular Bail"],
    [/quashing(?: petition)?/i, CR, "", "Quashing Petition"],
    [/\bfir\b|police complaint/i, CR, "", "FIR / Police Complaint"],
    [/domestic violence/i, CR, "", "Domestic Violence (DV Act)"],
    [/mutual (?:consent )?divorce|divorce by mutual(?: consent)?/i, MC, "", "Divorce by Mutual Consent"],
    [/contested divorce/i, MC, "", "Contested Divorce"],
    [/divorce|છૂટાછેડા/i, MC, "", "", "Divorce"],
    [/marriage regist(?:ration|er)/i, MC, "", "Marriage Registration"],
    [/child custody/i, MC, "", "Child Custody"],
    [/recovery suit/i, CC, "", "Recovery Suit"],
    [/injunction(?: suit)?/i, CC, "", "Injunction Suit"],
    [/eviction(?: suit)?/i, CC, "", "Eviction Suit"],
    [/succession certificate/i, CC, "", "Succession Certificate"],
    [/probate/i, CC, "", "Probate / Letter of Administration"],
    [/consumer (?:complaint|case)/i, CC, "", "Consumer Complaint"],
    [/mutation(?: entry)?(?: objection| dispute)?/i, RC, "", "Mutation Entry Objection / Dispute"],
    [/rts appeal/i, RC, "", "RTS Appeal (Prant Officer)"],
    [/tenancy case/i, RC, "", "Tenancy Case"],
    [/land grabbing(?: case)?/i, RC, "", "Land Grabbing Case"],
    [/^[ \t]*will[ \t]*$|\bwill (?:deed|registration)\b|\bregistered will\b|\bwill (?=for |of )|vasiyat(?:nam[au])?|વસિયત(?:નામું)?/im, RW, RG, "Will"]
  ];
  var INQUIRY = /\b(?:inquiry|enquiry)\b|પૂછપરછ/i;
  var INQ_DOC = { "Sale Deed": "Sale Deed", "Legal Notice": "Legal Notice", "Leave and License Agreement": "Leave and License", "Rent Agreement": "Leave and License", "Affidavit": "Affidavit" };
  var INQ_WORK = { "Matrimonial Case": "Family Matter", "Civil Case": "Civil Matter", "Criminal Case": "Criminal Matter" };

  /* the words accepted before the colon in "Client: …" lines */
  var LABELS = {
    client: "client name|client|party name|party|customer name|customer|name|naam|ગ્રાહક|નામ|પાર્ટી",
    mob: "mobile number|mobile no|mobile|mob no|mob|phone number|phone no|phone|contact number|contact no|contact|owner mobile|મોબાઈલ|મોબાઇલ|ફોન",
    mob2: "alternate mobile|alt mobile", mobO: "tenant mobile|buyer mobile|seller mobile|other party mobile", mobB: "broker mobile|broker",
    email: "email id|e-mail|email", addr: "address|સરનામું", dob: "date of birth|dob|birth date",
    pan: "pan number|pan card|pan no|pan", aadh: "aadhaar number|aadhar number|aadhaar card|aadhar card|aadhaar no|aadhar no|aadhaar|aadhar",
    prop: "property details|property|survey number|survey no|milkat|મિલકત", work: "work type|work|task|kaam|document|matter|કામ",
    due: "due date|due|last date|deadline|tarikh|date|તારીખ", person: "assign to staff|assigned to|assign to|assign|staff", verifier: "verified by|verifier",
    fee: "total fees|total fee|fees|fee|charges|charge|total|ફી", adv: "advance received|advance|adv|received|paid|payment|એડવાન્સ",
    hold: "waiting for|on hold for", remarks: "remarks|remark|notes|note|details|નોંધ",
    start: "agreement start|start date|start", term: "agreement term|term|period", rent: "monthly rent|rent|ભાડું", dep: "security deposit|deposit"
  };
  var L2F = {}; Object.keys(LABELS).forEach(function (f) { LABELS[f].split("|").forEach(function (l) { L2F[l] = f; }); });
  var LALT = Object.keys(L2F).sort(function (a, b) { return b.length - a.length; }).join("|");
  var LABEL = new RegExp("^[\\s*_•▪➤>-]*(" + LALT + ")[*_]*\\s*\\.?\\s*(?::|=|–|-(?=\\s))\\s*(.*)$", "i");
  var LSPLIT = new RegExp("\\s*[,;|]\\s*(?=(?:" + LALT + ")\\s*[:=])", "gi");

  /* ---------- small helpers ---------- */
  function pad(n) { return (n < 10 ? "0" : "") + n; }
  function ymd(d) { return d.getFullYear() + "-" + pad(d.getMonth() + 1) + "-" + pad(d.getDate()); }
  function tidy(s) { return String(s || "").replace(/[*_~`]+/g, " ").replace(/\s+/g, " ").replace(/^[\s,;:.\-–]+|[\s,;:\-–]+$/g, ""); }
  function clean(s) {   // hidden marks out, Gujarati / Hindi digits to 0-9
    return String(s || "").replace(/[\u200e\u200f\u202a-\u202e\u2066-\u2069\ufeff]/g, "").replace(/[\u00a0\u202f]/g, " ").replace(/\r\n?/g, "\n").replace(/\u0001/g, "")
      .replace(/[\u0ae6-\u0aef]/g, function (c) { return c.charCodeAt(0) - 0x0ae6; }).replace(/[\u0966-\u096f]/g, function (c) { return c.charCodeAt(0) - 0x0966; });
  }
  var NUM = "(?:rs\\.?|₹|inr)?\\s*(\\d[\\d,]*(?:\\.\\d+)?)\\s*(k\\b|thousand\\b|hajar\\b|lakhs?\\b|lacs?\\b)?(?:\\s*\\/-|\\s*(?:rs|rupees)\\b\\.?)?";
  function money(n, unit) {
    var v = parseFloat(String(n).replace(/,/g, "")) || 0; unit = (unit || "").toLowerCase();
    return Math.round(/^[kth]/.test(unit) ? v * 1e3 : /^l/.test(unit) ? v * 1e5 : v);
  }
  function amount(s) { var m = new RegExp(NUM, "i").exec(s); return m ? money(m[1], m[2]) : 0; }

  /* The day comes first, as written in India. Without a year it is the next such date (past = true: the last one). "" when it is no real date. */
  var DATE = "\\d{4}-\\d{1,2}-\\d{1,2}|\\d{1,2}[\\/.-]\\d{1,2}[\\/.-](?:\\d{4}|\\d{2})|\\d{1,2}(?:st|nd|rd|th)?[ -]*(?:" + MON + ")[a-z]*\\.?(?:[ ,-]*\\d{4})?";
  var WDATE = "day after tomorrow|tomorrow|today|aavti ?kale|aaje|" + DAYS.join("|") + "|આવતીકાલે|આજે";
  function parseDate(s, now, past) {
    s = String(s || "").toLowerCase(); var m, y = 0, mo, d;
    function at(n) { return ymd(new Date(now.getFullYear(), now.getMonth(), now.getDate() + n)); }
    if (/day after tomorrow/.test(s)) return at(2);
    if (/tomorrow|aavti ?kale|આવતીકાલે/.test(s)) return at(1);
    if (/today|aaje|આજે/.test(s)) return at(0);
    for (var i = 0; i < 7; i++) if (s.indexOf(DAYS[i]) >= 0) return at((i - now.getDay() + 6) % 7 + 1);
    if ((m = /(\d{4})-(\d{1,2})-(\d{1,2})/.exec(s))) { y = +m[1]; mo = +m[2]; d = +m[3]; }
    else if ((m = /(\d{1,2})[\/.-](\d{1,2})(?:[\/.-](\d{4}|\d{2}))?(?!\d)/.exec(s))) { d = +m[1]; mo = +m[2]; y = +m[3] || 0; }
    else if ((m = new RegExp("(\\d{1,2})(?:st|nd|rd|th)?[ -]*(" + MON + ")[a-z]*\\.?(?:[ ,-]*(\\d{4}))?").exec(s))) { d = +m[1]; mo = MONS.indexOf(m[2]) + 1; y = +m[3] || 0; }
    else return "";
    if (y && y < 100) y += past && 2000 + y > now.getFullYear() ? 1900 : 2000;
    if (!y) { y = now.getFullYear(); var v = y + "-" + pad(mo) + "-" + pad(d); if (!past && v < at(0)) y++; if (past && v > at(0)) y--; }
    var t = new Date(y, mo - 1, d); return t.getMonth() === mo - 1 && t.getDate() === d ? ymd(t) : "";
  }

  /* "aakash" or "Aakashbhai" -> the name as saved in Settings; "" when nobody or more than one person fits */
  function matchName(s, names) {
    function key(x) { return String(x).toLowerCase().replace(/[^a-z\u0a80-\u0aff]+/g, " ").trim(); }
    function core(x) { return key(x).split(" ").map(function (w) { return w.length > 5 ? w.replace(/(bhai|ben)$/, "") : w; }); }
    var q = key(s), qs = core(s); if (!q) return "";
    var full = names.filter(function (n) { return key(n) === q; }); if (full.length) return full[0];
    var hit = names.filter(function (n) { return qs.indexOf(core(n).filter(function (w) { return w !== "owner"; })[0]) >= 0; });
    return hit.length === 1 ? hit[0] : "";
  }
  function payee(s, ctx) { return /^\s*(?:owner|sir|satish)/i.test(s) ? OWNER : matchName(s, ctx.staff); }

  function findWork(s) { for (var i = 0; i < WORKS.length; i++) { var m = WORKS[i][0].exec(s); if (m) return { m: m, w: WORKS[i] }; } return null; }
  function setWork(o, s) {
    var f = findWork(s), w = f && f.w, name = w ? w[4] || w[3] || w[1] : "";
    if (INQUIRY.test(s)) { o.work = "Inquiry"; o.cat = ""; o.doc = w ? INQ_DOC[w[3]] || INQ_WORK[w[1]] || "Other" : ""; o.task = name || "Inquiry"; return true; }
    if (w) {
      o.work = w[1]; o.cat = w[2]; o.doc = w[3]; o.task = name;
      if (w[3] === "Rent Agreement" && /notar/i.test(s)) { o.work = NW; o.cat = ""; o.doc = "Leave and License Agreement"; }
    }
    return !!w;
  }
  function payInfo(o, s, ctx, labelled) {
    s = s.replace(/(?:cheque|check|chq) (?:bounce|return)/ig, " ");
    o.mode = /\b(?:cash|rokda)\b|રોકડા/i.test(s) ? "Cash" : /\b(?:online|upi|g ?pay|google ?pay|phone ?pe|paytm|neft|rtgs|imps|bank transfer)\b|ઓનલાઇન/i.test(s) ? "Online" : /\b(?:cheque|chq)\b|ચેક/i.test(s) ? "Cheque" : "";
    if (o.mode === "Cash") { var by = /\bcash\s+(?:received\s+)?(?:to|by)\s+([a-z]+)/i.exec(s); o.by = by ? payee(by[1], ctx) : ""; }
    else {
      var a = ctx.accounts.filter(function (n) { return new RegExp("\\b" + n.split(/\s+/)[0].replace(/\W/g, "") + (labelled ? "\\b" : "\\s*(?:a\\/c|ac\\b|account)"), "i").test(s); });
      if (a.length === 1) o.acct = a[0];
      var ref = /\b(?:utr|ref|cheque no|chq no)\.?\s*(?:no\.?)?\s*[:\-]?\s*([a-z0-9]*\d[a-z0-9]*)/i.exec(s); if (ref) o.ref = ref[1];
    }
  }

  /* one "label: value"; false when the value makes no sense for that box */
  function setField(o, f, v, ctx) {
    var d, n; v = tidy(v);
    if (f === "work") { if (!setWork(o, v)) o.task = v; else if (o.work !== "Inquiry" && v.length > o.task.length + 3) o.task = v; return true; }
    if (f === "due" || f === "start" || f === "dob") { d = parseDate(v, ctx.now, f === "dob"); if (d) o[f] = d; return !!d; }
    if (f === "fee" || f === "rent" || f === "dep") { n = amount(v); if (n) o[f] = n; return !!n || /^(0|nil|no)/i.test(v); }
    if (f === "adv") { n = amount(v); if (n) { o.adv = n; payInfo(o, v, ctx, true); } return !!n || /^(0|nil|no)/i.test(v); }
    if (f === "term") { n = parseInt(v, 10); if (n) { o.unit = /year|yr/i.test(v) ? "y" : "m"; o.term = n; } return !!n; }
    if (f === "person" || f === "verifier") { n = matchName(v, ctx.staff); if (n) o[f] = n; return !!n; }
    if (f.indexOf("mob") === 0) { d = v.replace(/\D/g, "").replace(/^(?:0|91)(?=[6-9]\d{9}$)/, ""); if (d.length < 8 || d.length > 13) return false; o[f] = d; return true; }
    if (f === "pan") { d = /[a-z]{5}\d{4}[a-z]/i.exec(v.replace(/\s/g, "")); if (d) o.pan = d[0].toUpperCase(); return !!d; }
    if (f === "aadh") { d = v.replace(/\D/g, ""); if (d.length !== 12) return false; o.aadh = d.replace(/(\d{4})(?=\d)/g, "$1 "); return true; }
    o[f] = f === "remarks" && o[f] ? o[f] + "\n" + v : v; return true;
  }

  var STOP = "due|before|by|fees?|charges?|advance|adv|paid|received|mob|mobile|phone|client|party|for|assign|rs|and|start|from|cash|online|urgent|please|pls|needs?|wants?|has|have|is|ka|ki|ke|nu|ni|ne|mate";
  var STOPW = new RegExp("^(?:" + STOP + "|no|na|to|the|a|an|of|in|at|on|new|sir|ok|hi|hello|kindly|work|kaam|case|with|will|date|aadhaar|aadhar|pan)$", "i");

  /* ctx: {now, staff, accounts}. Answers {o: what was found, bad: lines whose value was not understood}. */
  function parse(text, ctx) {
    ctx = { now: (ctx && ctx.now) || new Date(), staff: (ctx && ctx.staff) || [], accounts: (ctx && ctx.accounts) || [] };
    var o = { task: "", work: "", cat: "", doc: "" }, bad = [], free = [], seen = {}, last = "", m;
    clean(text).split("\n").forEach(function (raw) {
      raw.replace(LSPLIT, "\n").split("\n").forEach(function (line) {
        var l = LABEL.exec(line);
        if (!l) {
          if (!line.trim()) last = "";
          if (last) o[last] = (o[last] ? o[last] + "\n" : "") + tidy(line); else free.push(line);   // Remarks and Address may run over several lines
          return;
        }
        var f = L2F[l[1].toLowerCase()], v = l[2], long = f === "remarks" || f === "addr"; last = long ? f : "";
        if (!tidy(v)) return;                                     // a box of the form left empty
        if (/^survey/i.test(l[1])) v = "Survey no. " + v;
        if (setField(o, f, v, ctx)) seen[f] = 1; else bad.push(line.trim());
      });
    });

    /* ordinary sentences: every piece found is blanked out, so it is not read twice. skip = the first group is only what stands before it. */
    var rest = free.join("\n"), all = rest, hide = [];
    function blank(i, s) { rest = rest.slice(0, i) + s.replace(/[^\n]/g, "\u0001") + rest.slice(i + s.length); }
    function take(re, skip) {
      var x = re.exec(rest); if (!x) return null; var r = x.slice(), i = x.index;
      if (skip) { i += x[1].length; r[0] = x[0].slice(x[1].length); r.splice(1, 1); }
      blank(i, r[0]); return r;
    }
    if (!seen.pan && (m = take(/\b[a-z]{5}\d{4}[a-z]\b/i))) { hide.push(m[0]); o.pan = m[0].toUpperCase(); }
    if (!seen.email && (m = take(/[\w.+-]+@[\w-]+\.[\w.]*\w/))) o.email = m[0];
    if (!seen.aadh && (m = take(/(^|\D)([2-9]\d{3}[ -]\d{4}[ -]\d{4})(?!\d)/, true) || (/a+dh?a+r/i.test(rest) && take(/(^|\D)([2-9]\d{11})(?!\d)/, true)))) { hide.push(m[0]); setField(o, "aadh", m[0], ctx); }
    var MOB = /(^|[^\d+])((?:\+?91[ -]?|0)?[6-9]\d{4}[ -]?\d{5})(?!\d)/;
    if (!seen.mob && (m = take(MOB, true))) { setField(o, "mob", m[0], ctx); if (!seen.mob2 && (m = take(MOB, true))) setField(o, "mob2", m[0], ctx); }

    var SEP = "\\s*(?:is|of|:|-|=)?\\s*", ADV = "(?:advance|adv|received|recd|paid|jama)";
    if (!seen.adv && (m = take(new RegExp("(?:\\b" + ADV + "\\b|એડવાન્સ)" + SEP + NUM, "i")) || take(new RegExp(NUM + "\\s*" + ADV + "\\b", "i")))) {
      o.adv = money(m[1], m[2]); payInfo(o, all, ctx, false);
      if (o.mode) take(/\b(?:by |in )?(?:cash|online|upi|g ?pay|google ?pay|phone ?pe|paytm|neft|rtgs|imps|(?:cheque|chq)(?! (?:bounce|return)))\b(?:\s+(?:to|by)\s+[a-z]+)?/i);
      if (o.acct) take(new RegExp("\\b" + o.acct.split(/\s+/)[0] + "\\s*(?:a\\/c|ac\\b|account)", "i"));
    }
    if (!seen.fee && (m = take(new RegExp("(?:\\b(?:total\\s+)?(?:fees?|charges?|bill|total)\\b|ફી)" + SEP + NUM, "i")) || take(new RegExp(NUM + "\\s*(?:total\\s+)?(?:fees?|charges?)\\b", "i")))) o.fee = money(m[1], m[2]);
    if (!seen.work) {
      var w = findWork(rest);
      if (setWork(o, rest)) { if (w) blank(w.m.index, w.m[0]); take(/\bnotar\w*\b/i); take(INQUIRY); }
    }
    if (!seen.person && (m = /\b(?:assign(?:ed)?(?: it)?(?: to)?|give (?:it )?to|staff)\s+([a-z]+)/i.exec(rest))) {
      var who = matchName(m[1], ctx.staff); if (who) { o.person = who; blank(m.index, m[0]); }
    }
    if (!seen.prop && (m = take(new RegExp("\\b(?:survey|block|plot|flat|shop|office no|house no|bungalow|khata|moje)\\b[^\\n\\u0001,;]*?(?=\\s*(?:$|[\\n\\u0001;,]|\\.\\s|\\s(?:" + STOP + "|tomorrow|today)\\b))", "i")))) o.prop = tidy(m[0]);
    var lease = /lease|licen|rent\s*agreement/i.test(o.task + o.doc);
    if (lease && !seen.start && (m = take(new RegExp("\\b(?:from|start(?:ing|s)?)(?: date| from| on)?\\s*[:\\-]?\\s*(" + DATE + "|" + WDATE + ")", "i")))) o.start = parseDate(m[1], ctx.now);
    if (!seen.due && (m = take(new RegExp("\\b(?:due(?: date)?|by|before|till|until|last date|deadline|on)\\b\\s*(?:on|is|by|:|-)?\\s*(" + DATE + "|\\d{1,2}[\\/.]\\d{1,2}(?!\\d)|" + WDATE + ")", "i")) || take(new RegExp("(^|[^\\w\\/])(" + DATE + ")(?![\\w\\/])", "i"), true) || take(new RegExp("(^|\\W)(" + WDATE + ")(?!\\w)", "i"), true))) {
      var due = parseDate(m[1], ctx.now); if (due) o.due = due; else bad.push(m[0].trim());
    }
    if (!seen.client) client();
    function client() {
      var W = "[A-Z\\u0a80-\\u0aff][\\w.\\u0a80-\\u0aff]*", N = "(" + W + "(?: +" + W + "){0,3})";
      function found(i, s) {
        var a = s.split(/ +/); while (a.length && STOPW.test(a[a.length - 1])) a.pop(); if (!a.length) return false;
        s = s.slice(0, s.lastIndexOf(a[a.length - 1]) + a[a.length - 1].length); blank(i, s);
        o.client = tidy(s).replace(/(^|\s)([a-z])/g, function (x, p, c) { return p + c.toUpperCase(); }); return true;
      }
      var c = new RegExp("\\b(?:[Cc]lient|[Pp]arty|[Cc]ustomer|[Nn]ame)(?: [Nn]ame)?(?: is)? +" + N).exec(rest) || new RegExp("\\b(?:[Ff]or|[Oo]f) +(?:(?:Mr|Mrs|Ms|Shri|Smt)\\.? +)?" + N).exec(rest);
      if (c && found(c.index + c[0].length - c[1].length, c[1])) return;
      c = /\b([a-z]+(?:bhai|ben|kumar|lal))\b((?: +[a-z]+){0,2})/i.exec(rest);
      if (c) { var s = c[1]; c[2].split(/( +)/).every(function (x) { if (STOPW.test(x)) return false; s += x; return true; }); found(c.index, s.replace(/ +$/, "")); return; }
      /* else the first short piece of words only */
      var p = rest.split(/[\n\u0001,;.]+/).map(tidy).filter(Boolean)[0] || "";
      if (p && !/[\d:\/@?=#!_]/.test(p) && p.split(" ").length <= 4 && !p.split(" ").some(function (x) { return STOPW.test(x); }) && rest.indexOf(p) >= 0) found(rest.indexOf(p), p);
    }

    /* lines not fully understood go to Remarks, so nothing is lost; PAN and Aadhaar never do */
    var left = rest.split("\n"), keep = free.filter(function (l, i) { return left[i].replace(/\u0001+/g, " ").split(/[\s,.;:()*_\-–\/!]+/).some(function (x) { return x && !STOPW.test(x); }); })
      .map(function (l) { hide.forEach(function (h) { l = l.split(h).join("[ID number]"); }); return l.trim(); });
    if (keep.length) o.remarks = (o.remarks ? o.remarks + "\n" : "") + keep.join("\n");
    return { o: o, bad: bad };
  }

  /* Messages copied together carry a "[time, date] Sender:" heading. Each becomes its own task, but a message without
     a work, or without anything new, belongs to the one before it from the same sender. */
  var T = "\\d{1,2}[:.]\\d{2}(?:[:.]\\d{2})?\\s*(?:[ap]\\.?m\\.?)?", D = "\\d{1,2}[\\/.-]\\d{1,2}[\\/.-]\\d{2,4}";
  var HEAD = new RegExp("^\\[?\\s*(?:" + D + ",?\\s+" + T + "|" + T + ",\\s*" + D + ")\\s*(?:\\]|-)\\s*([^:\\n]{1,60}):\\s?", "i");
  function split(text) {
    var out = [], cur = null;
    clean(text).split("\n").forEach(function (l) {
      var h = HEAD.exec(l);
      if (h) { cur = { from: h[1].trim(), text: l.slice(h[0].length) }; out.push(cur); }
      else if (cur) cur.text += "\n" + l; else if (l.trim()) { cur = { from: "", text: l }; out.push(cur); }
    });
    var res = [];
    out.forEach(function (x) {
      if (!x.text.trim() || /^\s*<?(?:media|image|video|audio|sticker|document) omitted|^\s*this message was deleted/i.test(x.text)) return;
      var p = res[res.length - 1];
      if (p && p.from === x.from) { var a = parse(p.text).o, b = parse(x.text).o; if (!(a.task && b.task) && !(a.client && b.client && b.task)) { p.text += "\n" + x.text; return; } }
      res.push(x);
    });
    return res.map(function (x) { return x.text.trim(); });
  }

  var api = { parse: parse, split: split, WORKS: WORKS, INQ_DOC: INQ_DOC, INQ_WORK: INQ_WORK };
  if (typeof module !== "undefined" && module.exports) module.exports = api; else root.waParse = api;
})(this);
