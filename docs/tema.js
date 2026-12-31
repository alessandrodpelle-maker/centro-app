// SPDX-License-Identifier: AGPL-3.0-or-later | Copyright (C) 2026 alessandrodpelle-maker
// Tema (giorno, notte, automatico) e colore: applicati prima di disegnare la pagina, per evitare lampi.
{
  const BASE = '#ffffff', scuro = matchMedia('(prefers-color-scheme:dark)');
  const leggi = k => { try { return localStorage.getItem(k) || '' } catch { return self['_' + k] || '' } };
  const scrivi = (k, v) => { self['_' + k] = v; try { localStorage.setItem(k, v) } catch {} };
  const rgb = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16)), hex = a => '#' + a.map(x => Math.round(x).toString(16).padStart(2, '0')).join('');
  const lum = h => { const [r, g, b] = rgb(h).map(x => (x /= 255) <= .04045 ? x / 12.92 : ((x + .055) / 1.055) ** 2.4); return .2126 * r + .7152 * g + .0722 * b };
  const contrasto = (a, b) => { const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p); return (x + .05) / (y + .05) };
  // qualunque colore si scelga, il testo resta leggibile (contrasto almeno 4,5)
  const coppia = (c, notte) => {
    if (!notte) return [c, ['#1b1530', '#ffffff', '#000000'].find(t => contrasto(c, t) >= 4.5)];
    if (c === '#ffffff') return ['#000000', '#ffffff']; // il bianco di notte diventa nero
    let a = rgb(c); while (lum(hex(a)) > .04) a = a.map(x => x * .92);
    return [hex(a), hex(rgb(c).map(x => x + (255 - x) * .78))];
  };
  // grandezza del testo: normale = 1
  const ZOOM = { xs: .85, s: .92, '': 1, l: 1.12, xl: 1.25 };
  const applica = () => {
    document.documentElement.style.setProperty('--z', ZOOM[leggi('centro-testo')] || 1); document.documentElement.style.setProperty('--zr', Math.min(1, ZOOM[leggi('centro-testo')] || 1)); // la riga del ruolo non cresce: deve stare in una riga sola
    const v = leggi('centro-tema'), r = document.documentElement, [sun, on] = coppia(self.colore(), v ? v === 'dark' : scuro.matches);
    if (v) r.dataset.theme = v; else delete r.dataset.theme;
    r.style.setProperty('--sun', sun); r.style.setProperty('--on', on); document.querySelector('meta[name=theme-color]').content = sun;
  };
  self.tema = v => { if (v !== undefined) { scrivi('centro-tema', v); applica() } return leggi('centro-tema') };
  self.colore = v => { if (v !== undefined) { scrivi('centro-colore', v); applica() } const c = leggi('centro-colore'); return /^#[0-9a-f]{6}$/i.test(c) ? c.toLowerCase() : BASE };
  self.testo = v => { if (v !== undefined) { scrivi('centro-testo', v); applica() } const t = leggi('centro-testo'); return ZOOM[t] ? t : '' }; self.ZOOM = ZOOM;
  self.coppia = coppia; self.contrasto = contrasto;
  applica(); scuro.addEventListener('change', applica);
}
