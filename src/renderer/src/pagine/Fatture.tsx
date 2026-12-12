import { Fragment, useState } from 'react'
import { FatturaArchiviata, impostaContoRicavo, prossimoNumero } from '../../../core/archivio'
import { calcolaFattura } from '../../../core/calcoli'
import { copiaCortesia } from '../../../core/copiaCortesia'
import { dec, euro } from '../../../core/decimali'
import { trovaCodiceIva } from '../../../core/codiciIva'
import { aperta, residuo } from '../../../core/scadenze'
import { dateScadenza } from '../../../core/impostazioni'
import { primaNota, primaNotaCsv } from '../../../core/primaNota'
import { Archivio } from '../../../core/archivio'
import { aggiungiGiorni, dataIt, impostazioniDi, nomeCliente, oggi, opzioniCortesia, useArchivio } from '../archivio'
import { BottoneIcona, Icona } from '../icone'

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

  /** Riapre il documento in "Nuova fattura": salvando sostituisce quello archiviato. */
  const modifica = (f: FatturaArchiviata) => {
    if (
      !f.dati.fattura.prefattura &&
      !confirm(
        `Modificare la fattura n. ${f.dati.fattura.numero}?\n\n` +
          'Fallo solo se non l’hai ancora inviata allo SdI o se è stata scartata. ' +
          'Se è già stata consegnata al cliente, annulla e fai una nota di credito.',
      )
    )
      return
    apriBozza({ clienteId: clienteInRubrica(f)?.id ?? f.dati.cliente.id, cliente: f.dati.cliente, fattura: structuredClone(f.dati.fattura), modifica: f.id })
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
  const [aperte, setAperte] = useState<Set<string>>(new Set())
  const apriChiudi = (id: string) => setAperte((x) => { const n = new Set(x); if (n.has(id)) n.delete(id); else n.add(id); return n })
  const contiRicavo: [string, string][] = imp.pianoConti.filter((x) => x.attivo && x.tipo === 'Economico').map((x) => [x.codice, `${x.codice} – ${x.descrizione}`])
  const cambiaConto = (fatturaId: string, indice: number | null, conto: string) => aggiorna(impostaContoRicavo(archivio, fatturaId, indice, conto))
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
            <tr><th /><th>Data</th><th>Numero</th>{conSezionali && <th>Registro</th>}<th>Tipo</th><th>Cliente</th><th className="num">Totale</th><th className="num">Da incassare</th><th>File</th><th /></tr>
          </thead>
          <tbody>
            {elenco.map((f) => {
              const daIncassare = f.scadenze.filter(aperta).reduce((s, x) => s + residuo(x), 0n)
              return (
                <Fragment key={f.id}>
                <tr className={aperte.has(f.id) ? 'aperta' : undefined}>
                  <td className="stretto">
                    <button type="button" className={'espandi' + (aperte.has(f.id) ? ' aperto' : '')} title={aperte.has(f.id) ? 'Nascondi le righe' : 'Mostra le righe e i conti di ricavo'} aria-label="Righe della fattura" aria-expanded={aperte.has(f.id)} onClick={() => apriChiudi(f.id)}>
                      <Icona nome="avanti" dimensione={14} />
                    </button>
                  </td>
                  <td>{dataIt(f.dati.fattura.data)}</td>
                  <td>{f.dati.fattura.numero}</td>
                  {conSezionali && <td>{f.dati.fattura.sezionale || 'Principale'}</td>}
                  <td title={imp.tipiDocumento.find((t) => t.id === f.dati.fattura.tipoDitta)?.descrizione}>{f.dati.fattura.tipoDocumento}</td>
                  <td>
                    {nomeCliente(f.dati.cliente)}
                    {senzaConto(f) > 0 && <span className="etichetta-avviso" title="Righe senza conto di ricavo: in prima nota andranno sul conto ricavi predefinito">{senzaConto(f)} senza conto</span>}
                  </td>
                  <td className="num">{euro(dec(f.totale))}</td>
                  <td className="num">{f.dati.fattura.tipoDocumento === 'TD04' || f.dati.fattura.prefattura ? '—' : daIncassare > 0n ? euro(daIncassare) : <span className="ok">incassata</span>}</td>
                  <td>{f.dati.fattura.prefattura ? <span className="tenue">prefattura</span> : <code>{f.nomeFile}</code>}</td>
                  <td className="azioni">
                    <BottoneIcona icona="vedi" titolo="Vedi" attivo={anteprima === f.id} onClick={() => setAnteprima(anteprima === f.id ? null : f.id)} />
                    {f.xml && <BottoneIcona icona="xml" titolo="Salva XML" onClick={() => window.api.salvaXml(f.nomeFile, f.xml)} />}
                    <BottoneIcona icona="pdf" titolo="Salva copia PDF" onClick={() => pdf(f)} />
                    <BottoneIcona icona="modifica" titolo={f.dati.fattura.prefattura ? 'Modifica prefattura' : 'Modifica fattura (solo se non ancora inviata o scartata dallo SdI)'} onClick={() => modifica(f)} />
                    {f.dati.fattura.prefattura ? (
                      <BottoneIcona primario icona="trasforma" titolo="Trasforma in fattura" onClick={() => trasforma(f)} />
                    ) : (
                      <BottoneIcona icona="duplica" titolo="Duplica" onClick={() => duplica(f)} />
                    )}
                    {f.dati.fattura.tipoDocumento !== 'TD04' && !f.dati.fattura.prefattura && <BottoneIcona icona="notaCredito" titolo="Nota di credito" onClick={() => notaDiCredito(f)} />}
                    <BottoneIcona pericolo icona="elimina" titolo="Elimina" onClick={() => elimina(f.id)} />
                  </td>
                </tr>
                {aperte.has(f.id) && (
                  <tr className="dettaglio righe-fattura">
                    <td />
                    <td colSpan={conSezionali ? 9 : 8}>
                      <RigheFattura f={f} conti={contiRicavo} contoPredefinito={imp.parametri.contoRicavi} cambia={(i, c) => cambiaConto(f.id, i, c)} />
                    </td>
                  </tr>
                )}
                </Fragment>
              )
            })}
          </tbody>
        </table>
      )}
      {anteprima && <Anteprima f={archivio.fatture.find((f) => f.id === anteprima)!} archivio={archivio} />}
    </div>
  )
}

const natura = (codice: string) => {
  try {
    return trovaCodiceIva(codice).natura
  } catch {
    return undefined
  }
}

/** Righe senza conto di ricavo proprio (escluse le righe di commento e quelle escluse art. 15). */
const senzaConto = (f: FatturaArchiviata) =>
  f.dati.fattura.prefattura ? 0 : f.dati.fattura.righe.filter((r) => !r.commento && !r.contoRicavo && natura(r.codiceIva) !== 'N1').length

/** Righe della fattura viste dall'elenco, con il conto di ricavo modificabile senza aprire il documento. */
function RigheFattura({ f, conti, contoPredefinito, cambia }: { f: FatturaArchiviata; conti: [string, string][]; contoPredefinito?: string; cambia: (indice: number | null, conto: string) => void }) {
  const righe = f.dati.fattura.righe
  const predefinito = contoPredefinito ? conti.find(([c]) => c === contoPredefinito)?.[1] ?? contoPredefinito : ''
  const vuota = predefinito ? `Predefinito (${predefinito})` : 'Predefinito'
  // Un conto non più attivo resta visibile sulla riga che lo usa.
  const opzioni = (valore?: string) => (valore && !conti.some(([c]) => c === valore) ? [...conti, [valore, valore] as [string, string]] : conti)
  const tutte = righe.filter((r) => !r.commento)
  const comune = tutte.length && tutte.every((r) => (r.contoRicavo ?? '') === (tutte[0].contoRicavo ?? '')) ? tutte[0].contoRicavo ?? '' : null
  if (!righe.length) return <p className="vuoto">Nessuna riga.</p>
  return (
    <div>
      <table className="tabella righe">
        <thead>
          <tr><th>Codice</th><th>Descrizione</th><th className="num">Q.tà</th><th className="num">Prezzo €</th><th className="num">Sconto %</th><th>Codice IVA</th><th>Conto di ricavo</th></tr>
        </thead>
        <tbody>
          {righe.map((r, i) =>
            r.commento ? (
              <tr key={i} className="commento"><td colSpan={6}>{r.descrizione}</td><td className="tenue">commento</td></tr>
            ) : (
              <tr key={i}>
                <td>{r.codiceArticolo ?? ''}</td>
                <td>{r.descrizione}</td>
                <td className="num">{r.quantita ? r.quantita.replace('.', ',') : ''}{r.unitaMisura ? ` ${r.unitaMisura}` : ''}</td>
                <td className="num">{euro(dec(r.prezzoUnitario || '0'))}</td>
                <td className="num">{r.sconto ?? ''}</td>
                <td>{r.codiceIva}</td>
                <td>
                  {natura(r.codiceIva) === 'N1' && !r.contoRicavo ? (
                    <span className="tenue" title="Le righe escluse art. 15 (es. rimborso bollo) vanno sul conto rivalsa dei parametri">conto rivalsa</span>
                  ) : (
                    <select value={r.contoRicavo ?? ''} onChange={(e) => cambia(i, e.target.value)} className={r.contoRicavo ? undefined : 'da-scegliere'}>
                      <option value="">{vuota}</option>
                      {opzioni(r.contoRicavo).map(([v, l]) => <option key={v} value={v}>{l}</option>)}
                    </select>
                  )}
                </td>
              </tr>
            ),
          )}
        </tbody>
      </table>
      {tutte.length > 1 && (
        <div className="barra-azioni">
          <label className="nota">
            Stesso conto su tutte le righe:{' '}
            <select value={comune ?? '*'} onChange={(e) => e.target.value !== '*' && cambia(null, e.target.value)}>
              {comune === null && <option value="*">Conti diversi…</option>}
              <option value="">{vuota}</option>
              {conti.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
            </select>
          </label>
        </div>
      )}
      <p className="nota">Il conto di ricavo serve alla prima nota e non entra nell'XML: cambiarlo non tocca il file già creato.</p>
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
