/* Service worker: the only writer of leads. One storage key per lead, so a new batch never rewrites the rest. */
importScripts("emails.js");

const leads = new Map(); // Google feature ID -> lead
const ready = chrome.storage.local.get(null).then(all => {
  const saved = Object.entries(all).filter(([key]) => key.startsWith("0x")).sort((a, b) => a[1].n - b[1].n);
  for (const [id, lead] of saved) leads.set(id, lead);
  showCount();
  findMissingEmails();
});

const stop = () => chrome.storage.local.set({ running: false });
chrome.runtime.onStartup.addListener(stop);
chrome.runtime.onInstalled.addListener(stop);

const filled = o => Object.fromEntries(Object.entries(o).filter(([, v]) => v !== ""));

// The count on the toolbar icon keeps showing progress while the popup is closed.
const showCount = () => chrome.action.setBadgeText({ text: leads.size ? String(leads.size) : "" });

function addLeads(incoming) {
  const changed = {};
  for (const lead of incoming) {
    const old = leads.get(lead.id) || { n: leads.size + 1, email: "", emailDone: false };
    // Maps' own data beats what a card shows; a card only fills gaps.
    const next = { ...old, ...lead, ...filled(old), ...(lead.full ? filled(lead) : {}) };
    if (JSON.stringify(next) === JSON.stringify(leads.get(lead.id))) continue;
    leads.set(lead.id, next);
    changed[lead.id] = next;
  }
  chrome.storage.local.set(changed);
  showCount();
  findMissingEmails();
}

const busy = new Set();
const sites = new Map(); // website -> promise, so branches that share a site cost one visit

function findMissingEmails() {
  for (const [id, lead] of leads) {
    if (busy.size >= 10) return;
    if (!lead.website || lead.emailDone || busy.has(id)) continue;
    busy.add(id);
    // Only tracking tags are dropped: "?id=2" can be a different business.
    const site = lead.website.replace(/#.*|(?<=[?&])(utm_\w+|gclid|fbclid)=[^&#]*/gi, "").replace(/[?&]+$/, "");
    if (!sites.has(site)) sites.set(site, siteEmails(lead.website));
    sites.get(site).then(email => {
      busy.delete(id);
      const now = leads.get(id); // gone if the user cleared the list meanwhile
      if (now) {
        const next = { ...now, email: email || "", emailDone: true, emailFailed: email === null };
        leads.set(id, next);
        chrome.storage.local.set({ [id]: next });
      }
      findMissingEmails();
    });
  }
}

/* Each Start gives unreachable websites another try. */
function retryFailed() {
  sites.clear();
  const changed = {};
  for (const [id, lead] of leads) {
    if (lead.emailFailed) leads.set(id, changed[id] = { ...lead, emailDone: false, emailFailed: false });
  }
  chrome.storage.local.set(changed);
  findMissingEmails();
}

chrome.runtime.onMessage.addListener(msg => {
  ready.then(() => {
    if (msg.type === "LEADS") addLeads(msg.leads);
    if (msg.type === "RETRY") retryFailed();
    if (msg.type === "CLEAR") { leads.clear(); sites.clear(); chrome.storage.local.clear(); showCount(); }
    // "WAKE" needs no code: any message starts this worker, which then resumes unfinished email lookups.
  });
});
