// SPDX-License-Identifier: AGPL-3.0-or-later | Copyright (C) 2026 alessandrodpelle-maker
// Legge il file Excel del centro così com'è. Tutto avviene sul dispositivo: il file non viene inviato da nessuna parte.

// ---- il file .xlsx è uno zip con dentro fogli XML
async function zip(buf) {
  const v = new DataView(buf), n = buf.byteLength; let e = n - 22; while (e >= 0 && v.getUint32(e, true) !== 0x06054b50) e--; if (e < 0) throw new Error('formato');
  const dove = {}; let p = v.getUint32(e + 16, true);
  for (let i = v.getUint16(e + 10, true); i--;) { const l = v.getUint16(p + 28, true); dove[new TextDecoder().decode(new Uint8Array(buf, p + 46, l))] = { m: v.getUint16(p + 10, true), c: v.getUint32(p + 20, true), o: v.getUint32(p + 42, true) }; p += 46 + l + v.getUint16(p + 30, true) + v.getUint16(p + 32, true) }
  return async nome => { const f = dove[nome]; if (!f) return ''; const a = f.o + 30 + v.getUint16(f.o + 26, true) + v.getUint16(f.o + 28, true), d = new Uint8Array(buf, a, f.c); if (!f.m) return new TextDecoder().decode(d); if (f.m !== 8) throw new Error('formato'); return new Response(new Blob([d]).stream().pipeThrough(new DecompressionStream('deflate-raw'))).text() };
}
const ENT = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'" }, puro = s => s.replace(/&(?:#x([\da-f]+)|#(\d+)|(\w+));/gi, (t, h, d, n) => h ? String.fromCodePoint(parseInt(h, 16)) : d ? String.fromCodePoint(+d) : ENT[n] ?? t);
const attr = (s, n) => puro(s.match(new RegExp(`(?:^|\\s)${n}="([^"]*)"`))?.[1] ?? ''), testi = x => [...x.replace(/<rPh[\s\S]*?<\/rPh>/g, '').matchAll(/<t(?:\s[^>]*)?>([\s\S]*?)<\/t>/g)].map(m => puro(m[1])).join('');
const colonna = r => [...r.replace(/\d/g, '')].reduce((n, c) => n * 26 + c.charCodeAt(0) - 64, 0) - 1;
/** Fogli del file, in ordine: nome e righe di valori (testo, numero, vero/falso o null). */
export async function leggi(file) {
  const leg = await zip(await file.arrayBuffer()), wb = await leg('xl/workbook.xml'); if (!wb) throw new Error('formato');
  const rel = Object.fromEntries([...(await leg('xl/_rels/workbook.xml.rels')).matchAll(/<Relationship\s([^>]*)>/g)].map(m => [attr(m[1], 'Id'), attr(m[1], 'Target')]));
  const com = [...(await leg('xl/sharedStrings.xml')).matchAll(/<si(?:\s[^>]*)?(?:\/>|>([\s\S]*?)<\/si>)/g)].map(m => testi(m[1] || '')), d1904 = /date1904="(1|true)"/.test(wb), fogli = [];
  for (const m of wb.matchAll(/<sheet\s([^>]*)>/g)) { const t = rel[attr(m[1], 'r:id')]; if (!t) continue; const x = await leg(t[0] === '/' ? t.slice(1) : 'xl/' + t), righe = [];
    for (const r of x.matchAll(/<row(?:\s[^>]*)?>([\s\S]*?)<\/row>/g)) { const l = []; for (const c of r[1].matchAll(/<c\s([^>]*?)(?:\/>|>([\s\S]*?)<\/c>)/g)) { const t = attr(c[1], 't'), v = c[2]?.match(/<v(?:\s[^>]*)?>([\s\S]*?)<\/v>/)?.[1]; l[colonna(attr(c[1], 'r'))] = t === 'inlineStr' ? testi(c[2] || '') : v === undefined || t === 'e' ? null : t === 's' ? com[+v] : t === 'b' ? v === '1' : t === 'str' || t === 'd' ? puro(v) : +v }
      if (l.some(c => c !== null && c !== undefined && c !== '')) righe.push(Array.from(l, c => c ?? null)) }
    fogli.push({ nome: attr(m[1], 'name'), righe }) }
  return { fogli, d1904 };
}

// ---- dal foglio alle schede
const pulito = v => v === null || v === undefined ? '' : String(v).replace(/\u00a0/g, ' ').trim(), una = v => pulito(v).replace(/\s+/g, ' ');
export const piatto = s => una(s).normalize('NFD').replace(/[\u0300-\u036f]/g, '').toUpperCase().replace(/[’`´]/g, "'");
/** Lo stesso bambino scritto in un altro ordine, con accenti o maiuscole diverse, ha la stessa chiave. */
export const chiave = s => piatto(s).replace(/[^A-Z0-9 ]/g, '').split(' ').filter(Boolean).sort().join(' ');
const giusta = (y, m, d) => { const t = new Date(Date.UTC(y, m - 1, d)); return y > 1900 && y < 2100 && t.getUTCMonth() === m - 1 && t.getUTCDate() === d ? t.toISOString().slice(0, 10) : '' };
export const data = (v, d1904) => { if (typeof v === 'number') { const t = new Date(Math.round((Math.floor(v) - (d1904 ? 24107 : 25569)) * 864e5)); return v > 366 && v < 80000 ? giusta(t.getUTCFullYear(), t.getUTCMonth() + 1, t.getUTCDate()) : '' }
  let m = pulito(v).match(/^(\d{4})-(\d\d)-(\d\d)/); if (m) return giusta(+m[1], +m[2], +m[3]); m = pulito(v).match(/^(\d{1,2})[\\/. -]+(\d{1,2})[\\/. -]+(\d{4}|\d\d)$/); return m ? giusta(m[3].length === 2 ? 2000 + +m[3] : +m[3], +m[2], +m[1]) : '' };
/** Numeri di telefono di una cella, anche più di uno. Se non tornano si tiene il testo intero, da controllare. */
export const telefoni = v => { const s = typeof v === 'number' ? String(Math.round(v)) : una(v); if (!s) return { l: [] };
  const pezzi = [...s.matchAll(/\+?\d+/g)], l = []; let c = null; for (const p of pezzi) { if (!c) c = { t: '', da: p.index }; c.t += p[0]; c.a = p.index + p[0].length; if (c.t.replace(/^\+39/, '').replace(/\D/g, '').length >= 9) { l.push(c); c = null } }
  if (c || !l.length || l.some(x => x.t.replace(/^\+39/, '').length > 11)) return { l: [{ chi: '', tel: s.slice(0, 120) }], dubbio: true };
  const et = (a, b) => s.slice(a, b).replace(/[^A-Za-zÀ-ÿ' ]/g, ' ').replace(/\s+/g, ' ').trim(), prima = !!et(0, l[0].da);
  return { l: l.map((x, i) => ({ chi: prima ? et(i ? l[i - 1].a : 0, x.da) : et(x.a, l[i + 1]?.da ?? s.length), tel: s.slice(x.da, x.a) })) } };
const GIORNI = ['LUN', 'MAR', 'MER', 'GIO', 'VEN', 'SAB', 'DOM'], MESI = ['GEN', 'FEB', 'MAR', 'APR', 'MAG', 'GIU', 'LUG', 'AGO', 'SET', 'OTT', 'NOV', 'DIC'], due = n => String(n).padStart(2, '0');
const capo = h => { const t = piatto(h), q = re => re.test(t); let m; if (GIORNI.includes(t)) return 'g' + (GIORNI.indexOf(t) + 1); if ((m = t.match(/^(\d{1,2})\/(\d{1,2})$/))) return 'c' + due(m[2]) + '-' + due(m[1]); if ((m = t.match(/^(\d{1,2}) ([A-Z]{3})/)) && MESI.includes(m[2])) return 's' + due(MESI.indexOf(m[2]) + 1) + '-' + due(m[1]);
  return t === 'A' || t === 'R' ? 'bus' + t : q(/^COGNOME (E )?NOME/) ? 'tutto' : t === 'COGNOME' ? 'cog' : t === 'NOME' ? 'nome' : q(/^DATA/) ? 'nas' : q(/^MODULO/) ? 'mod' : q(/^(MENSA|PRANZO)/) ? 'mensa' : q(/^(ANTICIPO|A ?\/ ?P$)/) ? 'ap' : q(/^NOTE/) ? 'note' : q(/^FOTO/) ? 'foto' : q(/^USCITA/) ? 'usc' : q(/^DELEG/) ? 'del' : q(/TEL/) ? 'tel' : '' };
const testata = f => { for (let i = 0; i < Math.min(10, f.righe.length); i++) { const r = f.righe[i], c = r.map((x, j) => typeof x === 'number' ? '' : capo(x)); if (c.includes('tutto') || c.includes('cog') && c.includes('nome')) return { i, c } } };
// fogli aggiunti dalla nostra app in fondo al file: non sono gruppi
const NOSTRI = ['VISITE MEDICHE', 'ALLERGIE E FARMACI', 'CONTATTI', 'TUTTI I GIORNI', 'PASTI PER GIORNO', 'NOTE DEL GIORNO', 'SEGNALAZIONI', 'SPAZI'];
const tipo = n => { const t = piatto(n).replace(/ \(APP\)$/, ''); return t === 'ACCOGLIENZA' ? 'acc' : NOSTRI.includes(t) ? 'nostro' : t === 'SACCO' ? 'sacco' : /^(MENSA|PRANZO)$/.test(t) ? 'mensa' : t === 'PISCINA' ? 'piscina' : /^(POME|POMERIGGIO)( [AB])?$/.test(t) ? 'pom' + (t.match(/ ([AB])$/)?.[1] || '') : 'gruppo' };
const PART = /^(D|DE|DI|DA|DAL|DALLA|DALLE|DALL|DEL|DELLA|DELLE|DELL|DEI|DEGLI|LA|LE|LI|LO|EL|AL|VAN|VON|SAN|SANTA)$/;
const dividi = s => { const p = una(s).split(' '); if (p.length < 2) return [p[0] || '', '', true]; let n = 1; while (n < p.length - 1 && PART.test(piatto(p[n - 1]).replace(/'$/, ''))) n++; return [p.slice(0, n).join(' '), p.slice(n).join(' '), p.length > 2] };
const lev = (a, b) => { if (Math.abs(a.length - b.length) > 2) return 9; let r = [...Array(b.length + 1).keys()]; for (let i = 1; i <= a.length; i++) { const q = [i]; for (let j = 1; j <= b.length; j++) q[j] = Math.min(r[j] + 1, q[j - 1] + 1, r[j - 1] + (a[i - 1] !== b[j - 1])); r = q } return r[b.length] };
export const simili = (a, b) => a !== b && lev(a, b) <= 2;
/**
 * Un bambino = una scheda, anche se compare in più fogli. Vale ACCOGLIENZA; gli altri fogli completano ciò che manca.
 * Dove qualcosa non torna non si indovina: si aggiunge un dubbio, da guardare prima di salvare.
 */
export function bambini({ fogli, d1904 }) {
  const B = [], letti = [], saltati = [], gruppi = [], ord = [...fogli].sort((a, b) => (tipo(a.nome) !== 'acc') - (tipo(b.nome) !== 'acc')), ceAcc = fogli.some(f => tipo(f.nome) === 'acc' && testata(f));
  for (const f of ord) { const T = tipo(f.nome), h = T !== 'nostro' && testata(f); if (!h) { if (T !== 'nostro' && f.righe.length) saltati.push(f.nome); continue } letti.push(f.nome); const nome = una(f.nome); let visti = [];
    for (const r of f.righe.slice(h.i + 1)) { const v = k => { const j = h.c.indexOf(k); return j < 0 ? null : r[j] }, intero = h.c.includes('tutto') ? una(v('tutto')) : una([una(v('cog')), una(v('nome'))].join(' ')); if (!/[A-Za-zÀ-ÿ]/.test(intero)) continue;
      const k = chiave(intero), nas = data(v('nas'), d1904), qui = B.filter(b => b.k === k); let b = qui.find(b => b.nas && b.nas === nas) || qui.find(b => !b.nas || !nas); if (!b && qui.length === 1 && !visti.includes(qui[0])) b = qui[0]; // stesso nome, data diversa in un altro foglio: è lui, con un dubbio
      if (!b) { const [cog, nom, dubbio] = h.c.includes('tutto') ? dividi(intero) : [una(v('cog')), una(v('nome')), !una(v('nome')) || !una(v('cog'))]; B.push(b = { k, cog, nome: nom, nas: '', note: '', del: '', con: [], giorni: {}, pres: {}, mod: '', mensa: '', ant: false, post: false, usc: false, nofoto: false, gruppi: [], pom: [], pis: '', fogli: [], dubbi: [], primo: true }); if (dubbio) b.nomi = true; if (qui.length) b.dubbi.push('C’è un altro partecipante con lo stesso nome e un’altra data di nascita.') }
      visti.push(b); b.fogli.push(nome); const dubbio = t => b.dubbi.includes(t) || b.dubbi.push(t), grezza = pulito(v('nas'));
      if (nas && b.nas && nas !== b.nas) dubbio(`Data di nascita diversa nel foglio ${nome}: ${nas.split('-').reverse().join('/')}.`); if (!b.nas) b.nas = nas; if (grezza && !nas && !b.nas) dubbio(`Data di nascita non leggibile: ${grezza.slice(0, 30)}.`);
      // note e deleghe: mai perdere un testo. Se due fogli dicono cose diverse si tengono entrambe
      for (const c of ['note', 'del']) { const t = pulito(v(c)).replace(/[ \t]+/g, ' ').replace(/^-$/, ''); if (!t || piatto(b[c]).includes(piatto(t))) continue; if (b[c]) dubbio(`${c === 'note' ? 'Note' : 'Deleghe'} diverse nel foglio ${nome}: le ho tenute entrambe.`); b[c] = b[c] && !piatto(t).includes(piatto(b[c])) ? b[c] + (c === 'note' ? '\n' : ' - ') + t : t }
      const tel = telefoni(v('tel')), cifre = t => t.replace(/^\+39/, '').replace(/\D/g, ''); if (tel.dubbio && !b.con.some(c => c.tel === tel.l[0].tel)) dubbio('Telefono da controllare: ' + tel.l[0].tel + '.'); for (const c of tel.l) if (!b.con.some(x => cifre(x.tel) === cifre(c.tel))) b.con.push(c);
      const mod = piatto(v('mod')); if (/^[GMP]$/.test(mod) && !b.mod) b.mod = mod; else if (mod && !/^[GMP]$/.test(mod)) dubbio(`MODULO non riconosciuto: ${mod.slice(0, 20)}.`);
      const pasto = piatto(v('mensa')), l = /^(1|1\.0|SI|X|M|MENSA|TRUE)$/.test(pasto) ? 'm' : /^(S|SACCO)$/.test(pasto) ? 's' : ''; if (pasto && !l && pasto !== 'NO' && pasto !== 'FALSE' && pasto !== '0') dubbio(`MENSA non riconosciuta: ${pasto.slice(0, 20)}.`); if (l && b.mensa && l !== b.mensa) dubbio(`Pranzo diverso nel foglio ${nome}: tengo ${b.mensa === 'm' ? 'mensa' : 'sacco'}.`); b.mensa ||= l;
      const ap = piatto(v('ap')); if (ap && !/^[AP]$|^A ?[/+-]? ?P$|^P ?[/+-]? ?A$/.test(ap)) dubbio(`ANTICIPO / POSTICIPO non riconosciuto: ${ap.slice(0, 20)}.`); else if (ap) { const q = ap.includes('A') + '' + ap.includes('P'); if (!b.ap) { b.ap = q; b.ant = ap.includes('A'); b.post = ap.includes('P') } else if (b.ap !== q) dubbio(`Anticipo o posticipo diversi nel foglio ${nome}: tengo quelli già letti.`) }
      if (b.primo) { b.primo = false; const foto = piatto(v('foto')), usc = piatto(v('usc')), date = h.c.some(c => c[0] === 'c' && /\d/.test(c)), si = t => /^(SI|AUTORIZZO|AUTORIZZATO|X|TRUE)$/.test(t); b.usc = si(usc); if (usc && !si(usc) && !/^NON? ?/.test(usc)) dubbio(`USCITA non riconosciuta: ${usc.slice(0, 30)}. La segno non autorizzata.`);
        // nel file estivo la colonna è compilata per tutti: se manca, per prudenza niente foto; in quello invernale si scriveva solo NO
        b.nofoto = date ? /^NO/.test(foto) : !si(foto); if (!date && h.c.includes('foto') && !foto) dubbio('FOTO vuota: per prudenza la segno non consentita.'); else if (!si(foto) && foto && !/^NO/.test(foto)) dubbio(`FOTO non riconosciuta: ${foto.slice(0, 30)}. La segno non consentita.`);
        h.c.forEach((c, j) => { if (/^c\d/.test(c)) { const m = piatto(r[j]); b.giorni[c] = /^[MGP]$/.test(m) ? m : 0; if (m && !b.giorni[c]) dubbio(`Codice ${m.slice(0, 10)} non riconosciuto il ${c.slice(4)}/${c.slice(1, 3)}.`) } });
        if (ceAcc && T !== 'acc') dubbio(`Non è in ACCOGLIENZA, l’ho trovato nel foglio ${nome}.`), b.fuori = true }
      // le spunte sono le presenze segnate dopo l'appello, un elenco per foglio come nell'app: non dicono chi è prenotato
      const el = T === 'acc' ? 'acc' : T === 'gruppo' ? !b.gruppi.length && 'grp' : T === 'sacco' || T === 'mensa' ? 'pra' : T.startsWith('pom') ? 'pom' : ''; if (el) h.c.forEach((c, j) => { if (/^[gs]\d/.test(c) && (r[j] === true || /^(X|SI|TRUE|1)$/.test(piatto(r[j])))) (b.pres[el] ||= {})[c] = 1 });
      if (T === 'gruppo') { if (!gruppi.includes(nome)) gruppi.push(nome); if (!b.gruppi.includes(nome)) b.gruppi.push(nome) } if (T.startsWith('pom') && !b.pom.includes(T.slice(3))) b.pom.push(T.slice(3)); if (T === 'sacco' && !b.mensa) b.mensa = 's'; if (T === 'mensa' && !b.mensa) b.mensa = 'm';
      if (T === 'piscina') { const s = k => v(k) === true || /^(X|SI|1|A|R|TRUE)$/.test(piatto(v(k))), a = s('busA'), t = s('busR'); b.pis = a && t ? 'AR' : a ? 'A' : t ? 'R' : 'da' } } }
  const date = B.some(b => Object.keys(b.giorni).some(g => g[0] === 'c'));
  for (const b of B) { if (!b.mod && !date && b.pom.length) { b.mod = 'G'; b.dubbi.push('È in un foglio POME ma senza la G in MODULO: lo segno giornata intera.') } if (!b.nas && !b.dubbi.some(d => /nascita/.test(d))) b.dubbi.push('Manca la data di nascita.'); if (b.gruppi.length > 1) b.dubbi.push(`È in più gruppi (${b.gruppi.join(', ')}): uso il primo.`);
    if (b.fuori) b.giorni = Object.fromEntries(Object.keys(b.giorni).map(g => [g, 0])); // i giorni li dice solo ACCOGLIENZA
    if (date && !b.fuori && !Object.values(b.giorni).some(Boolean)) b.dubbi.push('Nessun giorno segnato.');
    const s = B.find(x => x !== b && simili(x.k, b.k) && (!x.nas || !b.nas || x.nas === b.nas)); if (s) b.dubbi.push(`Il nome somiglia a ${s.cog} ${s.nome}: potrebbe essere lo stesso bambino.`) }
  // senza gruppo: si propone quello dei nati nello stesso anno, da confermare
  for (const b of B) if (!b.gruppi.length) { const n = {}; for (const x of B) if (x.nas && b.nas && x.nas.slice(0, 4) === b.nas.slice(0, 4) && x.gruppi[0]) n[x.gruppi[0]] = (n[x.gruppi[0]] || 0) + 1; b.senza = true; b.gruppi = [Object.keys(n).sort((a, c) => n[c] - n[a])[0] || gruppi[0]].filter(Boolean); b.dubbi.push('Non è in nessun foglio di gruppo: controlla quello proposto.') }
  const pomDi = {}; for (const g of gruppi) { const l = B.filter(b => b.gruppi[0] === g).flatMap(b => b.pom).filter(Boolean), a = l.filter(x => x === 'A').length; if (l.length) pomDi[g] = a * 2 >= l.length ? 'A' : 'B' }
  return { bimbi: B, gruppi: fogli.map(f => una(f.nome)).filter(n => gruppi.includes(n)), pomDi, letti, saltati, date };
}
