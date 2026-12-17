SOURCES.Openverse = async q => (await json(`https://api.openverse.org/v1/audio/?q=${enc(q)}&page_size=20`))
  .results.map(t => track('Openverse', t.title, t.creator, t.url, t.license_url, t.foreign_landing_url, t.url));
