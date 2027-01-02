// SPDX-License-Identifier: AGPL-3.0-or-later
// Copyright (C) 2026 alessandrodpelle-maker. Codice e licenza: https://github.com/alessandrodpelle-maker/centro-app
/**
 * App centro: parte che sta nel foglio Google del centro.
 * L'app parla solo con doPost; gli istruttori non hanno accesso ai file.
 * Due file: questo, leggibile e con le colonne del vecchio Excel, e un archivio tecnico
 * separato (modifiche, storico, accessi) che non va condiviso con nessuno.
 * Prima attivazione: eseguire una volta "configura" (vedi GUIDA.md).
 */
var DATI = '_dati', PERSONE = '_persone', STORICO = '_storico', FUSO = 'Europe/Rome';
var T_DATI = ['tipo', 'id', 'dati', 'ora', 'autore', 'conflitto', 'seq', 'op'];
var T_PERS = ['email', 'nome', 'ruolo', 'sale', 'impronta', 'uid', 'ver', 'centri', 'note', 'telefono'];
// Più centri, ognuno con archivio, storico e foglio leggibile propri. CEN è il centro di cui ci si sta occupando:
// lo decide doPost dopo aver controllato che la persona vi sia abilitata.
var CEN = 'c1', CENTRI_INIZIALI = ['Zanè', 'Piovene'], SPAZI_INIZIALI = { c1: ['Palasport', 'Bocciodromo', 'Spalti', 'Parco giochi'], c2: ['Palestrina', 'Cortile', 'Aula Studio', 'Mensa', 'Sala Accoglienza'] }; // gli spazi sono di ogni centro: gli altri partono senza
function del_(k) { return CEN === 'c1' ? k : k + '_' + CEN }
function centri_() { return JSON.parse(prop_('centri') || '[{"id":"c1","nome":"Centro"}]') }
function salvaCentri_(l) { var t = JSON.stringify(l); PropertiesService.getScriptProperties().setProperty('centri', t); CacheService.getScriptCache().put('p_centri', t, 21600) }
/** I centri a cui una persona è abilitata: la segreteria tutti, gli altri quelli assegnati. */
function suoi_(p) { return centri_().filter(function (c) { return p.ruolo === 'admin' || p.centri.indexOf(c.id) >= 0 }).map(function (c) { return { id: c.id, name: c.nome } }) }
function neiCentri_(f) { var ora = CEN; try { centri_().forEach(function (c) { CEN = c.id; f(c) }) } finally { CEN = ora } }
/** Archivio, storico e foglio di un centro nuovo, con gli spazi di partenza. */
function creaCentro_(id, nome, origine) {
  var P = PropertiesService.getScriptProperties(), da = SpreadsheetApp.openById(P.getProperty('dati')), ora = CEN, io = { email: Session.getEffectiveUser().getEmail().toLowerCase(), ruolo: 'admin' }; CEN = id;
  try {
    [[DATI, T_DATI], [STORICO, T_STOR]].forEach(function (x) {
      if (da.getSheetByName(del_(x[0]))) return;
      var f = da.insertSheet(del_(x[0])); f.getRange(1, 1, f.getMaxRows(), x[1].length).setNumberFormat('@'); f.getRange(1, 1, 1, x[1].length).setValues([x[1]]);
    });
    if (!P.getProperty(del_('foglio'))) P.setProperty(del_('foglio'), SpreadsheetApp.create('Centro ' + nome).getId());
    if (origine) { // anagrafica di un altro centro: schede, visite, gruppi, istruttori dei gruppi; gli spazi no, ogni centro ha i suoi. I bambini non sono iscritti a niente e restano tra gli "anni precedenti" finché la segreteria non li sceglie
      CEN = origine; var l = righe_(DATI, 3).filter(function (r) { return r[2] !== '' && ['kid', 'med', 'group', 'duty'].indexOf(r[0]) >= 0 }); CEN = id;
      l = l.map(function (r) { var d = JSON.parse(r[2]); if (r[0] === 'kid') { d.bk = {}; d.pre = 1 } if (r[0] === 'duty') delete d.x; return { op: casuale_(), kind: r[0], id: String(r[1]), data: d, ts: Date.now(), base: 1e9 } });
      for (var i = 0; i < l.length; i += 200) push_(io, { ops: l.slice(i, i + 200) });
    }
    if (SPAZI_INIZIALI[id] && !righe_(DATI, 1).length) push_(io, { ops: SPAZI_INIZIALI[id].map(function (n, i) { return { op: casuale_(), kind: 'room', id: 'r' + (i + 1), data: { name: n, ord: i + 1 }, ts: Date.now(), base: 0 } }) });
  } finally { CEN = ora }
}
var T_STOR = ['op', 'tipo', 'id', 'dati', 'ora', 'autore', 'applicata', 'conflitto'];
var RUOLI = ['admin', 'lead', 'staff'], TIPI = ['period', 'group', 'kid', 'att', 'day', 'med', 'rep', 'room', 'use', 'duty'];
// room = spazio, use = turno di un gruppo in uno spazio (giorno|codice), duty = gruppi assegnati a una persona: f sempre, x[giorno] solo quel giorno
// le note nella scheda (kid) le scrivono la segreteria e chi è autorizzato da lei, persona per persona
// rep = segnalazione del giorno (giorno|bambino|codice): la scrivono responsabile e istruttori, ognuno cambia solo le sue, segreteria e responsabile le possono togliere
// med = visita medica: la leggono tutti, la scrive solo la segreteria

// ---------- attivazione
function configura() {
  var ss = SpreadsheetApp.getActiveSpreadsheet(), P = PropertiesService.getScriptProperties();
  P.setProperty('foglio', ss.getId());
  if (!P.getProperty('segreto')) P.setProperty('segreto', casuale_() + casuale_());
  var da = P.getProperty('dati'); if (!da) P.setProperty('dati', da = SpreadsheetApp.create('Centro, archivio della app (non aprire)').getId());
  da = SpreadsheetApp.openById(da);
  [[PERSONE, T_PERS]].forEach(function (x) {
    if (da.getSheetByName(x[0])) return;
    var f = da.insertSheet(x[0]); f.getRange(1, 1, f.getMaxRows(), x[1].length).setNumberFormat('@');
    f.getRange(1, 1, 1, x[1].length).setValues([x[1]]);
  });
  if (!P.getProperty('centri')) salvaCentri_(CENTRI_INIZIALI.map(function (n, i) { return { id: 'c' + (i + 1), nome: n } }));
  centri_().forEach(function (c) { creaCentro_(c.id, c.nome) });
  if (!ScriptApp.getProjectTriggers().some(function (t) { return t.getHandlerFunction() === 'aggiornaFoglio' })) ScriptApp.newTrigger('aggiornaFoglio').timeBased().everyMinutes(5).create();
  if (!persone_(true).length) {
    var mail = String(Session.getEffectiveUser().getEmail()).toLowerCase(), pw = casuale_().slice(0, 10);
    scriviPersona_({ email: mail, nome: 'Segreteria', ruolo: 'admin' }, pw);
    console.log('Primo accesso alla app: ' + mail + ' / password ' + pw + ' (cambiarla subito dalla app)');
  } else console.log('Già configurato.');
  neiCentri_(function (c) { console.log('Foglio di ' + c.nome + ': https://docs.google.com/spreadsheets/d/' + P.getProperty(del_('foglio'))) });
}

// ---------- prova con dati inventati
var PROVA = [['Abeti', 'Ginevra', 6, 'g2', 'G', 'm', 'P', 'Frutta secca'],
  ['Abeti', 'Tobia', 4, 'g1', 'G', 'm', 'P', ''],
  ['Brugnoli', 'Leandro', 7, 'g2', 'M', '', '', ''],
  ['Calzavento', 'Mia', 5, 'g1', 'M', 'm', '', 'Lattosio'],
  ['Dalcielo', 'Ettore', 8, 'g2', 'G', 'm', '', ''],
  ['Fiordalba', 'Nina', 3, 'g1', 'M', '', 'A', ''],
  ['Granelli', 'Oscar', 9, 'g2', 'M', '', '', 'Graminacee'],
  ['Lunardelli', 'Zeno', 12, 'g3', 'G', 'm', '', ''],
  ['Nevaio', 'Samuele', 8, 'g2', 'M', 's', '', ''],
  ['Orsolini', 'Cloe', 5, 'g1', 'G', 'm', 'A', 'Uova'],
  ['Rivabella', 'Dario', 11, 'g3', 'G', 's', 'P', ''],
  ['Sorgente', 'Amelia', 6, 'g2', 'P', '', '', '']];
var PROVA2 = [['Acquachiara', 'Bianca', 7, 'g2', 'G', 'm', '', ''],
  ['Boscoverde', 'Pietro', 5, 'g1', 'M', '', 'A', 'Arachidi'],
  ['Cantaluna', 'Irene', 9, 'g2', 'G', 'm', '', ''],
  ['Erbavoglio', 'Nico', 8, 'g2', 'G', 's', 'P', ''],
  ['Fontanella', 'Teresa', 4, 'g1', 'M', 'm', '', ''],
  ['Montalto', 'Elia', 10, 'g2', 'G', 'm', '', 'Lattosio'],
  ['Pratolino', 'Greta', 6, 'g2', 'P', '', '', ''],
  ['Vallelunga', 'Bruno', 11, 'g3', 'M', '', '', '']];
var ACCESSI_PROVA = [['sara@example.com', 'Sara', 'admin', ['c1', 'c2']], ['rita@example.com', 'Rita', 'lead', ['c1', 'c2']], ['paolo@example.com', 'Paolo', 'lead', ['c1', 'c2']], ['marta@example.com', 'Marta', 'staff', ['c1', 'c2']], ['luca@example.com', 'Luca', 'staff', ['c1']]];
// note: caratteristiche del bambino, restano nella scheda; segnalazioni del primo giorno: bambino, autore, testo
var NOTE_PROVA = { c1: { 2: 'Dislessico: leggere insieme le istruzioni dei giochi.', 4: 'Porta gli occhiali, toglierli prima dei giochi con la palla.', 7: 'A volte indisponente: meglio parlargli da solo.' }, c2: { 0: 'Dislessica: leggere insieme le istruzioni dei giochi.', 3: 'Timido, all’inizio va coinvolto nei giochi.' } };
var SEGN_PROVA = { c1: [[4, 'marta', 'Caduto in cortile, piccolo graffio al ginocchio. Medicato, da dire ai genitori.'], [9, 'luca', 'Ha mangiato poco a pranzo.'], [2, 'rita', 'Ha litigato con Oscar per il pallone, poi hanno fatto pace.']], c2: [[1, 'paolo', 'Stanco dopo la piscina, oggi ha dormito un po’.'], [3, 'marta', 'Ha litigato con Elia per il pallone, poi hanno fatto pace.']] };
/** Prepara tutto e aggiunge bambini e accessi inventati, per provare senza dati veri. */
function configuraProva() {
  configura(); var pw = casuale_().slice(0, 8), pieni = 0;
  neiCentri_(function () { if (righe_(DATI, 3).some(function (r) { return r[0] === 'kid' && r[2] !== '' })) pieni++ });
  if (pieni) return console.log('Ci sono già dei bambini: non aggiungo quelli inventati.');
  neiCentri_(function (c) { if (c.id === 'c1' || c.id === 'c2') riempiProva_(c.id === 'c1' ? PROVA : PROVA2) });
  conBlocco_(function () { ACCESSI_PROVA.forEach(function (a) { scriviPersona_({ email: a[0], nome: a[1], ruolo: a[2], centri: a[3] }, pw) }) });
  aggiornaFoglio();
  console.log('Accessi di prova, tutti con password ' + pw + ': sara@example.com (segreteria, entrambi i centri), rita@example.com e paolo@example.com (responsabili, entrambi i centri), marta@example.com (istruttrice in entrambi) e luca@example.com (istruttore nel primo)');
}
function riempiProva_(PROVA) {
  var io = { email: 'sara@example.com', nome: 'Sara', ruolo: 'admin' }, giorni = [], ops = [], ora = Date.now(), agg = function (k, id, d) { ops.push({ op: casuale_(), kind: k, id: id, data: d, ts: ora, base: 1e9 }) };
  for (var n = 0; giorni.length < 20; n++) { var g = Utilities.formatDate(new Date(ora + n * 864e5), FUSO, 'yyyy-MM-dd'), s = new Date(g + 'T12:00:00Z').getUTCDay(); if (s && s < 6) giorni.push(g) }
  agg('period', 'prova-p', { name: 'Periodo di prova', days: giorni, a: giorni[0], b: giorni[19], wd: [1, 2, 3, 4, 5], off: [] }); agg('group', 'prova-g1', { name: 'Infanzia', ord: 1 }); agg('group', 'prova-g2', { name: 'Primaria', ord: 2 }); agg('group', 'prova-g3', { name: 'Medie', ord: 3 });
  PROVA.forEach(function (r, i) {
    var bk = { 'prova-p': {} }; giorni.forEach(function (d) { bk['prova-p'][d] = { c: r[4], l: r[4] === 'P' ? '' : r[5] } });
    agg('kid', 'prova-k' + i, { cog: r[0], nome: r[1], nas: (Number(giorni[0].slice(0, 4)) - r[2]) + '-01-1' + (i % 9), gr: 'prova-' + r[3], con: [{ chi: 'Mamma', tel: '333 555 01' + (10 + i), mail: 'genitore' + i + '@example.com' }], del: i % 2 ? [] : [{ nome: 'Carla Esempio', rel: 'Nonna', tel: '333 555 01' + (30 + i) }], all: r[7], far: i === 4 ? 'Sciroppo di esempio, un cucchiaio dopo pranzo' : '', note: NOTE_PROVA[CEN][i] || '', ant: r[6] === 'A', post: r[6] === 'P', usc: r[2] > 9, nofoto: i === 5, bk: bk });
  });
  // uno senza visita, due con la visita scaduta e uno in scadenza
  PROVA.forEach(function (r, i) { if (i !== 2) agg('med', 'prova-k' + i, { ok: true, sc: Utilities.formatDate(new Date(ora + ({ 3: 15, 6: -45, 8: -20 }[i] || 150 + i * 9) * 864e5), FUSO, 'yyyy-MM-dd') }) });
  agg('duty', 'marta@example.com', { g: 'prova-g1' }); agg('duty', CEN === 'c1' ? 'luca@example.com' : 'paolo@example.com', { g: 'prova-g2' });
  giorni.forEach(function (d) { [['g1', 'r1', '08:00', '10:00'], ['g1', 'r2', '10:00', '12:00'], ['g1', 'r4', '14:00', '16:00'], ['g2', 'r4', '08:00', '10:00'], ['g2', 'r1', '10:00', '12:00'], ['g2', 'r3', '14:00', '17:00']].forEach(function (t, i) { agg('use', d + '|prova-u' + i, { g: 'prova-' + t[0], r: t[1], a: t[2], b: t[3] }) }) });
  for (var j = 0; j < ops.length; j += 200) push_(io, { ops: ops.slice(j, j + 200) });
  SEGN_PROVA[CEN].forEach(function (s, i) { push_({ email: s[1] + '@example.com', ruolo: s[1] === 'rita' || s[1] === 'paolo' ? 'lead' : 'staff' }, { ops: [{ op: casuale_(), kind: 'rep', id: giorni[0] + '|prova-k' + s[0] + '|prova-s' + i, data: { t: s[2] }, ts: ora, base: 0 }] }) });
}
/** Toglie bambini e accessi inventati, lascia tutto il resto. */
function svuotaProva() {
  var tolti = 0; neiCentri_(function () { tolti += svuotaCentro_() });
  conBlocco_(function () { ACCESSI_PROVA.forEach(function (a) { var p = trova_(persone_(true), a[0]); if (p) foglio_(PERSONE).deleteRow(p.riga) }); CacheService.getScriptCache().remove('persone') });
  aggiornaFoglio(); console.log('Dati di prova tolti: ' + tolti);
}
function svuotaCentro_() {
  var R = righe_(DATI, 8).filter(function (r) { return r[2] !== '' }).map(rec_), mio = function (id) { return /(^|\|)prova-/.test(id) };
  var resta = R.some(function (r) { return r.kind === 'kid' && !mio(r.id) }), ops = R.filter(function (r) { return (mio(r.id) || r.kind === 'duty' && ACCESSI_PROVA.some(function (a) { return a[0] === r.id })) && !(resta && (r.kind === 'group' || r.kind === 'period')) }).map(function (r) { return { op: casuale_(), kind: r.kind, id: r.id, data: null, ts: Date.now(), base: 1e9 } });
  for (var i = 0; i < ops.length; i += 200) push_({ email: 'sara@example.com', ruolo: 'admin' }, { ops: ops.slice(i, i + 200) });
  return ops.length;
}

// ---------- ingresso
function doGet() { return json_({ ok: true, r: 'centro' }) }
function doPost(e) {
  try {
    var q = JSON.parse(e.postData.contents), f = FUNZIONI[q.f];
    if (!f) throw err_('richiesta');
    if (q.f === 'login') return json_({ ok: true, r: login_(q.a || {}) });
    var io = sessione_(q.t), mio = suoi_(io).map(function (c) { return c.id }); if (!mio.length) throw err_('not_member');
    // il centro chiesto dal telefono vale solo se la persona vi è abilitata: ogni lettura e scrittura passa da qui
    if (q.c !== undefined && mio.indexOf(q.c) < 0 && q.f !== 'centri' && q.f !== 'logout') throw err_('centro');
    CEN = mio.indexOf(q.c) >= 0 ? q.c : mio[0];
    return json_({ ok: true, r: f(io, q.a || {}, q.t) });
  } catch (x) {
    if (!x.codice) console.error(x && x.stack || x);
    return json_({ err: x.codice || 'server' });
  } finally { CEN = 'c1' }
}
var FUNZIONI = { login: login_, push: push_, pull: pull_, logout: logout_, my_password: miaPassword_, list_members: elenco_, set_member: salvaPersona_, del_member: togliPersona_, centri: suoi_, set_center: salvaCentro_ };
function json_(o) { return ContentService.createTextOutput(JSON.stringify(o)).setMimeType(ContentService.MimeType.JSON) }
function err_(c) { var e = new Error(c); e.codice = c; return e }
function casuale_() { return Utilities.getUuid().replace(/-/g, '') }
function hex_(b) { return b.map(function (x) { return ('0' + (x & 255).toString(16)).slice(-2) }).join('') }
function impronta_(testo) { return hex_(Utilities.computeHmacSha256Signature(testo, PropertiesService.getScriptProperties().getProperty('segreto'), Utilities.Charset.UTF_8)) }
// memoria veloce davanti alle proprietà: Google ne limita le letture giornaliere
function prop_(k) { var C = CacheService.getScriptCache(), v = C.get('p_' + k); if (v === null) { v = PropertiesService.getScriptProperties().getProperty(k); if (v !== null) C.put('p_' + k, v, 21600) } return v }
function token_(t) { return 's_' + hex_(Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, String(t))) }
function foglio_(n) { return SpreadsheetApp.openById(prop_('dati')).getSheetByName(n === PERSONE ? n : del_(n)) }
function posto_(f, riga) { if (f.getMaxRows() < riga) f.insertRowsAfter(f.getMaxRows(), riga - f.getMaxRows() + 200) }
function conBlocco_(f) {
  var l = LockService.getScriptLock(); if (!l.tryLock(20000)) throw err_('server');
  try { var r = f(); SpreadsheetApp.flush(); return r } finally { l.releaseLock() }
}
function righe_(n, col) { var f = foglio_(n), u = f.getLastRow(); return u < 2 ? [] : f.getRange(2, 1, u - 1, col).getValues() }

// ---------- persone e accessi
function persone_(fresco) {
  var C = CacheService.getScriptCache(), c = !fresco && C.get('persone'); if (c) return JSON.parse(c);
  var l = righe_(PERSONE, 10).map(function (r, i) { return { riga: i + 2, email: String(r[0]), nome: String(r[1]), ruolo: String(r[2]), sale: String(r[3]), impronta: String(r[4]), uid: String(r[5]), ver: String(r[6]), centri: String(r[7]).split(',').filter(Boolean), note: String(r[8]) === '1', tel: String(r[9] || '').replace(/^'/, '') } }).filter(function (p) { return p.email });
  C.put('persone', JSON.stringify(l), 600); return l;
}
function trova_(l, m) { return l.filter(function (p) { return p.email === m })[0] }
function scriviPersona_(d, pw) {
  var p = trova_(persone_(true), d.email), f = foglio_(PERSONE), n = p || { riga: f.getLastRow() + 1, email: d.email, uid: casuale_(), ver: '0', sale: '', impronta: '', centri: [], note: false, tel: '' };
  n.nome = d.nome.replace(/^[=+@'-]+/, '') || '?'; n.ruolo = d.ruolo; if (d.note !== undefined) n.note = d.note; if (d.tel !== undefined) n.tel = d.tel; if (d.ruolo === 'admin') n.note = false; if (d.centri) n.centri = d.centri; else if (!n.centri.length) n.centri = d.ruolo === 'lead' ? centri_().map(function (c) { return c.id }) : ['c1']; // i responsabili partono abilitati a tutti i centri, la segreteria può toglierli
  if (pw) { n.sale = casuale_(); n.impronta = impronta_(n.sale + pw); n.ver = String(Number(n.ver) + 1) }
  posto_(f, n.riga); f.getRange(n.riga, 1, 1, 10).setNumberFormat('@').setValues([[n.email, n.nome, n.ruolo, n.sale, n.impronta, n.uid, n.ver, n.centri.join(','), n.note ? '1' : '', testo_(n.tel || '')]]);
  SpreadsheetApp.flush(); CacheService.getScriptCache().remove('persone'); return n; // prima si scrive davvero, altrimenti un telefono che legge ora rimette in memoria la password vecchia
}
function nuovaSessione_(p) {
  var t = casuale_() + casuale_(), P = PropertiesService.getScriptProperties(), tutte = P.getProperties(), ora = Date.now();
  Object.keys(tutte).forEach(function (k) { if (k.indexOf('s_') === 0 && JSON.parse(tutte[k]).fine < ora) P.deleteProperty(k) });
  P.setProperty(token_(t), JSON.stringify({ email: p.email, uid: p.uid, ver: p.ver, fine: ora + 120 * 864e5 })); return t;
}
function login_(a) {
  var mail = String(a.email || '').trim().toLowerCase(), C = CacheService.getScriptCache(), k = 'no_' + impronta_(mail).slice(0, 40), n = Number(C.get(k) || 0);
  if (n >= 8) throw err_('troppi');
  var p = trova_(persone_(), mail), i = impronta_((p ? p.sale : 'x') + String(a.password || ''));
  if (!p || i !== p.impronta) { C.put(k, String(n + 1), 900); throw err_('password') }
  C.remove(k); return { token: nuovaSessione_(p), centri: suoi_(p) };
}
function sessione_(t) {
  var s = t && prop_(token_(t)); if (!s) throw err_('login');
  s = JSON.parse(s); if (s.fine < Date.now()) throw err_('login');
  var p = trova_(persone_(), s.email); if (!p || p.uid !== s.uid) throw err_('not_member');
  if (p.ver !== s.ver) throw err_('login'); return p;
}
function logout_(io, a, t) { var k = token_(t); PropertiesService.getScriptProperties().deleteProperty(k); CacheService.getScriptCache().remove('p_' + k); return true }
function robusta_(pw) { if (String(pw || '').length < 8) throw err_('corta') }
function miaPassword_(io, a) {
  robusta_(a.nuova); if (impronta_(io.sale + String(a.vecchia || '')) !== io.impronta) throw err_('password');
  return conBlocco_(function () { return { token: nuovaSessione_(scriviPersona_(io, a.nuova)) } });
}
function soloSegreteria_(io) { if (io.ruolo !== 'admin') throw err_('not_admin') }
function elenco_(io) { soloSegreteria_(io); return persone_(true).map(function (p) { return { email: p.email, name: p.nome, role: p.ruolo, notes: !!p.note, phone: p.tel || '', centers: suoi_(p).map(function (c) { return c.id }) } }).sort(function (a, b) { return a.name < b.name ? -1 : 1 }) }
function salvaPersona_(io, a) {
  soloSegreteria_(io); var mail = String(a.email || '').trim().toLowerCase(), nome = String(a.name || '').trim().slice(0, 60);
  if (!/^\S+@\S+\.\S+$/.test(mail) || mail.length > 120 || !nome || RUOLI.indexOf(a.role) < 0) throw err_('richiesta');
  var ce = a.centers && centri_().map(function (c) { return c.id }).filter(function (c) { return a.centers.indexOf(c) >= 0 }); if (ce && !ce.length && a.role !== 'admin') throw err_('centri');
  if (mail === io.email && a.role !== 'admin') throw err_('self');
  return conBlocco_(function () { if (!trova_(persone_(true), mail) || a.password) robusta_(a.password); scriviPersona_({ email: mail, nome: nome, ruolo: a.role, centri: ce, note: a.notes === undefined ? undefined : a.notes === true, tel: a.phone === undefined ? undefined : String(a.phone || '').trim().slice(0, 30) }, a.password); return true });
}
function togliPersona_(io, a) {
  soloSegreteria_(io); if (a.email === io.email) throw err_('self');
  return conBlocco_(function () { var p = trova_(persone_(true), a.email); if (p) foglio_(PERSONE).deleteRow(p.riga); SpreadsheetApp.flush(); CacheService.getScriptCache().remove('persone'); return true });
}

/** Solo la segreteria: cambia il nome di un centro o ne aggiunge uno. */
function salvaCentro_(io, a) {
  soloSegreteria_(io); var nome = String(a.name || '').trim().slice(0, 30), id = a.id; if (!nome) throw err_('richiesta');
  var da = !a.id && a.from ? String(a.from) : ''; if (da && !centri_().some(function (c) { return c.id === da })) throw err_('richiesta');
  var elenco = function () {
    var l = JSON.parse(PropertiesService.getScriptProperties().getProperty('centri') || '[]'), c = l.filter(function (x) { return x.id === id })[0];
    if (l.some(function (x) { return x !== c && x.nome.toLowerCase() === nome.toLowerCase() })) throw err_('doppio');
    if (id && !c || !id && l.length >= 10) throw err_('richiesta');
    if (c) c.nome = nome; else { id = 'c' + (l.length + 1); l.push({ id: id, nome: nome }) }
    return l;
  };
  if (a.id) conBlocco_(function () { salvaCentri_(elenco()) });
  else { // prima si prepara tutto, poi il centro compare: se qualcosa si interrompe basta riprovare
    elenco(); creaCentro_(id, nome, da); id = a.id;
    conBlocco_(function () { var l = elenco(); salvaCentri_(l); if (da) persone_(true).forEach(function (p) { if (p.ruolo !== 'admin' && p.centri.indexOf(da) >= 0 && p.centri.indexOf(id) < 0) scriviPersona_({ email: p.email, nome: p.nome, ruolo: p.ruolo, centri: p.centri.concat(id) }) }) });
  }
  neiCentri_(function () { PropertiesService.getScriptProperties().setProperty(del_('daRifare'), '1') }); return suoi_(io); // il nome del centro è anche nel nome dei suoi file
}

// ---------- dati
function rec_(r) { return { kind: String(r[0]), id: String(r[1]), data: r[2] === '' ? null : JSON.parse(r[2]), ts: Number(r[3]), by: String(r[4]), conflict: String(r[5]) === '1', seq: Number(r[6]) } }
/** Riceve le modifiche di un telefono, anche fatte senza rete. Ripetere l'invio non crea doppioni. */
function push_(io, a) {
  var ops = (a.ops || []).slice(0, 200);
  if (ops.some(function (o) { return o.kind === 'period' })) ops.sort(function (x, y) { return (Number(x.ts) || 0) - (Number(y.ts) || 0) }); // chiudere o riaprire un campo vale solo per ciò che è stato fatto dopo
  return conBlocco_(function () {
    var C = CacheService.getScriptCache(), noto = C.get(del_('seq')), f = foglio_(DATI), quante = Math.max(0, f.getLastRow() - 1), tutto = noto === null || !quante || ops.some(function (o) { return (o.kind === 'kid' && !o.data) || o.kind === 'period' });
    // finché la scrittura non è finita la memoria veloce non vale; se si interrompe, il prossimo rilegge tutto l'archivio
    var prec = C.get(del_('ult')); C.remove(del_('seq')); C.remove(del_('ult'));
    // di norma bastano tipo e codice di ogni riga, più le righe da cambiare per intero
    var R = tutto ? righe_(DATI, 8) : f.getRange(2, 1, quante, 2).getValues();
    if (!tutto) { var cerca = {}, hit = []; ops.forEach(function (o) { cerca[o.kind + '|' + o.id] = 1 }); R.forEach(function (r, i) { if (cerca[r[0] + '|' + r[1]]) hit.push(i) }); if (hit.length > 30) R = righe_(DATI, 8), tutto = true; else hit.forEach(function (i) { R[i] = f.getRange(i + 2, 1, 1, 8).getValues()[0] }) }
    var dove = {}, seq = tutto ? 0 : Number(noto), ora = Date.now(), nuove = [], toccate = {}, storia = [], no = [], fuori = {}, via = [], prima = R.length, arc = io.ruolo === 'admin' || !io.ruolo ? { h: '', x: {} } : arc_(true), cambia = false, giorni_ = function (t) { return t === '' ? '' : JSON.stringify(JSON.parse(t).bk || {}) };
    R.forEach(function (r, i) { dove[r[0] + '|' + r[1]] = i; if (tutto) seq = Math.max(seq, Number(r[6])) }); var primaSeq = seq;
    var scrivi = function (i) { if (i < prima) toccate[i] = 1 }, fermi = tutto ? chiusiDa_(R) : chiusi_(), archiviate = [];
    ops.forEach(function (o) {
      var k = String(o.kind), id = String(o.id), d = o.data === null || o.data === undefined ? '' : JSON.stringify(o.data);
      var i = dove[k + '|' + id], v = i === undefined ? null : R[i];
      // le note della scheda sono della segreteria e di chi è autorizzato. Dal responsabile senza permesso si salva il resto e la nota resta quella che c'è
      // (una scheda ripristinata dopo l'eliminazione riprende la sua); dall'istruttore con il permesso si prende solo la nota
      var c_e = !!v && String(v[2]) !== '', soloNota = k === 'kid' && d !== '' && io.ruolo === 'staff' && io.note && c_e;
      if (k === 'kid' && d !== '' && io.ruolo === 'lead' && !io.note && (c_e || !v)) { var x = JSON.parse(d), n0 = c_e ? JSON.parse(v[2]).note : undefined; if (n0 === undefined) delete x.note; else x.note = n0; d = JSON.stringify(x) }
      if (soloNota) { var y = JSON.parse(v[2]); y.note = String(JSON.parse(d).note || '').slice(0, 2000); d = JSON.stringify(y) }
      // segnalazioni: le scrivono responsabile e istruttori; la segreteria può toglierle e annullare
      var puo = k === 'rep' ? (v ? String(v[4]) === io.email || (d === '' && io.ruolo !== 'staff') : io.ruolo !== 'admin') : io.ruolo === 'admin' || soloNota || (io.ruolo === 'lead' && (k === 'kid' || k === 'att' || k === 'day' || k === 'use')) || (k === 'att' && d !== '') || k === 'use';
      if (TIPI.indexOf(k) < 0 || !/^[\w|.:@+-]{1,200}$/.test(id) || !/^[\w-]{8,60}$/.test(String(o.op)) || d.length > 45000 || !puo || (k === 'kid' && arc.x[id] === 1)) { no.push(o.op); if (dove[k + '|' + id] !== undefined) fuori[dove[k + '|' + id]] = 1; return }
      if (v && (String(v[7]) === String(o.op) || C.get('op_' + o.op))) { fuori[i] = 1; return }
      // campo archiviato: presenze, note, segnalazioni, turni, iscrizioni e date non cambiano più, neanche se la modifica è stata fatta prima senza rete. Chi l'ha fatta viene avvisato
      var fermo = ['att', 'day', 'rep', 'use'].indexOf(k) >= 0 ? fermi.g[id.slice(0, 10)] : k === 'period' && v && String(v[2]) !== '' && fermi.p[id] && !(d !== '' && Number((JSON.parse(d).arc || {}).ts) > Number(JSON.parse(v[2]).arc.ts)) ? fermi.p[id] : '';
      if (fermo && !(d === '' && (!v || String(v[2]) === ''))) { no.push(o.op); archiviate.push({ op: String(o.op), n: fermo }); if (v) fuori[i] = 1; return }
      if (k === 'kid' && d !== '') {
        var nk = JSON.parse(d), vk = v && String(v[2]) !== '' ? JSON.parse(v[2]) : {}, tocca = '';
        Object.keys(fermi.p).forEach(function (q) { var a = (nk.bk || {})[q], b = (vk.bk || {})[q]; if (giorniDi_(a) === giorniDi_(b)) return; tocca = fermi.p[q]; nk.bk = nk.bk || {}; if (b) nk.bk[q] = b; else delete nk.bk[q] });
        if (tocca) { d = JSON.stringify(nk); archiviate.push({ op: String(o.op), n: tocca }) }
      }
      var t = Math.min(Number(o.ts) || 0, ora + 5000), visto = v && Number(o.base || 0) >= Number(v[6]);
      // modifica fatta senza aver visto quella di un altro, con esito diverso
      var urto = !!v && !visto && String(v[4]) !== io.email && String(v[2]) !== d;
      var vince = !v || visto || t > Number(v[3]) || (t === Number(v[3]) && io.email > String(v[4]));
      if (vince) {
        var riga = [k, id, d, String(t), io.email, urto ? '1' : '', String(++seq), String(o.op)];
        if (k === 'period' || (k === 'kid' && giorni_(v ? String(v[2]) : '') !== giorni_(d))) cambia = true;
        if (v) { R[i] = riga; scrivi(i) } else { i = dove[k + '|' + id] = R.length; R.push(riga) }
        if (k === 'kid' && d === '') {
          via.push(id); // con la scheda spariscono presenze, note, visita e segnalazioni, anche quelle che chi elimina non ha ancora ricevuto
          for (var m = 0; m < R.length; m++) if (R[m][0] !== 'kid' && String(R[m][2]) !== '' && String(R[m][1]).split('|').indexOf(id) >= 0) { R[m] = [R[m][0], R[m][1], '', String(t), io.email, '', String(++seq), casuale_()]; scrivi(m) }
        }
        if (k === 'period') fermi = chiusiDa_(R);
      } else if (urto) { v[5] = '1'; v[6] = String(++seq); scrivi(i) }
      C.put('op_' + o.op, '1', 21600); storia.push([String(o.op), k, id, d, String(t), io.email, vince ? '1' : '', urto ? '1' : '']); fuori[i] = 1;
    });
    if (cambia) { C.remove(del_('arc')); C.remove(del_('chiusi')) }
    Object.keys(toccate).forEach(function (i) { f.getRange(Number(i) + 2, 1, 1, 8).setValues([R[i]]) });
    nuove = R.slice(prima); if (nuove.length) posto_(f, R.length + 1); if (nuove.length) f.getRange(prima + 2, 1, nuove.length, 8).setNumberFormat('@').setValues(nuove);
    if (storia.length) { var s = foglio_(STORICO); posto_(s, s.getLastRow() + storia.length); s.getRange(s.getLastRow() + 1, 1, storia.length, 8).setNumberFormat('@').setValues(storia); if (s.getLastRow() > 20000) s.deleteRows(2, 5000); PropertiesService.getScriptProperties().setProperty(del_('daRifare'), '1') }
    if (via.length) dimentica_(via);
    var cambiate = Object.keys(toccate).map(function (i) { return R[i] }).concat(nuove).filter(function (r) { return Number(r[6]) > primaSeq }).map(rec_);
    SpreadsheetApp.flush(); recenti_(prec, primaSeq, seq, cambiate); C.put(del_('seq'), String(seq), 21600);
    return { now: Date.now(), rejected: no, archived: archiviate, records: Object.keys(fuori).map(function (i) { return rec_(R[i]) }).filter(visibile_(arc)) };
  });
}
/** Campi chiusi e archiviati dalla segreteria: p = nome per codice, g = nome per giorno, esclusi i giorni che appartengono anche a un campo aperto. */
function chiuso_(p) { return !!p.arc && p.arc.s === 'chiuso' }
function giorniDi_(b) { return Object.keys(b || {}).filter(function (d) { return b[d] && b[d].c }).sort().map(function (d) { return d + b[d].c + (b[d].l || '') }).join() }
function chiusiDa_(R) {
  var o = { p: {}, g: {} }, L = R.filter(function (r) { return r[0] === 'period' && r[2] !== undefined && String(r[2]) !== '' }).map(function (r) { var d = JSON.parse(r[2]); d.id = String(r[1]); return d });
  L.filter(chiuso_).forEach(function (p) { o.p[p.id] = p.name; p.days.forEach(function (d) { o.g[d] = p.name }) }); L.forEach(function (p) { if (!chiuso_(p)) p.days.forEach(function (d) { delete o.g[d] }) }); return o;
}
function chiusi_() { var C = CacheService.getScriptCache(), c = C.get(del_('chiusi')); if (c) return JSON.parse(c); var o = chiusiDa_(righe_(DATI, 3)), t = JSON.stringify(o); if (t.length < 90000) C.put(del_('chiusi'), t, 21600); return o }
/** Eliminata una scheda, i suoi dati non restano nello storico. */
function dimentica_(ids) {
  var s = foglio_(STORICO), r = righe_(STORICO, 8); if (!r.length) return;
  s.getRange(2, 4, r.length, 1).setValues(r.map(function (x) { return [ids.some(function (i) { return String(x[2]).split('|').indexOf(i) >= 0 }) ? '' : x[3]] }));
}
// ultime modifiche tenute in memoria: un telefono aggiornato di recente riceve le novità senza rileggere l'archivio
function recenti_(prec, da, a, nuove) {
  var u = prec && JSON.parse(prec), mie = {}; if (!u || u.a !== da) u = { da: da, l: [] };
  nuove.forEach(function (r) { mie[r.kind + '|' + r.id] = 1 });
  u.a = a; u.l = u.l.filter(function (r) { return !mie[r.kind + '|' + r.id] }).concat(nuove).sort(function (x, y) { return x.seq - y.seq });
  var t = JSON.stringify(u); while (t.length > 45000 && u.l.length) { var via = u.l.splice(0, Math.ceil(u.l.length / 2)); u.da = via[via.length - 1].seq; t = JSON.stringify(u) }
  if (t.length <= 45000) CacheService.getScriptCache().put(del_('ult'), t, 21600);
}
function novita_(da) {
  var C = CacheService.getScriptCache(), s = C.get(del_('seq')); if (s === null) return null; if (Number(s) === da) return { s: da, l: [] };
  var u = C.get(del_('ult')); u = u && JSON.parse(u); return u && u.da <= da && da <= u.a ? { s: u.a, l: u.l.filter(function (r) { return r.seq > da }) } : null;
}
/**
 * Bambini degli anni precedenti: iscritti a periodi finiti (o portati da un altro centro, pre) e a nessuno in corso o futuro. Solo la segreteria riceve le loro schede e ciò che le riguarda.
 * Finché non comincia un periodo nuovo vale ancora l'ultimo finito, così le liste non si svuotano tra un periodo e l'altro. Stessa regola in docs/app.js (passati).
 */
function passati_(P, K, oggi) {
  var fine = function (p) { return p.days[p.days.length - 1] }, vivi = P.filter(function (p) { return !chiuso_(p) && fine(p) >= oggi }), finiti = P.filter(function (p) { return chiuso_(p) || fine(p) < oggi }).sort(function (a, b) { return fine(a) < fine(b) ? 1 : -1 });
  var ultimo = finiti.filter(function (p) { return !chiuso_(p) })[0]; if (ultimo && !vivi.some(function (p) { return p.days[0] <= oggi })) vivi.push(ultimo); // un campo archiviato lo vede solo la segreteria
  var in_ = function (k, p) { var b = (k.bk || {})[p.id] || {}; return Object.keys(b).some(function (d) { return b[d] && b[d].c }) }, x = {};
  K.forEach(function (k) { if (!vivi.some(function (p) { return in_(k, p) }) && (k.pre || finiti.some(function (p) { return in_(k, p) }))) x[k.id] = 1 }); return x;
}
/** Vero se quella persona segue il gruppo g quel giorno, in un turno che comincia alle ore a. Stessa regola della app (turno e fa in docs/app.js). */
function turno_(d, giorno, g, a, pom) {
  var x = d.x && d.x[giorno], f = x !== undefined ? x || {} : d.f || (d.g === 'acc' ? { a: 1 } : d.g ? { m: [d.g], p: [d.g] } : {});
  return g === 'acc' ? !!f.a : a < '13:00' ? (f.m || []).indexOf(g) >= 0 : (f.p || []).indexOf(g) >= 0 || (f.p || []).indexOf('pom' + pom) >= 0;
}
/** L'elenco da non inviare, con la sua impronta: se cambia, i telefoni ricevono tutto da capo e tolgono ciò che non devono più avere. */
function arc_(bloccato) {
  var C = CacheService.getScriptCache(), oggi = Utilities.formatDate(new Date(), FUSO, 'yyyy-MM-dd'), c = C.get(del_('arc')); c = c && JSON.parse(c); if (c && c.g === oggi) return c;
  var f = function () { var P = [], K = []; righe_(DATI, 3).forEach(function (r) { if (r[2] === '' || (r[0] !== 'period' && r[0] !== 'kid')) return; var d = JSON.parse(r[2]); d.id = String(r[1]); (r[0] === 'kid' ? K : P).push(d) });
    var x = passati_(P, K, oggi), l = Object.keys(x).sort(), o = { g: oggi, x: x, h: l.length ? hex_(Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, l.join(), Utilities.Charset.UTF_8)).slice(0, 16) : '' }, t = JSON.stringify(o); if (t.length < 90000) C.put(del_('arc'), t, 21600); return o };
  return bloccato ? f() : conBlocco_(f);
}
function visibile_(arc) { return function (r) { return !arc.h || !String(r.id).split('|').some(function (i) { return arc.x[i] === 1 }) } }
function pull_(io, a) {
  var arc = io.ruolo === 'admin' ? { h: '', x: {} } : arc_(), tutto = a.arc !== undefined && String(a.arc) !== arc.h, da = tutto ? 0 : Number(a.since) || 0, n = novita_(da), s, l;
  if (n) { s = n.s; l = n.l } else conBlocco_(function () {
    n = novita_(da); if (n) { s = n.s; l = n.l; return } // intanto un altro telefono ha già riletto tutto
    var C = CacheService.getScriptCache(), R = righe_(DATI, 8); s = 0; l = []; R.forEach(function (r) { var q = Number(r[6]); if (q > s) s = q; if (q > da) l.push(rec_(r)) });
    var ult = R.filter(function (r) { return Number(r[6]) > s - 150 }).map(rec_); recenti_(null, Math.max(0, s - 150), s, ult); C.put(del_('seq'), String(s), 21600);
  });
  var nomi = {}; persone_().forEach(function (p) { if (p.ruolo === 'admin' || p.centri.indexOf(CEN) >= 0) nomi[p.email] = p.nome });
  var campi = io.ruolo === 'staff' ? {} : JSON.parse(prop_(del_('campi')) || '{}'), via = 'https://docs.google.com/spreadsheets/d/', fogli = {}; if (io.ruolo === 'admin') Object.keys(campi.l || {}).forEach(function (i) { fogli[i] = via + campi.l[i].f });
  return { now: Date.now(), seq: Number(s), records: l.filter(visibile_(arc)).sort(function (x, y) { return x.seq - y.seq }), arc: arc.h, tutto: tutto, names: nomi, me: { email: io.email, name: io.nome, role: io.ruolo, notes: !!io.note }, centri: suoi_(io),
    sheet: io.ruolo !== 'staff' ? via + (campi.l && campi.l[campi.ora] ? campi.l[campi.ora].f : prop_(del_('foglio'))) : '', fogli: fogli };
}

// cambia quando cambia la disposizione delle colonne: i fogli già scritti si rifanno da soli
var FORMA = '2';
// ---------- fogli leggibili, rifatti entro cinque minuti da ogni modifica. Ogni campo (un periodo in un centro) ha il suo file, creato da solo.
// Finito il campo si scrive un'ultima volta e poi resta fermo, a meno che si correggano iscrizioni, presenze o note di quei giorni.
/**
 * Il file di un campo: {f: file, k: sigla per le proprietà, n: nome, a, b: giorni, h: impronta dell'ultima scrittura dopo la fine}.
 * Il primo campo prende il foglio che c'è già. Il file di un campo eliminato si riusa solo se non ha presenze, altrimenti resta nel Drive com'era.
 */
function campo_(M, p, nome, periodi, usato) {
  var P = PropertiesService.getScriptProperties(), c = M.l[p.id], g = p.days;
  if (!c) {
    var primo = P.getProperty(del_('foglio')), i = Object.keys(M.l).filter(function (i) { return !periodi[i] && !usato(M.l[i]) })[0];
    if (i) { c = M.l[i]; delete M.l[i]; delete c.h } else if (!Object.keys(M.l).some(function (i) { return M.l[i].f === primo })) c = { f: primo, k: '' }; else c = { f: SpreadsheetApp.create(nome).getId(), k: '_' + p.id, n: nome };
    M.l[p.id] = c; campi_(M);
  }
  if (c.n !== nome) { SpreadsheetApp.openById(c.f).rename(nome); c.n = nome }
  c.a = g[0]; c.b = g[g.length - 1]; return c;
}
function campi_(M) { var t = JSON.stringify(M); PropertiesService.getScriptProperties().setProperty(del_('campi'), t); CacheService.getScriptCache().put('p_' + del_('campi'), t, 21600) }
function aggiornaFoglio() {
  var no; neiCentri_(function (c) { try { aggiornaCentro_(c.nome) } catch (x) { no = x } }); if (no) throw no;
}
/** I giorni aperti della settimana da mostrare nei fogli di base: quella in corso, o la prossima se il centro è chiuso fino ad allora, o l'ultima. */
function settimana_(gg, oggi) {
  var lun = function (d) { var x = new Date(d + 'T12:00:00Z'); x.setUTCDate(x.getUTCDate() - (x.getUTCDay() + 6) % 7); return x.toISOString().slice(0, 10) };
  if (!gg.length) return []; var q = lun(gg.filter(function (d) { return d >= oggi })[0] || gg[gg.length - 1]); return gg.filter(function (d) { return lun(d) === q });
}
/** Piovene era partito con gli spazi di Zanè: una volta sola prende i suoi, se nessuno li ha rinominati o usati (i turni inventati della prova non contano). */
function spaziPiovene_() {
  var P = PropertiesService.getScriptProperties(); if (CEN !== 'c2' || P.getProperty('spaziC2')) return;
  var R = righe_(DATI, 3), S = R.filter(function (r) { return r[0] === 'room' && r[2] !== '' }).map(function (r) { return [String(r[1]), JSON.parse(r[2]).name] }).sort();
  var uguali = JSON.stringify(S) === JSON.stringify(SPAZI_INIZIALI.c1.map(function (n, i) { return ['r' + (i + 1), n] })), usati = R.some(function (r) { return r[0] === 'use' && r[2] !== '' && !/\|prova-/.test(r[1]) });
  if (uguali && !usati) push_({ email: Session.getEffectiveUser().getEmail().toLowerCase(), ruolo: 'admin' }, { ops: SPAZI_INIZIALI.c2.map(function (n, i) { return { op: casuale_(), kind: 'room', id: 'r' + (i + 1), data: { name: n, ord: i + 1 }, ts: Date.now(), base: 1e9 } }) });
  P.setProperty('spaziC2', '1');
}
function aggiornaCentro_(centro) {
  spaziPiovene_(); var P = PropertiesService.getScriptProperties(); adesso = Utilities.formatDate(new Date(), FUSO, 'yyyy-MM-dd');
  var uso = String(P.getProperty('usoFoglio') || '').split('|'), speso = uso[0] === adesso ? Number(uso[1]) : 0, inizio = Date.now();
  // un account gratuito ha 90 minuti al giorno per i lavori automatici: se se ne vanno, si riscrive più di rado
  if (speso > 35 * 6e4 && P.getProperty(del_('giornoFoglio')) === adesso && inizio - Number(P.getProperty(del_('ultimoFoglio')) || 0) < (speso > 60 * 6e4 ? 60 : 15) * 6e4) return;
  // anche una volta al giorno: cambiano i colori delle scadenze e il periodo in corso
  if (P.getProperty(del_('daRifare')) !== '1' && P.getProperty(del_('giornoFoglio')) === adesso && P.getProperty(del_('forma')) === FORMA) return;
  // si legge con il blocco, si scrive senza: i telefoni non devono aspettare
  var righe = conBlocco_(function () { P.setProperty(del_('daRifare'), ''); return righe_(DATI, 8) });
  try {
    var V = { period: [], group: [], kid: [] }, pres = {}, past = {}, note = {}, vis = {}, segn = [], turni = [], capo = [], stanza = {}, chi_ = {};
    persone_(true).forEach(function (p) { chi_[p.email] = p.nome });
    righe.forEach(function (r) { if (r[2] === '') return; var x = rec_(r); if (x.kind === 'att') { pres[x.id] = x.data.p; if (x.data.p && x.data.l) past[x.id] = x.data.l } else if (x.kind === 'day') note[x.id] = x.data.t; else if (x.kind === 'rep') segn.push({ d: x.id.split('|')[0], k: x.id.split('|')[1], ts: x.ts, chi: chi_[x.by] || x.by, t: x.data.t }); else if (x.kind === 'room') stanza[x.id] = x.data.name; else if (x.kind === 'duty') { if (chi_[x.id]) capo.push({ n: chi_[x.id], d: x.data }) } else if (x.kind === 'use') turni.push({ d: x.id.slice(0, 10), u: x.data }); else if (x.kind === 'med') vis[x.id] = x.data; else { x.data.id = x.id; V[x.kind].push(x.data) } });
    var oggi = Utilities.formatDate(new Date(), FUSO, 'yyyy-MM-dd'), pp = V.period.sort(function (a, b) { return a.days[0] < b.days[0] ? -1 : 1 });
    var vp = pp.filter(function (p) { return !chiuso_(p) }), per = vp.filter(function (p) { return p.days[p.days.length - 1] >= oggi })[0] || vp[vp.length - 1] || pp[pp.length - 1], gg = V.group.sort(function (a, b) { return a.ord - b.ord });
    V.kid.sort(function (a, b) { return (a.cog + ' ' + a.nome).localeCompare(b.cog + ' ' + b.nome) }); var nome = {}; gg.forEach(function (g) { nome[g.id] = g.name });
    var componi = function (per, K) {
    var MESI = ['GEN', 'FEB', 'MAR', 'APR', 'MAG', 'GIU', 'LUG', 'AGO', 'SET', 'OTT', 'NOV', 'DIC'], lungo = function (d) { return Number(d.slice(8)) + ' ' + MESI[Number(d.slice(5, 7)) - 1] };
    var unisci = function (l, c) { return l.filter(Boolean).join(c || ', ') }, giorni = per ? per.days : [], vista = settimana_(giorni, oggi);
    var ap = function (k) { return [k.ant && 'A', k.post && 'P'].filter(Boolean).join(' / ') }, slot = function (k, d) { return ((k.bk || {})[per.id] || {})[d] || {} }, cibo = function (k, d) { var s = slot(k, d), altro_ = past[d + '|pra|' + k.id]; if (altro_) return altro_ === 's' ? 'SACCO' : 'MENSA'; return s.c && s.c !== 'P' && { m: 'MENSA', s: 'SACCO' }[s.l] || '' };
    var pres_ = function (l) { return function (k, d) { return !!pres[d + '|' + l + '|' + k.id] } }, tavole = [], conta = function (l, f) { return l.filter(f).length };
    // I fogli di base sono quelli del file dei centri estivi: stesse sezioni, stesse colonne, stesso ordine, niente di più. Tutto il resto sta nei fogli in fondo.
    var SETT = ['DOM', 'LUN', 'MAR', 'MER', 'GIO', 'VEN', 'SAB'], gs = function (d) { return new Date(d + 'T12:00:00Z').getUTCDay() }, colonne = [1, 2, 3, 4, 5].concat([6, 0].filter(function (n) { return vista.some(function (d) { return gs(d) === n }) }));
    var dato = colonne.map(function (n) { return vista.filter(function (d) { return gs(d) === n })[0] || '' }), dopo = ['COGNOME NOME', 'DATA', 'MODULO', 'MENSA', 'ANTICIPO / POSTICIPO', 'NOTE', 'FOTO', 'USCITA', 'DELEGHE', 'N. telefono'];
    // un codice solo se vale per tutta la settimana; altrimenti si scrive in quali giorni
    var codici = function (k, che) { var v = {}, n = 0; vista.forEach(function (d) { if (!slot(k, d).c) return; n++; var c = che(k, d); if (c) (v[c] = v[c] || []).push(SETT[gs(d)]) }); return Object.keys(v).map(function (c) { return v[c].length === n ? c : c + ' (' + v[c].join(', ') + ')' }).join(' - ') };
    var modulo = function (k, d) { var c = slot(k, d).c; return c === 'M' || c === '?' ? '' : c }, pasto = function (k, d) { return { MENSA: '1', SACCO: 'S' }[cibo(k, d)] || '' }, aut = function (x) { return x ? 'Autorizzo' : 'Non autorizzo' };
    var riga = function (k) { return [unisci([k.cog, k.nome], ' '), k.nas || '', codici(k, modulo), codici(k, pasto), ap(k), unisci([k.all && 'Allergia: ' + k.all, k.note], '. '), aut(!k.nofoto), aut(k.usc),
      unisci((k.del || []).map(function (d) { return [d.nome, d.rel && '(' + d.rel + ')'].filter(Boolean).join(' ') }), ' - '), unisci((k.con || []).map(function (c) { return c.tel }), ' - ')] };
    var base = function (id, nomeF, prev, qui, conMensa) {
      var chi = K.filter(function (k) { return vista.some(function (d) { return prev(k, d) || qui(k, d) }) }), somma = function (f) { return dato.map(function (d) { return d ? conta(chi, function (k) { return qui(k, d) && f(k, d) }) : 0 }) }, tot = [somma(function () { return true })];
      if (conMensa) tot.push(somma(function (k, d) { return cibo(k, d) === 'MENSA' }));
      tavole.push({ id: id, nome: nomeF, base: true, fermo: !!conMensa, giorni: colonne.length, bimbi: chi.length, testa: colonne.map(function (n) { return SETT[n] }).concat(dopo), righe: chi.map(function (k) { return dato.map(function (d) { return !!d && qui(k, d) }).concat(riga(k)) }), totali: tot, settimana: vista.length ? lungo(vista[0]) + ' - ' + lungo(vista[vista.length - 1]) : '' });
    };
    // pomeriggio A o B: lo stesso calcolo della app (gpom e pomOf in docs/app.js)
    var pome = {}; gg.forEach(function (g, i) { pome[g.id] = g.pom || (i < Math.ceil(gg.length / 2) ? 'A' : 'B') }); var suo = function (k) { return k.pom || pome[k.gr] || 'B' };
    var altro = function (id, nomeF, t, righe, piu) { tavole.push(Object.assign({ id: id, nome: nomeF, giorni: 0, testa: t, righe: righe, bimbi: righe.length, fisse: 2, fermo: true }, piu)) };
    if (per) {
      // sotto le presenze, solo in ACCOGLIENZA, quanti dei presenti mangiano in mensa
      base('acc', 'ACCOGLIENZA', function (k, d) { var c = slot(k, d).c; return !!c && c !== 'P' }, pres_('acc'), true);
      gg.forEach(function (g) { var q = pres_('grp'); base(g.id, g.name.toUpperCase(), function (k, d) { return k.gr === g.id && !!slot(k, d).c }, function (k, d) { return k.gr === g.id && q(k, d) }) });
      [['f-sacco', 'SACCO'], ['f-mensa', 'MENSA']].forEach(function (x) { var q = pres_('pra'), f = function (k, d) { return cibo(k, d) === x[1] }; base(x[0], x[1], f, function (k, d) { return f(k, d) && q(k, d) }) });
      ['A', 'B'].forEach(function (l) { var q = pres_('pom'); base('f-pom' + l, 'POME ' + l, function (k, d) { var c = slot(k, d).c; return suo(k) === l && !!c && c !== 'M' && c !== '?' }, function (k, d) { return suo(k) === l && q(k, d) }) });
      // A e R = autobus all'andata e al ritorno; vuote = va in modo autonomo. Compare anche chi viene solo per la piscina, senza giorni prenotati
      var nuoto = K.filter(function (k) { return k.pis && (vista.some(function (d) { return slot(k, d).c }) || !giorni.some(function (d) { return slot(k, d).c })) });
      tavole.push({ id: 'f-piscina', nome: 'PISCINA', base: true, grigio: true, giorni: 2, bimbi: nuoto.length, testa: ['A', 'R'].concat(dopo), righe: nuoto.map(function (k) { return [k.pis === 'A' || k.pis === 'AR', k.pis === 'R' || k.pis === 'AR'].concat(riga(k)) }) });
    }
    // ---- da qui in poi le aggiunte della app
    // un foglio per argomento, cognome e nome sempre per primi
    altro('visite', 'VISITE MEDICHE', ['COGNOME', 'NOME', 'DATA', 'GRUPPO', 'VISITA MEDICA', 'SCADENZA VISITA'], K.map(function (k) { return [k.cog, k.nome, k.nas || '', nome[k.gr] || '', visita_(vis[k.id]), vis[k.id] && vis[k.id].sc ? vis[k.id].sc.split('-').reverse().join('/') : ''] }));
    var cura = K.filter(function (k) { return k.all || k.far }); if (cura.length) altro('salute', 'ALLERGIE E FARMACI', ['COGNOME', 'NOME', 'GRUPPO', 'ALLERGIE', 'FARMACI'], cura.map(function (k) { return [k.cog, k.nome, nome[k.gr] || '', k.all, k.far] }));
    altro('contatti', 'CONTATTI', ['COGNOME', 'NOME', 'GRUPPO', 'GENITORI E TELEFONI', 'EMAIL', 'DELEGHE E TELEFONI'], K.map(function (k) {
      return [k.cog, k.nome, nome[k.gr] || '', unisci((k.con || []).map(function (c) { return c.tel && [c.chi, c.tel].filter(Boolean).join(' ') })), unisci((k.con || []).map(function (c) { return c.mail })), unisci((k.del || []).map(function (d) { return [d.nome, d.rel && '(' + d.rel + ')', d.tel].filter(Boolean).join(' ') }))] }));
    if (per) {
      var liste = ['acc', 'grp', 'pra', 'pom'].map(pres_), qui = function (k, d) { return liste.some(function (f) { return f(k, d) }) }, tutti = K.filter(function (k) { return giorni.some(function (d) { return slot(k, d).c || qui(k, d) }) });
      altro('giorni', 'TUTTI I GIORNI', ['COGNOME', 'NOME'].concat(giorni.map(lungo)), tutti.map(function (k) { return [k.cog, k.nome].concat(giorni.map(function (d) { return ((slot(k, d).c || '') + (qui(k, d) ? ' ✓' : '')).trim() })) }), { totali: [['PRESENTI ✓', ''].concat(giorni.map(function (d) { return conta(tutti, function (k) { return qui(k, d) }) }))] });
      var man = K.filter(function (k) { return giorni.some(function (d) { return cibo(k, d) }) });
      if (man.length) altro('mensa', 'PASTI PER GIORNO', ['COGNOME', 'NOME', 'ALLERGIE'].concat(giorni.map(lungo)), man.map(function (k) { return [k.cog, k.nome, k.all].concat(giorni.map(function (d) { return cibo(k, d) })) }), { totali: [['PASTI MENSA', '', ''].concat(giorni.map(function (d) { return conta(man, function (k) { return cibo(k, d) === 'MENSA' }) }))] });
      var gne = []; giorni.forEach(function (d) { K.forEach(function (k) { if (note[d + '|' + k.id]) gne.push([k.cog, k.nome, lungo(d), note[d + '|' + k.id]]) }) }); if (gne.length) altro('note', 'NOTE DEL GIORNO', ['COGNOME', 'NOME', 'GIORNO', 'NOTA'], gne);
      var chiE = {}; K.forEach(function (k) { chiE[k.id] = k }); var sg = segn.filter(function (s) { return chiE[s.k] && giorni.indexOf(s.d) >= 0 }).sort(function (a, b) { return a.ts - b.ts });
      if (sg.length) altro('segn', 'SEGNALAZIONI', ['COGNOME', 'NOME', 'GIORNO', 'ORA', 'SCRITTA DA', 'SEGNALAZIONE'], sg.map(function (s) { return [chiE[s.k].cog, chiE[s.k].nome, lungo(s.d), Utilities.formatDate(new Date(s.ts), FUSO, 'HH:mm'), s.chi, s.t] }));
    }
    nome.acc = 'Accoglienza';
    var tn = turni.filter(function (t) { return giorni.indexOf(t.d) >= 0 && stanza[t.u.r] && nome[t.u.g] }).sort(function (a, b) { return (a.d + a.u.a + stanza[a.u.r]) < (b.d + b.u.a + stanza[b.u.r]) ? -1 : 1 });
    if (tn.length) altro('spazi', 'SPAZI', ['GIORNO', 'DALLE', 'ALLE', 'SPAZIO', 'GRUPPO', 'ISTRUTTORI'], tn.map(function (t) { return [lungo(t.d), t.u.a, t.u.b, stanza[t.u.r], nome[t.u.g], unisci(capo.filter(function (c) { return turno_(c.d, t.d, t.u.g, t.u.a, pome[t.u.g]) }).map(function (c) { return c.n }))] }), { fisse: 0 });
    return tavole };
    // chi sta in ogni campo: iscritti e presenti di quei giorni; finché non è finito anche chi non è ancora stato iscritto a niente
    var tutte = P.getProperty(del_('giornoFoglio')) !== adesso, M = JSON.parse(P.getProperty(del_('campi')) || '{"l":{}}'), periodi = {}, giorniVivi = {}, qualcuno = {}, primaM = JSON.stringify(M), guaio;
    var iscr = function (k, p) { var b = (k.bk || {})[p.id] || {}; return Object.keys(b).some(function (d) { return b[d] && b[d].c }) };
    pp.forEach(function (p) { periodi[p.id] = 1 }); Object.keys(pres).forEach(function (i) { if (!pres[i]) return; var x = i.split('|'); giorniVivi[x[0]] = 1; qualcuno[x[0] + '|' + x[2]] = 1 });
    var nuovi = {}; V.kid.forEach(function (k) { if (!k.pre && !pp.some(function (p) { return iscr(k, p) })) nuovi[k.id] = 1 });
    var usato = function (c) { return Object.keys(giorniVivi).some(function (d) { return d >= c.a && d <= c.b }) }, serie = {}; // giorno: quante righe e ultima modifica, per accorgersi di una correzione
    righe.forEach(function (r) { if (r[0] !== 'att' && r[0] !== 'day' && r[0] !== 'rep') return; var d = String(r[1]).slice(0, 10), s = serie[d] = serie[d] || [0, 0]; s[0]++; s[1] = Math.max(s[1], Number(r[6])) });
    (per ? [per] : []).concat(pp.filter(function (p) { return p !== per })).forEach(function (p) {
      try {
        var finito = chiuso_(p) || p.days[p.days.length - 1] < oggi, K = V.kid.filter(function (k) { return iscr(k, p) || p.days.some(function (d) { return qualcuno[d + '|' + k.id] }) || (nuovi[k.id] && (!finito || k.pis)) });
        if (finito && !M.l[p.id] && p !== per && !K.some(function (k) { return iscr(k, p) })) return;
        var c = campo_(M, p, centro + ', ' + p.name, periodi, usato), h = finito && hex_(Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, JSON.stringify([FORMA, p.name, p.arc ? [p.days, p.arc.s, p.arc.ts] : p.days, p.days.map(function (d) { return serie[d] || 0 }), V.kid.map(function (k) { return iscr(k, p) ? [k.id, k.bk[p.id]] : 0 }).filter(Boolean)]), Utilities.Charset.UTF_8)).slice(0, 16);
        if (finito && c.h === h) return;
        scriviTavole_(componi(p, K), p, tutte || finito, c); if (finito) c.h = h; else delete c.h;
      } catch (x) { guaio = x }
    });
    // senza periodi si scrive solo nel primo foglio, se non contiene le presenze di un campo
    if (!pp.length && !Object.keys(M.l).some(function (i) { return M.l[i].k === '' && usato(M.l[i]) })) scriviTavole_(componi(null, V.kid.filter(function (k) { return !k.pre })), null, tutte, { f: P.getProperty(del_('foglio')), k: '' });
    M.ora = per ? per.id : ''; if (JSON.stringify(M) !== primaM) campi_(M); if (guaio) throw guaio;
    P.setProperty(del_('giornoFoglio'), adesso); P.setProperty(del_('forma'), FORMA);
    SpreadsheetApp.flush(); P.setProperty('usoFoglio', adesso + '|' + (speso + Date.now() - inizio)); P.setProperty(del_('ultimoFoglio'), String(inizio));
  } catch (x) { P.setProperty(del_('daRifare'), '1'); throw x }
}
var COLORI_VISITA = { VALIDA: '#c6efce', 'IN SCADENZA': '#ffeb9c', SCADUTA: '#ffc7ce', 'DA FARE': '#ff8a80' };
function visita_(v) {
  if (!v || !v.ok) return 'DA FARE'; if (!v.sc) return 'FATTA';
  var o = Utilities.formatDate(new Date(), FUSO, 'yyyy-MM-dd').split('-').map(Number), ultimo = new Date(Date.UTC(o[0], o[1] + 1, 0)).getUTCDate();
  var oggi = new Date(Date.UTC(o[0], o[1] - 1, o[2])).toISOString().slice(0, 10), mese = new Date(Date.UTC(o[0], o[1], Math.min(o[2], ultimo))).toISOString().slice(0, 10);
  return v.sc < oggi ? 'SCADUTA' : v.sc <= mese ? 'IN SCADENZA' : 'VALIDA';
}
// larghezza delle colonne: BASE come nel file dei centri estivi, LARGHE per i fogli aggiunti; 75 per giorni e segni brevi
var BASE = { 'COGNOME NOME': 187, DATA: 99, MODULO: 198, MENSA: 198, 'ANTICIPO / POSTICIPO': 163, NOTE: 510, FOTO: 124, USCITA: 127, DELEGHE: 537, 'N. telefono': 265 };
var LARGHE = { COGNOME: 132, NOME: 132, DATA: 99, GRUPPO: 132, ALLERGIE: 260, FARMACI: 420, 'VISITA MEDICA': 132, 'SCADENZA VISITA': 145, 'DELEGHE E TELEFONI': 340, 'GENITORI E TELEFONI': 340, EMAIL: 260, NOTA: 420, 'SCRITTA DA': 132, SEGNALAZIONE: 520, SPAZIO: 160, ISTRUTTORI: 260 };
/** Un testo che comincia con "=" o "+" resta testo, non diventa una formula. */
function testo_(c) { c = c === undefined || c === null ? '' : String(c); return /^[=+@'-]/.test(c) ? "'" + c : c }
// si riscrivono solo le schede cambiate; una volta al giorno tutte, così sparisce anche ciò che è stato scritto a mano
function scriviTavole_(tavole, per, tutte, campo) {
  var P = PropertiesService.getScriptProperties(), ss = SpreadsheetApp.openById(campo.f), SC = del_('schede') + campo.k, SG = del_('segni') + campo.k, note = JSON.parse(P.getProperty(SC) || '{}'), poi = {}, io = Session.getEffectiveUser(), segni = tutte ? {} : JSON.parse(P.getProperty(SG) || '{}'), nuovi = {};
  var conId = function (i) { return ss.getSheets().filter(function (f) { return f.getSheetId() === i })[0] }, preso = function (n) { return ss.getSheets().some(function (f) { return f.getName().toLowerCase() === n.toLowerCase() }) };
  // prima toglie le schede create dalla app e non più usate (gruppi eliminati)
  Object.keys(note).forEach(function (k) { var f = !tavole.some(function (t) { return t.id === k }) && conId(note[k]); if (f && ss.getSheets().length > 1) ss.deleteSheet(f) });
  tavole.forEach(function (x) {
    var f = note[x.id] !== undefined && conId(note[x.id]), n = x.testa.length, h = x.bimbi, g = x.giorni, nome = x.nome;
    var segno = hex_(Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, JSON.stringify([FORMA, x, per && per.name]), Utilities.Charset.UTF_8)).slice(0, 24); nuovi[x.id] = segno;
    if (f && segni[x.id] === segno) { poi[x.id] = note[x.id]; return }
    if (!f || f.getName() !== nome) { while (preso(nome)) nome += ' (app)'; if (f) f.setName(nome); else { f = ss.insertSheet(nome, ss.getSheets().length); blinda_(f, io) } }
    if (f.getMaxColumns() < n) f.insertColumnsAfter(f.getMaxColumns(), n - f.getMaxColumns()); posto_(f, h + 4);
    // larghezze e colonne bloccate solo se le colonne sono cambiate
    var uguale = f.getFrozenColumns() === (x.fisse || 0) && f.getFrozenRows() === (x.fermo ? 1 : 0) && String(f.getRange(1, 1, 1, n).getValues()[0]) === String(x.testa);
    if (f.getFilter()) f.getFilter().remove();
    var tutto = f.getRange(1, 1, f.getMaxRows(), f.getMaxColumns()); tutto.clearDataValidations(); tutto.clear();
    f.getRange(1, 1, h + 3, n).setHorizontalAlignment('center').setVerticalAlignment('middle'); if (h) f.getRange(2, 1, h, n).setBorder(true, true, true, true, true, true);
    f.getRange(1, 1, 1, n).setNumberFormat('@').setValues([x.testa]).setFontWeight('bold').setBackground(x.grigio ? '#f8f9fa' : '#4285f4').setFontColor(x.grigio ? '#000000' : '#ffffff');
    if (h) {
      // spunte a sinistra, poi testo; la data di nascita resta una data
      if (g) f.getRange(2, 1, h, g).insertCheckboxes().setValues(x.righe.map(function (r) { return r.slice(0, g) }));
      var cd = x.testa.indexOf('DATA'), testi = function (a, b) { if (b > a) f.getRange(2, a + 1, h, b - a).setNumberFormat('@').setValues(x.righe.map(function (r) { return r.slice(a, b).map(testo_) })) };
      if (cd < 0) testi(g, n); else { testi(g, cd); testi(cd + 1, n); f.getRange(2, cd + 1, h, 1).setNumberFormat('d/m/yyyy').setValues(x.righe.map(function (r) { return [/^\d{4}-\d\d-\d\d$/.test(r[cd]) ? r[cd] : ''] })) }
    }
    var cv = x.testa.indexOf('VISITA MEDICA');
    if (h && cv >= 0) f.getRange(2, cv + 1, h, 2).setBackgrounds(x.righe.map(function (r) { var c = COLORI_VISITA[r[cv]] || null; return [c, c] }));
    if (x.fermo) f.getRange(1, 1, h + 1, n).createFilter();
    if (x.totali) f.getRange(h + 2, 1, x.totali.length, x.totali[0].length).setValues(x.totali);
    f.getRange(1, 1).setNote((per ? per.name + '. ' : '') + (x.settimana ? 'Settimana ' + x.settimana + '. ' : '') + 'Foglio scritto dalla app: le modifiche fatte qui si perdono.');
    f.setRowHeights(1, h + 3, 40); if (!uguale) { f.setFrozenRows(x.fermo ? 1 : 0); f.setFrozenColumns(x.fisse || 0); x.testa.forEach(function (t, i) { f.setColumnWidth(i + 1, (x.base ? BASE : LARGHE)[t] || 75) }) }
    poi[x.id] = f.getSheetId(); P.setProperty(SC, JSON.stringify(Object.assign({}, note, poi)));
  });
  // stesso ordine del file: ACCOGLIENZA, gruppi, SACCO, MENSA, POME A e B, PISCINA; poi le aggiunte della app e in fondo i fogli creati a mano
  if (ss.getSheets().slice(0, tavole.length).some(function (f, i) { return f.getSheetId() !== poi[tavole[i].id] })) tavole.forEach(function (x, i) { ss.setActiveSheet(conId(poi[x.id])); ss.moveActiveSheet(i + 1) });
  // il foglio vuoto con cui nasce ogni file di Google non serve più
  ss.getSheets().forEach(function (f) { if (/^(Foglio|Sheet)1$/.test(f.getName()) && !f.getLastRow() && ss.getSheets().length > 1) ss.deleteSheet(f) });
  P.setProperty(SC, JSON.stringify(poi)); P.setProperty(SG, JSON.stringify(nuovi));
}
/** Solo il proprietario può scrivere nella scheda, anche se il file viene condiviso con permesso di modifica. */
function blinda_(f, io) { var p = f.protect().setDescription('Scritto dalla app'); p.addEditor(io); p.removeEditors(p.getEditors()); if (p.canDomainEdit()) p.setDomainEdit(false) }
