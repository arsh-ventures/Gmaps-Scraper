/* Runs in the page itself: copies each results batch that Maps downloads while you scroll. */
(() => {
  const isBatch = url => /\/search\?.*\btbm=map\b/.test(url);
  const emit = (url, text) =>
    document.dispatchEvent(new CustomEvent("gmaps-leads-batch", { detail: url + "\n" + text }));

  const send = XMLHttpRequest.prototype.send;
  XMLHttpRequest.prototype.send = function (...args) {
    this.addEventListener("load", () => {
      // Response() reads text, ArrayBuffer and Blob alike; responseText throws on the last two.
      if (isBatch(this.responseURL)) new Response(this.response).text().then(t => emit(this.responseURL, t));
    }, { once: true });
    return send.apply(this, args);
  };

  const fetch0 = window.fetch;
  window.fetch = function (...args) {
    const p = fetch0.apply(this, args);
    p.then(r => { if (isBatch(r.url)) return r.clone().text().then(t => emit(r.url, t)); }).catch(() => {});
    return p;
  };
})();
