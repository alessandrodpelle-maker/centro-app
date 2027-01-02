# Virtus Camp
Web app installabile (Android, iPhone, computer) per le presenze di un piccolo centro estivo/invernale. Nessuna libreria e nessuna compilazione.

- `docs/` sito statico, pubblicato con GitHub Pages (cartella /docs). `config.js` vuoto = modalità prova con dati inventati sul telefono.
- `google/Code.gs` parte che sta nel foglio Google del centro (Estensioni > Apps Script). `configura` prepara tutto; poi si pubblica come app web, eseguita come proprietario, accesso "Chiunque". L'indirizzo che finisce con `/exec` va in `docs/config.js`.
  - File leggibile, riscritto entro cinque minuti da ogni modifica. Non si modifica a mano. Prima i fogli del file dei centri estivi, con le stesse colonne (ACCOGLIENZA, gruppi, SACCO, MENSA, POME A, POME B, PISCINA) e la settimana in corso; dopo, un foglio per ogni aggiunta della app (visite mediche, allergie e farmaci, contatti, tutti i giorni, pasti, note, segnalazioni, spazi).
  - Regola: nessuna colonna nostra nei fogli di base; ogni aggiunta futura va in un foglio a parte, in fondo, con cognome e nome per primi. Se cambia la forma dei fogli, cambiare `FORMA`.
  - Archivio tecnico separato: modifiche, storico, accessi (password solo come impronta). Non va condiviso.
  - `configuraProva` aggiunge bambini e accessi inventati, `svuotaProva` li toglie.
  - Cambiando indirizzo in `config.js` (per esempio dall'account di prova a quello del centro) i telefoni cancellano i dati del vecchio foglio e chiedono di nuovo l'accesso. La prova con nomi inventati resta apribile dalla schermata d'ingresso.
  - Dopo una modifica a `Code.gs`: Gestisci deployment > Modifica > Nuova versione, così l'indirizzo non cambia.
- Da 1000 px di larghezza la sezione Bambini diventa una tabella da compilare con la tastiera.
- `store.js`: dati in IndexedDB, coda delle modifiche, invio. Vale l'ultima modifica; se due persone cambiano la stessa presenza senza vedersi, compare "Da controllare". Lo storico è nella scheda `_storico` dell'archivio.
- A ogni pubblicazione cambiare `V` in `docs/sw.js`, altrimenti i telefoni restano alla versione vecchia.
- Prove: `npm i`, `node --test test/google.test.mjs`, `node test/e2e.mjs` (telefono) e `node test/pc.mjs` (PC) e `node test/piccoli.mjs` (schermi piccoli) e `node test/passaggio.mjs` (prova e cambio di foglio), `node test/calendario.mjs` (calendario e periodi), `node test/testo.mjs` (grandezza del testo), `node test/spazi.mjs` (spazi e programma), `node test/centri.mjs` (due centri e aggiornamento), `node test/carico.mjs` (150 bambini per centro), `node test/tablet.mjs` (tablet e schermo pieno) e `node test/visite.mjs` (dati di prova), `node test/note.mjs` (note e segnalazioni), `node test/colori.mjs` (contrasti), `node --test test/excel.test.mjs` e `node test/importa.mjs` (importazione dall'Excel), `node test/anni.mjs` (anni precedenti, campi e centri nuovi), `node test/persone.mjs` (responsabili e istruttori), `node test/ripristino.mjs` (la prova resta sul dispositivo) e `node test/annate.mjs 1 3 5` (peso di più annate), con Chrome.

Non provato su iPhone reale. Mancano: importazione Excel, cancellazione automatica a fine periodo.
Mai mettere dati reali nel codice o nel repository.

## Licenza
Copyright (C) 2026 alessandrodpelle-maker

Questo programma è software libero: puoi ridistribuirlo e modificarlo secondo i termini della GNU Affero General Public License pubblicata dalla Free Software Foundation, versione 3 o, a tua scelta, qualsiasi versione successiva (AGPL-3.0-or-later). È distribuito senza alcuna garanzia. Testo completo in [LICENSE](LICENSE).

**Versioni precedenti.** L'autore, alessandrodpelle-maker, concede sotto AGPL-3.0-or-later anche tutte le versioni precedenti di questo programma presenti nella cronologia di questo repository, a partire dalla prima, comprese quelle che non contengono il file LICENSE. La voce `"license": "ISC"` che compariva in `package.json` era il valore inserito in automatico da npm, non una scelta dell'autore, e questa dichiarazione la sostituisce.

Non rientrano in questa licenza:
- i caratteri Fredoka (`docs/fredoka.woff2`) e Nunito Sans (`docs/nunito.woff2`), con SIL Open Font License 1.1: [Fredoka](docs/OFL-fredoka.txt), [Nunito Sans](docs/OFL-nunito-sans.txt);
- lo stemma Virtus (`docs/virtus-*.png`), marchio della società: chi riusa il codice deve sostituirlo con il proprio.
