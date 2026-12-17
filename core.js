const SOURCES = {};
const enc = encodeURIComponent;
const store = {
  get(k, d) { try { return JSON.parse(localStorage.getItem(k)) ?? d; } catch { return d; } },
  set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch {} }
};
async function json(url) {
  const c = new AbortController(), t = setTimeout(() => c.abort(), 30000);
  try {
    const r = await fetch(url, { signal: c.signal });
    if (!r.ok) throw new Error('error ' + r.status);
    return await r.json();
  } finally { clearTimeout(t); }
}
const track = (source, title, artist, url, license, page, download) =>
  ({ source, title: title || 'Untitled', artist: artist || 'Unknown', url, license, page, download });
