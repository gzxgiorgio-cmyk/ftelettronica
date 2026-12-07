import { useMemo, useState } from 'react'
import { FatturaArchiviata, numeroGiaUsato, nuovoId, prossimoNumero, prossimoProgressivo } from '../../../core/archivio'
import { Calcolo, calcolaFattura } from '../../../core/calcoli'
import { CODICI_IVA, riferimentoNormativo, trovaCodiceIva } from '../../../core/codiciIva'
import { Problema, controllaFattura } from '../../../core/controlli'
import { euro, formatta } from '../../../core/decimali'
import { CONDIZIONI_PAGAMENTO, MODALITA_PAGAMENTO, TIPI_CASSA, TIPI_DOCUMENTO } from '../../../core/elenchi'
import { generaFattura } from '../../../core/generaXml'
import { copiaCortesia } from '../../../core/copiaCortesia'
import { scadenzaIniziale } from '../../../core/scadenze'
import { DatiFattura, Fattura, Riga } from '../../../core/tipi'
import type { ErroreValidazione } from '../../../core/validazione'
import { aggiungiGiorni, dataIt, nomeCliente, oggi, useArchivio } from '../archivio'
import { Riquadro, Scelta, Spunta, Testo } from '../campi'

function fatturaVuota(numero: string): Fattura {
  const d = oggi()
  return {
    tipoDocumento: 'TD01',
    divisa: 'EUR',
    data: d,
    numero,
    righe: [],
    bollo: 'auto',
    pagamento: { condizioni: 'TP02', modalita: 'MP05', scadenza: aggiungiGiorni(d, 30) },
  }
}

type Esito =
  | { tipo: 'problemi'; problemi: Problema[] }
  | { tipo: 'schema'; errori: ErroreValidazione[] }
  | { tipo: 'ok'; nomeFile: string; percorso: string | null; dati: DatiFattura; calcolo: Calcolo }

export function PaginaNuovaFattura() {
  const { archivio, aggiorna, vai, bozza, apriBozza } = useArchivio()
  const [clienteId, setClienteId] = useState(bozza?.clienteId ?? '')
  const [f, setF] = useState<Fattura>(() => bozza?.fattura ?? fatturaVuota(prossimoNumero(archivio, oggi())))
  const [esito, setEsito] = useState<Esito | null>(null)
  const [lavoro, setLavoro] = useState(false)

  const cedente = archivio.cedente
  const cliente = archivio.clienti.find((c) => c.id === clienteId)
  const ritenutaPossibile = !!(cedente?.ritenuta && cliente?.sostitutoImposta)

  const calcolo: Calcolo | null = useMemo(() => {
    if (!cedente || !cliente) return null
    try {
      return calcolaFattura(cedente, cliente, f)
    } catch {
      return null
    }
  }, [cedente, cliente, f])

  if (!cedente)
    return (
      <div className="pagina">
        <h1>Nuova fattura</h1>
        <p className="vuoto">Prima inserisci i tuoi dati di fatturazione. <button onClick={() => vai('dati')}>Vai a “I miei dati”</button></p>
      </div>
    )

  const set = <K extends keyof Fattura>(k: K) => (v: Fattura[K]) => {
    setF({ ...f, [k]: v })
    setEsito(null)
  }
  const setPag = (k: keyof NonNullable<Fattura['pagamento']>) => (v: string) =>
    set('pagamento')({ condizioni: 'TP02', modalita: 'MP05', ...f.pagamento, [k]: v })
  const setRiga = (i: number, r: Partial<Riga>) => set('righe')(f.righe.map((x, j) => (j === i ? { ...x, ...r } : x)))

  const codiceDefault = () => cliente?.codiceIvaPredefinito || (cedente.regimeFiscale === 'RF19' ? '00-FORF' : '22-ORD')
  const aggiungiRiga = () => set('righe')([...f.righe, { descrizione: '', quantita: '1', prezzoUnitario: '', codiceIva: codiceDefault() }])
  const aggiungiArticolo = (id: string) => {
    const a = archivio.articoli.find((x) => x.id === id)
    if (!a) return
    set('righe')([
      ...f.righe,
      {
        descrizione: a.descrizione,
        quantita: '1',
        unitaMisura: a.unitaMisura,
        prezzoUnitario: a.prezzo,
        codiceIva: cliente?.codiceIvaPredefinito || a.codiceIva,
        ritenuta: a.soggettoRitenuta ?? true,
      },
    ])
  }

  const scegliCliente = (id: string) => {
    setClienteId(id)
    const c = archivio.clienti.find((x) => x.id === id)
    if (c)
      setF({
        ...f,
        pagamento: f.pagamento && {
          ...f.pagamento,
          modalita: c.modalitaPagamento || f.pagamento.modalita,
          scadenza: aggiungiGiorni(f.data, c.giorniPagamento ?? 30),
        },
        righe: c.codiceIvaPredefinito ? f.righe.map((r) => ({ ...r, codiceIva: c.codiceIvaPredefinito! })) : f.righe,
      })
    setEsito(null)
  }

  const crea = async () => {
    if (!cliente) return
    setLavoro(true)
    try {
      const progressivoInvio = prossimoProgressivo(archivio)
      const dati = { cedente, cliente, fattura: f, progressivoInvio }
      const problemi = controllaFattura(dati)
      if (numeroGiaUsato(archivio, f.numero, f.data, f.sezionale))
        problemi.push({ livello: 'errore', campo: 'fattura.numero', messaggio: `Il numero ${f.numero} è già stato usato nel ${f.data.slice(0, 4)} in questo registro.` })
      if (problemi.some((p) => p.livello === 'errore')) {
        setEsito({ tipo: 'problemi', problemi })
        return
      }
      const r = generaFattura(dati)
      const v = await window.api.validaXml(r.xml)
      if (!v.valida) {
        setEsito({ tipo: 'schema', errori: v.errori })
        return
      }
      const archiviata: FatturaArchiviata = {
        id: nuovoId(),
        dati,
        nomeFile: r.nomeFile,
        xml: r.xml,
        creataIl: new Date().toISOString(),
        totale: formatta(r.calcolo.totale),
        netto: formatta(r.calcolo.netto),
        scadenze: r.calcolo.netto > 0n && f.tipoDocumento !== 'TD04' ? [scadenzaIniziale(r.calcolo.netto, f.pagamento?.scadenza || f.data)] : [],
      }
      const nuovoArchivio = { ...archivio, fatture: [...archivio.fatture, archiviata], ultimoProgressivo: archivio.ultimoProgressivo + 1 }
      await aggiorna(nuovoArchivio)
      const percorso = await window.api.salvaXml(r.nomeFile, r.xml)
      setEsito({ tipo: 'ok', nomeFile: r.nomeFile, percorso, dati, calcolo: r.calcolo })
      setF(fatturaVuota(prossimoNumero(nuovoArchivio, oggi())))
      setClienteId('')
      apriBozza(null)
    } finally {
      setLavoro(false)
    }
  }

  const opzioniIva: [string, string][] = CODICI_IVA.map((c) => [c.codice, c.codice])
  const clienti = [...archivio.clienti].sort((a, b) => nomeCliente(a).localeCompare(nomeCliente(b)))

  return (
    <div className="pagina">
      <h1>Nuova fattura</h1>

      {esito?.tipo === 'ok' && (
        <div className="messaggio ok">
          Fattura creata e valida ✓ File <code>{esito.nomeFile}</code>
          {esito.percorso ? ` salvato in ${esito.percorso}.` : ' archiviata (salvataggio file annullato: puoi rifarlo da “Fatture emesse”).'}
          {' '}Ora puoi caricarla sul portale “Fatture e Corrispettivi” o inviarla con il tuo intermediario.
          <div className="barra-azioni">
            <button onClick={() => window.api.salvaPdf(copiaCortesia(esito.dati, esito.calcolo), esito.nomeFile.replace(/\.xml$/, '') + '.pdf')}>
              Salva copia di cortesia PDF
            </button>
          </div>
        </div>
      )}

      <Riquadro titolo="Documento">
        <Scelta etichetta="Cliente" valore={clienteId} cambia={scegliCliente} opzioni={clienti.map((c) => [c.id, nomeCliente(c)])} vuota="Scegli un cliente…" largo soloEtichetta />
        <Scelta etichetta="Tipo documento" valore={f.tipoDocumento} cambia={set('tipoDocumento')} opzioni={TIPI_DOCUMENTO} />
        {(archivio.sezionali?.length ?? 0) > 0 && (
          <Scelta
            etichetta="Registro"
            valore={f.sezionale ?? ''}
            cambia={(v) => {
              setF({ ...f, sezionale: v || undefined, numero: prossimoNumero(archivio, f.data, v) })
              setEsito(null)
            }}
            opzioni={[['', 'Principale'], ...archivio.sezionali!.map((x): [string, string] => [x.codice, `${x.codice} – ${x.descrizione}`])]}
            soloEtichetta
          />
        )}
        <Testo etichetta="Numero" valore={f.numero} cambia={set('numero')} max={20} />
        <Testo
          etichetta="Data"
          tipo="date"
          valore={f.data}
          cambia={(v) => {
            // Cambiando anno, il numero proposto riparte dalla numerazione di quell'anno.
            const numero = v.slice(0, 4) !== f.data.slice(0, 4) && f.numero === prossimoNumero(archivio, f.data, f.sezionale) ? prossimoNumero(archivio, v, f.sezionale) : f.numero
            setF({ ...f, data: v, numero })
            setEsito(null)
          }}
        />
        <Testo etichetta="Causale" valore={f.causale} cambia={set('causale')} largo segnaposto="Facoltativa" />
        {(f.tipoDocumento === 'TD04' || f.tipoDocumento === 'TD05') && (
          <>
            <Testo etichetta="Fattura di riferimento (numero)" valore={f.collegata?.numero} cambia={(v) => set('collegata')({ data: '', ...f.collegata, numero: v })} />
            <Testo etichetta="Data fattura di riferimento" tipo="date" valore={f.collegata?.data} cambia={(v) => set('collegata')({ numero: '', ...f.collegata, data: v })} />
          </>
        )}
        {archivio.clienti.length === 0 && (
          <p className="nota largo">Non hai ancora clienti. <button onClick={() => vai('clienti')}>Aggiungi un cliente</button></p>
        )}
      </Riquadro>

      <section className="riquadro">
        <header>
          <h2>Righe</h2>
          <div className="barra-azioni">
            {archivio.articoli.length > 0 && (
              <select value="" onChange={(e) => aggiungiArticolo(e.target.value)}>
                <option value="">+ Da articolo…</option>
                {archivio.articoli.map((a) => (
                  <option key={a.id} value={a.id}>{a.codice ? `${a.codice} – ` : ''}{a.descrizione}</option>
                ))}
              </select>
            )}
            <button onClick={aggiungiRiga}>+ Riga vuota</button>
          </div>
        </header>
        {f.righe.length === 0 ? (
          <p className="vuoto">Nessuna riga.</p>
        ) : (
          <table className="tabella righe">
            <thead>
              <tr>
                <th>Descrizione</th><th>Q.tà</th><th>U.M.</th><th>Prezzo €</th><th>Sconto %</th><th>Codice IVA</th>
                {ritenutaPossibile && <th title="Soggetta a ritenuta">Rit.</th>}
                <th className="num">Totale</th><th />
              </tr>
            </thead>
            <tbody>
              {f.righe.map((r, i) => (
                <tr key={i}>
                  <td><input value={r.descrizione} onChange={(e) => setRiga(i, { descrizione: e.target.value })} /></td>
                  <td className="stretto"><input value={r.quantita ?? ''} onChange={(e) => setRiga(i, { quantita: e.target.value })} /></td>
                  <td className="stretto"><input value={r.unitaMisura ?? ''} onChange={(e) => setRiga(i, { unitaMisura: e.target.value })} /></td>
                  <td className="medio"><input value={r.prezzoUnitario} onChange={(e) => setRiga(i, { prezzoUnitario: e.target.value })} /></td>
                  <td className="stretto"><input value={r.sconto ?? ''} onChange={(e) => setRiga(i, { sconto: e.target.value })} /></td>
                  <td className="medio">
                    <select value={r.codiceIva} onChange={(e) => setRiga(i, { codiceIva: e.target.value })} title={trovaCodiceIva(r.codiceIva).descrizione}>
                      {opzioniIva.map(([v]) => <option key={v} value={v}>{v}</option>)}
                    </select>
                  </td>
                  {ritenutaPossibile && (
                    <td><input type="checkbox" checked={r.ritenuta ?? r.codiceIva !== '00-ESCL'} onChange={(e) => setRiga(i, { ritenuta: e.target.checked })} /></td>
                  )}
                  <td className="num">{calcolo?.righe[i] ? euro(calcolo.righe[i].prezzoTotale) : '—'}</td>
                  <td><button className="pericolo" onClick={() => set('righe')(f.righe.filter((_, j) => j !== i))}>✕</button></td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </section>

      <Riquadro titolo="Pagamento e bollo">
        <Scelta etichetta="Condizioni" valore={f.pagamento?.condizioni} cambia={(v) => setPag('condizioni')(v)} opzioni={CONDIZIONI_PAGAMENTO} />
        <Scelta etichetta="Modalità" valore={f.pagamento?.modalita} cambia={setPag('modalita')} opzioni={MODALITA_PAGAMENTO} />
        <Testo etichetta="Scadenza" tipo="date" valore={f.pagamento?.scadenza} cambia={setPag('scadenza')} />
        {f.pagamento?.modalita === 'MP05' && (
          <Testo etichetta="IBAN" valore={f.pagamento?.iban ?? cedente.iban} cambia={setPag('iban')} maiuscolo largo />
        )}
        {cedente.cassa && (
          <Spunta
            etichetta={`Applica ${TIPI_CASSA.find(([k]) => k === cedente.cassa!.tipo)?.[1] ?? cedente.cassa.tipo} ${Number(cedente.cassa.aliquota)}%`}
            valore={f.cassa !== false}
            cambia={(v) => set('cassa')(v)}
          />
        )}
        {cedente.cassa && (
          <Spunta
            etichetta={`Applica ${TIPI_CASSA.find(([k]) => k === cedente.cassa!.tipo)?.[1] ?? cedente.cassa.tipo} ${Number(cedente.cassa.aliquota)}%`}
            valore={f.cassa !== false}
            cambia={(v) => set('cassa')(v)}
          />
        )}
        <Scelta
          etichetta="Bollo da 2 €"
          valore={f.bollo ?? 'auto'}
          cambia={(v) => set('bollo')(v as Fattura['bollo'])}
          opzioni={[['auto', 'Automatico'], ['si', 'Sempre'], ['no', 'Mai']]}
          soloEtichetta
          aiuto={calcolo?.motivoBollo}
          largo
        />
      </Riquadro>

      {calcolo && calcolo.riepiloghi.some((g) => g.natura) && (
        <Riquadro titolo="Riferimenti normativi">
          <p className="nota largo">
            Proposti dalla tabella codici IVA in base alla data ({f.data >= '2027-01-01' ? 'Testo unico IVA, dal 2027' : 'DPR 633/72, fino al 2026'}). Puoi correggerli.
          </p>
          {[...new Set(calcolo.righe.filter((r) => r.codice.natura).map((r) => r.codice.codice))].map((cod) => {
            const c = trovaCodiceIva(cod)
            return (
              <Testo
                key={cod}
                etichetta={`${cod} (${c.natura})${c.daVerificare && f.data >= '2027-01-01' ? ' ⚠ da verificare' : ''}`}
                valore={f.riferimentiNormativi?.[cod] ?? riferimentoNormativo(c, f.data)}
                cambia={(v) => set('riferimentiNormativi')({ ...f.riferimentiNormativi, [cod]: v })}
                max={100}
                largo
              />
            )
          })}
        </Riquadro>
      )}

      {calcolo && (
        <section className="riquadro totali">
          <table>
            <tbody>
              {calcolo.riepiloghi.map((g, i) => (
                <tr key={i} className="tenue">
                  <td>{g.natura ? `Natura ${g.natura}` : `IVA ${Number(g.aliquota)}%`} su {euro(g.imponibile)}</td>
                  <td className="num">{euro(g.imposta)}</td>
                </tr>
              ))}
              {calcolo.cassa && (
                <tr><td>Contributo {calcolo.cassa.tipo} {Number(formatta(calcolo.cassa.aliquota))}% su {euro(calcolo.cassa.imponibile)}</td><td className="num">{euro(calcolo.cassa.importo)}</td></tr>
              )}
              <tr><td>Imponibile</td><td className="num">{euro(calcolo.imponibile)}</td></tr>
              <tr><td>IVA</td><td className="num">{euro(calcolo.imposta)}</td></tr>
              <tr className="forte"><td>Totale documento</td><td className="num">€ {euro(calcolo.totale)}</td></tr>
              {calcolo.ritenuta && (
                <tr><td>Ritenuta d'acconto {Number(formatta(calcolo.ritenuta.aliquota))}% su {euro(calcolo.ritenuta.imponibile)}</td><td className="num">− {euro(calcolo.ritenuta.importo)}</td></tr>
              )}
              {calcolo.bollo && <tr className="tenue"><td>Bollo virtuale (assolto da te)</td><td className="num">2,00</td></tr>}
              <tr className="forte"><td>Netto a pagare{f.pagamento?.scadenza ? ` entro il ${dataIt(f.pagamento.scadenza)}` : ''}</td><td className="num">€ {euro(calcolo.netto)}</td></tr>
            </tbody>
          </table>
        </section>
      )}

      {esito?.tipo === 'problemi' && (
        <div className="messaggio errore">
          <strong>Da correggere prima di creare la fattura:</strong>
          <ul>{esito.problemi.map((p, i) => <li key={i} className={p.livello}>{p.messaggio}</li>)}</ul>
        </div>
      )}
      {esito?.tipo === 'schema' && (
        <div className="messaggio errore">
          <strong>L'XML non supera la validazione dello schema ufficiale:</strong>
          <ul>{esito.errori.map((e, i) => <li key={i}>{e.riga ? `Riga ${e.riga}: ` : ''}{e.messaggio}</li>)}</ul>
        </div>
      )}
      {cliente && calcolo && (
        <AvvisiNonBloccanti problemi={controllaFattura({ cedente, cliente, fattura: f, progressivoInvio: prossimoProgressivo(archivio) })} />
      )}

      <div className="barra-azioni">
        <button className="primario" disabled={!cliente || f.righe.length === 0 || lavoro} onClick={crea}>
          {lavoro ? 'Creo…' : 'Crea fattura XML'}
        </button>
        <span className="nota">Progressivo invio: {prossimoProgressivo(archivio)}</span>
      </div>
    </div>
  )
}

function AvvisiNonBloccanti({ problemi }: { problemi: Problema[] }) {
  const avvisi = problemi.filter((p) => p.livello === 'avviso')
  if (!avvisi.length) return null
  return (
    <div className="messaggio avviso">
      <ul>{avvisi.map((p, i) => <li key={i}>{p.messaggio}</li>)}</ul>
    </div>
  )
}
