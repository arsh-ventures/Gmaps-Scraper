/* Finds public email addresses on a business website. */
const EMAIL = /[a-z0-9._+-]{1,64}@(?:[a-z0-9-]{1,63}\.){1,4}[a-z]{2,24}(?![a-z0-9])/gi;
const JUNK = /\.(png|jpe?g|jfif|gif|webp|svg|avif|ico|bmp|css|js|json|map|woff|ttf|otf|eot|webm|mov|pdf|html?|php)$|^[0-9a-f]{20,}@|@(.*\.)?(sentry(-next)?\.|wixpress\.|example\.|domain\.|yourdomain\.|yoursite\.|mysite\.|godaddy\.com$|email\.com$)/i;
// Their pages show the platform's own address, not the business's. Google Sites holds real business sites.
const PLATFORM = /^(?!sites\.google\.com$)(.*\.)?(facebook|instagram|whatsapp|youtube|linkedin|twitter|x|tiktok|linktr|google|justdial|practo|indiamart|sulekha|tripadvisor|zomato|swiggy|yelp|booking|lybrate|magicpin|dineout|quikr|urbancompany|yellowpages|foursquare|pinterest|opentable|ubereats|doordash|wa|t|goo)\.(com|in|co\.in|me|ee|gl)$/i;

function cfDecode(hex) { // Cloudflare hides addresses by XOR with the first byte
  const bytes = hex.match(/../g).map(h => parseInt(h, 16));
  return bytes.slice(1).map(b => String.fromCharCode(b ^ bytes[0])).join("");
}

/* Drops scripts and styles (they hold theme authors' emails) but keeps business data in ld+json. */
function visible(html) {
  const [first, ...rest] = html.split(/<(?:script|style)\b/i);
  return [first, ...rest.map(part => {
    if (/ld\+json/i.test(part.slice(0, 200))) return part;
    const end = part.search(/<\/(?:script|style)/i);
    return end < 0 ? "" : part.slice(end);
  })].join(" ");
}

/* The site's own domain wins, then clickable addresses, then plain text. */
function findEmails(html, site = "") {
  const text = visible(html)
    .replace(/&#(x[0-9a-f]{1,4}|\d{1,5});/gi, (_, n) => String.fromCharCode(+(/^x/i.test(n) ? "0" + n : n)))
    .replace(/%20|\\u003[ce]|\\[nrt]/gi, " ")
    .replace(/%40/g, "@");
  const pick = s => [...new Set((s.match(EMAIL) || [])
    .map(e => e.toLowerCase().replace(/^[.+-]+/, ""))
    .filter(e => !e.startsWith("@") && !JUNK.test(e)))];
  const hidden = [...html.matchAll(/(?:data-cfemail="|email-protection#)((?:[0-9a-f]{2}){6,})/gi)].map(m => cfDecode(m[1]));
  const linked = [...text.matchAll(/mailto:([^"'?>]+)/gi)].map(m => m[1]);
  const sure = pick([...hidden, ...linked].join(" "));
  const all = [...new Set([...sure, ...pick(text)])];
  const own = all.filter(e => {
    const domain = e.split("@")[1];
    return `.${site}`.endsWith(`.${domain}`) || domain.endsWith(`.${site}`);
  });
  return (own.length ? own : sure.length ? sure : all).slice(0, 3);
}

const host = url => new URL(url).hostname.replace(/^www\./, "");

function contactPages(html, base) {
  const pages = new Map();
  for (const m of html.matchAll(/<a\s([^<>]{1,1000})>/gi)) {
    const href = m[1].match(/href\s*=\s*["']?([^"'\s]+)/i)?.[1];
    if (!href) continue;
    const label = html.slice(m.index + m[0].length, m.index + m[0].length + 300).split(/<\/a/i)[0];
    const words = href + " " + label.replace(/<[^<>]*>/g, " ");
    const rank = /contact|kontakt|impressum|reach.us/i.test(words) ? 1 : /\babout/i.test(words) ? 2 : 0;
    if (!rank) continue;
    try {
      const url = new URL(href.replace(/&amp;/g, "&"), base);
      url.hash = "";
      if (/^https?:$/.test(url.protocol) && host(url) === host(base) && url.href !== base && !pages.has(url.href)) pages.set(url.href, rank);
    } catch { /* bad link */ }
  }
  return [...pages].sort((a, b) => a[1] - b[1]).slice(0, 2).map(p => p[0]);
}

/* Listings are written by strangers, so links to IP addresses and local network names are refused.
   shortcut: a public site can still redirect or resolve to a local address (sent without cookies, reply unused); revisit if replies are ever used for more than emails. */
const allowed = url => /\.[a-z][a-z0-9-]*[a-z0-9]$/i.test(host(url)) && !/\.(local|internal|lan|home|localhost)$/i.test(host(url)) && !PLATFORM.test(host(url));

async function getPage(url) {
  const res = await fetch(url, { credentials: "omit", signal: AbortSignal.timeout(10000) });
  if (!res.ok) throw new Error("HTTP " + res.status);
  if (!/html/i.test(res.headers.get("content-type") || "") || !allowed(res.url)) return null;
  return { url: res.url, html: (await res.text()).slice(0, 2e6) };
}

/* Returns "" when the site shows no email, null when the site could not be read. */
async function siteEmails(website) {
  try {
    if (!allowed(website)) return "";
    const home = await getPage(website);
    if (!home) return "";
    let emails = findEmails(home.html, host(home.url));
    for (const url of emails.length ? [] : contactPages(home.html, home.url)) {
      const page = await getPage(url).catch(() => null);
      emails = page ? findEmails(page.html, host(page.url)) : [];
      if (emails.length) break;
    }
    return emails.join(", ");
  } catch { return null; }
}

if (typeof module !== "undefined") module.exports = { findEmails, contactPages, allowed };
