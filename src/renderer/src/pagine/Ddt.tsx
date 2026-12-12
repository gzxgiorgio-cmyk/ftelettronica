import { useState } from 'react'
import { nuovoId, prossimoNumero } from '../../../core/archivio'
import { CODICI_IVA } from '../../../core/codiciIva'
import { stampaDdt } from '../../../core/copiaCortesia'
import { Ddt, bozzaDifferita, ddtDaFatturare, prossimoNumeroDdt } from '../../../core/ddt'
import { dec, euro, totaleRiga } from '../../../core/decimali'
import { Articolo, Riga } from '../../../core/tipi'
import { dataIt, fineMese, impostazioniDi, nomeCliente, oggi, pagamentoPerCliente, useArchivio } from '../archivio'
import { Riquadro, Scelta, Testo } from '../campi'
import { BottoneIcona } from '../icone'
import { CampoCodiceArticolo } from '../codiceArticolo'

const CAUSALI = ['Vendita', 'Conto visione', 'Conto lavorazione', 'Reso', 'Riparazione', 'Omaggio', 'Comodato']

const valore = (d: Ddt) => d.righe.reduce((s, r) => (r.commento || !r.prezzoUnitario ? s : s + totaleRiga(dec(r.quantita || '1'), dec(r.prezzoUnitario))), 0n)

export function PaginaDdt() {
  const { archivio, aggiorna, apriBozza } = useArchivio()
  const imp = impostazioniDi(archivio)
  const elenco = archivio.ddt ?? []
  const [inModifica, setInModifica] = useState<Ddt | null>(null)
  const [filtro, setFiltro] = useState<'tutti' | 'aperti' | 'fatturati'>('aperti')
  const [finoAl, setFinoAl] = useState(fineMese(oggi()))

  const stampa = (d: Ddt) => {
    if (!archivio.cedente) return alert('Prima inserisci i tuoi dati in “I miei dati”.')
    const html = stampaDdt(
      { ...d, cedente: archivio.cedente },
      { colore: imp.parametri.colorePdf, datiConLogo: imp.parametri.datiAziendaConLogo, conPrezzi: imp.parametri.ddtConPrezzi },
    )
    window.api.salvaPdf(html, `DDT_${d.numero.replace('/', '-')}.pdf`)
  }
  const salva = async (d: Ddt) => {
    const esiste = elenco.some((x) => x.id === d.id)
    await aggiorna({ ...archivio, ddt: esiste ? elenco.map((x) => (x.id === d.id ? d : x)) : [...elenco, d] })
    setInModifica(null)
  }
  const elimina = async (d: Ddt) => {
    if (!confirm(`Eliminare il DDT n. ${d.numero}?`)) return
    await aggiorna({ ...archivio, ddt: elenco.filter((x) => x.id !== d.id) })
  }

  // Fatturazione differita: un gruppo per cliente con DDT non fatturati fino alla data scelta
  const gruppi = [...new Set(elenco.filter((d) => !d.fatturaId && d.data <= finoAl).map((d) => d.clienteId))].map((id) => {
    const ddt = ddtDaFatturare(elenco, id, finoAl)
    return { id, cliente: archivio.clienti.find((c) => c.id === id) ?? ddt[0].cliente, ddt, totale: ddt.reduce((s, d) => s + valore(d), 0n) }
  })
  const fattura = (g: (typeof gruppi)[number]) => {
    const tipo = imp.tipiDocumento.find((t) => t.id === 'differita-a')
    const sezionale = tipo?.sezionale || undefined
    const data = finoAl
    const cliente = archivio.clienti.find((c) => c.id === g.id)
    apriBozza({
      clienteId: cliente?.id,
      fattura: bozzaDifferita(
        g.ddt,
        {
          divisa: 'EUR',
          data,
          numero: prossimoNumero(archivio, data, sezionale),
          sezionale,
          bollo: 'auto',
          esigibilitaIva: imp.parametri.ivaPerCassa ? 'D' : undefined,
          pagamento: pagamentoPerCliente(imp, cliente, data),
        },
        imp.parametri.ddtComeCommento,
      ),
    })
  }

  if (inModifica) return <ModuloDdt ddt={inModifica} salva={salva} annulla={() => setInModifica(null)} />

  const mostrati = elenco
    .filter((d) => (filtro === 'tutti' ? true : filtro === 'aperti' ? !d.fatturaId : !!d.fatturaId))
    .sort((a, b) => b.data.localeCompare(a.data) || parseInt(b.numero, 10) - parseInt(a.numero, 10))

  const nuovo = () => {
    const d = oggi()
    setInModifica({ id: nuovoId(), numero: prossimoNumeroDdt(elenco, d), data: d, clienteId: '', cliente: undefined as never, causaleTrasporto: 'Vendita', trasportoACura: 'Mittente', righe: [] })
  }

  return (
    <div className="pagina">
      <h1>Documenti di trasporto</h1>
      <div className="barra-azioni">
        <BottoneIcona primario icona="aggiungi" titolo="Nuovo DDT" testo="Nuovo DDT" onClick={nuovo} disabled={archivio.clienti.length === 0} />
        <select value={filtro} onChange={(e) => setFiltro(e.target.value as typeof filtro)}>
          <option value="aperti">Da fatturare</option>
          <option value="fatturati">Fatturati</option>
          <option value="tutti">Tutti</option>
        </select>
        {archivio.clienti.length === 0 && <span className="nota">Aggiungi prima un cliente.</span>}
      </div>

      {mostrati.length === 0 ? (
        <p className="vuoto">Nessun DDT{filtro === 'aperti' ? ' da fatturare' : ''}.</p>
      ) : (
        <table className="tabella">
          <thead><tr><th>Data</th><th>Numero</th><th>Cliente</th><th>Causale</th><th className="num">Righe</th><th className="num">Valore</th><th>Stato</th><th /></tr></thead>
          <tbody>
            {mostrati.map((d) => (
              <tr key={d.id}>
                <td>{dataIt(d.data)}</td>
                <td>{d.numero}</td>
                <td>{nomeCliente(d.cliente)}</td>
                <td>{d.causaleTrasporto}</td>
                <td className="num">{d.righe.filter((r) => !r.commento).length}</td>
                <td className="num">{euro(valore(d))}</td>
                <td>{d.fatturaId ? <span className="ok">fatturato (n. {d.fatturaNumero})</span> : 'da fatturare'}</td>
                <td className="azioni">
                  <BottoneIcona icona="pdf" titolo="Salva PDF" onClick={() => stampa(d)} />
                  {!d.fatturaId && <BottoneIcona icona="modifica" titolo="Modifica" onClick={() => setInModifica(structuredClone(d))} />}
                  {!d.fatturaId && <BottoneIcona pericolo icona="elimina" titolo="Elimina" onClick={() => elimina(d)} />}
                  {d.fatturaId && !archivio.fatture.some((f) => f.id === d.fatturaId) && (
                    <BottoneIcona icona="rimetti" titolo="Rimetti da fatturare (la fattura non è più in archivio)" onClick={() => salva({ ...d, fatturaId: undefined, fatturaNumero: undefined })} />
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      )}

      <section className="riquadro" style={{ marginTop: 16 }}>
        <header>
          <h2>Fatturazione differita di fine mese (TD24)</h2>
          <label className="campo in-linea"><span>DDT fino al</span><input type="date" value={finoAl} onChange={(e) => setFinoAl(e.target.value)} /></label>
        </header>
        <p className="nota">
          Una fattura per cliente con tutti i DDT non ancora fatturati, datata {dataIt(finoAl)}. Nell’XML ogni riga porta il riferimento al suo DDT (DatiDDT). Va emessa entro il 15 del mese successivo.
        </p>
        {gruppi.length === 0 ? (
          <p className="vuoto">Nessun DDT da fatturare fino al {dataIt(finoAl)}.</p>
        ) : (
          <table className="tabella">
            <thead><tr><th>Cliente</th><th>DDT</th><th className="num">Valore</th><th /></tr></thead>
            <tbody>
              {gruppi.map((g) => (
                <tr key={g.id}>
                  <td>{nomeCliente(g.cliente)}</td>
                  <td>{g.ddt.map((d) => `n. ${d.numero} del ${dataIt(d.data)}`).join(', ')}</td>
                  <td className="num">{euro(g.totale)}</td>
                  <td className="azioni"><BottoneIcona primario icona="trasforma" titolo="Prepara la fattura differita" testo="Prepara fattura" onClick={() => fattura(g)} /></td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </section>
    </div>
  )
}

function ModuloDdt(p: { ddt: Ddt; salva: (d: Ddt) => void; annulla: () => void }) {
  const { archivio } = useArchivio()
  const [d, setD] = useState<Ddt>(p.ddt)
  const [errore, setErrore] = useState('')
  const set = <K extends keyof Ddt>(k: K) => (v: Ddt[K]) => setD({ ...d, [k]: v })
  const setRiga = (i: number, r: Partial<Riga>) => set('righe')(d.righe.map((x, j) => (j === i ? { ...x, ...r } : x)))
  const cliente = archivio.clienti.find((c) => c.id === d.clienteId)
  const codiceDefault = () => cliente?.codiceIvaPredefinito || '22-ORD'
  const clienti = [...archivio.clienti].sort((a, b) => nomeCliente(a).localeCompare(nomeCliente(b)))

  const rigaDaArticolo = (a: Articolo): Riga => (
    { codiceArticolo: a.codice, descrizione: a.descrizione, quantita: '1', unitaMisura: a.unitaMisura, prezzoUnitario: a.prezzo, codiceIva: cliente?.codiceIvaPredefinito || a.codiceIva, contoRicavo: a.contoRicavo, ritenuta: a.soggettoRitenuta }
  )
  const aggiungiArticolo = (id: string) => {
    const a = archivio.articoli.find((x) => x.id === id)
    if (a) set('righe')([...d.righe, rigaDaArticolo(a)])
  }
  const conferma = () => {
    if (!cliente) return setErrore('Scegli il cliente.')
    if (!d.numero.trim()) return setErrore('Manca il numero.')
    if (!d.righe.length) return setErrore('Aggiungi almeno una riga.')
    if (d.righe.some((r) => !r.descrizione.trim())) return setErrore('Ogni riga deve avere una descrizione.')
    if (d.righe.some((r) => !r.quantita || !(Number(r.quantita.replace(',', '.')) > 0))) return setErrore('Ogni riga deve avere una quantità.')
    const doppio = (archivio.ddt ?? []).some((x) => x.id !== d.id && x.numero === d.numero.trim() && x.data.slice(0, 4) === d.data.slice(0, 4))
    if (doppio) return setErrore(`Il DDT n. ${d.numero} esiste già.`)
    p.salva({
      ...d,
      numero: d.numero.trim(),
      cliente,
      righe: d.righe.map((r) => ({ ...r, quantita: r.quantita?.replace(',', '.'), prezzoUnitario: (r.prezzoUnitario || '').replace(',', '.') })),
    })
  }

  return (
    <div className="pagina">
      <h1>{(archivio.ddt ?? []).some((x) => x.id === d.id) ? `DDT n. ${p.ddt.numero}` : 'Nuovo DDT'}</h1>
      <Riquadro titolo="Documento">
        <Scelta etichetta="Cliente (destinatario)" valore={d.clienteId} cambia={set('clienteId')} opzioni={clienti.map((c) => [c.id, nomeCliente(c)])} vuota="Scegli un cliente…" largo soloEtichetta />
        <Testo etichetta="Numero" valore={d.numero} cambia={set('numero')} max={20} />
        <Testo
          etichetta="Data"
          tipo="date"
          valore={d.data}
          cambia={(v) => setD({ ...d, data: v, numero: v.slice(0, 4) !== d.data.slice(0, 4) ? prossimoNumeroDdt(archivio.ddt ?? [], v) : d.numero })}
        />
        <Testo etichetta="Luogo di destinazione (se diverso)" valore={d.destinazione} cambia={(v) => set('destinazione')(v || undefined)} largo />
        <label className="campo">
          <span>Causale del trasporto</span>
          <input list="causali-ddt" value={d.causaleTrasporto} onChange={(e) => set('causaleTrasporto')(e.target.value)} />
          <datalist id="causali-ddt">{CAUSALI.map((c) => <option key={c} value={c} />)}</datalist>
        </label>
        <Scelta etichetta="Trasporto a cura del" valore={d.trasportoACura} cambia={(v) => set('trasportoACura')(v as Ddt['trasportoACura'])} opzioni={[['Mittente', 'Mittente'], ['Destinatario', 'Destinatario'], ['Vettore', 'Vettore']]} />
        {d.trasportoACura === 'Vettore' && <Testo etichetta="Vettore" valore={d.vettore} cambia={(v) => set('vettore')(v || undefined)} largo />}
        <Testo etichetta="Inizio trasporto" tipo="datetime-local" valore={d.dataOraTrasporto} cambia={(v) => set('dataOraTrasporto')(v || undefined)} />
        <Testo etichetta="Aspetto dei beni" valore={d.aspettoBeni} cambia={(v) => set('aspettoBeni')(v || undefined)} segnaposto="es. Scatole" />
        <Testo etichetta="N. colli" valore={d.colli} cambia={(v) => set('colli')(v || undefined)} />
        <Testo etichetta="Peso" valore={d.peso} cambia={(v) => set('peso')(v || undefined)} segnaposto="es. 12 kg" />
        <Scelta etichetta="Porto" valore={d.porto ?? ''} cambia={(v) => set('porto')((v || undefined) as Ddt['porto'])} opzioni={[['Franco', 'Franco'], ['Assegnato', 'Assegnato']]} vuota="—" soloEtichetta />
      </Riquadro>

      <section className="riquadro">
        <header>
          <h2>Merce</h2>
          <div className="barra-azioni">
            {archivio.articoli.length > 0 && (
              <select value="" onChange={(e) => aggiungiArticolo(e.target.value)}>
                <option value="">+ Da articolo…</option>
                {archivio.articoli.map((a) => <option key={a.id} value={a.id}>{a.codice ? `${a.codice} – ` : ''}{a.descrizione}</option>)}
              </select>
            )}
            <BottoneIcona icona="aggiungi" titolo="Riga vuota" testo="Riga" onClick={() => set('righe')([...d.righe, { descrizione: '', quantita: '1', prezzoUnitario: '', codiceIva: codiceDefault() }])} />
          </div>
        </header>
        {d.righe.length === 0 ? (
          <p className="vuoto">Nessuna riga.</p>
        ) : (
          <table className="tabella righe righe-editabili">
            <thead><tr><th className="cod">Codice</th><th className="descr">Descrizione</th><th className="q">Q.tà</th><th className="um">U.M.</th><th className="prezzo">Prezzo €</th><th className="iva">Codice IVA</th><th className="del" /></tr></thead>
            <tbody>
              {d.righe.map((r, i) => (
                <tr key={i}>
                  <td className="medio">
                    <CampoCodiceArticolo
                      id={`d${i}`}
                      valore={r.codiceArticolo}
                      articoli={archivio.articoli}
                      cambia={(c) => setRiga(i, { codiceArticolo: c })}
                      scegli={(a) => setRiga(i, { ...rigaDaArticolo(a), quantita: r.quantita || '1' })}
                    />
                  </td>
                  <td className="descr"><textarea className="descrizione" rows={1} value={r.descrizione} placeholder="Descrizione" onChange={(e) => setRiga(i, { descrizione: e.target.value })} /></td>
                  <td className="stretto"><input value={r.quantita ?? ''} onChange={(e) => setRiga(i, { quantita: e.target.value })} /></td>
                  <td className="stretto"><input value={r.unitaMisura ?? ''} onChange={(e) => setRiga(i, { unitaMisura: e.target.value })} /></td>
                  <td className="medio"><input value={r.prezzoUnitario} placeholder="in fattura" onChange={(e) => setRiga(i, { prezzoUnitario: e.target.value })} /></td>
                  <td className="medio">
                    <select value={r.codiceIva} onChange={(e) => setRiga(i, { codiceIva: e.target.value })}>
                      {CODICI_IVA.map((c) => <option key={c.codice} value={c.codice}>{c.codice}</option>)}
                    </select>
                  </td>
                  <td><BottoneIcona pericolo icona="elimina" titolo="Togli la riga" onClick={() => set('righe')(d.righe.filter((_, j) => j !== i))} /></td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
        <p className="nota">Il prezzo serve per la fattura differita; sul DDT stampato compare solo se lo scegli in Impostazioni.</p>
      </section>

      <Riquadro titolo="Note">
        <Testo etichetta="Annotazioni" valore={d.note} cambia={(v) => set('note')(v || undefined)} largo />
      </Riquadro>

      {errore && <p className="messaggio errore">{errore}</p>}
      <div className="barra-azioni">
        <BottoneIcona primario icona="salva" titolo="Salva DDT" testo="Salva DDT" onClick={conferma} />
        <button onClick={p.annulla}>Annulla</button>
      </div>
    </div>
  )
}
