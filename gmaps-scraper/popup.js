const $ = id => document.getElementById(id);
const leads = new Map(); // id -> lead
const rows = new Map();  // id -> <tr>
const waiting = new Map(); // new leads, already saved, about to appear one by one
let running = false;
let limited = false; // Maps gave no full data, only what the cards show

const mapsLink = l => "https://www.google.com/maps/search/?" +
  new URLSearchParams({ api: 1, query: l.name, ...(l.placeId && { query_place_id: l.placeId }) });

function link(href, text) {
  const a = document.createElement("a");
  Object.assign(a, { href, textContent: text, target: "_blank", rel: "noopener" });
  return a;
}

function showLead(id, lead) {
  leads.set(id, lead);
  let tr = rows.get(id);
  if (!tr) {
    tr = document.createElement("tr");
    tr.className = "new";
    rows.set(id, tr);
    $("rows").append(tr);
  }
  const detail = document.createElement("small");
  detail.textContent = [lead.category, lead.rating && `★ ${lead.rating}${lead.reviews && ` (${lead.reviews})`}`].filter(Boolean).join(" · ");
  const cells = [
    [lead.n],
    [link(mapsLink(lead), lead.name), detail],
    [lead.phone || "—"],
    [lead.address || "—"],
    [lead.email || (lead.website && !lead.emailDone ? "Checking…" : lead.emailFailed ? "Site unreachable" : "—")],
    [lead.website ? link(lead.website, lead.website.replace(/^https?:\/\/(www\.)?/i, "").split(/[/?#]/)[0]) : "—"],
  ];
  tr.replaceChildren(...cells.map(content => {
    const td = document.createElement("td");
    td.append(...content);
    return td;
  }));
}

/* Shows new leads one at a time, like cards arriving in Maps, and speeds up when many are waiting. */
let revealing = 0;
function reveal() {
  revealing ||= setInterval(() => {
    const box = $("scroller");
    const atEnd = box.scrollHeight - box.scrollTop - box.clientHeight < 90;
    const next = [...waiting].slice(0, Math.ceil(waiting.size / 20));
    for (const [id, lead] of next) {
      waiting.delete(id);
      showLead(id, lead);
      $("ticker").textContent = ["NEW", lead.name, lead.phone, lead.address].filter(Boolean).join("  ·  ");
    }
    refresh();
    if (atEnd) box.scrollTop = box.scrollHeight; // follow new rows unless the user scrolled up to read
    if (!waiting.size) { clearInterval(revealing); revealing = 0; }
  }, 30);
}

function refresh() {
  const all = [...leads.values()];
  $("cLeads").textContent = all.length;
  $("cPhones").textContent = all.filter(l => l.phone).length;
  $("cEmails").textContent = all.filter(l => l.email).length;
  $("cSites").textContent = all.filter(l => l.website).length;
  $("empty").hidden = all.length > 0;
  $("csv").disabled = $("clear").disabled = !all.length;
  $("toggle").textContent = running ? "Stop" : "Start";
  $("toggle").classList.toggle("on", running);
  const checking = all.filter(l => l.website && !l.emailDone).length;
  $("live").hidden = $("ticker").hidden = !running;
  $("progress").hidden = !running && !checking;
  $("status").textContent =
    (running ? "Scroll with your mouse wheel. Scraping goes on if this window closes." : all.length ? "Stopped. Your leads are saved." : "Ready.") +
    (limited ? " Limited data: Google's full details are missing, so addresses may be short." : "") +
    (checking ? ` Checking ${checking} site${checking > 1 ? "s" : ""}.` : "");
}

chrome.storage.onChanged.addListener((changes, area) => {
  if (area !== "local") return;
  if (changes.running) running = !!changes.running.newValue;
  if (changes.limited) limited = !!changes.limited.newValue;
  // Chrome lists changes by key, so sort them back into Maps order.
  const changed = Object.entries(changes).filter(([id]) => id.startsWith("0x")).sort((a, b) => a[1].newValue?.n - b[1].newValue?.n);
  for (const [id, { newValue }] of changed) {
    if (!newValue) { rows.get(id)?.remove(); rows.delete(id); leads.delete(id); waiting.delete(id); }
    else if (leads.has(id)) showLead(id, newValue);
    else waiting.set(id, newValue);
  }
  if (waiting.size) reveal();
  else refresh();
});

$("toggle").onclick = async () => {
  const start = !running;
  await chrome.storage.local.set({ running: start });
  if (!start) return;
  chrome.runtime.sendMessage({ type: "RETRY" });
  const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
  if (!/^https:\/\/www\.google\.com\/maps/.test(tab?.url || "")) return chrome.tabs.create({ url: "https://www.google.com/maps" });
  // A Maps tab opened before the install has no scraper in it yet; a reload adds it.
  chrome.tabs.sendMessage(tab.id, { type: "START" }).catch(() => chrome.tabs.reload(tab.id));
};

// A second click confirms; a system dialog could close the popup.
$("clear").onclick = () => {
  const button = $("clear");
  if (button.classList.toggle("sure")) {
    button.textContent = `Delete ${leads.size + waiting.size}?`;
    setTimeout(() => { button.classList.remove("sure"); button.textContent = "Clear"; }, 4000);
  } else {
    button.textContent = "Clear";
    chrome.runtime.sendMessage({ type: "CLEAR" });
  }
};

function toCsv(list) {
  const cell = (v, isPhone) => {
    v = String(v ?? "");
    if (!isPhone && /^[=+@\t-]/.test(v)) v = "'" + v; // stops a listing's text from running as an Excel formula
    return `"${v.replace(/"/g, '""')}"`;
  };
  const head = ["Name", "Phone no.", "Address", "Email", "Website", "Category", "Rating", "Reviews", "Maps link"];
  const body = list.map(l => [cell(l.name), cell(l.phone, true),
    ...[l.address, l.email, l.website, l.category, l.rating, l.reviews, mapsLink(l)].map(v => cell(v))]);
  return "\uFEFF" + [head, ...body].map(r => r.join(",")).join("\r\n");
}

$("csv").onclick = () => {
  const url = URL.createObjectURL(new Blob([toCsv([...leads.values(), ...waiting.values()])], { type: "text/csv" }));
  Object.assign(document.createElement("a"), { href: url, download: `gmaps_leads_${new Date().toISOString().slice(0, 19).replace(/[T:]/g, "-")}.csv` }).click();
  setTimeout(() => URL.revokeObjectURL(url), 60000);
};

chrome.storage.local.get(null).then(all => {
  running = !!all.running;
  limited = !!all.limited;
  Object.entries(all).filter(([id]) => id.startsWith("0x")).sort((a, b) => a[1].n - b[1].n).forEach(([id, l]) => showLead(id, l));
  refresh();
  $("scroller").scrollTop = $("scroller").scrollHeight;
  chrome.runtime.sendMessage({ type: "WAKE" });
});
