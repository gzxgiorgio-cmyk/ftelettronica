# FT Elettronica

App desktop (Windows, Mac, Linux) per creare fatture elettroniche XML nel formato **FatturaPA FPR12** (fatture tra privati) e controllarle con lo **schema XSD ufficiale**, senza internet.

Non invia nulla allo SdI: il file XML creato si carica sul portale *Fatture e Corrispettivi* dell'Agenzia delle Entrate o si passa al proprio intermediario.

## Cosa fa

- **I miei dati**: anagrafica del cedente, regime fiscale, IBAN, ritenuta d'acconto, addebito del bollo, backup.
- **Clienti**: rubrica con P.IVA/CF (controllati), codice destinatario o PEC, sostituto d'imposta, codice IVA e pagamento predefiniti.
- **Articoli**: servizi e prodotti ricorrenti con prezzo, codice IVA e ritenuta.
- **Nuova fattura**: righe, IVA, riepiloghi, ritenuta d'acconto, bollo automatico, riferimenti normativi, totale e netto a pagare. Crea l'XML, lo valida e lo salva con il nome corretto (`IT<codice fiscale>_<progressivo>.xml`).
- **Fatture emesse**: archivio, anteprima XML, nuovo salvataggio del file.
- **Importa XML**: carica fatture già fatte (`.xml` o firmate `.xml.p7m`, anche più file insieme), le valida con lo schema, ricalcola totali e IVA segnalando le differenze, e le aggiunge all'archivio con cliente e scadenze. Se non hai ancora inserito i tuoi dati, puoi prenderli dal cedente di un file.
- **Scadenze**: importi da incassare e scaduti; incasso parziale (con importo) o chiusura per intero (spunta), con possibilità di riaprire.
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
- `resources/xsd/` schema ufficiale FatturaPA **v1.2.3** e schema xmldsig. Nello schema FatturaPA l'unica modifica è `schemaLocation` dell'import xmldsig, che punta al file locale per validare senza internet.

## Limiti noti

- Solo FPR12 (privati). Le fatture verso la Pubblica Amministrazione (FPA12, split payment) non sono ancora gestite.
- Niente cassa previdenziale, sconti/maggiorazioni, più rate per fattura, fatture semplificate.
- Il codice RF21 (2027) non è nello schema v1.2.3 incluso: si aggiunge quando l'Agenzia pubblica lo schema aggiornato.
- Nessun invio allo SdI né firma digitale.
