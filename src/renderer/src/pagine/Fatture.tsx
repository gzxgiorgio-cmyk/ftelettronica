import { useState } from 'react'
import { dec, euro } from '../../../core/decimali'
import { aperta, residuo } from '../../../core/scadenze'
import { dataIt, nomeCliente, useArchivio } from '../archivio'

export function PaginaFatture() {
  const { archivio, aggiorna } = useArchivio()
  const [anteprima, setAnteprima] = useState<string | null>(null)
  const [anno, setAnno] = useState('')
  const anni = [...new Set(archivio.fatture.map((f) => f.dati.fattura.data.slice(0, 4)))].sort().reverse()
  const elenco = archivio.fatture
    .filter((f) => !anno || f.dati.fattura.data.startsWith(anno))
    .sort((a, b) => b.dati.fattura.data.localeCompare(a.dati.fattura.data) || b.creataIl.localeCompare(a.creataIl))

  const elimina = async (id: string) => {
    if (!confirm('Eliminare la fattura dall’archivio? Il file XML già salvato non viene toccato.')) return
    await aggiorna({ ...archivio, fatture: archivio.fatture.filter((f) => f.id !== id) })
  }

  return (
    <div className="pagina">
      <h1>Fatture emesse</h1>
      <div className="barra-azioni">
        <select value={anno} onChange={(e) => setAnno(e.target.value)}>
          <option value="">Tutti gli anni</option>
          {anni.map((a) => <option key={a}>{a}</option>)}
        </select>
        <span className="nota">
          {elenco.length} fatture · totale € {euro(elenco.reduce((s, f) => s + dec(f.totale), 0n))}
        </span>
      </div>
      {elenco.length === 0 ? (
        <p className="vuoto">Nessuna fattura ancora.</p>
      ) : (
        <table className="tabella">
          <thead>
            <tr><th>Data</th><th>Numero</th><th>Tipo</th><th>Cliente</th><th className="num">Totale</th><th className="num">Da incassare</th><th>File</th><th /></tr>
          </thead>
          <tbody>
            {elenco.map((f) => {
              const daIncassare = f.scadenze.filter(aperta).reduce((s, x) => s + residuo(x), 0n)
              return (
                <tr key={f.id}>
                  <td>{dataIt(f.dati.fattura.data)}</td>
                  <td>{f.dati.fattura.numero}</td>
                  <td>{f.dati.fattura.tipoDocumento}</td>
                  <td>{nomeCliente(f.dati.cliente)}</td>
                  <td className="num">{euro(dec(f.totale))}</td>
                  <td className="num">{daIncassare > 0n ? euro(daIncassare) : <span className="ok">incassata</span>}</td>
                  <td><code>{f.nomeFile}</code></td>
                  <td className="azioni">
                    <button onClick={() => setAnteprima(anteprima === f.id ? null : f.id)}>XML</button>
                    <button onClick={() => window.api.salvaXml(f.nomeFile, f.xml)}>Salva file</button>
                    <button className="pericolo" onClick={() => elimina(f.id)}>Elimina</button>
                  </td>
                </tr>
              )
            })}
          </tbody>
        </table>
      )}
      {anteprima && <pre className="xml">{archivio.fatture.find((f) => f.id === anteprima)?.xml}</pre>}
    </div>
  )
}
