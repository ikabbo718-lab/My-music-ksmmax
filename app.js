const $ = id => document.getElementById(id);
const enc = encodeURIComponent;
const store = {
  get(k, d) { try { return JSON.parse(localStorage.getItem(k)) ?? d; } catch { return d; } },
  set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch {} }
};
async function json(url) {
  const r = await fetch(url, { signal: AbortSignal.timeout(15000) });
  if (!r.ok) throw new Error(r.status);
  return r.json();
}
const track = (source, title, artist, url, license, page) =>
  ({ source, title: title || 'Untitled', artist: artist || 'Unknown', url, license, page });

const SOURCES = {
  Openverse: async q => (await json(`https://api.openverse.org/v1/audio/?q=${enc(q)}&page_size=20`))
    .results.map(t => track('Openverse', t.title, t.creator, t.url,
      t.license_url, t.foreign_landing_url)),

  Jamendo: async q => {
    const key = store.get('jamendo', '');
    if (!key) throw new Error('key needed');
    const d = await json(`https://api.jamendo.com/v3.0/tracks/?client_id=${enc(key)}&format=json&limit=20&search=${enc(q)}`);
    if (d.headers.status !== 'success') throw new Error(d.headers.error_message);
    return d.results.map(t => track('Jamendo', t.name, t.artist_name, t.audio, t.license_ccurl, t.shareurl));
  },

  'Internet Archive': async q => {
    const query = `(${q.replace(/[^\p{L}\p{M}\p{N} ]/gu, ' ')}) AND mediatype:audio AND licenseurl:*`;
    const d = await json(`https://archive.org/advancedsearch.php?q=${enc(query)}&fl[]=identifier&rows=8&output=json`);
    const items = await Promise.allSettled(d.response.docs.map(async ({ identifier }) => {
      const m = await json(`https://archive.org/metadata/${enc(identifier)}`);
      const f = m.files.find(f => /\.mp3$/i.test(f.name) && f.private !== 'true');
      if (!f) return null;
      return track('Internet Archive', f.title || m.metadata.title, [m.metadata.creator].flat()[0],
        `https://archive.org/download/${enc(identifier)}/${f.name.split('/').map(enc).join('/')}`,
        m.metadata.licenseurl, `https://archive.org/details/${enc(identifier)}`);
    }));
    return items.map(i => i.value).filter(Boolean);
  },

  'Wikimedia Commons': async q => {
    const d = await json(`https://commons.wikimedia.org/w/api.php?action=query&format=json&origin=*&generator=search&gsrnamespace=6&gsrlimit=20&gsrsearch=${enc(q + ' filetype:audio')}&prop=imageinfo&iiprop=url|extmetadata`);
    return Object.values(d.query?.pages || {}).filter(p => p.imageinfo).map(p => {
      const i = p.imageinfo[0], x = i.extmetadata || {};
      return track('Wikimedia Commons', p.title.replace(/^File:|\.\w+$/g, ''),
        x.Artist?.value.replace(/<[^>]*>/g, ''), i.url, x.LicenseUrl?.value, i.descriptionurl);
    });
  },

  Freesound: async q => {
    const key = store.get('freesound', '');
    if (!key) throw new Error('key needed');
    const d = await json(`https://freesound.org/apiv2/search/text/?query=${enc(q)}&fields=name,username,previews,license,url&page_size=15&token=${enc(key)}`);
    return d.results.map(t => track('Freesound', t.name, t.username, t.previews['preview-hq-mp3'], t.license, t.url));
  },

  ccMixter: async q => (await json(`https://ccmixter.org/api/query?f=json&limit=15&search=${enc(q)}`))
    .map(t => track('ccMixter', t.upload_name, t.user_name,
      t.files?.[0]?.download_url, t.license_url, t.file_page_url)),

  'Radio Browser': async q => (await json(`https://de1.api.radio-browser.info/json/stations/search?name=${enc(q)}&limit=15&hidebroken=true&is_https=true&order=votes&reverse=true`))
    .map(s => track('Radio Browser', s.name, s.country, s.url_resolved, '', s.homepage))
};

let results = [], shown = [], queue = [], index = -1, view = 'results', searchId = 0;
let playlist = store.get('playlist', []);
const web = u => /^https?:\/\//.test(u || '');

for (const name of Object.keys(SOURCES)) {
  const label = document.createElement('label');
  const box = Object.assign(document.createElement('input'), { type: 'checkbox', checked: true, value: name });
  label.append(box, ' ' + name);
  $('sources').append(label);
}

function render() {
  shown = view === 'results' ? results : playlist;
  $('tracks').replaceChildren(...shown.map((t, i) => {
    const li = document.createElement('li');
    if ($('audio').dataset.url === t.url) li.className = 'playing';
    const play = document.createElement('button');
    play.textContent = 'Play';
    play.onclick = () => { queue = [...shown]; start(i); };
    const info = document.createElement('div');
    info.append(t.title);
    const meta = document.createElement('small');
    meta.textContent = `${t.artist} (${t.source}) `;
    for (const [text, href] of [['Source', t.page], ['License', t.license]]) {
      if (!web(href)) continue;
      meta.append(Object.assign(document.createElement('a'), { textContent: text, href, target: '_blank', rel: 'noopener' }), ' ');
    }
    info.append(meta);
    const saved = playlist.some(p => p.url === t.url);
    const add = document.createElement('button');
    add.textContent = saved ? 'Remove' : 'Save';
    add.onclick = () => {
      playlist = saved ? playlist.filter(p => p.url !== t.url) : [...playlist, t];
      store.set('playlist', playlist);
      render();
    };
    li.append(play, info, add);
    return li;
  }));
}

function start(i) {
  const t = queue[i];
  if (!t) return;
  index = i;
  $('audio').src = t.url;
  $('audio').dataset.url = t.url;
  $('now').textContent = `${t.title}, ${t.artist}`;
  $('audio').play().catch(() => $('now').textContent = `Can't play ${t.title}. Try another track.`);
  render();
}

$('search').onsubmit = async e => {
  e.preventDefault();
  const id = ++searchId, q = $('q').value.trim();
  const names = [...$('sources').querySelectorAll(':checked')].map(b => b.value);
  const failed = [];
  let pending = names.length;
  results = []; view = 'results'; render();
  $('status').textContent = names.length ? 'Searching…' : 'Pick at least one source.';
  await Promise.all(names.map(async name => {
    let found = [];
    try { found = await SOURCES[name](q); }
    catch (err) { failed.push(err.message === 'key needed' ? `${name} (add key)` : name); }
    if (id !== searchId) return;
    for (const t of found) if (web(t.url) && !results.some(r => r.url === t.url)) results.push(t);
    pending--;
    render();
    $('status').textContent = `${results.length} tracks` + (pending ? ', still searching…' : '') +
      (failed.length ? `. Unavailable: ${failed.join(', ')}` : '');
  }));
};

$('next').onclick = () => start(index + 1);
$('prev').onclick = () => start(index - 1);
$('audio').onended = () => start(index + 1);
$('showResults').onclick = () => { view = 'results'; render(); };
$('showList').onclick = () => { view = 'list'; render(); };
for (const k of ['jamendo', 'freesound']) $(k).value = store.get(k, '');
$('savekeys').onclick = () => {
  for (const k of ['jamendo', 'freesound']) store.set(k, $(k).value.trim());
  $('status').textContent = 'Keys saved in this browser.';
};
