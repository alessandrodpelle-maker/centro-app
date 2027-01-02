// SPDX-License-Identifier: AGPL-3.0-or-later | Copyright (C) 2026 alessandrodpelle-maker
// Dati inventati per la modalità prova.
export function demoRows(iso, c = 'c1') {
  // un centro nuovo parte vuoto, con due gruppi e gli spazi di partenza
  const S = ['Palasport', 'Bocciodromo', 'Spalti', 'Parco giochi'].map((n, i) => ['room', 'r' + (i + 1), { name: n, ord: i + 1 }]), GG = [['group', 'g1', { name: 'Gruppo 1', ord: 1 }], ['group', 'g2', { name: 'Gruppo 2', ord: 2 }]];
  if (c !== 'c1' && c !== 'c2') return [...GG, ...S];
  const day = n => { const d = new Date(); d.setDate(d.getDate() + n); return iso(d) };
  // dal lunedì di due settimane fa per otto settimane, dal lunedì al venerdì, con un giorno di festa la settimana prossima
  const dow = (new Date().getDay() + 6) % 7, off = [{ a: day(9 - dow), b: day(9 - dow), n: 'Festa di esempio' }], days = Array.from({ length: 56 }, (_, i) => i).filter(i => i % 7 < 5 && i !== 23).map(i => day(i - dow - 14)), oggi = days.find(d => d >= day(0));
  const rows = [['period', 'prova', { name: 'Periodo di prova', days, a: days[0], b: days.at(-1), wd: [1, 2, 3, 4, 5], off, prova: 1 }], ...GG];
  const R = c === 'c2' ? [['Acquachiara', 'Bianca', 7, 'g1', 'G', 'm', '', ''], ['Boscoverde', 'Pietro', 5, 'g1', 'M', '', 'A', 'Arachidi'], ['Cantaluna', 'Irene', 9, 'g2', 'G', 'm', '', ''], ['Erbavoglio', 'Nico', 8, 'g2', 'G', 's', 'P', ''], ['Fontanella', 'Teresa', 4, 'g1', 'M', 'm', '', ''], ['Montalto', 'Elia', 10, 'g2', 'G', 'm', '', 'Lattosio'], ['Pratolino', 'Greta', 6, 'g1', 'P', '', '', ''], ['Vallelunga', 'Bruno', 11, 'g2', 'M', '', '', '']] : [['Abeti', 'Ginevra', 6, 'g1', 'G', 'm', 'P', 'Frutta secca'], ['Abeti', 'Tobia', 4, 'g1', 'G', 'm', 'P', ''], ['Brugnoli', 'Leandro', 7, 'g1', 'M', '', '', ''], ['Calzavento', 'Mia', 5, 'g1', 'M', 'm', '', 'Lattosio'], ['Dalcielo', 'Ettore', 8, 'g2', 'G', 'm', '', ''], ['Fiordalba', 'Nina', 3, 'g1', 'M', '', 'A', ''], ['Granelli', 'Oscar', 9, 'g2', 'M', '', '', 'Graminacee'], ['Lunardelli', 'Zeno', 10, 'g2', 'G', 'm', '', ''], ['Nevaio', 'Samuele', 8, 'g2', 'M', 's', '', ''], ['Orsolini', 'Cloe', 5, 'g1', 'G', 'm', 'A', 'Uova'], ['Rivabella', 'Dario', 10, 'g2', 'G', 's', 'P', ''], ['Sorgente', 'Amelia', 6, 'g1', 'P', '', '', '']];
  // note: caratteristiche del bambino, restano nella scheda; segnalazioni: cosa è successo oggi
  const N = c === 'c2' ? { 0: 'Dislessica: leggere insieme le istruzioni dei giochi.', 3: 'Timido, all’inizio va coinvolto nei giochi.' } : { 2: 'Dislessico: leggere insieme le istruzioni dei giochi.', 4: 'Porta gli occhiali, toglierli prima dei giochi con la palla.', 7: 'A volte indisponente: meglio parlargli da solo.' };
  R.forEach((r, i) => { const bk = { prova: {} }; days.forEach(d => bk.prova[d] = { c: r[4], l: r[5] });
    if (r[4] !== 'P') days.forEach((d, j) => d < day(0) && (i + j) % 7 && rows.push(['att', d + '|acc|k' + i, { p: 1 }, 'marta', +new Date(d + 'T08:0' + (i % 6) + ':00')]));
    rows.push(['kid', 'k' + i, { cog: r[0], nome: r[1], nas: (new Date().getFullYear() - r[2]) + '-01-1' + (i % 9), gr: r[3], con: [{ chi: 'Mamma', tel: '333 555 01' + (10 + i), mail: 'genitore' + i + '@example.com' }], del: i % 2 ? [] : [{ nome: 'Carla Esempio', rel: 'Nonna', tel: '333 555 01' + (30 + i) }], all: r[7], far: i === 4 ? 'Sciroppo di esempio, un cucchiaio dopo pranzo' : '', note: N[i] || '', ant: r[6] === 'A', post: r[6] === 'P', usc: r[2] > 9, nofoto: i === 5, bk }]);
    if (i !== 2) rows.push(['med', 'k' + i, { ok: true, sc: day({ 3: 15, 6: -45, 8: -20 }[i] || 150 + i * 9), prova: 1 }]) });
  rows.push(...S, ['duty', 'marta', { g: 'g1' }], ['duty', 'rita', { g: 'g2' }]);
  const T = [['g1', 'r1', '08:00', '10:00'], ['g1', 'r2', '10:00', '12:00'], ['g1', 'r4', '14:00', '16:00'], ['g2', 'r4', '08:00', '10:00'], ['g2', 'r1', '10:00', '12:00'], ['g2', 'r3', '14:00', '17:00']];
  days.forEach(d => T.forEach(([g, r, a, b], i) => rows.push(['use', d + '|prova' + i, { g, r, a, b }, 'prova'])));
  if (c === 'c2') rows.push(['rep', oggi + '|k1|prova1', { t: 'Stanco dopo la piscina, oggi ha dormito un po’.' }, 'rita'], ['rep', oggi + '|k3|prova2', { t: 'Ha litigato con Elia per il pallone, poi hanno fatto pace.' }, 'marta']);
  else rows.push(['rep', oggi + '|k4|prova1', { t: 'Caduto in cortile, piccolo graffio al ginocchio. Medicato, da dire ai genitori.' }, 'marta'], ['rep', oggi + '|k9|prova2', { t: 'Ha mangiato poco a pranzo.' }, 'rita'], ['rep', oggi + '|k2|prova3', { t: 'Ha litigato con Oscar per il pallone, poi hanno fatto pace.' }, 'rita']);
  // un periodo finito, con due bambini che quest'anno non sono iscritti: "Anni precedenti", visibile solo alla segreteria
  if (c === 'c1') { const A = new Date().getFullYear() - 1, gg = Array.from({ length: 12 }, (_, i) => iso(new Date(A, 6, 1 + i))).filter(d => ![0, 6].includes(new Date(d + 'T12:00').getDay()));
    rows.push(['period', 'prova-v', { name: 'Estate ' + A + ', esempio', days: gg, a: gg[0], b: gg.at(-1), wd: [1, 2, 3, 4, 5], off: [], prova: 1 }]);
    [['Montebello', 'Ivo', 9, 'g2'], ['Zuccherini', 'Lara', 7, 'g1']].forEach(([cog, nome, e, gr], i) => { rows.push(['kid', 'v' + i, { cog, nome, nas: A - e + '-05-0' + (i + 3), gr, con: [{ chi: 'Papà', tel: '333 555 019' + i, mail: '' }], del: [], all: '', far: '', note: '', ant: false, post: false, usc: false, nofoto: false, bk: { 'prova-v': Object.fromEntries(gg.map(d => [d, { c: 'G', l: 'm' }])) } }]); gg.forEach((d, j) => j % 4 && rows.push(['att', d + '|acc|v' + i, { p: 1 }, 'marta', +new Date(d + 'T08:10:00')])) }) }
  return rows;
}
