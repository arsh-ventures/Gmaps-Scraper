/* Run: node e2e.js  -  loads the extension in Chromium against a fake Google Maps and fake business sites. */
const assert = require("assert"), fs = require("fs"), os = require("os"), path = require("path");
const http = require("http"), https = require("https"), { execSync } = require("child_process");
const { chromium } = require("playwright");
const EXT = path.join(__dirname, "../gmaps-scraper"), tmp = fs.mkdtempSync(path.join(os.tmpdir(), "gm-"));
execSync(`openssl req -x509 -newkey rsa:2048 -nodes -keyout ${tmp}/k -out ${tmp}/c -days 2 -subj /CN=www.google.com 2>/dev/null`);
const base = JSON.parse(fs.readFileSync(path.join(__dirname, "place.json"), "utf8").replace(/^\)\]\}'/, ""))[6];
const fid = n => `0x14e732fd76f0d90d:0x${(0x1000 + n).toString(16)}`;
const mk = (n, name, phone, addr, site) => { const p = [...base]; p[10] = fid(n); p[11] = name; p[39] = addr; p[178] = phone ? [[phone, [[phone, 1], ["+91 " + phone, 2]]]] : null; p[7] = site ? [site] : null; p[78] = "ChIJ" + n; return p; };
const batches = {
  1: [mk(1, "Smile Dental", "98765 43210", "12 MG Road, Pune, Maharashtra 411001", "http://smile.test/"), mk(2, "<img src=x onerror=alert(1)>", "", "Shop 4, FC Road, Pune 411004", "http://contact.test/")],
  2: [mk(3, "=HYPERLINK(1)", "20 2553 0000", "Baner, Pune 411045", "http://down.test/"), mk(4, "Same Site Branch", "20 1111 2222", "Aundh, Pune 411007", "http://smile.test/?utm_source=maps")],
  3: [mk(5, "Late Clinic", "20 3333 4444", "Kothrud, Pune 411038", "https://www.facebook.com/late")],
};
const wrap = b => ")]}'\n" + JSON.stringify(Object.assign([], { 64: b.map(p => [null, p]) }));
const card = `<div><a class="hfpxzc" aria-label="Card Only Clinic" href="https://www.google.com/maps/place/X/data=!4m7!1s${fid(9)}!8m2!19sChIJ9"></a><div class="W4Efsd"><span role="img" aria-label="4.7 stars">4.7(12)</span></div><div class="W4Efsd"><div class="W4Efsd"><span>Dentist</span><span> · <span></span></span><span> · <span>7 Card Street</span></span></div><div class="W4Efsd"><span>Open ⋅ Closes 8 pm</span><span> · <span class="UsdlK">099999 11111</span></span></div></div></div>
<div><a aria-label="No Address Card" href="https://www.google.com/maps/place/Y/data=!1s${fid(8)}!8m2"></a><div class="W4Efsd"><span>No reviews</span></div><div class="W4Efsd"><div class="W4Efsd"><span>Dentist</span></div><div class="W4Efsd"><span> · <span class="UsdlK">088888 22222</span></span></div></div></div>`;
const page = `<title>Maps</title><div role="feed">${card}</div><script>
let n=1; window.more=()=>{const k=n++; const u='/search?tbm=map&q=dentist&n='+k;
 if(k===2) return fetch(u).then(r=>r.text()).then(t=>window.got=t.length);
 return new Promise(ok=>{const x=new XMLHttpRequest;x.open('GET',u);if(k===1)x.responseType='arraybuffer';x.onload=()=>ok(document.querySelector('[role=feed]').append(document.createElement('div')));x.send()})}; more()</script>`;
const g = https.createServer({ key: fs.readFileSync(tmp + "/k"), cert: fs.readFileSync(tmp + "/c") }, (q, r) => {
  const n = new URL(q.url, "https://x").searchParams.get("n");
  r.setHeader("content-type", n ? "application/json" : "text/html; charset=utf-8"); r.end(n ? (q.headers.referer.includes("BROKEN") ? "new format" : wrap(batches[n] || [])) : page);
}).listen(0);
const hits = []; let down = true;
const w = http.createServer((q, r) => {
  hits.push(q.headers.host + q.url); r.setHeader("content-type", "text/html");
  if (q.headers.host === "down.test") return down ? q.socket.destroy() : r.end("<p>back@down.test</p>");
  if (q.headers.host === "smile.test") return r.end('<a href="mailto:hello@smile.test">m</a>');
  r.end(q.url === "/contact" ? "<p>team@contact.test</p>" : '<a href="/contact">Contact</a>');
}).listen(0);

(async () => {
  const ctx = await chromium.launchPersistentContext(tmp + "/p", { channel: "chromium", viewport: { width: 620, height: 480 }, args: [
    `--disable-extensions-except=${EXT}`, `--load-extension=${EXT}`, "--no-proxy-server", "--ignore-certificate-errors",
    `--host-resolver-rules=MAP www.google.com:443 127.0.0.1:${g.address().port}, MAP *.test:80 127.0.0.1:${w.address().port}, MAP * ~NOTFOUND`] });
  const errors = [];
  const watch = (p, tag) => { p.on("pageerror", e => errors.push(tag + ": " + e.message)); p.on("console", m => m.type() === "error" && !/Failed to load resource/.test(m.text()) && errors.push(tag + ": " + m.text())); };
  const sw = ctx.serviceWorkers()[0] || await ctx.waitForEvent("serviceworker"); watch(sw, "sw");
  assert.match(await sw.evaluate(() => chrome.action.getPopup({})), /popup\.html$/);
  const url = `chrome-extension://${new URL(sw.url()).host}/popup.html`;
  const openPanel = async () => { const p = await ctx.newPage(); watch(p, "panel"); await p.goto(url);
    // In this test the popup is a tab, so point "active tab" at the Maps tab.
    await p.evaluate(() => { const q = chrome.tabs.query.bind(chrome.tabs); chrome.tabs.query = async () => (await q({})).filter(t => t.url?.includes("search/" + (window.active || "dentist"))); }); return p; };
  const maps = await ctx.newPage(); watch(maps, "maps");
  await maps.goto("https://www.google.com/maps/search/dentist"); 
  let panel = await openPanel();
  const table = () => panel.$$eval("#rows tr", trs => Object.fromEntries(trs.map(t => { const c = [...t.cells].map(x => x.innerText); return [c[1].split("\n")[0], c.slice(2)]; })));
  const until = async (fn, what) => { for (let i = 0; i < 60; i++) { if (await fn()) return; await panel.waitForTimeout(100); } assert.fail("timeout: " + what + " " + JSON.stringify(await table())); };
  const count = async n => until(async () => Object.keys(await table()).length === n, n + " rows");
  const step = s => console.log("ok -", s);

  const other = await ctx.newPage(); await other.goto("https://www.google.com/maps/search/OTHER"); await other.evaluate(() => more()); await other.evaluate(() => more());
  await panel.waitForTimeout(1900); assert.deepEqual(await table(), {}); step("nothing is collected before Start");
  await panel.click("#toggle"); await count(4);
  let t = await table();
  assert.deepEqual(t["Smile Dental"].slice(0, 2), ["+91 98765 43210", "12 MG Road, Pune, Maharashtra 411001"]);
  assert.deepEqual(t["Card Only Clinic"].slice(0, 2), ["099999 11111", "7 Card Street"]);
  assert.deepEqual(t["No Address Card"].slice(0, 2), ["088888 22222", "—"]);
  assert(t["<img src=x onerror=alert(1)>"]); assert.match(await panel.$eval("#rows", b => [...b.rows].find(r => r.innerText.includes("No Address Card")).innerText), /Dentist/);
  await other.evaluate(() => document.body.append("x")); await panel.waitForTimeout(700); await count(4); await other.close();
  assert(!(await panel.textContent("#status")).includes("Limited")); step("Start collects results on screen in this tab only, phone and address in their own columns");
  await maps.evaluate(() => more()); await count(6); assert(await maps.evaluate(() => window.got > 0)); step("scrolling adds leads live; Maps still gets its own data");
  await until(async () => !(await panel.textContent("#status")).includes("Checking"), "emails done"); t = await table();
  assert.equal(t["Smile Dental"][2], "hello@smile.test"); assert.equal(t["Same Site Branch"][2], "hello@smile.test");
  assert.equal(t["<img src=x onerror=alert(1)>"][2], "team@contact.test"); assert.equal(t["=HYPERLINK(1)"][2], "Site unreachable");
  assert.equal(hits.filter(h => h.startsWith("smile")).length, 1); step("emails: home page, contact page, dead site, shared site visited once");
  assert(await panel.$eval("#scroller", b => b.scrollWidth <= b.clientWidth && b.scrollHeight > b.clientHeight)); step("all columns fit without sideways scrolling");
  await panel.screenshot({ path: process.env.SHOT || tmp + "/s.png" });
  await panel.click("#toggle"); await maps.evaluate(() => more()); await panel.waitForTimeout(1900); await count(6); assert.equal(await sw.evaluate(() => chrome.action.getBadgeText({})), "6"); step("Stop stops; toolbar icon shows the count");
  down = false; await panel.click("#toggle"); await count(7); await until(async () => (await table())["=HYPERLINK(1)"][2] === "back@down.test", "retry"); assert.equal((await table())["Late Clinic"][2], "—"); step("Start again keeps old leads, adds what loaded meanwhile, retries dead sites");
  await maps.reload(); await panel.waitForTimeout(1000); await count(7); await panel.close(); panel = await openPanel(); await count(7);
  assert.equal(await panel.textContent("#toggle"), "Stop"); assert.equal(Object.keys(await table())[0], await panel.$eval("#rows tr:first-child a", a => a.textContent)); step("no duplicates after a Maps reload; popup reopens with its data");
  const [dl] = await Promise.all([panel.waitForEvent("download"), panel.click("#csv")]);
  const csv = fs.readFileSync(await dl.path(), "utf8"); assert.match(dl.suggestedFilename(), /^gmaps_leads_.*\.csv$/);
  assert(csv.includes('"Smile Dental","+91 98765 43210","12 MG Road, Pune, Maharashtra 411001","hello@smile.test","http://smile.test/"')); assert(csv.includes(`"'=HYPERLINK(1)"`)); assert.equal(csv.split("\r\n").length, 8); step("CSV");
  await panel.click("#clear"); await panel.waitForTimeout(200); await count(7); assert.equal(await panel.textContent("#clear"), "Delete 7?"); await panel.click("#clear"); await count(0); assert.equal(await panel.textContent("#toggle"), "Start"); assert(await panel.isVisible("#empty")); step("Clear asks once, then clears");
  if (process.env.SHOT) await panel.screenshot({ path: process.env.SHOT.replace(".png", "-empty.png") });
  // Tabs opened before the install have no scraper: simulated by a PING that finds no receiver.
  await maps.evaluate(() => { window.stale = true; });
  await panel.evaluate(() => { const send = chrome.tabs.sendMessage; chrome.tabs.sendMessage = (id, m) => send.call(chrome.tabs, id, m, { frameId: 999 }); });
  await panel.click("#toggle"); await until(() => maps.evaluate(() => !window.stale).catch(() => false), "tab reload"); await count(4); step("Start reloads a Maps tab that has no scraper in it");
  await maps.goto("https://www.google.com/maps/search/BROKEN"); await until(async () => (await panel.textContent("#status")).includes("Limited data"), "limited warning"); step("warns when Maps' full data is missing");
  assert.deepEqual(errors, []); step("no console errors");
  await ctx.close(); process.exit(0);
})().catch(e => { console.error("FAIL", e.message); process.exit(1); });
