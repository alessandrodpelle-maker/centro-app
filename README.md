# Centro
Web app installabile (Android, iPhone, computer) per le presenze di un piccolo centro estivo/invernale. Nessuna libreria e nessuna compilazione.

- `docs/` sito statico, pubblicato con GitHub Pages (cartella /docs). `config.js` vuoto = modalità prova con dati inventati sul telefono.
- `google/Code.gs` parte che sta nel foglio Google del centro (Estensioni > Apps Script). `configura` prepara tutto; poi si pubblica come app web, eseguita come proprietario, accesso "Chiunque". L'indirizzo che finisce con `/exec` va in `docs/config.js`.
  - File leggibile: stessi elenchi e colonne del vecchio Excel, riscritto entro cinque minuti da ogni modifica. Non si modifica a mano.
  - Archivio tecnico separato: modifiche, storico, accessi (password solo come impronta). Non va condiviso.
  - `configuraProva` aggiunge bambini e accessi inventati, `svuotaProva` li toglie.
  - Cambiando indirizzo in `config.js` (per esempio dall'account di prova a quello del centro) i telefoni cancellano i dati del vecchio foglio e chiedono di nuovo l'accesso. La prova con nomi inventati resta apribile dalla schermata d'ingresso.
  - Dopo una modifica a `Code.gs`: Gestisci deployment > Modifica > Nuova versione, così l'indirizzo non cambia.
- Da 1000 px di larghezza la sezione Bambini diventa una tabella da compilare con la tastiera.
- `store.js`: dati in IndexedDB, coda delle modifiche, invio. Vale l'ultima modifica; se due persone cambiano la stessa presenza senza vedersi, compare "Da controllare". Lo storico è nella scheda `_storico` dell'archivio.
- A ogni pubblicazione cambiare `V` in `docs/sw.js`, altrimenti i telefoni restano alla versione vecchia.
- Prove: `npm i`, `node --test test/google.test.mjs`, `node test/e2e.mjs` (telefono) e `node test/pc.mjs` (PC) e `node test/piccoli.mjs` (schermi piccoli) e `node test/passaggio.mjs` (prova e cambio di foglio), `node test/calendario.mjs` (calendario e periodi), `node test/testo.mjs` (grandezza del testo), `node test/spazi.mjs` (spazi e programma), `node test/centri.mjs` (due centri e aggiornamento), `node test/carico.mjs` (150 bambini per centro), `node test/tablet.mjs` (tablet e schermo pieno) e `node test/visite.mjs` (dati di prova), con Chrome.

Non provato su iPhone reale. Mancano: importazione Excel, cancellazione automatica a fine periodo.
Mai mettere dati reali nel codice o nel repository.
