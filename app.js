const $ = id => document.getElementById(id);
const audio = $('audio');
let results = [], playlist = store.get('playlist', []), queue = [], index = -1, view = 'results', searchId = 0;
let off = store.get('off', []);
const web = u => /^https?:\/\//.test(u || '');
const el = (tag, props, ...kids) => { const e = Object.assign(document.createElement(tag), props); e.append(...kids); return e; };

function renderSources() {
  $('sources').replaceChildren(...Object.keys(SOURCES).map(name => {
    const box = el('input', { type: 'checkbox', checked: !off.includes(name) });
    box.onchange = () => { off = box.checked ? off.filter(n => n !== name) : [...off, name]; store.set('off', off); };
    return el('label', {}, box, ' ' + name);
  }));
}

async function download(t) {
  $('status').textContent = `Downloading ${t.title}…`;
  try {
    const r = await fetch(t.download);
    if (!r.ok) throw 0;
    const href = URL.createObjectURL(await r.blob());
    const ext = t.download.match(/\.(mp3|ogg|oga|wav|flac|opus|m4a)(\?|$)/i)?.[1] || 'mp3';
    el('a', { href, download: `${t.title.replace(/[\\/:*?"<>|]/g, '')}.${ext}` }).click();
    setTimeout(() => URL.revokeObjectURL(href), 60000);
    $('status').textContent = `Downloaded ${t.title}`;
  } catch {
    $('status').replaceChildren('This source blocks direct download. ',
      el('a', { href: t.download, target: '_blank', rel: 'noopener', textContent: 'Open the file' }));
  }
}

function render() {
  const list = view === 'list' ? playlist : results;
  $('tracks').replaceChildren(...list.map((t, i) => {
    const saved = playlist.some(p => p.url === t.url);
    const play = el('button', { className: 'primary', textContent: '▶', ariaLabel: 'Play', onclick: () => { queue = [...list]; start(i); } });
    const meta = el('small', {}, `${t.artist}, ${t.source} `);
    if (web(t.license)) meta.append(el('a', { href: t.license, target: '_blank', rel: 'noopener', textContent: 'License' }));
    const li = el('li', { className: audio.dataset.url === t.url ? 'playing' : '' }, play, el('div', {}, el('b', {}, t.title), meta));
    if (web(t.download)) li.append(el('button', { textContent: '⬇', ariaLabel: 'Download', onclick: () => download(t) }));
    li.append(el('button', { textContent: saved ? '♥' : '♡', ariaLabel: 'Save', onclick: () => {
      playlist = saved ? playlist.filter(p => p.url !== t.url) : [...playlist, t];
      store.set('playlist', playlist); render();
    } }));
    return li;
  }));
}

function start(i) {
  const t = queue[i];
  if (!t) return;
  index = i; audio.src = audio.dataset.url = t.url;
  $('now').textContent = `${t.title}, ${t.artist}`;
  audio.play().catch(() => $('now').textContent = `Can't play ${t.title}`);
  render();
}

async function search(q) {
  const id = ++searchId, names = Object.keys(SOURCES).filter(n => !off.includes(n)), failed = [];
  let pending = names.length;
  results = []; show('results');
  $('status').textContent = pending ? 'Searching…' : 'Turn on a source in Settings.';
  await Promise.all(names.map(async name => {
    let found = [];
    try { found = await SOURCES[name](q); }
    catch (e) { failed.push(`${name} (${e.name === 'AbortError' ? 'too slow' : e.message})`); }
    if (id !== searchId) return;
    for (const t of found) if (web(t.url) && !results.some(r => r.url === t.url)) results.push(t);
    pending--; render();
    if (view !== 'results') return;
    $('status').textContent = `${results.length} tracks${pending ? ', still searching…' : ''}${failed.length ? '. Not working: ' + failed.join(', ') : ''}`;
  }));
}

function show(v) {
  view = v;
  $('settings').hidden = v !== 'settings'; $('home').hidden = v === 'settings';
  document.querySelectorAll('nav button').forEach(b => b.classList.toggle('active', b.dataset.view === v));
  if (v === 'list') $('status').textContent = playlist.length ? `${playlist.length} saved` : 'Tap ♡ on a song to save it here.';
  if (v === 'results') $('status').textContent = results.length ? `${results.length} tracks` : 'Search or tap a mood.';
  render();
}

$('search').onsubmit = e => { e.preventDefault(); const q = $('q').value.trim(); if (q) search(q); };
for (const m of ['lofi', 'piano', 'rock', 'ambient', 'jazz', 'folk', 'bangla'])
  $('chips').append(el('button', { textContent: m, onclick: () => { $('q').value = m; search(m); } }));
document.querySelectorAll('nav button').forEach(b => b.onclick = () => show(b.dataset.view));
$('toggle').onclick = () => !audio.src ? (queue = [...results], start(0)) : audio.paused ? audio.play() : audio.pause();
$('next').onclick = () => start(index + 1);
$('prev').onclick = () => start(index - 1);
audio.onended = () => start(index + 1);
audio.onplay = audio.onpause = () => { $('toggle').textContent = audio.paused ? '▶' : '⏸'; document.body.classList.toggle('on', !audio.paused); };
audio.ontimeupdate = () => $('seek').value = audio.currentTime / audio.duration * 100 || 0;
$('seek').oninput = () => { if (isFinite(audio.duration)) audio.currentTime = $('seek').value / 100 * audio.duration; };
for (const k of ['jamendo', 'freesound']) $(k).value = store.get(k, '');
$('savekeys').onclick = () => { for (const k of ['jamendo', 'freesound']) store.set(k, $(k).value.trim()); $('savekeys').textContent = 'Saved'; };
$('custom').onsubmit = e => {
  e.preventDefault();
  const c = Object.fromEntries(new FormData(e.target));
  store.set('custom', [...store.get('custom', []).filter(x => x.name !== c.name), c]);
  addCustom(c); renderSources(); e.target.reset();
};
renderSources(); show('results');
