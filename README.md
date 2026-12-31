# Centro
Web app installabile (Android, iPhone, computer) per le presenze di un piccolo centro estivo/invernale. Nessuna libreria e nessuna compilazione.

- `docs/` sito statico, pubblicato con GitHub Pages (cartella /docs). `config.js` vuoto = modalità prova con dati inventati sul telefono.
- `server/schema.sql` da eseguire una volta su un progetto Supabase (regione UE). Poi inserire la prima segreteria in `members`, creare gli utenti con password e **disattivare la registrazione libera**.
- Da 1000 px di larghezza la sezione Bambini diventa una tabella da compilare con la tastiera.
- `store.js`: dati in IndexedDB, coda delle modifiche, invio. Vale l'ultima modifica; se due persone cambiano la stessa presenza senza vedersi, compare "Da controllare". Lo storico è in `history`.
- A ogni pubblicazione cambiare `V` in `docs/sw.js`, altrimenti i telefoni restano alla versione vecchia.
- Prove: `npm i`, `node --test test/sql.test.mjs`, `node test/e2e.mjs` (telefono) e `node test/pc.mjs` (PC) e `node test/piccoli.mjs` (schermi piccoli), con Chrome.

Non provato su iPhone reale. Mancano: importazione Excel, cambio password dall'app, cancellazione automatica a fine periodo.
Mai mettere dati reali nel codice o nel repository.
