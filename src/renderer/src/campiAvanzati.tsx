// Editor dei campi avanzati del tracciato, con la numerazione delle specifiche tecniche.
import { useEffect, useMemo, useState } from 'react'
import { CampoAggiuntivo, NodoSchema, controllaValore, elencoCampi, formatoAtteso, leggiSchema, trovaCampo } from '../../core/campiAvanzati'
import { latin1 } from '../../core/generaXml'
import { BottoneIcona } from './icone'

let caricamento: Promise<NodoSchema> | null = null
/** Schema XSD letto una volta sola e condiviso. */
export function useSchema(): NodoSchema | null {
  const [s, setS] = useState<NodoSchema | null>(null)
  useEffect(() => {
    caricamento ??= window.api.schemaXsd().then(leggiSchema)
    caricamento.then(setS).catch(() => setS(null))
  }, [])
  return s
}

const RIGA = '2.2.1'
const percorsoLeggibile = (n: NodoSchema) => n.percorso.slice(2).join(' › ')

/** Il campo sta dentro un blocco ripetibile (oltre al corpo e alla riga): ha senso il gruppo. */
function haGruppo(schema: NodoSchema, numero: string, ambito: 'documento' | 'riga') {
  const parti = numero.split('.')
  const inizio = ambito === 'riga' ? 4 : 2
  for (let i = inizio; i < parti.length; i++) {
    const n = trovaCampo(schema, parti.slice(0, i).join('.'))
    if (n && n.maxOccurs > 1) return true
  }
  return false
}

export function EditorCampiAvanzati(p: {
  campi: CampoAggiuntivo[] | undefined
  cambia: (c: CampoAggiuntivo[] | undefined) => void
  ambito: 'documento' | 'riga'
  schema: NodoSchema | null
}) {
  const [cerca, setCerca] = useState('')
  const [aperto, setAperto] = useState(false)
  const campi = p.campi ?? []
  const tutti = useMemo(() => (p.schema ? elencoCampi(p.schema) : []), [p.schema])
  const ammessi = useMemo(
    () =>
      tutti.filter((n) =>
        p.ambito === 'riga' ? n.numero.startsWith(RIGA + '.') : !(n.numero === RIGA || n.numero.startsWith(RIGA + '.')) && n.nome !== 'FatturaElettronicaBody' && n.nome !== 'FatturaElettronicaHeader',
      ),
    [tutti, p.ambito],
  )
  if (!p.schema) return <p className="nota">Caricamento dello schema…</p>
  const schema = p.schema

  const q = cerca.trim().toLowerCase()
  const risultati = q
    ? ammessi.filter((n) => n.numero.startsWith(q) || n.nome.toLowerCase().includes(q) || (n.descrizione ?? '').toLowerCase().includes(q)).slice(0, 80)
    : ammessi
  const imposta = (lista: CampoAggiuntivo[]) => p.cambia(lista.length ? lista : undefined)
  const aggiungi = (n: NodoSchema) => {
    const v = n.vincoli?.valori?.[0]?.[0] ?? ''
    imposta([...campi, { numero: n.numero, valore: v }])
    setAperto(false)
    setCerca('')
  }
  const set = (i: number, c: Partial<CampoAggiuntivo>) => imposta(campi.map((x, j) => (j === i ? { ...x, ...c } : x)))
  const profondita = (n: NodoSchema) => n.numero.split('.').length - (p.ambito === 'riga' ? 3 : 1)

  return (
    <div className="campi-avanzati">
      {campi.length > 0 && (
        <table className="tabella compatta">
          <thead><tr><th>N.</th><th>Campo</th><th title="Campi con lo stesso gruppo finiscono nello stesso blocco ripetibile">Gruppo</th><th>Valore</th><th /></tr></thead>
          <tbody>
            {campi.map((c, i) => {
              const n = trovaCampo(schema, c.numero)
              const errore = n ? controllaValore(n, latin1(c.valore)) : 'Campo non presente nello schema.'
              const v = n?.vincoli
              return (
                <tr key={i}>
                  <td><code>{c.numero}</code></td>
                  <td title={n?.descrizione}>
                    <strong>{n?.nome}</strong>
                    <div className="tenue">{n && percorsoLeggibile(n)}</div>
                  </td>
                  <td style={{ width: 70 }}>
                    {haGruppo(schema, c.numero, p.ambito) ? (
                      <input type="number" min={1} value={c.gruppo ?? 1} onChange={(e) => set(i, { gruppo: Math.max(1, Number(e.target.value) || 1) })} />
                    ) : (
                      <span className="tenue">—</span>
                    )}
                  </td>
                  <td>
                    {v?.valori ? (
                      <select value={c.valore} onChange={(e) => set(i, { valore: e.target.value })}>
                        {v.valori.map(([k, d]) => <option key={k} value={k}>{k}{d ? ` – ${d}` : ''}</option>)}
                      </select>
                    ) : (
                      <input type={v?.base === 'xs:date' ? 'date' : 'text'} value={c.valore} onChange={(e) => set(i, { valore: e.target.value })} placeholder={n ? formatoAtteso(n) : ''} />
                    )}
                    {errore && c.valore && <div className="errore-campo">{errore}</div>}
                  </td>
                  <td className="azioni"><BottoneIcona pericolo icona="elimina" titolo="Togli il campo" onClick={() => imposta(campi.filter((_, j) => j !== i))} /></td>
                </tr>
              )
            })}
          </tbody>
        </table>
      )}
      {aperto ? (
        <div className="scelta-campo">
          <input autoFocus placeholder={p.ambito === 'riga' ? 'Cerca per numero (2.2.1.16) o nome (AltriDatiGestionali)…' : 'Cerca per numero (2.1.3) o nome (DatiContratto, CodiceCIG)…'} value={cerca} onChange={(e) => setCerca(e.target.value)} />
          <div className="elenco-campi">
            {risultati.map((n) =>
              n.vincoli ? (
                <button key={n.numero} className="foglia" style={{ paddingLeft: 8 + (q ? 0 : profondita(n) * 14) }} onClick={() => aggiungi(n)} title={n.descrizione}>
                  <code>{n.numero}</code> {n.nome}
                  {q && <span className="tenue"> · {percorsoLeggibile(n)}</span>}
                  <span className="tenue"> · {formatoAtteso(n)}{n.maxOccurs > 1 ? ' · ripetibile' : ''}</span>
                  {n.minOccurs >= 1 && !n.alternativa && <span className="obbligatorio"> obbligatorio nel blocco</span>}
                </button>
              ) : (
                <div key={n.numero} className="blocco" style={{ paddingLeft: 8 + (q ? 0 : profondita(n) * 14) }} title={n.descrizione}>
                  <code>{n.numero}</code> {n.nome}{n.maxOccurs > 1 ? <span className="tenue"> · blocco ripetibile</span> : ''}
                </div>
              ),
            )}
            {risultati.length === 0 && <p className="nota">Nessun campo trovato.</p>}
          </div>
          <button onClick={() => setAperto(false)}>Chiudi</button>
        </div>
      ) : (
        <BottoneIcona icona="aggiungi" titolo="Aggiungi campo" testo="Aggiungi campo" onClick={() => setAperto(true)} />
      )}
    </div>
  )
}
