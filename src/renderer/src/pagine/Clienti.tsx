import { useState } from 'react'
import { nuovoId } from '../../../core/archivio'
import { CODICI_IVA } from '../../../core/codiciIva'
import { codiceFiscaleValido, partitaIvaValida } from '../../../core/controlli'
import { Cliente } from '../../../core/tipi'
import { impostazioniDi, nomeCliente, useArchivio } from '../archivio'
import { Riquadro, Scelta, Spunta, Testo } from '../campi'
import { BottoneIcona } from '../icone'
import { CampiSede, sedeVuota } from './Sede'
import { EditorCampiAvanzati, useSchema } from '../campiAvanzati'

const nuovo = (): Cliente => ({ id: nuovoId(), idPaese: 'IT', codiceDestinatario: '0000000', sede: sedeVuota(), modalitaPagamento: 'MP05', giorniPagamento: 30 })
const OPZIONI_IVA: [string, string][] = CODICI_IVA.map((c) => [c.codice, c.descrizione])

export function PaginaClienti() {
  const { archivio, aggiorna } = useArchivio()
  const [inModifica, setInModifica] = useState<Cliente | null>(null)
  const [filtro, setFiltro] = useState('')

  const elenco = archivio.clienti
    .filter((c) => (nomeCliente(c) + ' ' + (c.partitaIva ?? '') + ' ' + (c.codiceFiscale ?? '')).toLowerCase().includes(filtro.toLowerCase()))
    .sort((a, b) => nomeCliente(a).localeCompare(nomeCliente(b)))

  const salva = async (c: Cliente) => {
    const esiste = archivio.clienti.some((x) => x.id === c.id)
    await aggiorna({ ...archivio, clienti: esiste ? archivio.clienti.map((x) => (x.id === c.id ? c : x)) : [...archivio.clienti, c] })
    setInModifica(null)
  }
  const elimina = async (c: Cliente) => {
    if (!confirm(`Eliminare ${nomeCliente(c)} dalla rubrica? Le fatture già emesse restano.`)) return
    await aggiorna({ ...archivio, clienti: archivio.clienti.filter((x) => x.id !== c.id) })
  }

  if (inModifica) return <ModuloCliente cliente={inModifica} salva={salva} annulla={() => setInModifica(null)} />

  return (
    <div className="pagina">
      <h1>Clienti</h1>
      <div className="barra-azioni">
        <BottoneIcona primario icona="aggiungi" titolo="Nuovo cliente" testo="Nuovo cliente" onClick={() => setInModifica(nuovo())} />
        <input className="cerca" placeholder="Cerca per nome, P.IVA o CF" value={filtro} onChange={(e) => setFiltro(e.target.value)} />
      </div>
      {elenco.length === 0 ? (
        <p className="vuoto">Nessun cliente. Aggiungine uno per iniziare.</p>
      ) : (
        <table className="tabella">
          <thead>
            <tr><th>Cliente</th><th>P.IVA / CF</th><th>Comune</th><th>Recapito SdI</th><th>Ritenuta</th><th /></tr>
          </thead>
          <tbody>
            {elenco.map((c) => (
              <tr key={c.id}>
                <td><strong>{nomeCliente(c)}</strong></td>
                <td>{c.partitaIva ? `${c.idPaese ?? 'IT'}${c.partitaIva}` : c.codiceFiscale}</td>
                <td>{c.sede.comune}{c.sede.provincia ? ` (${c.sede.provincia})` : ''}</td>
                <td>{c.codiceDestinatario && c.codiceDestinatario !== '0000000' ? c.codiceDestinatario : c.pec || '—'}</td>
                <td>{c.sostitutoImposta ? 'Sì' : ''}</td>
                <td className="azioni">
                  <BottoneIcona icona="modifica" titolo="Modifica" onClick={() => setInModifica(structuredClone(c))} />
                  <BottoneIcona pericolo icona="elimina" titolo="Elimina" onClick={() => elimina(c)} />
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </div>
  )
}

function ModuloCliente(p: { cliente: Cliente; salva: (c: Cliente) => void; annulla: () => void }) {
  const [c, setC] = useState<Cliente>(p.cliente)
  const set = <K extends keyof Cliente>(k: K) => (v: Cliente[K]) => setC({ ...c, [k]: v })
  const italiano = (c.idPaese || 'IT') === 'IT'
  const { archivio } = useArchivio()
  const imp = impostazioniDi(archivio)
  const schema = useSchema()
  const pivaKo = italiano && c.partitaIva && !partitaIvaValida(c.partitaIva)
  const cfKo = italiano && c.codiceFiscale && !codiceFiscaleValido(c.codiceFiscale)

  return (
    <div className="pagina">
      <h1>{p.cliente.denominazione || p.cliente.cognome ? 'Modifica cliente' : 'Nuovo cliente'}</h1>
      <Riquadro titolo="Anagrafica">
        <Testo etichetta="Denominazione (azienda)" valore={c.denominazione} cambia={set('denominazione')} largo aiuto="Per un privato lascia vuoto e compila nome e cognome" />
        <Testo etichetta="Nome" valore={c.nome} cambia={set('nome')} />
        <Testo etichetta="Cognome" valore={c.cognome} cambia={set('cognome')} />
        <Testo etichetta="Paese P.IVA" valore={c.idPaese} cambia={set('idPaese')} maiuscolo max={2} />
        <Testo etichetta="Partita IVA" valore={c.partitaIva} cambia={set('partitaIva')} max={28} aiuto={pivaKo ? '⚠ partita IVA non valida' : 'Senza prefisso del paese'} />
        <Testo etichetta="Codice fiscale" valore={c.codiceFiscale} cambia={set('codiceFiscale')} maiuscolo max={16} aiuto={cfKo ? '⚠ codice fiscale non valido' : 'Obbligatorio per i privati'} />
      </Riquadro>
      <Riquadro titolo="Sede">
        <CampiSede sede={c.sede} cambia={set('sede')} />
      </Riquadro>
      <Riquadro titolo="Recapito fattura elettronica">
        <Testo etichetta="Codice destinatario" valore={c.codiceDestinatario} cambia={set('codiceDestinatario')} maiuscolo max={7} aiuto="7 caratteri. 0000000 se usa la PEC o è un privato; XXXXXXX per l’estero" />
        <Testo etichetta="PEC" valore={c.pec} cambia={set('pec')} largo />
        <Testo etichetta="Email" valore={c.email} cambia={set('email')} />
        <Testo etichetta="Telefono" valore={c.telefono} cambia={set('telefono')} />
      </Riquadro>
      <Riquadro titolo="Fatturazione">
        <Spunta etichetta="Sostituto d'imposta (applica la ritenuta d'acconto)" valore={c.sostitutoImposta} cambia={set('sostitutoImposta')} aiuto="Aziende, professionisti, enti: trattengono la ritenuta e la versano per te" />
        <Scelta etichetta="Codice IVA predefinito" valore={c.codiceIvaPredefinito} cambia={(v) => set('codiceIvaPredefinito')(v || undefined)} opzioni={OPZIONI_IVA} vuota="(quello dell'articolo o 22-ORD)" largo />
        <Scelta
          etichetta="Modalità di pagamento"
          valore={c.modalitaPagamento}
          cambia={set('modalitaPagamento')}
          opzioni={imp.modalita.filter((m) => m.attiva || m.codice === c.modalitaPagamento).map((m) => [m.codice, m.descrizione])}
        />
        <Scelta
          etichetta="Condizione di pagamento"
          valore={c.condizionePagamento}
          cambia={(v) => set('condizionePagamento')(v || undefined)}
          opzioni={imp.condizioni.map((x) => [x.id, x.descrizione])}
          vuota="Giorni fissi (sotto)"
          soloEtichetta
          aiuto="R.D., 30 f.m., 30/60/90 f.m.… genera le rate in fattura"
        />
        {!c.condizionePagamento && (
          <Testo etichetta="Giorni per il pagamento" tipo="number" valore={String(c.giorniPagamento ?? '')} cambia={(v) => set('giorniPagamento')(v === '' ? undefined : Number(v))} />
        )}
        <Scelta
          etichetta="Conto cliente (prima nota)"
          valore={c.conto}
          cambia={(v) => set('conto')(v || undefined)}
          opzioni={imp.pianoConti.filter((x) => x.attivo && x.tipo === 'Patrimoniale - clienti').map((x) => [x.codice, `${x.codice} – ${x.descrizione}`])}
          vuota="Automatico (Italia/estero)"
          soloEtichetta
        />
        <Testo etichetta="Note" valore={c.note} cambia={set('note')} largo />
      </Riquadro>
      <Riquadro titolo="Campi avanzati predefiniti">
        <p className="nota pieno">Proposti in ogni nuova fattura a questo cliente (es. 1.4.1.3.4 Titolo, 2.1.2 ordine d'acquisto, 2.1.3 contratto con CIG/CUP). In fattura si possono cambiare.</p>
        <EditorCampiAvanzati ambito="documento" schema={schema} campi={c.campiAggiuntivi} cambia={set('campiAggiuntivi')} />
      </Riquadro>
      <div className="barra-azioni">
        <BottoneIcona primario icona="salva" titolo="Salva cliente" testo="Salva cliente" onClick={() => p.salva(c)} />
        <button onClick={p.annulla}>Annulla</button>
      </div>
    </div>
  )
}
