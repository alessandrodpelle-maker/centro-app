// Giorno, notte o automatico: applicato prima di disegnare la pagina, per evitare lampi di luce.
self.tema = v => {
  try { if (v !== undefined) localStorage.setItem('centro-tema', v); v = localStorage.getItem('centro-tema') || '' } catch { v = v || '' }
  if (v) document.documentElement.dataset.theme = v; else delete document.documentElement.dataset.theme;
  const notte = v ? v === 'dark' : matchMedia('(prefers-color-scheme:dark)').matches;
  document.querySelector('meta[name=theme-color]').content = notte ? '#4a3500' : '#ffc52e';
  return v;
};
tema();
matchMedia('(prefers-color-scheme:dark)').addEventListener('change', () => tema());
