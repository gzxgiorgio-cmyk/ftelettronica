import { useState } from 'react'
import { nuovoId } from '../../../core/archivio'
import { CODICI_IVA } from '../../../core/codiciIva'
import { dec, euro } from '../../../core/decimali'
import { Articolo } from '../../../core/tipi'
import { impostazioniDi, useArchivio } from '../archivio'
import { Riquadro, Scelta, Spunta, Testo } from '../campi'
import { BottoneIcona } from '../icone'

const OPZIONI_IVA: [string, string][] = CODICI_IVA.map((c) => [c.codice, c.descrizione])
const nuovo = (): Articolo => ({ id: nuovoId(), codice: '', descrizione: '', prezzo: '', codiceIva: '22-ORD', soggettoRitenuta: true })

export function PaginaArticoli() {
  const { archivio, aggiorna } = useArchivio()
  const [a, setA] = useState<Articolo | null>(null)
  const [filtro, setFiltro] = useState('')

  const salva = async () => {
    if (!a) return
    const esiste = archivio.articoli.some((x) => x.id === a.id)
    await aggiorna({ ...archivio, articoli: esiste ? archivio.articoli.map((x) => (x.id === a.id ? a : x)) : [...archivio.articoli, a] })
    setA(null)
  }
  const elimina = async (x: Articolo) => {
    if (!confirm(`Eliminare l'articolo "${x.descrizione}"?`)) return
    await aggiorna({ ...archivio, articoli: archivio.articoli.filter((y) => y.id !== x.id) })
  }
  const set = <K extends keyof Articolo>(k: K) => (v: Articolo[K]) => setA({ ...a!, [k]: v })

  if (a)
    return (
      <div className="pagina">
        <h1>{a.descrizione ? 'Modifica articolo' : 'Nuovo articolo'}</h1>
        <Riquadro titolo="Articolo o servizio">
          <Testo etichetta="Codice" valore={a.codice} cambia={set('codice')} aiuto="Facoltativo, per ritrovarlo in fretta" />
          <Testo etichetta="Descrizione" valore={a.descrizione} cambia={set('descrizione')} largo />
          <Testo etichetta="Unità di misura" valore={a.unitaMisura} cambia={set('unitaMisura')} segnaposto="ore, pz, kg…" />
          <Testo etichetta="Prezzo unitario (€)" valore={a.prezzo} cambia={set('prezzo')} segnaposto="0.00" />
          <Scelta etichetta="Codice IVA" valore={a.codiceIva} cambia={set('codiceIva')} opzioni={OPZIONI_IVA} largo />
          <Scelta
            etichetta="Conto ricavi (prima nota)"
            valore={a.contoRicavo}
            cambia={(v) => set('contoRicavo')(v || undefined)}
            opzioni={impostazioniDi(archivio).pianoConti.filter((x) => x.attivo && x.tipo === 'Economico').map((x) => [x.codice, `${x.codice} – ${x.descrizione}`])}
            vuota="Quello predefinito"
            soloEtichetta
            largo
          />
          <Spunta etichetta="Soggetto a ritenuta d'acconto" valore={a.soggettoRitenuta} cambia={set('soggettoRitenuta')} />
        </Riquadro>
        <div className="barra-azioni">
          <BottoneIcona primario icona="salva" titolo="Salva articolo" testo="Salva articolo" onClick={salva} />
          <button onClick={() => setA(null)}>Annulla</button>
        </div>
      </div>
    )

  const elenco = archivio.articoli.filter((x) => (x.codice + ' ' + x.descrizione).toLowerCase().includes(filtro.toLowerCase()))
  return (
    <div className="pagina">
      <h1>Articoli e servizi</h1>
      <div className="barra-azioni">
        <BottoneIcona primario icona="aggiungi" titolo="Nuovo articolo" testo="Nuovo articolo" onClick={() => setA(nuovo())} />
        <input className="cerca" placeholder="Cerca" value={filtro} onChange={(e) => setFiltro(e.target.value)} />
      </div>
      {elenco.length === 0 ? (
        <p className="vuoto">Nessun articolo. Salva qui i servizi o prodotti che fatturi spesso.</p>
      ) : (
        <table className="tabella">
          <thead>
            <tr><th>Codice</th><th>Descrizione</th><th>U.M.</th><th className="num">Prezzo</th><th>IVA</th><th>Ritenuta</th><th /></tr>
          </thead>
          <tbody>
            {elenco.map((x) => (
              <tr key={x.id}>
                <td>{x.codice}</td>
                <td>{x.descrizione}</td>
                <td>{x.unitaMisura}</td>
                <td className="num">{safeEuro(x.prezzo)}</td>
                <td><code>{x.codiceIva}</code></td>
                <td>{x.soggettoRitenuta ? 'Sì' : ''}</td>
                <td className="azioni">
                  <BottoneIcona icona="modifica" titolo="Modifica" onClick={() => setA({ ...x })} />
                  <BottoneIcona pericolo icona="elimina" titolo="Elimina" onClick={() => elimina(x)} />
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </div>
  )
}

function safeEuro(s: string) {
  try {
    return euro(dec(s))
  } catch {
    return s
  }
}
