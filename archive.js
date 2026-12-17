SOURCES['Internet Archive'] = async q => {
  const query = `(${q.replace(/[^\p{L}\p{M}\p{N} ]/gu, ' ')}) AND mediatype:audio AND licenseurl:*`;
  const d = await json(`https://archive.org/advancedsearch.php?q=${enc(query)}&fl[]=identifier&rows=6&output=json`);
  const all = await Promise.allSettled(d.response.docs.map(async ({ identifier: id }) => {
    const m = await json(`https://archive.org/metadata/${enc(id)}`);
    const f = m.files.find(f => /\.mp3$/i.test(f.name) && f.private !== 'true');
    if (!f) return null;
    const url = `https://archive.org/download/${enc(id)}/${f.name.split('/').map(enc).join('/')}`;
    return track('Internet Archive', f.title || m.metadata.title, [m.metadata.creator].flat()[0], url,
      m.metadata.licenseurl, `https://archive.org/details/${enc(id)}`, url);
  }));
  return all.map(a => a.value).filter(Boolean);
};
