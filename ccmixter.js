SOURCES.ccMixter = async q => (await json(`https://ccmixter.org/api/query?f=json&limit=15&search=${enc(q)}`))
  .map(t => { const u = t.files?.[0]?.download_url;
    return track('ccMixter', t.upload_name, t.user_name, u, t.license_url, t.file_page_url, u); });
