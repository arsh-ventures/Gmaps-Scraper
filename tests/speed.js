/* Run: node speed.js [extension folder]  -  scrolls 1000 fake businesses past the extension and times the popup. */
const fs = require("fs"), os = require("os"), path = require("path"), http = require("http"), https = require("https"), { execSync } = require("child_process");
const { chromium } = require("playwright");
const EXT = path.resolve(process.argv[2] || path.join(__dirname, "../gmaps-scraper")), tmp = fs.mkdtempSync(path.join(os.tmpdir(), "gm-"));
const html = fs.readdirSync(EXT).find(f => f.endsWith(".html")), start = html && fs.readFileSync(path.join(EXT, html), "utf8").includes("btnStart") ? "#btnStart" : "#toggle";
execSync(`openssl req -x509 -newkey rsa:2048 -nodes -keyout ${tmp}/k -out ${tmp}/c -days 2 -subj /CN=www.google.com 2>/dev/null`);
const base = JSON.parse(fs.readFileSync(path.join(__dirname, "place.json"), "utf8").replace(/^\)\]\}'/, ""))[6];
const fid = i => `0x1:0x${(i + 1).toString(16)}`;
const place = i => { const p = [...base]; p[10] = fid(i); p[11] = "Business " + i; p[39] = `${i} MG Road, Pune 411001`; p[7] = [`http://s${i}.test/`]; return p; };
const page = `<title>Maps</title><div role="feed"></div><script>
const fid=i=>'0x1:0x'+(i+1).toString(16);
window.more=async k=>{await new Promise(ok=>{const x=new XMLHttpRequest;x.open('GET','/search?tbm=map&q=d&n='+k);x.onload=ok;x.send()});
 for(let i=k*20;i<k*20+20;i++){const d=document.createElement('div');d.className='Nv2PK';d.innerHTML='<a class="hfpxzc" aria-label="Business '+i+'" href="/maps/place/X/data=!1s'+fid(i)+'!8m2"></a><div class="qBF1Pd">Business '+i+'</div><div class="W4Efsd"><div class="W4Efsd"><span>Dentist</span><span> · <span>'+i+' MG Road</span></span></div><div class="W4Efsd"><span class="UsdlK">020 '+i+'</span></div></div>';document.querySelector('[role=feed]').append(d);if(i%4===3)await new Promise(r=>setTimeout(r))}}</script>`;
const g = https.createServer({ key: fs.readFileSync(tmp + "/k"), cert: fs.readFileSync(tmp + "/c") }, (q, r) => {
  const n = new URL(q.url, "https://x").searchParams.get("n"); r.setHeader("content-type", n ? "application/json" : "text/html; charset=utf-8");
  r.end(n ? ")]}'\n" + JSON.stringify(Object.assign([], { 64: Array.from({ length: 20 }, (_, j) => [null, place(n * 20 + j)]) })) : page); }).listen(0);
const w = http.createServer((q, r) => setTimeout(() => { r.setHeader("content-type", "text/html"); r.end(`<a href="mailto:hi@${q.headers.host}">m</a>`); }, 300)).listen(0);
(async () => {
  const ctx = await chromium.launchPersistentContext(tmp + "/p", { channel: "chromium", viewport: { width: 620, height: 480 }, args: [`--disable-extensions-except=${EXT}`, `--load-extension=${EXT}`, "--no-proxy-server", "--ignore-certificate-errors",
    `--host-resolver-rules=MAP www.google.com:443 127.0.0.1:${g.address().port}, MAP *.test:80 127.0.0.1:${w.address().port}, MAP * ~NOTFOUND`] });
  const sw = ctx.serviceWorkers()[0] || await ctx.waitForEvent("serviceworker");
  const maps = await ctx.newPage(); await maps.goto("https://www.google.com/maps/search/d"); const pop = await ctx.newPage(); await pop.goto(`chrome-extension://${new URL(sw.url()).host}/${html}`);
  await pop.evaluate(() => { const q = chrome.tabs.query.bind(chrome.tabs); chrome.tabs.query = async () => (await q({})).filter(t => t.url?.includes("/maps/")); });
  await pop.click(start); await pop.waitForTimeout(300);
  const rows = () => pop.$$eval("tbody tr:not(.emptyrow)", t => t.length), until = async (n, max) => { const t = Date.now(); while (await rows() < n && Date.now() - t < max) await pop.waitForTimeout(10); return Date.now() - t; };
  let t = Date.now(); await maps.evaluate(() => more(0)); await until(1, 5000); const first = Date.now() - t, steps = new Set(); while (await rows() < 20) { steps.add(await rows()); await pop.waitForTimeout(5); } console.log("first row", first, "ms; first 20 rows", Date.now() - t, "ms, in", steps.size + 1, "steps");
  t = Date.now(); await maps.evaluate(async () => { for (let k = 1; k < 50; k++) await more(k); }); const scrolled = Date.now() - t; await until(1000, 20000);
  console.log("1000 cards scrolled in", scrolled, "ms; all rows shown", Date.now() - t, "ms; rows:", await rows());
  if (start === "#toggle") {
    const names = await pop.$$eval("#rows a[href*='/maps/search']", a => a.map(x => x.textContent)); require("assert").deepEqual(names, Array.from({ length: 1000 }, (_, i) => "Business " + i)); console.log("rows are in exact Maps order");
    const [dl] = await Promise.all([pop.waitForEvent("download"), pop.click("#csv")]); const lines = fs.readFileSync(await dl.path(), "utf8").split("\r\n"); require("assert").equal(lines.length, 1001); console.log("CSV has 1000 leads:", lines[1000].slice(0, 90));
    t = Date.now(); while (await pop.textContent("#cEmails") !== "1000" && Date.now() - t < 60000) await pop.waitForTimeout(200); console.log("all emails after another", Date.now() - t, "ms:", await pop.textContent("#cEmails")); }
  const cells = await pop.$$eval("tbody tr", t => t.slice(0, 2).map(r => r.innerText.replace(/\s+/g, " "))); console.log(cells);
  if (process.env.SHOT) await pop.screenshot({ path: process.env.SHOT });
  await ctx.close(); process.exit(0);
})().catch(e => { console.error("FAIL", e.message); process.exit(1); });
