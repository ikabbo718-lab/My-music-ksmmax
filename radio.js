SOURCES['Radio Browser'] = async q => (await json(`https://de1.api.radio-browser.info/json/stations/search?name=${enc(q)}&limit=10&hidebroken=true&is_https=true&order=votes&reverse=true`))
  .map(s => track('Radio Browser', s.name, s.country, s.url_resolved, '', s.homepage, ''));
