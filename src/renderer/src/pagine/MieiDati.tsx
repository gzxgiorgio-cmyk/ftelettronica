import { useState } from 'react'
import { Cedente } from '../../../core/tipi'
import { CAUSALI_RITENUTA, REGIMI_FISCALI, TIPI_CASSA, TIPI_RITENUTA } from '../../../core/elenchi'
import { CODICI_IVA } from '../../../core/codiciIva'
import { partitaIvaValida, codiceFiscaleValido } from '../../../core/controlli'
import { BottoneIcona } from '../icone'
import { useArchivio } from '../archivio'
import { Riquadro, Scelta, Spunta, Testo } from '../campi'
import { CampiSede, sedeVuota } from './Sede'

const vuoto = (): Cedente => ({ idPaese: 'IT', partitaIva: '', regimeFiscale: 'RF01', sede: sedeVuota() })

export function PaginaMieiDati() {
  const { archivio, aggiorna } = useArchivio()
  const [c, setC] = useState<Cedente>(archivio.cedente ?? vuoto())
  const [salvato, setSalvato] = useState(false)
  const set = <K extends keyof Cedente>(k: K) => (v: Cedente[K]) => {
    setC({ ...c, [k]: v })
    setSalvato(false)
  }

  const salva = async () => {
    await aggiorna({ ...archivio, cedente: c })
    setSalvato(true)
  }

  const pivaOk = !c.partitaIva || partitaIvaValida(c.partitaIva)
  const cfOk = !c.codiceFiscale || codiceFiscaleValido(c.codiceFiscale)

  return (
    <div className="pagina">
      <h1>I miei dati</h1>
      <p className="nota">Questi dati compaiono come cedente/prestatore su ogni fattura. Li inserisci una volta sola.</p>

      <Riquadro titolo="Anagrafica">
        <Testo etichetta="Denominazione (ditta o società)" valore={c.denominazione} cambia={set('denominazione')} largo aiuto="Lascia vuoto se fatturi a tuo nome" />
        <Testo etichetta="Nome" valore={c.nome} cambia={set('nome')} />
        <Testo etichetta="Cognome" valore={c.cognome} cambia={set('cognome')} />
        <Testo etichetta="Partita IVA" valore={c.partitaIva} cambia={set('partitaIva')} max={11} aiuto={pivaOk ? undefined : '⚠ partita IVA non valida'} />
        <Testo etichetta="Codice fiscale" valore={c.codiceFiscale} cambia={set('codiceFiscale')} maiuscolo max={16} aiuto={cfOk ? undefined : '⚠ codice fiscale non valido'} />
        <Scelta etichetta="Regime fiscale" valore={c.regimeFiscale} cambia={set('regimeFiscale')} opzioni={REGIMI_FISCALI} largo />
      </Riquadro>

      <Riquadro titolo="Sede">
        <CampiSede sede={c.sede} cambia={set('sede')} />
      </Riquadro>

      <Riquadro titolo="Iscrizione al Registro delle Imprese (REA)">
        <p className="nota pieno">Obbligatoria per le società iscritte al Registro delle Imprese. Capitale sociale e socio unico servono solo a S.r.l. e S.p.A.; per S.n.c. e ditte individuali lasciali vuoti.</p>
        <Testo etichetta="Ufficio (provincia)" valore={c.rea?.ufficio} cambia={(v) => set('rea')(v || c.rea?.numero ? { numero: '', ...c.rea, ufficio: v } : undefined)} maiuscolo max={2} segnaposto="NO" />
        <Testo etichetta="Numero REA" valore={c.rea?.numero} cambia={(v) => set('rea')(v || c.rea?.ufficio ? { ufficio: '', ...c.rea, numero: v } : undefined)} max={20} segnaposto="131137" />
        {c.rea && (
          <>
            <Testo etichetta="Capitale sociale €" valore={c.rea.capitaleSociale} cambia={(v) => set('rea')({ ...c.rea!, capitaleSociale: v || undefined })} segnaposto="facoltativo" />
            <Scelta
              etichetta="Soci"
              valore={c.rea.socioUnico ?? ''}
              cambia={(v) => set('rea')({ ...c.rea!, socioUnico: (v || undefined) as 'SU' | 'SM' | undefined })}
              opzioni={[['SU', 'Socio unico'], ['SM', 'Più soci']]}
              vuota="Non indicato"
              soloEtichetta
            />
            <Spunta etichetta="Società in liquidazione" valore={c.rea.inLiquidazione} cambia={(v) => set('rea')({ ...c.rea!, inLiquidazione: v })} />
          </>
        )}
      </Riquadro>

      <Riquadro titolo="Albo professionale (facoltativo)">
        <Testo etichetta="Albo" valore={c.albo?.nome} cambia={(v) => set('albo')(v ? { ...c.albo, nome: v } : undefined)} segnaposto="es. Ordine degli Ingegneri" largo />
        {c.albo && (
          <>
            <Testo etichetta="Provincia" valore={c.albo.provincia} cambia={(v) => set('albo')({ ...c.albo!, provincia: v || undefined })} maiuscolo max={2} />
            <Testo etichetta="Numero iscrizione" valore={c.albo.numero} cambia={(v) => set('albo')({ ...c.albo!, numero: v || undefined })} />
            <Testo etichetta="Data iscrizione" tipo="date" valore={c.albo.data} cambia={(v) => set('albo')({ ...c.albo!, data: v || undefined })} />
          </>
        )}
      </Riquadro>

      <Riquadro titolo="Contatti e pagamento">
        <Testo etichetta="Email" valore={c.email} cambia={set('email')} />
        <Testo etichetta="Telefono" valore={c.telefono} cambia={set('telefono')} />
        <Testo etichetta="Fax" valore={c.fax} cambia={(v) => set('fax')(v || undefined)} />
        <Testo etichetta="Sito web" valore={c.sitoWeb} cambia={(v) => set('sitoWeb')(v || undefined)} aiuto="Solo sulla copia PDF" />
        <Testo etichetta="IBAN" valore={c.iban} cambia={set('iban')} maiuscolo largo aiuto="Viene scritto in fattura quando il pagamento è con bonifico" />
      </Riquadro>

      <Riquadro titolo="Logo (solo per la copia PDF e i DDT)">
        <div className="pieno barra-azioni">
          {c.logo ? <img className="logo-anteprima" src={c.logo} alt="Logo" /> : <span className="nota">Nessun logo.</span>}
          <button
            onClick={async () => {
              try {
                const l = await window.api.scegliLogo()
                if (l) set('logo')(l)
              } catch (e) {
                alert(String((e as Error).message).replace(/^Error invoking remote method '[^']+': (Error: )?/, ''))
              }
            }}
          >
            {c.logo ? 'Cambia logo…' : 'Carica logo…'}
          </button>
          {c.logo && <BottoneIcona pericolo icona="elimina" titolo="Togli il logo" onClick={() => set('logo')(undefined)} />}
          <span className="nota">PNG o JPG fino a 500 KB. Colore e note del PDF: menu Impostazioni.</span>
        </div>
      </Riquadro>

      <Riquadro titolo="Ritenuta d'acconto">
        <Spunta
          etichetta="Subisco la ritenuta d'acconto quando il cliente è sostituto d'imposta"
          valore={!!c.ritenuta}
          cambia={(v) => set('ritenuta')(v ? { tipo: 'RT01', aliquota: '20.00', causalePagamento: 'A' } : undefined)}
          aiuto="Tipico per professionisti e agenti. Si applica solo ai clienti segnati come sostituti d'imposta."
        />
        {c.ritenuta && (
          <>
            <Scelta etichetta="Tipo" valore={c.ritenuta.tipo} cambia={(v) => set('ritenuta')({ ...c.ritenuta!, tipo: v as 'RT01' })} opzioni={TIPI_RITENUTA} />
            <Testo etichetta="Aliquota %" valore={c.ritenuta.aliquota} cambia={(v) => set('ritenuta')({ ...c.ritenuta!, aliquota: v })} />
            <Scelta etichetta="Causale (modello 770)" valore={c.ritenuta.causalePagamento} cambia={(v) => set('ritenuta')({ ...c.ritenuta!, causalePagamento: v })} opzioni={CAUSALI_RITENUTA} largo />
          </>
        )}
      </Riquadro>

      <Riquadro titolo="Cassa previdenziale / rivalsa INPS">
        <Spunta
          etichetta="Addebito un contributo previdenziale in fattura"
          valore={!!c.cassa}
          cambia={(v) => set('cassa')(v ? { tipo: 'TC22', aliquota: '4.00', soggettoRitenuta: true } : undefined)}
          aiuto="Es. rivalsa INPS 4% della gestione separata, oppure il contributo integrativo della tua cassa professionale."
        />
        {c.cassa && (
          <>
            <Scelta etichetta="Cassa" valore={c.cassa.tipo} cambia={(v) => set('cassa')({ ...c.cassa!, tipo: v })} opzioni={TIPI_CASSA} largo />
            <Testo etichetta="Aliquota %" valore={c.cassa.aliquota} cambia={(v) => set('cassa')({ ...c.cassa!, aliquota: v })} />
            <Scelta
              etichetta="Codice IVA del contributo"
              valore={c.cassa.codiceIva}
              cambia={(v) => set('cassa')({ ...c.cassa!, codiceIva: v || undefined })}
              opzioni={CODICI_IVA.map((x) => [x.codice, x.descrizione])}
              vuota="Come le righe della fattura"
            />
            <Spunta
              etichetta="Il contributo è soggetto a ritenuta d'acconto"
              valore={c.cassa.soggettoRitenuta}
              cambia={(v) => set('cassa')({ ...c.cassa!, soggettoRitenuta: v })}
              aiuto="Sì per la rivalsa INPS 4%; no per il contributo integrativo delle casse professionali (es. Inarcassa)."
            />
          </>
        )}
      </Riquadro>

      <Riquadro titolo="Imposta di bollo">
        <Spunta
          etichetta="Addebita il bollo da 2 € al cliente"
          valore={c.addebitaBollo}
          cambia={set('addebitaBollo')}
          aiuto="Quando il bollo è dovuto, aggiunge la riga “Rimborso imposta di bollo” (esclusa IVA art. 15)."
        />
      </Riquadro>

      <div className="barra-azioni">
        <BottoneIcona primario icona="salva" titolo="Salva" testo="Salva" onClick={salva} />
        {salvato && <span className="ok">Salvato ✓</span>}
      </div>

      <Numerazione />

      <Riquadro titolo="Backup">
        <p className="nota largo">I dati di questa azienda (clienti, articoli, fatture, scadenze) stanno in un file sul tuo computer. Il backup riguarda solo l’azienda in uso: fanne uno ogni tanto per ciascuna.</p>
        <div className="barra-azioni largo">
          <BottoneIcona icona="pdf" titolo="Esporta backup" testo="Esporta backup…" onClick={() => window.api.esportaBackup()} />
          <button
            onClick={async () => {
              if (!confirm('Importare un backup sostituisce tutti i dati dell’azienda in uso. Continuare?')) return
              const a = await window.api.importaBackup()
              if (a) location.reload()
            }}
          >
            Importa backup…
          </button>
          <BottoneIcona icona="cartella" titolo="Apri cartella dati" testo="Apri cartella dati" onClick={() => window.api.mostraCartellaDati()} />
        </div>
      </Riquadro>
    </div>
  )
}

function Numerazione() {
  const { archivio, aggiorna } = useArchivio()
  const [codice, setCodice] = useState('')
  const [descrizione, setDescrizione] = useState('')
  const [errore, setErrore] = useState('')
  const sezionali = archivio.sezionali ?? []
  const usati = (cod: string) => archivio.fatture.filter((f) => (f.dati.fattura.sezionale ?? '') === cod).length

  const aggiungi = async () => {
    const cod = codice.trim().toUpperCase()
    if (!/^[A-Z0-9]{1,5}$/.test(cod)) return setErrore('Il codice deve avere da 1 a 5 lettere o cifre.')
    if (sezionali.some((x) => x.codice === cod)) return setErrore('Esiste già un sezionale con questo codice.')
    await aggiorna({ ...archivio, sezionali: [...sezionali, { codice: cod, descrizione: descrizione.trim() || cod }] })
    setCodice('')
    setDescrizione('')
    setErrore('')
  }
  const elimina = async (cod: string) => {
    if (usati(cod) > 0) return setErrore(`Il sezionale ${cod} ha già documenti: non si può eliminare.`)
    await aggiorna({ ...archivio, sezionali: sezionali.filter((x) => x.codice !== cod) })
  }

  return (
    <Riquadro titolo="Numerazione e sezionali">
      <p className="nota largo">
        Il <strong>registro principale</strong> numera insieme fatture, note di credito e note di debito, con un unico progressivo che riparte ogni anno (1/2026, 2/2026…).
        Aggiungi un <strong>sezionale</strong> solo per casi particolari: avrà una sua numerazione, es. 1/A/2026.
      </p>
      <table className="tabella largo" style={{ gridColumn: 'span 4' }}>
        <thead><tr><th>Registro</th><th>Descrizione</th><th>Formato</th><th>Documenti</th><th /></tr></thead>
        <tbody>
          <tr><td><strong>Principale</strong></td><td>Fatture, note di credito e di debito</td><td><code>N/AAAA</code></td><td>{usati('')}</td><td /></tr>
          {sezionali.map((x) => (
            <tr key={x.codice}>
              <td><strong>{x.codice}</strong></td><td>{x.descrizione}</td><td><code>N/{x.codice}/AAAA</code></td><td>{usati(x.codice)}</td>
              <td className="azioni"><BottoneIcona pericolo icona="elimina" titolo="Elimina" onClick={() => elimina(x.codice)} /></td>
            </tr>
          ))}
        </tbody>
      </table>
      <Testo etichetta="Codice nuovo sezionale" valore={codice} cambia={setCodice} maiuscolo max={5} segnaposto="A" />
      <Testo etichetta="Descrizione" valore={descrizione} cambia={setDescrizione} segnaposto="es. Vendite online" />
      <div className="campo"><span>&nbsp;</span><BottoneIcona icona="aggiungi" titolo="Aggiungi sezionale" testo="Aggiungi sezionale" onClick={aggiungi} /></div>
      {errore && <p className="messaggio errore largo">{errore}</p>}
    </Riquadro>
  )
}
