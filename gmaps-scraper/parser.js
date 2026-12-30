/* Pure parsers for Google Maps data. Each field is read from its own slot, never guessed from its look. */
const FEATURE_ID = /^0x[0-9a-f]+:0x[0-9a-f]+$/;
const at = (node, ...path) => path.reduce((n, i) => n?.[i], node);
const str = v => (typeof v === "string" ? v.trim() : "");

function httpUrl(v) {
  let url = str(v);
  if (url.startsWith("/url?")) url = new URLSearchParams(url.slice(5)).get("q") || "";
  return /^https?:\/\//i.test(url) ? url : "";
}

function parsePlace(p) {
  const name = str(p[11]);
  const phones = at(p, 178, 0, 1);
  const international = Array.isArray(phones) ? phones.find(x => x?.[1] === 2)?.[0] : "";
  const parts = Array.isArray(p[2]) ? p[2].filter(x => typeof x === "string").join(", ") : "";
  let titled = str(p[18]);
  if (titled.startsWith(name + ",")) titled = titled.slice(name.length + 1).trim();
  return {
    id: p[10],
    name,
    full: true, // from Maps' own data, not read off a card
    phone: str(international) || str(at(p, 178, 0, 0)),
    address: str(p[39]) || parts || titled,
    website: httpUrl(at(p, 7, 0)),
    category: str(at(p, 13, 0)),
    rating: Number(at(p, 4, 7)) || "",
    reviews: Number(at(p, 4, 8)) || "",
    placeId: str(p[78]),
  };
}

/* Finds places by their shape (feature ID + name), so it survives Google moving the list. */
function parseBatch(text) {
  let root;
  try {
    if (text.startsWith("{")) {
      text = text.split('/*""*/').filter(s => s.trim()).map(s => JSON.parse(s).d || "").join("");
    }
    root = JSON.parse(text.replace(/^\s*\)\]\}'/, ""));
  } catch { return []; }
  const found = new Map();
  (function walk(node, depth) {
    if (!Array.isArray(node) || depth > 5) return;
    if (typeof node[10] === "string" && FEATURE_ID.test(node[10]) && str(node[11])) {
      if (!found.has(node[10])) found.set(node[10], parsePlace(node));
      return;
    }
    for (const child of node) walk(child, depth + 1);
  })(root, 0);
  return [...found.values()];
}

const cardId = link => link.href.match(/!1s(0x[0-9a-f]+:0x[0-9a-f]+)/)?.[1];

/* Fallback for cards whose batch was missed: reads what the card shows. */
function parseCard(link) {
  const id = cardId(link);
  const name = str(link.getAttribute("aria-label"));
  if (!id || !name) return null;
  const card = link.parentElement;
  const phone = str(card.querySelector(".UsdlK")?.textContent);
  // The first nested line reads "Category · Address"; the line above it holds the rating or "No reviews".
  const line = [...card.querySelectorAll(".W4Efsd .W4Efsd")].find(el => el.textContent.trim());
  const bits = (line?.textContent || "").split("·").map(s => s.trim()).filter(s => /[\p{L}\p{N}]/u.test(s));
  const last = bits.length > 1 ? bits.at(-1) : "";
  return {
    id, name, phone,
    address: last !== phone ? last : "",
    website: httpUrl(card.querySelector('a[data-value="Website"]')?.href),
    category: bits[0] || "",
    rating: "", reviews: "",
    placeId: link.href.match(/!19s(ChIJ[\w-]+)/)?.[1] || "",
  };
}

if (typeof module !== "undefined") module.exports = { parseBatch };
