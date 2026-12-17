SOURCES.Freesound = async q => {
  const key = store.get('freesound', '');
  if (!key) throw new Error('add key in Settings');
  const d = await json(`https://freesound.org/apiv2/search/text/?query=${enc(q)}&fields=name,username,previews,license,url&page_size=15&token=${enc(key)}`);
  return d.results.map(t => track('Freesound', t.name, t.username, t.previews['preview-hq-mp3'], t.license, t.url,
    t.previews['preview-hq-mp3']));
};
