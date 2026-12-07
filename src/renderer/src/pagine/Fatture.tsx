import { useState } from 'react'
import { FatturaArchiviata, prossimoNumero } from '../../../core/archivio'
import { calcolaFattura } from '../../../core/calcoli'
import { copiaCortesia } from '../../../core/copiaCortesia'
import { dec, euro } from '../../../core/decimali'
import { aperta, residuo } from '../../../core/scadenze'
import { aggiungiGiorni, dataIt, nomeCliente, oggi, useArchivio } from '../archivio'

export function PaginaFatture() {
  const { archivio, aggiorna, apriBozza } = useArchivio()

  const clienteInRubrica = (f: FatturaArchiviata) =>
    archivio.clienti.find((c) => c.id === f.dati.cliente.id) ??
    archivio.clienti.find((c) => (c.partitaIva && c.partitaIva === f.dati.cliente.partitaIva) || (c.codiceFiscale && c.codiceFiscale === f.dati.cliente.codiceFiscale))

  const duplica = (f: FatturaArchiviata) => {
    const d = oggi()
    const cli = clienteInRubrica(f)
    apriBozza({
      clienteId: cli?.id,
      fattura: {
        ...structuredClone(f.dati.fattura),
        tipoDocumento: 'TD01',
        collegata: undefined,
        data: d,
        numero: prossimoNumero(archivio, d, f.dati.fattura.sezionale),
        riferimentiNormativi: undefined,
        pagamento: f.dati.fattura.pagamento ? { ...f.dati.fattura.pagamento, scadenza: aggiungiGiorni(d, cli?.giorniPagamento ?? 30) } : undefined,
      },
    })
  }

  const notaDiCredito = (f: FatturaArchiviata) => {
    const d = oggi()
    apriBozza({
      clienteId: clienteInRubrica(f)?.id,
      fattura: {
        ...structuredClone(f.dati.fattura),
        tipoDocumento: 'TD04',
        data: d,
        numero: prossimoNumero(archivio, d, f.dati.fattura.sezionale),
        causale: `Storno della fattura n. ${f.dati.fattura.numero} del ${dataIt(f.dati.fattura.data)}`,
        collegata: { numero: f.dati.fattura.numero, data: f.dati.fattura.data },
        pagamento: undefined,
      },
    })
  }

  const pdf = (f: FatturaArchiviata) =>
    window.api.salvaPdf(copiaCortesia(f.dati, calcolaFattura(f.dati.cedente, f.dati.cliente, f.dati.fattura)), f.nomeFile.replace(/\.xml$/i, '') + '.pdf')
  const [anteprima, setAnteprima] = useState<string | null>(null)
  const [anno, setAnno] = useState('')
  const [registro, setRegistro] = useState<string | null>(null)
  const conSezionali = (archivio.sezionali?.length ?? 0) > 0 || archivio.fatture.some((f) => f.dati.fattura.sezionale)
  const anni = [...new Set(archivio.fatture.map((f) => f.dati.fattura.data.slice(0, 4)))].sort().reverse()
  const elenco = archivio.fatture
    .filter((f) => !anno || f.dati.fattura.data.startsWith(anno))
    .filter((f) => registro === null || (f.dati.fattura.sezionale ?? '') === registro)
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
        {conSezionali && (
          <select value={registro ?? '*'} onChange={(e) => setRegistro(e.target.value === '*' ? null : e.target.value)}>
            <option value="*">Tutti i registri</option>
            <option value="">Registro principale</option>
            {(archivio.sezionali ?? []).map((x) => <option key={x.codice} value={x.codice}>Sezionale {x.codice}</option>)}
          </select>
        )}
        <span className="nota">
          {elenco.length} documenti · totale € {euro(elenco.reduce((s, f) => s + dec(f.totale), 0n))}
        </span>
      </div>
      {elenco.length === 0 ? (
        <p className="vuoto">Nessuna fattura ancora.</p>
      ) : (
        <table className="tabella">
          <thead>
            <tr><th>Data</th><th>Numero</th>{conSezionali && <th>Registro</th>}<th>Tipo</th><th>Cliente</th><th className="num">Totale</th><th className="num">Da incassare</th><th>File</th><th /></tr>
          </thead>
          <tbody>
            {elenco.map((f) => {
              const daIncassare = f.scadenze.filter(aperta).reduce((s, x) => s + residuo(x), 0n)
              return (
                <tr key={f.id}>
                  <td>{dataIt(f.dati.fattura.data)}</td>
                  <td>{f.dati.fattura.numero}</td>
                  {conSezionali && <td>{f.dati.fattura.sezionale || 'Principale'}</td>}
                  <td>{f.dati.fattura.tipoDocumento}</td>
                  <td>{nomeCliente(f.dati.cliente)}</td>
                  <td className="num">{euro(dec(f.totale))}</td>
                  <td className="num">{f.dati.fattura.tipoDocumento === 'TD04' ? '—' : daIncassare > 0n ? euro(daIncassare) : <span className="ok">incassata</span>}</td>
                  <td><code>{f.nomeFile}</code></td>
                  <td className="azioni">
                    <button onClick={() => setAnteprima(anteprima === f.id ? null : f.id)}>Vedi</button>
                    <button onClick={() => window.api.salvaXml(f.nomeFile, f.xml)}>XML</button>
                    <button onClick={() => pdf(f)}>PDF</button>
                    <button onClick={() => duplica(f)}>Duplica</button>
                    {f.dati.fattura.tipoDocumento !== 'TD04' && <button onClick={() => notaDiCredito(f)}>Nota di credito</button>}
                    <button className="pericolo" onClick={() => elimina(f.id)}>Elimina</button>
                  </td>
                </tr>
              )
            })}
          </tbody>
        </table>
      )}
      {anteprima && <Anteprima f={archivio.fatture.find((f) => f.id === anteprima)!} />}
    </div>
  )
}

function Anteprima({ f }: { f: FatturaArchiviata }) {
  const [xml, setXml] = useState(false)
  if (!f) return null
  return (
    <section className="riquadro anteprima">
      <header>
        <h2>{f.nomeFile}</h2>
        <button onClick={() => setXml(!xml)}>{xml ? 'Mostra copia leggibile' : 'Mostra XML'}</button>
      </header>
      {xml ? (
        <pre className="xml">{f.xml}</pre>
      ) : (
        <iframe title="Copia di cortesia" sandbox="" srcDoc={copiaCortesia(f.dati, calcolaFattura(f.dati.cedente, f.dati.cliente, f.dati.fattura))} />
      )}
    </section>
  )
}
