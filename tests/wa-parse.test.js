// Run with:  node --test tests/wa-parse.test.js     (all names and numbers are made up)
"use strict";
const test = require("node:test"), A = require("node:assert"), fs = require("fs"), path = require("path");
const P = require("../app/wa-parse.js");
const ctx = { now: new Date(2026, 11, 30, 12), staff: ["JALPABEN", "AAKASH THAKOR", "UTSAV SONI", "Owner -SATISH"], accounts: ["Satish A/c", "Neha A/c", "Hasmukhbhai A/c"] };
function has(text, want) { const r = P.parse(text, ctx), got = {}; Object.keys(want).forEach(k => { got[k] = r.o[k]; }); A.deepStrictEqual(got, want); return r; }

test("labelled message", () => {
  const r = has("*Client:* Rameshbhai Patel\nMobile: +91 98765 43210\nWork: Sale Deed\nProperty: Flat A-104, Sankalp, Bopal\nFees: 15,000/-\nAdvance: 5000 gpay neha\nDue: 5/1\nStaff: Aakash\nRemarks: old index copy awaited\ncall before visit",
    { client: "Rameshbhai Patel", mob: "9876543210", work: "Revenue Work", cat: "Registration Work", doc: "Sale Deed", task: "Sale Deed", prop: "Flat A-104, Sankalp, Bopal", fee: 15000, adv: 5000, mode: "Online", acct: "Neha A/c", due: "2027-01-05", person: "AAKASH THAKOR", remarks: "old index copy awaited\ncall before visit" });
  A.deepStrictEqual(r.bad, []);
});
test("sentence", () => has("Sale deed for Rameshbhai Patel, flat A-104 Sankalp due 5 Jan, fee 15000 advance 5000 cash to jalpaben 9876543210 assign to Utsav",
  { client: "Rameshbhai Patel", doc: "Sale Deed", prop: "flat A-104 Sankalp", fee: 15000, adv: 5000, mode: "Cash", by: "JALPABEN", due: "2027-01-05", mob: "9876543210", person: "UTSAV SONI", remarks: undefined }));
test("small letters", () => has("sureshbhai shah affidavit tomorrow fees 1.5k", { client: "Sureshbhai Shah", work: "Notary Work", doc: "Affidavit", due: "2026-12-31", fee: 1500, adv: undefined }));
test("short lines", () => has("Meena Joshi\nGift deed\n98250 12345\nSurvey no 123/4 Sanand\n20/01/2027", { client: "Meena Joshi", doc: "Gift Deed", mob: "9825012345", prop: "Survey no 123/4 Sanand", due: "2027-01-20", remarks: undefined }));
test("several labels on one line", () => has("Client: Hina Shah, Work: Affidavit, Fee: 500", { client: "Hina Shah", doc: "Affidavit", fee: 500 }));
test("Gujarati", () => has("નામ: રમેશભાઈ પટેલ\nમોબાઈલ: ૯૮૭૬૫૪૩૨૧૦\nકામ: વેચાણ દસ્તાવેજ\nફી: ૧૫૦૦૦", { client: "રમેશભાઈ પટેલ", mob: "9876543210", doc: "Sale Deed", fee: 15000 }));
test("cheque bounce is a work, not a cheque payment", () => has("Cheque bounce case for Dineshbhai, 3000 advance online satish a/c", { work: "Criminal Case", client: "Dineshbhai", adv: 3000, mode: "Online", acct: "Satish A/c" }));
test("'will' in a sentence is not a Will", () => has("Rameshbhai will come tomorrow", { task: "" }));
test("notarised rent agreement", () => has("Notary rent agreement for Hinaben", { work: "Notary Work", cat: "", doc: "Leave and License Agreement", client: "Hinaben" }));
test("agreement dates", () => has("Client: Hina\nWork: Rent agreement\nStart: 1/1/2027\nTerm: 2 years\nRent: 12000", { start: "2027-01-01", term: 2, unit: "y", rent: 12000 }));
test("inquiry", () => has("Inquiry for sale deed\nClient: Hina\nMobile: 9876543210", { work: "Inquiry", doc: "Sale Deed", client: "Hina" }));
test("ID numbers are read but never put in remarks", () => {
  const r = has("Affidavit for Hinaben, PAN ABCDE1234F, aadhaar 2345 6789 0123, spelling differs in school LC", { pan: "ABCDE1234F", aadh: "2345 6789 0123", client: "Hinaben" });
  A.match(r.o.remarks, /spelling differs/); A.doesNotMatch(r.o.remarks, /ABCDE|6789/);
});
test("values that make no sense are reported", () => A.deepStrictEqual(P.parse("Client: A\nWork: Will\nDue: 31/2/2027\nStaff: Nobody", ctx).bad, ["Due: 31/2/2027", "Staff: Nobody"]));
test("messages copied together", () => A.deepStrictEqual(
  P.split("[4:15 pm, 30/12/2026] Jalpaben: Sale deed for Rameshbhai\n[4:16 pm, 30/12/2026] Jalpaben: 9876543210\n[4:20 pm, 30/12/2026] Utsav: Affidavit\nClient: Hina\n30/12/26, 4:21 pm - Utsav: <Media omitted>"),
  ["Sale deed for Rameshbhai\n9876543210", "Affidavit\nClient: Hina"]));
test("all names exist in the lists of index.html", () => {
  const page = fs.readFileSync(path.join(__dirname, "../index.html"), "utf8"), D = eval("({" + /var DOCS=\{([\s\S]*?)\n  \};/.exec(page)[1] + "})");
  P.WORKS.forEach(w => { A.ok(page.includes("<option>" + w[1] + "</option>"), w[1]); if (w[3]) A.ok((D[w[2] || w[1]] || []).includes(w[3]), w[1] + " > " + w[3]); });
  Object.values(P.INQ_DOC).concat(Object.values(P.INQ_WORK)).forEach(x => A.ok(D.Inquiry.includes(x), x));
});
test("no regex lookbehind (older iPhones)", () => A.doesNotMatch(fs.readFileSync(path.join(__dirname, "../app/wa-parse.js"), "utf8"), /\(\?<[=!]/));
test("a web link or a question is not a client", () => { ["https://example.com/123", "Kem cho?"].forEach(t => has(t, { client: undefined, task: "" })); });
