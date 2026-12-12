# FT Elettronica

App desktop (Windows, Mac, Linux) per creare fatture elettroniche XML nel formato **FatturaPA FPR12** (fatture tra privati) e controllarle con lo **schema XSD ufficiale**, senza internet.

Non invia nulla allo SdI: il file XML creato si carica sul portale *Fatture e Corrispettivi* dell'Agenzia delle Entrate o si passa al proprio intermediario.

## Cosa fa

- **I miei dati**: anagrafica del cedente, iscrizione REA (ufficio, numero, capitale sociale, socio unico, liquidazione), albo professionale, telefono, fax, email, sito, logo, regime fiscale, IBAN, ritenuta d'acconto, cassa previdenziale o rivalsa INPS, addebito del bollo, numerazione e sezionali, backup.
- **Clienti**: rubrica con P.IVA/CF (controllati), codice destinatario o PEC, sostituto d'imposta, codice IVA, modalità e condizione di pagamento, conto contabile.
- **Articoli**: servizi e prodotti ricorrenti con prezzo, codice IVA, ritenuta e conto ricavi.
- **DDT**: documenti di trasporto con numerazione propria, causale, vettore, colli, peso, porto e stampa PDF. A fine mese, per ogni cliente, **fattura differita TD24** con tutti i DDT non ancora fatturati: righe del DDT (con riga di commento “DDT n. … del …” se scelta), riferimenti `DatiDDT` nell'XML, DDT segnati come fatturati.
- **Impostazioni**:
  - *Parametri documenti*: causale predefinita, prezzi IVA inclusa (scorporo), IVA per cassa (esigibilità D), priorità del codice IVA (cliente o articolo), data proposta, ricalcolo scadenze nel duplicare, bollo esente e dicitura del bollo.
  - *Fattura elettronica e PDF*: progressivo invio di partenza, dati di pagamento nell'XML, PDF allegato dentro l'XML, dove scrivere “Inversione contabile” (riferimento normativo o AltriDatiGestionali INVCONT), colore del PDF, note per clienti con P.IVA, privati ed esteri.
  - *Tipi documento*: i documenti usati dalla ditta (fattura, prefattura, autotrasportatore, margine, acconto, note di credito e debito, differite TD24/TD25, TD26, TD27) con codice TD, prioritario, descrizione in stampa e registro. La **prefattura** non è fiscale: niente XML, numerazione n/PF/anno, poi “Trasforma in fattura”.
  - *Pagamenti*: modalità MP01–MP23 attive o no, con conto di incasso; condizioni di pagamento (R.D., 30/60/90… f.m., 30/60/90 data fattura, R.B. 0-30 FM) che generano rate e scadenze.
  - *Piano dei conti*: conti modificabili e conti usati per la **prima nota CSV** (Fatture emesse → Esporta prima nota), con fatture, note di credito, ritenute e incassi.
- **Nuova fattura**: righe con sconto %, IVA, riepiloghi, cassa previdenziale, ritenuta d'acconto, bollo automatico, riferimenti normativi, totale e netto a pagare. Crea l'XML, lo valida e lo salva con il nome corretto (`IT<codice fiscale>_<progressivo>.xml`). Subito dopo puoi salvare la **copia di cortesia in PDF** da mandare al cliente.
- **Fatture emesse**: archivio con copia leggibile e XML, file XML e PDF, **Duplica** e **Nota di credito** (TD04 collegata alla fattura, con causale di storno), **Modifica** (riapre il documento e, salvando, lo sostituisce con un nuovo XML e un nuovo progressivo invio, tenendo gli incassi: da usare solo se la fattura non è ancora stata inviata allo SdI o è stata scartata; se è già stata consegnata serve la nota di credito). Con la freccia a sinistra di ogni documento si aprono le sue righe e si assegna o corregge il **conto di ricavo** di ogni riga (o di tutte insieme) senza entrare nella fattura: il conto serve alla prima nota e non cambia l'XML.
- **Numerazione**: il registro principale numera insieme fatture, note di credito e note di debito (1/2026, 2/2026…), ripartendo ogni anno. Per casi particolari si aggiungono **sezionali** con numerazione propria (1/A/2026). L'app propone il numero e blocca i doppioni.
- **Importa XML**: carica fatture già fatte (`.xml` o firmate `.xml.p7m`, anche più file insieme), le valida con lo schema, ricalcola totali e IVA segnalando le differenze, e le aggiunge all'archivio con cliente e scadenze. Se non hai ancora inserito i tuoi dati, puoi prenderli dal cedente di un file.
- **Scadenze**: importi da incassare e scaduti; incasso parziale (importo e data dell'incasso, riga per riga) o chiusura per intero (spunta), con modalità e conto banca/cassa. Ogni scadenza mostra lo storico degli incassi, e un incasso sbagliato si può togliere.
- **Incassi**: report degli incassi per periodo e conto (data, cliente, fattura, scadenza, modalità, conto, importo, totali per conto), da esportare in CSV o stampare in PDF per la contabilità.
- **Campi avanzati**: per i casi particolari si può compilare qualsiasi campo del tracciato che l'app non gestisce, scegliendolo da un elenco con la numerazione delle specifiche tecniche (es. 2.1.3.2 DatiContratto › IdDocumento, 2.2.1.16 AltriDatiGestionali), cercabile per numero o nome. L'elenco, l'ordine e i controlli sui valori vengono dallo schema XSD ufficiale; il valore finisce nel punto giusto dell'XML. Si compilano sul documento o sulla singola riga, e si possono salvare come predefiniti sul cliente o sul tipo documento.
- **Codici IVA**: tabella con codici brevi e riferimenti normativi prima e dopo il Testo unico IVA 2027. Dettagli in [docs/codici-iva.md](docs/codici-iva.md).

### Regole applicate

- **Ritenuta d'acconto**: se l'hai attivata in *I miei dati* e il cliente è *sostituto d'imposta*. Si calcola sulle righe segnate (di default tutte tranne le spese escluse art. 15). Il netto a pagare è totale meno ritenuta.
- **Bollo da 2 €**: automatico quando le righe con codici IVA soggetti a bollo (N2.1, N2.2, N3.5, N3.6, N4) superano 77,47 €. Si può forzare o escludere per singola fattura. Se scegli di addebitarlo, l'app aggiunge la riga "Rimborso imposta di bollo" (N1).
- Importi calcolati con aritmetica decimale esatta, arrotondamento ai centesimi.

## Installare

Gli installer si creano con GitHub Actions: **Actions → Installer → Run workflow**, poi si scaricano dagli *Artifacts* della run. Pubblicando un tag (es. `v0.1.0`) vengono anche allegati a una *Release*.

| Sistema | File |
|---|---|
| Windows | `FT-Elettronica-Setup-<versione>.exe` |
| Mac | `FT-Elettronica-<versione>-arm64.dmg` (Apple Silicon) o `-x64.dmg` (Intel) |
| Linux | `.AppImage` o `.deb` |

Gli installer non sono firmati digitalmente:
- **Windows**: alla prima apertura compare "Windows ha protetto il PC" → *Ulteriori informazioni* → *Esegui comunque*.
- **Mac**: clic destro sull'app → *Apri* → *Apri*. Se dice che l'app è danneggiata: `xattr -cr "/Applications/FT Elettronica.app"`.

I dati stanno in un file `archivio.json` nella cartella dati dell'app (pulsante *Apri cartella dati*). Ogni salvataggio tiene una copia del precedente in `archivio.json.bak`.

## Sviluppo

Richiede Node.js 22.

```bash
npm install
npm run dev        # avvia l'app in sviluppo
npm test           # test (calcoli, XML, validazione XSD, scadenze)
npm run typecheck
npm run dist       # installer per il sistema corrente, in dist/
```

Struttura:

- `src/core/` logica pura e testata: tipi, calcoli, codici IVA, generazione XML, controlli, validazione, scadenze.
- `src/main/` processo principale Electron (file, dialoghi, validazione).
- `src/renderer/` interfaccia React.
- `resources/xsd/` schema ufficiale **FPR12 v1.2.4** (fatturapa.gov.it, specifiche del formato 1.5, include RF21) e schema xmldsig. Nello schema l'unica modifica è `schemaLocation` dell'import xmldsig, che punta al file locale per validare senza internet.

## Limiti noti

- Solo FPR12 (privati). Le fatture verso la Pubblica Amministrazione (FPA12, split payment) non sono ancora gestite.
- Una sola cassa previdenziale per fattura; sconti solo in percentuale sulla riga (niente maggiorazioni o sconti sul totale); niente fatture semplificate.
- Nessun invio allo SdI né firma digitale.
