import { useState } from 'react'
import { stampaReportIncassi } from '../../../core/copiaCortesia'
import { euro } from '../../../core/decimali'
import { reportIncassi, reportIncassiCsv } from '../../../core/scadenze'
import { dataIt, fineMese, impostazioniDi, oggi, useArchivio } from '../archivio'
import { BottoneIcona } from '../icone'

export function PaginaIncassi() {
  const { archivio } = useArchivio()
  const imp = impostazioniDi(archivio)
  const [da, setDa] = useState(oggi().slice(0, 8) + '01')
  const [a, setA] = useState(fineMese(oggi()))
  const [conto, setConto] = useState('*')

  const contoModalita = (mp?: string) => imp.modalita.find((m) => m.codice === mp)?.conto
  const descrConto = (c?: string) => imp.pianoConti.find((x) => x.codice === c)?.descrizione ?? ''
  const tutte = reportIncassi(archivio.fatture, da, a, contoModalita)
  const voci = conto === '*' ? tutte : tutte.filter((v) => (v.conto ?? '') === conto)
  const totale = voci.reduce((s, v) => s + v.importo, 0n)
  const conti = [...new Set(tutte.map((v) => v.conto ?? ''))]
  const nomeFile = `incassi-${da}-${a}`

  const mese = (delta: number) => {
    const [y, m] = da.split('-').map(Number)
    const d = new Date(y, m - 1 + delta, 1)
    const inizio = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-01`
    setDa(inizio)
    setA(fineMese(inizio))
  }

  return (
    <div className="pagina">
      <h1>Incassi</h1>
      <p className="nota">Gli incassi registrati nello scadenzario, per data di incasso. Esportali per registrarli in contabilità.</p>
      <div className="barra-azioni">
        <BottoneIcona icona="indietro" titolo="Mese precedente" onClick={() => mese(-1)} />
        <label className="campo in-linea"><span>Dal</span><input type="date" value={da} onChange={(e) => setDa(e.target.value)} /></label>
        <label className="campo in-linea"><span>al</span><input type="date" value={a} onChange={(e) => setA(e.target.value)} /></label>
        <BottoneIcona icona="avanti" titolo="Mese successivo" onClick={() => mese(1)} />
        <select value={conto} onChange={(e) => setConto(e.target.value)}>
          <option value="*">Tutti i conti</option>
          {conti.map((c) => <option key={c} value={c}>{c ? `${c} – ${descrConto(c)}` : 'Senza conto'}</option>)}
        </select>
        <BottoneIcona icona="csv" titolo="Esporta CSV" testo="CSV" disabled={!voci.length} onClick={() => window.api.salvaTesto(nomeFile + '.csv', reportIncassiCsv(voci, descrConto), 'Esporta incassi')} />
        <BottoneIcona
          icona="stampa"
          titolo="Stampa PDF"
          testo="PDF"
          disabled={!voci.length || !archivio.cedente}
          onClick={() => window.api.salvaPdf(stampaReportIncassi(archivio.cedente!, voci, da, a, descrConto, { colore: imp.parametri.colorePdf }), nomeFile + '.pdf')}
        />
      </div>
      {voci.length === 0 ? (
        <p className="vuoto">Nessun incasso dal {dataIt(da)} al {dataIt(a)}.</p>
      ) : (
        <table className="tabella">
          <thead>
            <tr><th>Data incasso</th><th>Cliente</th><th>Fattura</th><th>Scadenza</th><th>Modalità</th><th>Conto</th><th>Nota</th><th className="num">Importo</th></tr>
          </thead>
          <tbody>
            {voci.map((v, i) => (
              <tr key={i}>
                <td>{dataIt(v.data)}</td>
                <td>{v.cliente}</td>
                <td>{v.fattura} del {dataIt(v.dataFattura)}</td>
                <td>{dataIt(v.scadenza)}</td>
                <td>{v.modalita}</td>
                <td>{v.conto ? `${v.conto} – ${descrConto(v.conto)}` : <span className="tenue">—</span>}</td>
                <td>{v.nota}</td>
                <td className="num">{euro(v.importo)}</td>
              </tr>
            ))}
            <tr><td colSpan={7}><strong>Totale ({voci.length} incassi)</strong></td><td className="num"><strong>€ {euro(totale)}</strong></td></tr>
          </tbody>
        </table>
      )}
    </div>
  )
}
