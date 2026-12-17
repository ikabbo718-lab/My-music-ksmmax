const pick = (o, path) => path ? path.split('.').reduce((v, k) => v?.[k], o) : o;
function addCustom(c) {
  SOURCES[c.name] = async q => pick(await json(c.url.replace('{q}', enc(q))), c.list)
    .map(t => track(c.name, pick(t, c.title), c.artist && pick(t, c.artist), pick(t, c.audio), '', '', ''));
}
store.get('custom', []).forEach(addCustom);
