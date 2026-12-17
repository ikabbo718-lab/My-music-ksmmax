SOURCES.Jamendo = async q => {
  const key = store.get('jamendo', '');
  if (!key) throw new Error('add key in Settings');
  const d = await json(`https://api.jamendo.com/v3.0/tracks/?client_id=${enc(key)}&format=json&limit=20&search=${enc(q)}`);
  if (d.headers.status !== 'success') throw new Error(d.headers.error_message);
  return d.results.map(t => track('Jamendo', t.name, t.artist_name, t.audio, t.license_ccurl, t.shareurl,
    t.audiodownload_allowed ? t.audiodownload : ''));
};
