import { useState } from 'react'
import { Cedente } from '../../../core/tipi'
import { CAUSALI_RITENUTA, REGIMI_FISCALI, TIPI_RITENUTA } from '../../../core/elenchi'
import { partitaIvaValida, codiceFiscaleValido } from '../../../core/controlli'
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

      <Riquadro titolo="Contatti e pagamento">
        <Testo etichetta="Email" valore={c.email} cambia={set('email')} />
        <Testo etichetta="Telefono" valore={c.telefono} cambia={set('telefono')} />
        <Testo etichetta="IBAN" valore={c.iban} cambia={set('iban')} maiuscolo largo aiuto="Viene scritto in fattura quando il pagamento è con bonifico" />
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

      <Riquadro titolo="Imposta di bollo">
        <Spunta
          etichetta="Addebita il bollo da 2 € al cliente"
          valore={c.addebitaBollo}
          cambia={set('addebitaBollo')}
          aiuto="Quando il bollo è dovuto, aggiunge la riga “Rimborso imposta di bollo” (esclusa IVA art. 15)."
        />
      </Riquadro>

      <div className="barra-azioni">
        <button className="primario" onClick={salva}>Salva</button>
        {salvato && <span className="ok">Salvato ✓</span>}
      </div>

      <Riquadro titolo="Backup">
        <p className="nota largo">Tutti i dati (clienti, articoli, fatture, scadenze) stanno in un file sul tuo computer. Fai un backup ogni tanto.</p>
        <div className="barra-azioni largo">
          <button onClick={() => window.api.esportaBackup()}>Esporta backup…</button>
          <button
            onClick={async () => {
              if (!confirm('Importare un backup sostituisce tutti i dati attuali. Continuare?')) return
              const a = await window.api.importaBackup()
              if (a) location.reload()
            }}
          >
            Importa backup…
          </button>
          <button onClick={() => window.api.mostraCartellaDati()}>Apri cartella dati</button>
        </div>
      </Riquadro>
    </div>
  )
}
