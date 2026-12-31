// Dati inventati per la modalità prova.
export function demoRows(iso) {
  const day = n => { const d = new Date(); d.setDate(d.getDate() + n); return iso(d) };
  const days = [-1, 0, 1, 2, 3].map(day), rows = [['period', 'prova', { name: 'Periodo di prova', days }], ['group', 'g1', { name: 'Gruppo 1', ord: 1 }], ['group', 'g2', { name: 'Gruppo 2', ord: 2 }]];
  const R = [['Abeti', 'Ginevra', 6, 'g1', 'G', 'm', 'P', 'Frutta secca'], ['Abeti', 'Tobia', 4, 'g1', 'G', 'm', 'P', ''], ['Brugnoli', 'Leandro', 7, 'g1', 'M', '', '', ''], ['Calzavento', 'Mia', 5, 'g1', 'M', 'm', '', 'Lattosio'], ['Dalcielo', 'Ettore', 8, 'g2', 'G', 'm', '', ''], ['Fiordalba', 'Nina', 3, 'g1', 'M', '', 'A', ''], ['Granelli', 'Oscar', 9, 'g2', 'M', '', '', 'Graminacee'], ['Lunardelli', 'Zeno', 10, 'g2', 'G', 'm', '', ''], ['Nevaio', 'Samuele', 8, 'g2', 'M', 's', '', ''], ['Orsolini', 'Cloe', 5, 'g1', 'G', 'm', 'A', 'Uova'], ['Rivabella', 'Dario', 10, 'g2', 'G', 's', 'P', ''], ['Sorgente', 'Amelia', 6, 'g1', 'P', '', '', '']];
  R.forEach((r, i) => { const bk = { prova: {} }; days.forEach(d => bk.prova[d] = { c: r[4], l: r[5] });
    rows.push(['kid', 'k' + i, { cog: r[0], nome: r[1], nas: (new Date().getFullYear() - r[2]) + '-01-1' + (i % 9), gr: r[3], con: [{ chi: 'Mamma', tel: '333 555 01' + (10 + i), mail: 'genitore' + i + '@example.com' }], del: i % 2 ? [] : [{ nome: 'Carla Esempio', rel: 'Nonna', tel: '333 555 01' + (30 + i) }], all: r[7], far: i === 4 ? 'Sciroppo di esempio, un cucchiaio dopo pranzo' : '', note: '', ant: r[6] === 'A', post: r[6] === 'P', usc: r[2] > 9, nofoto: i === 5, bk }]);
    if (i !== 2) rows.push(['med', 'k' + i, { ok: true, sc: day({ 3: 15, 6: -45, 8: -20 }[i] || 150 + i * 9), prova: 1 }]) });
  rows.push(['rep', day(0) + '|k4|prova1', { t: 'Caduto in cortile, piccolo graffio al ginocchio. Medicato, da dire ai genitori.' }, 'marta'], ['rep', day(0) + '|k9|prova2', { t: 'Ha mangiato poco a pranzo.' }, 'rita']);
  return rows;
}
