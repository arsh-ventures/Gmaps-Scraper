/* Run: node unit.js  -  place.json is one recorded Google Maps place, cut to the fields we read (recording from github.com/gosom/google-maps-scraper, MIT). */
const assert = require("assert"), fs = require("fs"), path = require("path");
const vm = require("vm");
const { parseBatch } = require("../gmaps-scraper/parser.js");
const { findEmails, contactPages, allowed } = require("../gmaps-scraper/emails.js");
const place = JSON.parse(fs.readFileSync(path.join(__dirname, "place.json"), "utf8").replace(/^\)\]\}'/, ""))[6];

const oldLayout = [["q", [null, Array(14).fill(null).concat([place])]]];
const newLayout = []; newLayout[64] = [[null, place]];
for (const layout of [oldLayout, newLayout]) {
  const raw = ")]}'\n" + JSON.stringify(layout);
  for (const text of [raw, JSON.stringify({ c: 0, d: raw }) + '/*""*/']) {
    const [l, ...rest] = parseBatch(text);
    assert.equal(rest.length, 0);
    assert.equal(l.name, "Kipriakon");
    assert.equal(l.phone, "+357 25 101555");
    assert.equal(l.address, "Old port, Limassol 3042");
    assert.equal(l.rating, 4.2);
    assert.equal(l.reviews, 396);
    assert.equal(l.id, "0x14e732fd76f0d90d:0xe5415928d6702b47");
  }
}
const noPhone = [...place]; noPhone[178] = null; noPhone[7] = ["javascript:alert(1)"];
const [bare] = parseBatch(JSON.stringify([[null, noPhone]]));
assert.deepEqual([bare.phone, bare.website, bare.address], ["", "", "Old port, Limassol 3042"]);
for (const junk of ["", "<html>", "null", "{}", '{"d":null}', ")]}'\n[]"]) assert.deepEqual(parseBatch(junk), []);

assert.deepEqual(findEmails('<a href="mailto:Info@Shop.com?subject=x">x</a> other@else.com'), ["info@shop.com"]);
assert.deepEqual(findEmails("<p>mail&#64;clinic.in</p><img src='a@2x.png'>"), ["mail@clinic.in"]);
assert.deepEqual(findEmails("<script>var a='theme@dev.com'</script><p>none</p>"), []);
assert.deepEqual(findEmails('<script type="application/ld+json">{"email":"a@b.co"}</script>'), ["a@b.co"]);
const cf = [0x2a, ...[..."hi@shop.com"].map(c => c.charCodeAt() ^ 0x2a)].map(n => n.toString(16).padStart(2, "0")).join("");
assert.deepEqual(findEmails(`<a class="__cf_email__" data-cfemail="${cf}">[email protected]</a>`), ["hi@shop.com"]);
assert.deepEqual(findEmails("you@example.com 0123456789abcdef0123456789@o1.ingest.sentry.io"), []);
for (const file of ["/f/inter@latest.woff2", "clip@2x.mp4", "logo@2x.jfif", "font@1x.woff"]) assert.deepEqual(findEmails(`<a href="${file}">`), [], file);
const designer = '<a href="mailto:dev@agency.com">Site by</a> <p>care@shop.in</p>';
assert.deepEqual(findEmails(designer, "shop.in"), ["care@shop.in"]);
assert.deepEqual(findEmails(designer, "pune.shop.in"), ["care@shop.in"]);
assert.deepEqual(findEmails(designer, "other.in"), ["dev@agency.com"]);
const t = Date.now(); findEmails("a".repeat(2e6)); findEmails("<script>".repeat(2e5)); contactPages("<a href=".repeat(2e5), "https://a.com/"); contactPages("<a href=x>".repeat(2e5), "https://a.com/"); assert(Date.now() - t < 3000, "slow regex " + (Date.now() - t));
assert.deepEqual(contactPages('<a href="/about">About</a><a href="contact-us">Reach</a><a href="https://other.com/contact">c</a>', "https://www.a.com/"),
  ["https://www.a.com/contact-us", "https://www.a.com/about"]);
for (const bad of ["http://192.168.1.1/", "http://localhost/", "http://[::1]/", "http://router/", "http://nas.local/", "https://m.facebook.com/x", "https://wa.me/1", "https://www.justdial.com/a", "https://maps.google.com/x", "https://www.lybrate.com/a"]) assert(!allowed(bad), bad);
for (const ok of ["https://max.com/", "https://sites.google.com/view/clinic", "https://a.co.in/", "https://x.xn--p1ai/"]) assert(allowed(ok), ok);
const regexMs = Date.now() - t;

/* Runs the real service worker against a fake Chrome and a fake web. */
function worker(fetch) {
  const store = {}, listeners = [], event = { addListener() {} }, dir = path.join(__dirname, "../gmaps-scraper/");
  const chrome = {
    storage: { local: { get: async () => ({ ...store }), set: async o => { Object.assign(store, o); }, clear: async () => { for (const k in store) delete store[k]; } } },
    action: { setBadgeText() {} },
    runtime: { onStartup: event, onInstalled: event, onMessage: { addListener: f => listeners.push(f) } },
  };
  const ctx = vm.createContext({ chrome, fetch, URL, AbortSignal, importScripts: f => vm.runInContext(fs.readFileSync(dir + f, "utf8"), ctx) });
  vm.runInContext(fs.readFileSync(dir + "background.js", "utf8"), ctx);
  return { store, send: async msg => { listeners.forEach(f => f(msg)); await new Promise(r => setTimeout(r, 30)); } };
}
const html = (url, body) => ({ ok: true, url, headers: { get: () => "text/html" }, text: async () => body });
const lead = (n, fields) => ({ id: "0x1:0x" + n, name: "L" + n, phone: "", address: "", website: "", category: "", rating: "", reviews: "", placeId: "", ...fields });

(async () => {
  let visits = 0;
  let w = worker(async u => { visits++; return html(u, `<a href="mailto:${new URL(u).searchParams.get("id")}@clinic.in">`); });
  await w.send({ type: "LEADS", leads: ["id=one&utm_source=a", "id=two", "utm_source=maps&id=one#x", "id=two&gclid=9"].map((q, i) => lead(i, { website: "https://group.in/b.php?" + q })) });
  assert.deepEqual([0, 1, 3].map(i => w.store["0x1:0x" + i].email), ["one@clinic.in", "two@clinic.in", "two@clinic.in"]);

  let up = false;
  w = worker(async u => { if (!up) throw new TypeError("Failed to fetch"); return html(u, '<a href="mailto:a@shop.in">'); });
  await w.send({ type: "LEADS", leads: [lead(1, { website: "https://shop.in/" })] });
  assert.equal(w.store["0x1:0x1"].emailFailed, true);
  up = true;
  await w.send({ type: "RETRY" });
  assert.deepEqual([w.store["0x1:0x1"].email, w.store["0x1:0x1"].emailFailed], ["a@shop.in", false]);

  // Full Maps data replaces short card data, and a later card never replaces it back.
  const card = lead(1, { address: "FC Road", phone: "0201", category: "Clinic" });
  w = worker(async () => { throw new Error(); });
  await w.send({ type: "LEADS", leads: [card] });
  assert.equal(w.store["0x1:0x1"].address, "FC Road");
  await w.send({ type: "LEADS", leads: [lead(1, { full: true, address: "12 FC Road, Pune 411004", phone: "+91 201" })] });
  await w.send({ type: "LEADS", leads: [card] });
  const { address, phone, category, n } = w.store["0x1:0x1"];
  assert.deepEqual([address, phone, category, n], ["12 FC Road, Pune 411004", "+91 201", "Clinic", 1]);
  console.log("unit: all passed", regexMs + "ms regex");
})();
