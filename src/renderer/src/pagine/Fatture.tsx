import { useState } from 'react'
import { FatturaArchiviata, prossimoNumero } from '../../../core/archivio'
import { calcolaFattura } from '../../../core/calcoli'
import { copiaCortesia } from '../../../core/copiaCortesia'
import { dec, euro } from '../../../core/decimali'
import { aperta, residuo } from '../../../core/scadenze'
import { dateScadenza } from '../../../core/impostazioni'
import { primaNota, primaNotaCsv } from '../../../core/primaNota'
import { Archivio } from '../../../core/archivio'
import { aggiungiGiorni, dataIt, impostazioniDi, nomeCliente, oggi, opzioniCortesia, useArchivio } from '../archivio'
import { BottoneIcona } from '../icone'

const cortesia = (a: Archivio, f: FatturaArchiviata) =>
  copiaCortesia(f.dati, calcolaFattura(f.dati.cedente, f.dati.cliente, f.dati.fattura, { esenteBollo: impostazioniDi(a).parametri.esenteBollo }), opzioniCortesia(a, f.dati))

export function PaginaFatture() {
  const { archivio, aggiorna, apriBozza } = useArchivio()

  const clienteInRubrica = (f: FatturaArchiviata) =>
    archivio.clienti.find((c) => c.id === f.dati.cliente.id) ??
    archivio.clienti.find((c) => (c.partitaIva && c.partitaIva === f.dati.cliente.partitaIva) || (c.codiceFiscale && c.codiceFiscale === f.dati.cliente.codiceFiscale))

  const imp = impostazioniDi(archivio)
  const duplica = (f: FatturaArchiviata) => {
    const d = oggi()
    const cli = clienteInRubrica(f)
    const vecchio = f.dati.fattura.pagamento
    const cond = imp.condizioni.find((c) => c.id === vecchio?.condizione)
    let pagamento = vecchio ? { ...vecchio } : undefined
    if (pagamento && imp.parametri.ricalcolaScadenzeDuplica) {
      if (cond) {
        const rate = dateScadenza(cond, d)
        pagamento = { ...pagamento, scadenza: rate[rate.length - 1], rate: rate.length > 1 ? rate : undefined }
      } else pagamento = { ...pagamento, scadenza: aggiungiGiorni(d, cli?.giorniPagamento ?? 30), rate: undefined }
    }
    apriBozza({
      clienteId: cli?.id,
      fattura: {
        ...structuredClone(f.dati.fattura),
        tipoDocumento: f.dati.fattura.tipoDocumento === 'TD04' ? 'TD01' : f.dati.fattura.tipoDocumento,
        tipoDitta: f.dati.fattura.tipoDocumento === 'TD04' ? 'fattura' : f.dati.fattura.tipoDitta,
        collegata: undefined,
        ddtIds: undefined,
        data: d,
        numero: prossimoNumero(archivio, d, f.dati.fattura.sezionale),
        riferimentiNormativi: undefined,
        pagamento,
      },
    })
  }

  /** La prefattura pagata diventa una fattura vera, con numero del registro principale. */
  const trasforma = (f: FatturaArchiviata) => {
    const d = oggi()
    const t = imp.tipiDocumento.find((x) => x.attivo && x.prioritario && !x.prefattura) ?? imp.tipiDocumento.find((x) => x.td === 'TD01' && !x.prefattura)!
    apriBozza({
      clienteId: clienteInRubrica(f)?.id,
      fattura: {
        ...structuredClone(f.dati.fattura),
        tipoDocumento: t.td,
        tipoDitta: t.id,
        prefattura: undefined,
        sezionale: t.sezionale || undefined,
        data: d,
        numero: prossimoNumero(archivio, d, t.sezionale || undefined),
        causale: f.dati.fattura.causale || `Rif. prefattura n. ${f.dati.fattura.numero} del ${dataIt(f.dati.fattura.data)}`,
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
        tipoDitta: 'nota-credito',
        ddtIds: undefined,
        data: d,
        numero: prossimoNumero(archivio, d, f.dati.fattura.sezionale),
        causale: `Storno della fattura n. ${f.dati.fattura.numero} del ${dataIt(f.dati.fattura.data)}`,
        collegata: { numero: f.dati.fattura.numero, data: f.dati.fattura.data },
        pagamento: undefined,
      },
    })
  }

  const pdf = (f: FatturaArchiviata) =>
    window.api.salvaPdf(cortesia(archivio, f), f.nomeFile.replace(/\.(xml|pdf)$/i, '') + '.pdf')
  const esportaPrimaNota = () => {
    const da = anno ? `${anno}-01-01` : '0000-01-01'
    const a = anno ? `${anno}-12-31` : '9999-12-31'
    const mov = primaNota(archivio.fatture, imp.parametri, imp.pianoConti, da, a)
    if (!mov.length) return alert('Nessun movimento nel periodo scelto.')
    const mancanti = [!imp.parametri.contoIva && 'IVA a debito', !imp.parametri.contoRicavi && 'Ricavi'].filter(Boolean)
    if (mancanti.length && !confirm(`Manca il conto ${mancanti.join(' e ')} (Impostazioni → Piano dei conti): quelle righe usciranno senza codice conto. Esportare lo stesso?`)) return
    window.api.salvaTesto(`prima-nota-${anno || 'tutto'}.csv`, primaNotaCsv(mov), 'Esporta prima nota')
  }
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
        <BottoneIcona icona="csv" titolo="Esporta prima nota CSV: registrazioni proposte di fatture, note di credito e incassi" testo="Prima nota" onClick={esportaPrimaNota} />
        <span className="nota">
          {elenco.length} documenti · totale € {euro(elenco.filter((f) => !f.dati.fattura.prefattura).reduce((s, f) => s + (f.dati.fattura.tipoDocumento === 'TD04' ? -dec(f.totale) : dec(f.totale)), 0n))}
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
                  <td title={imp.tipiDocumento.find((t) => t.id === f.dati.fattura.tipoDitta)?.descrizione}>{f.dati.fattura.tipoDocumento}</td>
                  <td>{nomeCliente(f.dati.cliente)}</td>
                  <td className="num">{euro(dec(f.totale))}</td>
                  <td className="num">{f.dati.fattura.tipoDocumento === 'TD04' || f.dati.fattura.prefattura ? '—' : daIncassare > 0n ? euro(daIncassare) : <span className="ok">incassata</span>}</td>
                  <td>{f.dati.fattura.prefattura ? <span className="tenue">prefattura</span> : <code>{f.nomeFile}</code>}</td>
                  <td className="azioni">
                    <BottoneIcona icona="vedi" titolo="Vedi" attivo={anteprima === f.id} onClick={() => setAnteprima(anteprima === f.id ? null : f.id)} />
                    {f.xml && <BottoneIcona icona="xml" titolo="Salva XML" onClick={() => window.api.salvaXml(f.nomeFile, f.xml)} />}
                    <BottoneIcona icona="pdf" titolo="Salva copia PDF" onClick={() => pdf(f)} />
                    {f.dati.fattura.prefattura ? (
                      <BottoneIcona primario icona="trasforma" titolo="Trasforma in fattura" onClick={() => trasforma(f)} />
                    ) : (
                      <BottoneIcona icona="duplica" titolo="Duplica" onClick={() => duplica(f)} />
                    )}
                    {f.dati.fattura.tipoDocumento !== 'TD04' && !f.dati.fattura.prefattura && <BottoneIcona icona="notaCredito" titolo="Nota di credito" onClick={() => notaDiCredito(f)} />}
                    <BottoneIcona pericolo icona="elimina" titolo="Elimina" onClick={() => elimina(f.id)} />
                  </td>
                </tr>
              )
            })}
          </tbody>
        </table>
      )}
      {anteprima && <Anteprima f={archivio.fatture.find((f) => f.id === anteprima)!} archivio={archivio} />}
    </div>
  )
}

function Anteprima({ f, archivio }: { f: FatturaArchiviata; archivio: Archivio }) {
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
        <iframe title="Copia di cortesia" sandbox="" srcDoc={cortesia(archivio, f)} />
      )}
    </section>
  )
}
