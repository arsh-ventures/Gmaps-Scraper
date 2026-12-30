/* Reads the results list card by card, in the order Maps shows it, while you scroll. */
let running = false;
let query = null;
const batch = new Map(); // id -> full lead from Maps' own data, for the current search
const sent = new Map();  // id -> what was last reported for it

/* Marks leads as reported and sends them. When stopped it only marks them, so a tab
   reports its old results only when Start is clicked for that tab. */
function report(leads) {
  const fresh = leads.filter(lead => {
    const sig = lead.full ? "full" : JSON.stringify(lead);
    if (sent.get(lead.id) === sig) return false;
    sent.set(lead.id, sig);
    return true;
  });
  if (!running || !fresh.length) return;
  chrome.runtime.sendMessage({ type: "LEADS", leads: fresh }).catch(() => {});
  // Cards on screen but no full data: Google changed its format or blocked us, so the popup warns.
  chrome.storage.local.set({ limited: !batch.size });
}

function scanCards() {
  const leads = [];
  for (const link of document.querySelectorAll('[role="feed"] a[href*="/maps/place/"]')) {
    const id = cardId(link);
    if (!id || sent.get(id) === "full") continue;
    const lead = batch.get(id) || parseCard(link);
    if (lead) leads.push(lead);
  }
  report(leads);
}

document.addEventListener("gmaps-leads-batch", e => {
  const cut = e.detail.indexOf("\n");
  const q = new URL(e.detail.slice(0, cut), location.href).searchParams.get("q");
  if (q !== query) { batch.clear(); query = q; }
  const leads = parseBatch(e.detail.slice(cut + 1));
  for (const lead of leads) batch.set(lead.id, lead);
  // Cards set the pace. This catches places that get no card, such as a search with a single result.
  setTimeout(() => report(leads), 1500);
});

let timer = 0;
const observer = new MutationObserver(() => {
  timer ||= setTimeout(() => {
    timer = 0;
    if (!chrome.runtime?.id) return observer.disconnect(); // the extension was reloaded or removed
    scanCards();
  }, 50);
});
observer.observe(document, { childList: true, subtree: true });

function collectLoaded() {
  running = true;
  sent.clear();
  scanCards();
  report([...batch.values()]);
}

chrome.storage.local.get("running").then(r => { if (r.running) collectLoaded(); });
chrome.storage.onChanged.addListener((changes, area) => {
  if (area === "local" && changes.running) running = !!changes.running.newValue;
});
chrome.runtime.onMessage.addListener((msg, _sender, respond) => {
  if (msg.type !== "START") return;
  collectLoaded();
  respond(true);
});
