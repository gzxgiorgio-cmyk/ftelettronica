import { Fragment, useState } from 'react'
import { dec, euro } from '../../../core/decimali'
import { Scadenza } from '../../../core/archivio'
import { VoceScadenzario, chiudiPerIntero, eliminaIncasso, registraIncasso, riapri, scadenzario } from '../../../core/scadenze'
import { dataIt, impostazioniDi, oggi, useArchivio } from '../archivio'

const ETICHETTE = { aperta: 'Aperta', parziale: 'Incassata in parte', scaduta: 'Scaduta', chiusa: 'Chiusa' }

export function PaginaScadenze() {
  const { archivio, aggiorna } = useArchivio()
  const [tutte, setTutte] = useState(false)
  const [importi, setImporti] = useState<Record<string, string>>({})
  const [dataIncasso, setDataIncasso] = useState(oggi())
  const [errore, setErrore] = useState('')
  const [aperto, setAperto] = useState<string | null>(null)
  const [conto, setConto] = useState('')
  const [modalita, setModalita] = useState('')
  /** Data di incasso della singola riga; se vuota vale la data in alto. */
  const [date, setDate] = useState<Record<string, string>>({})
  const dataDi = (id: string) => date[id] || dataIncasso
  const descrConto = (c?: string) => imp.pianoConti.find((x) => x.codice === c)?.descrizione ?? ''
  const imp = impostazioniDi(archivio)
  /** Conto di incasso: quello scelto, altrimenti quello della modalità di pagamento della fattura. */
  const modalitaPer = (v: VoceScadenzario) => modalita || v.fattura.dati.fattura.pagamento?.modalita
  const contoPer = (v: VoceScadenzario) => conto || imp.modalita.find((m) => m.codice === modalitaPer(v))?.conto

  const voci = scadenzario(archivio.fatture, oggi(), !tutte)
  const aperte = voci.filter((v) => v.stato !== 'chiusa')
  const totResiduo = aperte.reduce((s, v) => s + v.residuo, 0n)
  const totScaduto = aperte.filter((v) => v.stato === 'scaduta').reduce((s, v) => s + v.residuo, 0n)

  const modifica = async (v: VoceScadenzario, fn: (s: Scadenza) => Scadenza) => {
    setErrore('')
    try {
      const nuova = fn(v.scadenza)
      await aggiorna({
        ...archivio,
        fatture: archivio.fatture.map((f) =>
          f.id === v.fattura.id ? { ...f, scadenze: f.scadenze.map((s) => (s.id === nuova.id ? nuova : s)) } : f,
        ),
      })
      setImporti({ ...importi, [v.scadenza.id]: '' })
    } catch (e) {
      setErrore((e as Error).message)
    }
  }

  return (
    <div className="pagina">
      <h1>Scadenze</h1>
      <div className="schede">
        <div className="scheda"><span>Da incassare</span><strong>€ {euro(totResiduo)}</strong><small>{aperte.length} scadenze aperte</small></div>
        <div className="scheda rossa"><span>Di cui scaduto</span><strong>€ {euro(totScaduto)}</strong><small>{aperte.filter((v) => v.stato === 'scaduta').length} scadenze</small></div>
      </div>
      <div className="barra-azioni">
        <label className="spunta"><input type="checkbox" checked={tutte} onChange={(e) => setTutte(e.target.checked)} /> Mostra anche le chiuse</label>
        <label className="campo in-linea">
          <span>Pagato con</span>
          <select value={modalita} onChange={(e) => setModalita(e.target.value)}>
            <option value="">Modalità della fattura</option>
            {imp.modalita.filter((m) => m.attiva).map((m) => <option key={m.codice} value={m.codice}>{m.codice} – {m.descrizione}</option>)}
          </select>
        </label>
        <label className="campo in-linea"><span>Data incasso proposta</span><input type="date" value={dataIncasso} onChange={(e) => setDataIncasso(e.target.value)} /></label>
        <label className="campo in-linea">
          <span>Incassato su</span>
          <select value={conto} onChange={(e) => setConto(e.target.value)}>
            <option value="">Conto della modalità di pagamento</option>
            {imp.pianoConti.filter((c) => c.attivo && c.tipo === 'Patrimoniale').map((c) => <option key={c.codice} value={c.codice}>{c.codice} – {c.descrizione}</option>)}
          </select>
        </label>
      </div>
      {errore && <div className="messaggio errore">{errore}</div>}
      {voci.length === 0 ? (
        <p className="vuoto">Nessuna scadenza {tutte ? '' : 'aperta'}.</p>
      ) : (
        <table className="tabella">
          <thead>
            <tr>
              <th>Scadenza</th><th>Fattura</th><th>Cliente</th><th className="num">Importo</th><th className="num">Incassato</th><th className="num">Residuo</th><th>Stato</th>
              <th title="Segna come incassata per intero">Saldata</th><th>Data incasso</th><th>Incasso parziale</th>
            </tr>
          </thead>
          <tbody>
            {voci.map((v) => (
              <Fragment key={v.scadenza.id}>
                <tr className={`stato-${v.stato}`}>
                  <td>{dataIt(v.scadenza.data)}</td>
                  <td>{v.fattura.dati.fattura.numero} del {dataIt(v.fattura.dati.fattura.data)}</td>
                  <td>{v.cliente}</td>
                  <td className="num">{euro(dec(v.scadenza.importo))}</td>
                  <td className="num">
                    {v.scadenza.incassi.length > 0 ? (
                      <button className="link" onClick={() => setAperto(aperto === v.scadenza.id ? null : v.scadenza.id)}>{euro(v.incassato)}</button>
                    ) : (
                      euro(v.incassato)
                    )}
                  </td>
                  <td className="num"><strong>{euro(v.residuo)}</strong></td>
                  <td><span className={`etichetta ${v.stato}`}>{ETICHETTE[v.stato]}</span></td>
                  <td>
                    <input
                      type="checkbox"
                      checked={v.stato === 'chiusa'}
                      onChange={(e) =>
                        e.target.checked
                          ? modifica(v, (s) => chiudiPerIntero(s, dataDi(s.id), contoPer(v), modalitaPer(v)))
                          : confirm('Riaprire la scadenza annullando l’ultimo incasso registrato?') && modifica(v, (s) => riapri(s, true))
                      }
                    />
                  </td>
                  <td>
                    {v.stato !== 'chiusa' && (
                      <input type="date" value={dataDi(v.scadenza.id)} onChange={(e) => setDate({ ...date, [v.scadenza.id]: e.target.value })} />
                    )}
                  </td>
                  <td>
                    {v.stato !== 'chiusa' && (
                      <span className="in-linea">
                        <input
                          className="importo"
                          placeholder="0,00"
                          value={importi[v.scadenza.id] ?? ''}
                          onChange={(e) => setImporti({ ...importi, [v.scadenza.id]: e.target.value })}
                        />
                        <button disabled={!importi[v.scadenza.id]} onClick={() => modifica(v, (s) => registraIncasso(s, importi[s.id].replace(',', '.'), dataDi(s.id), undefined, contoPer(v), modalitaPer(v)))}>
                          Registra
                        </button>
                      </span>
                    )}
                  </td>
                </tr>
                {aperto === v.scadenza.id && (
                  <tr className="dettaglio">
                    <td colSpan={10}>
                      <table className="incassi">
                        <thead><tr><th>Data incasso</th><th className="num">Importo</th><th>Modalità</th><th>Conto</th><th>Nota</th><th /></tr></thead>
                        <tbody>
                          {v.scadenza.incassi.map((i) => (
                            <tr key={i.id}>
                              <td>{dataIt(i.data)}</td>
                              <td className="num">{euro(dec(i.importo))}</td>
                              <td>{i.modalita ?? v.fattura.dati.fattura.pagamento?.modalita ?? ''}</td>
                              <td>{i.conto ? `${i.conto} – ${descrConto(i.conto)}` : ''}</td>
                              <td>{i.nota}</td>
                              <td className="azioni">
                                <button className="pericolo" onClick={() => confirm(`Togliere l’incasso del ${dataIt(i.data)} di € ${euro(dec(i.importo))}?`) && modifica(v, (s) => eliminaIncasso(s, i.id))}>
                                  Togli
                                </button>
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </td>
                  </tr>
                )}
              </Fragment>
            ))}
          </tbody>
        </table>
      )}
    </div>
  )
}
