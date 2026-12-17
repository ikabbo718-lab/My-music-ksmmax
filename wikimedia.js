SOURCES['Wikimedia Commons'] = async q => {
  const d = await json(`https://commons.wikimedia.org/w/api.php?action=query&format=json&origin=*&generator=search&gsrnamespace=6&gsrlimit=20&gsrsearch=${enc(q + ' filetype:audio')}&prop=imageinfo&iiprop=url|extmetadata`);
  return Object.values(d.query?.pages || {}).filter(p => p.imageinfo).map(p => {
    const i = p.imageinfo[0], x = i.extmetadata || {};
    return track('Wikimedia Commons', p.title.replace(/^File:|\.\w+$/g, ''), x.Artist?.value.replace(/<[^>]*>/g, ''),
      i.url, x.LicenseUrl?.value, i.descriptionurl, i.url);
  });
};
