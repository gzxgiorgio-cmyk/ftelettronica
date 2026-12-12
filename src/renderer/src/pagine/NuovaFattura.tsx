import { Fragment, useMemo, useState } from 'react'
import { Archivio, FatturaArchiviata, numeroGiaUsato, nuovoId, prossimoNumero, prossimoProgressivo, riportaIncassi, sostituisciFattura } from '../../../core/archivio'
import { Calcolo, calcolaFattura } from '../../../core/calcoli'
import { CODICI_IVA, riferimentoNormativo, trovaCodiceIva } from '../../../core/codiciIva'
import { Problema, controllaFattura } from '../../../core/controlli'
import { euro, formatta } from '../../../core/decimali'
import { CONDIZIONI_PAGAMENTO, TIPI_CASSA } from '../../../core/elenchi'
import { Impostazioni, TipoDocumentoDitta, dateScadenza } from '../../../core/impostazioni'
import { generaFattura } from '../../../core/generaXml'
import { copiaCortesia } from '../../../core/copiaCortesia'
import { scadenzaIniziale } from '../../../core/scadenze'
import { Articolo, Cliente, DatiFattura, Fattura, Pagamento, Riga } from '../../../core/tipi'
import type { ErroreValidazione } from '../../../core/validazione'
import { aggiungiGiorni, dataIt, impostazioniDi, nomeCliente, oggi, opzioniCortesia, useArchivio } from '../archivio'
import { Riquadro, Scelta, Spunta, Testo } from '../campi'
import { BottoneIcona } from '../icone'
import { CampoCodiceArticolo } from '../codiceArticolo'
import { EditorCampiAvanzati, useSchema } from '../campiAvanzati'
import { unisciCampi } from '../../../core/campiAvanzati'

/** Registro delle prefatture: numerazione propria, non fiscale. */
const REGISTRO_PREFATTURE = 'PF'

const tipiAttivi = (imp: Impostazioni) => imp.tipiDocumento.filter((t) => t.attivo)
const tipoPredefinito = (imp: Impostazioni) => tipiAttivi(imp).find((t) => t.prioritario) ?? tipiAttivi(imp)[0] ?? imp.tipiDocumento[0]
const registroDi = (t: TipoDocumentoDitta) => (t.prefattura ? REGISTRO_PREFATTURE : t.sezionale || undefined)

/** Data proposta: oggi, oppure la data dell'ultima fattura emessa se successiva. */
function dataProposta(a: Archivio, imp: Impostazioni): string {
  const d = oggi()
  if (imp.parametri.dataProposta !== 'ultima') return d
  const ultima = a.fatture.filter((f) => !f.dati.fattura.prefattura).map((f) => f.dati.fattura.data).sort().pop()
  return ultima && ultima.slice(0, 4) === d.slice(0, 4) ? ultima : d
}

/** Applica il tipo documento della ditta: codice TD, registro e numero. */
function conTipo(a: Archivio, f: Fattura, t: TipoDocumentoDitta): Fattura {
  const registro = registroDi(t)
  return {
    ...f,
    tipoDitta: t.id,
    tipoDocumento: t.td,
    prefattura: t.prefattura || undefined,
    sezionale: registro,
    numero: prossimoNumero(a, f.data, registro),
    // I campi avanzati predefiniti del tipo documento si aggiungono a quelli già inseriti.
    campiAggiuntivi: t.campiAggiuntivi?.length ? unisciCampi(t.campiAggiuntivi, f.campiAggiuntivi) : f.campiAggiuntivi,
    righe: t.particolare === 'margine' ? f.righe.map((r) => ({ ...r, codiceIva: '00-MARG' })) : f.righe,
  }
}

function fatturaVuota(a: Archivio): Fattura {
  const imp = impostazioniDi(a)
  const p = imp.parametri
  const d = dataProposta(a, imp)
  const f: Fattura = {
    tipoDocumento: 'TD01',
    divisa: 'EUR',
    data: d,
    numero: '',
    causale: p.causalePredefinita || undefined,
    righe: [],
    bollo: 'auto',
    esigibilitaIva: p.ivaPerCassa ? 'D' : undefined,
    pagamento: { condizioni: 'TP02', modalita: 'MP05', scadenza: aggiungiGiorni(d, 30) },
  }
  return conTipo(a, f, tipoPredefinito(imp))
}

/** Pagamento secondo una condizione: rate e scadenze calcolate dalla data documento. */
function pagamentoDa(imp: Impostazioni, pag: Fattura['pagamento'], condizioneId: string | undefined, data: string): Fattura['pagamento'] {
  const base: Pagamento = { condizioni: 'TP02', modalita: 'MP05', ...pag }
  const cond = imp.condizioni.find((c) => c.id === condizioneId)
  if (!cond) return { ...base, condizione: undefined, rate: undefined }
  const rate = dateScadenza(cond, data)
  return {
    ...base,
    condizione: cond.id,
    modalita: cond.modalita || base.modalita,
    condizioni: rate.length > 1 ? 'TP01' : 'TP02',
    scadenza: rate[rate.length - 1],
    rate: rate.length > 1 ? rate : undefined,
  }
}

type Esito =
  | { tipo: 'problemi'; problemi: Problema[] }
  | { tipo: 'schema'; errori: ErroreValidazione[] }
  | { tipo: 'ok'; nomeFile: string; percorso: string | null; dati: DatiFattura; calcolo: Calcolo; modificata?: boolean }

export function PaginaNuovaFattura() {
  const { archivio, aggiorna, vai, bozza, apriBozza } = useArchivio()
  const [clienteId, setClienteId] = useState(bozza?.clienteId ?? '')
  const imp = impostazioniDi(archivio)
  const p = imp.parametri
  const [f, setF] = useState<Fattura>(() => {
    if (!bozza) return fatturaVuota(archivio)
    const b = bozza.fattura
    // Bozze da documenti senza tipo della ditta (importati o vecchi): prendi il primo tipo con lo stesso TD.
    if (b.tipoDitta) return b
    const t = tipiAttivi(imp).find((x) => x.td === b.tipoDocumento && !x.prefattura)
    return t ? { ...b, tipoDitta: t.id } : b
  })
  const [esito, setEsito] = useState<Esito | null>(null)
  const schema = useSchema()
  const [rigaAvanzata, setRigaAvanzata] = useState<number | null>(null)
  const [lavoro, setLavoro] = useState(false)
  /** Fattura archiviata che si sta modificando (tasto "Modifica" in Fatture emesse). */
  const [inModifica, setInModifica] = useState<FatturaArchiviata | undefined>(() => (bozza?.modifica ? archivio.fatture.find((x) => x.id === bozza.modifica) : undefined))
  /** Cliente della fattura in modifica che non è (più) in rubrica: resta scelto com'era. */
  const clienteFuoriRubrica: Cliente | undefined = inModifica && bozza?.cliente && !archivio.clienti.some((c) => c.id === bozza.cliente!.id) ? bozza.cliente : undefined

  const cedente = archivio.cedente
  const cliente = archivio.clienti.find((c) => c.id === clienteId) ?? (clienteFuoriRubrica && clienteId === clienteFuoriRubrica.id ? clienteFuoriRubrica : undefined)
  const ritenutaPossibile = !!(cedente?.ritenuta && cliente?.sostitutoImposta)

  const calcolo: Calcolo | null = useMemo(() => {
    if (!cedente || !cliente) return null
    try {
      return calcolaFattura(cedente, cliente, f, { esenteBollo: p.esenteBollo })
    } catch {
      return null
    }
  }, [cedente, cliente, f, p.esenteBollo])
  const tipo = imp.tipiDocumento.find((t) => t.id === f.tipoDitta)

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
    set('pagamento')({ condizioni: 'TP02', modalita: 'MP05', ...f.pagamento, [k]: v, ...(k === 'scadenza' ? { rate: undefined, condizione: undefined } : {}) })
  const setRiga = (i: number, r: Partial<Riga>) => set('righe')(f.righe.map((x, j) => (j === i ? { ...x, ...r } : x)))

  const margine = tipo?.particolare === 'margine'
  const codiceDefault = () => (margine ? '00-MARG' : cliente?.codiceIvaPredefinito || (cedente.regimeFiscale === 'RF19' ? '00-FORF' : '22-ORD'))
  const aggiungiRiga = () =>
    set('righe')([...f.righe, { descrizione: '', quantita: '1', prezzoUnitario: '', codiceIva: codiceDefault(), ivaInclusa: p.prezziIvaInclusa || undefined }])
  const aggiungiCommento = () => set('righe')([...f.righe, { descrizione: '', prezzoUnitario: '0', codiceIva: f.righe[0]?.codiceIva ?? codiceDefault(), commento: true }])
  const rigaDaArticolo = (a: Articolo): Riga => {
    const dalCliente = cliente?.codiceIvaPredefinito
    const codiceIva = margine ? '00-MARG' : p.prioritaCodiceIva === 'articolo' ? a.codiceIva || dalCliente! : dalCliente || a.codiceIva
    return {
        codiceArticolo: a.codice,
        descrizione: a.descrizione,
        quantita: '1',
        unitaMisura: a.unitaMisura,
        prezzoUnitario: a.prezzo,
        codiceIva,
        ritenuta: a.soggettoRitenuta ?? true,
        contoRicavo: a.contoRicavo,
        ivaInclusa: p.prezziIvaInclusa || undefined,
    }
  }
  const aggiungiArticolo = (id: string) => {
    const a = archivio.articoli.find((x) => x.id === id)
    if (a) set('righe')([...f.righe, rigaDaArticolo(a)])
  }
  const scegliTipo = (id: string) => {
    const t = imp.tipiDocumento.find((x) => x.id === id)
    if (!t) return
    setF(conTipo(archivio, f, t))
    setEsito(null)
  }

  const scegliCliente = (id: string) => {
    setClienteId(id)
    const c = archivio.clienti.find((x) => x.id === id)
    if (c) {
      const pag: Pagamento = { condizioni: 'TP02', modalita: 'MP05', ...f.pagamento }
      const pagamento: Pagamento | undefined = c.condizionePagamento
        ? pagamentoDa(imp, { ...pag, modalita: c.modalitaPagamento || pag.modalita }, c.condizionePagamento, f.data)
        : { ...pag, condizione: undefined, rate: undefined, modalita: c.modalitaPagamento || pag.modalita, scadenza: aggiungiGiorni(f.data, c.giorniPagamento ?? 30) }
      setF({
        ...f,
        pagamento: f.pagamento || f.tipoDocumento !== 'TD04' ? pagamento : undefined,
        campiAggiuntivi: c.campiAggiuntivi?.length ? unisciCampi(c.campiAggiuntivi, f.campiAggiuntivi) : f.campiAggiuntivi,
        righe: c.codiceIvaPredefinito && !margine ? f.righe.map((r) => ({ ...r, codiceIva: c.codiceIvaPredefinito! })) : f.righe,
      })
    }
    setEsito(null)
  }

  const crea = async () => {
    if (!cliente) return
    setLavoro(true)
    try {
      const fattura: Fattura = {
        ...f,
        bollo: p.esenteBollo ? 'no' : f.bollo,
        senzaDatiPagamento: !p.datiPagamentoXml || undefined,
        inversioneInAltriDati: p.inversioneContabile === 'altriDatiGestionali' || undefined,
      }
      // Anche in modifica si usa un nuovo progressivo: il nome file cambia, così una fattura scartata
      // dallo SdI si può reinviare (lo SdI rifiuta un nome file già ricevuto).
      const progressivoInvio = fattura.prefattura ? '' : prossimoProgressivo(archivio)
      const dati: DatiFattura = { cedente, cliente, fattura, progressivoInvio }
      const problemi = controllaFattura({ ...dati, progressivoInvio: progressivoInvio || '00001' })
      if (numeroGiaUsato(archivio, f.numero, f.data, f.sezionale, inModifica?.id))
        problemi.push({ livello: 'errore', campo: 'fattura.numero', messaggio: `Il numero ${f.numero} è già stato usato nel ${f.data.slice(0, 4)} in questo registro.` })
      if (problemi.some((x) => x.livello === 'errore')) {
        setEsito({ tipo: 'problemi', problemi })
        return
      }
      const usaCampi = !!f.campiAggiuntivi?.length || f.righe.some((x) => x.campiAggiuntivi?.length)
      if (usaCampi && !schema) {
        setEsito({ tipo: 'problemi', problemi: [{ livello: 'errore', campo: 'campi', messaggio: 'Schema dei campi avanzati non ancora caricato: riprova tra un attimo.' }] })
        return
      }
      const opzioni = { esenteBollo: p.esenteBollo, schema: schema ?? undefined }
      let r: ReturnType<typeof generaFattura>
      try {
        r = generaFattura(dati, opzioni)
      } catch (e) {
        setEsito({ tipo: 'problemi', problemi: [{ livello: 'errore', campo: 'campi', messaggio: 'Campi avanzati: ' + (e as Error).message }] })
        return
      }
      const pdfHtml = () => copiaCortesia(dati, r.calcolo, opzioniCortesia(archivio, dati))
      if (!fattura.prefattura) {
        if (p.allegaPdf) {
          const base64 = await window.api.pdfBase64(pdfHtml())
          r = generaFattura(dati, { ...opzioni, allegatoPdf: { nome: r.nomeFile.replace(/\.xml$/, '.pdf'), base64 } })
        }
        const v = await window.api.validaXml(r.xml)
        if (!v.valida) {
          setEsito({ tipo: 'schema', errori: v.errori })
          return
        }
      }
      const id = inModifica?.id ?? nuovoId()
      const nomeFile = fattura.prefattura ? `Prefattura_${f.numero.replace(/[^A-Za-z0-9]+/g, '-')}.pdf` : r.nomeFile
      const scadenze =
        r.calcolo.netto > 0n && f.tipoDocumento !== 'TD04' && !fattura.prefattura
          ? r.calcolo.rate.filter((x) => x.importo > 0n).map((x) => scadenzaIniziale(x.importo, x.scadenza))
          : []
      const archiviata: FatturaArchiviata = {
        id,
        dati,
        nomeFile,
        xml: fattura.prefattura ? '' : r.xml,
        creataIl: inModifica?.creataIl ?? new Date().toISOString(),
        modificataIl: inModifica ? new Date().toISOString() : undefined,
        totale: formatta(r.calcolo.totale),
        netto: formatta(r.calcolo.netto),
        // In modifica gli incassi già registrati restano.
        scadenze: inModifica ? riportaIncassi(inModifica.scadenze, scadenze) : scadenze,
      }
      const ddt = (archivio.ddt ?? []).map((d) => (f.ddtIds?.includes(d.id) ? { ...d, fatturaId: id, fatturaNumero: f.numero } : d))
      const nuovoArchivio: Archivio = {
        ...(inModifica ? sostituisciFattura(archivio, archiviata) : { ...archivio, fatture: [...archivio.fatture, archiviata] }),
        ddt,
        ultimoProgressivo: archivio.ultimoProgressivo + (fattura.prefattura ? 0 : 1),
      }
      await aggiorna(nuovoArchivio)
      const percorso = fattura.prefattura ? await window.api.salvaPdf(pdfHtml(), nomeFile) : await window.api.salvaXml(r.nomeFile, r.xml)
      setEsito({ tipo: 'ok', nomeFile, percorso, dati, calcolo: r.calcolo, modificata: !!inModifica })
      setF(fatturaVuota(nuovoArchivio))
      setClienteId('')
      setInModifica(undefined)
      apriBozza(null)
    } finally {
      setLavoro(false)
    }
  }

  const opzioniIva: [string, string][] = CODICI_IVA.map((c) => [c.codice, c.codice])
  const conIvaInclusa = !!p.prezziIvaInclusa || f.righe.some((r) => r.ivaInclusa)
  const modalita: [string, string][] = imp.modalita
    .filter((m) => m.attiva || m.codice === f.pagamento?.modalita)
    .map((m) => [m.codice, m.descrizione])
  const clienti = [...archivio.clienti, ...(clienteFuoriRubrica ? [clienteFuoriRubrica] : [])].sort((a, b) => nomeCliente(a).localeCompare(nomeCliente(b)))
  const annullaModifica = () => {
    setInModifica(undefined)
    apriBozza(null)
    vai('fatture')
  }
  const etichettaCrea = inModifica
    ? f.prefattura ? 'Salva modifiche (PDF)' : 'Salva modifiche e rigenera XML'
    : f.prefattura ? 'Crea prefattura PDF' : 'Crea fattura XML'

  return (
    <div className="pagina">
      <h1>{inModifica ? `Modifica ${inModifica.dati.fattura.prefattura ? 'prefattura' : 'fattura'} n. ${inModifica.dati.fattura.numero} del ${dataIt(inModifica.dati.fattura.data)}` : 'Nuova fattura'}</h1>

      {inModifica && (
        <div className="messaggio avviso">
          {inModifica.dati.fattura.prefattura ? (
            <>Stai modificando una prefattura già archiviata: salvando la sostituisci e ne crei di nuovo il PDF.</>
          ) : (
            <>
              <strong>Stai modificando un documento già emesso.</strong> Salvando sostituisci quello in archivio e crei un nuovo file XML (con un nuovo progressivo invio, quindi un nuovo nome file).
              Va bene se la fattura <strong>non è ancora stata inviata</strong> allo SdI, oppure se è stata <strong>scartata</strong>: in quel caso reinviala entro 5 giorni lavorativi con lo stesso numero e la stessa data.
              Se invece lo SdI l'ha già consegnata o messa a disposizione del cliente, non va modificata: annulla e usa “Nota di credito” da Fatture emesse.
              {inModifica.scadenze.some((s) => s.incassi.length) && <> Gli incassi già registrati restano sulle scadenze.</>}
            </>
          )}
          <div className="barra-azioni">
            <BottoneIcona icona="chiudi" titolo="Annulla la modifica e torna a Fatture emesse" testo="Annulla modifica" onClick={annullaModifica} />
          </div>
        </div>
      )}

      {esito?.tipo === 'ok' && esito.dati.fattura.prefattura && (
        <div className="messaggio ok">
          Prefattura n. {esito.dati.fattura.numero} {esito.modificata ? 'modificata' : 'archiviata'} ✓ {esito.percorso ? `PDF salvato in ${esito.percorso}.` : ''} Quando il cliente paga, da “Fatture emesse” usa “Trasforma in fattura”.
        </div>
      )}
      {esito?.tipo === 'ok' && !esito.dati.fattura.prefattura && (
        <div className="messaggio ok">
          {esito.modificata ? 'Fattura modificata e valida ✓' : 'Fattura creata e valida ✓'} File <code>{esito.nomeFile}</code>
          {esito.percorso ? ` salvato in ${esito.percorso}.` : ' archiviata (salvataggio file annullato: puoi rifarlo da “Fatture emesse”).'}
          {' '}Ora puoi caricarla sul portale “Fatture e Corrispettivi” o inviarla con il tuo intermediario.
          <div className="barra-azioni">
            <BottoneIcona icona="pdf" titolo="Salva copia di cortesia PDF" testo="Copia di cortesia PDF" onClick={() => window.api.salvaPdf(copiaCortesia(esito.dati, esito.calcolo, opzioniCortesia(archivio, esito.dati)), esito.nomeFile.replace(/\.xml$/, '') + '.pdf')} />
          </div>
        </div>
      )}

      <Riquadro titolo="Documento">
        <Scelta etichetta="Cliente" valore={clienteId} cambia={scegliCliente} opzioni={clienti.map((c) => [c.id, nomeCliente(c)])} vuota="Scegli un cliente…" largo soloEtichetta />
        <Scelta
          etichetta="Tipo documento"
          valore={f.tipoDitta}
          cambia={scegliTipo}
          opzioni={tipiAttivi(imp).map((t): [string, string] => [t.id, `${t.descrizione} (${t.td})`])}
          vuota={f.tipoDitta ? undefined : `${f.tipoDocumento} – scegli…`}
          soloEtichetta
          aiuto={tipo?.prefattura ? 'Documento non fiscale: niente XML, numerazione propria (PF).' : undefined}
        />
        {!f.prefattura && (archivio.sezionali?.length ?? 0) > 0 && (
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
            const pagamento = f.pagamento?.condizione ? pagamentoDa(imp, f.pagamento, f.pagamento.condizione, v) : f.pagamento
            setF({ ...f, data: v, numero, pagamento })
            setEsito(null)
          }}
        />
        <Testo etichetta="Causale" valore={f.causale} cambia={set('causale')} largo segnaposto="Facoltativa" />
        {f.ddtIds?.length ? <p className="nota largo">Fattura differita: {f.ddtIds.length} DDT verranno segnati come fatturati.</p> : null}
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
            <BottoneIcona icona="aggiungi" titolo="Riga vuota" testo="Riga" onClick={aggiungiRiga} />
            <BottoneIcona icona="commento" titolo="Riga di commento" testo="Commento" onClick={aggiungiCommento} />
          </div>
        </header>
        {f.righe.length === 0 ? (
          <p className="vuoto">Nessuna riga.</p>
        ) : (
          <table className="tabella righe righe-editabili">
            <thead>
              <tr>
                <th className="cod">Codice</th><th className="descr">Descrizione</th><th className="q">Q.tà</th><th className="um">U.M.</th><th className="prezzo">Prezzo €</th>{conIvaInclusa && <th className="inc" title="Prezzo IVA inclusa: l'IVA viene scorporata">IVA incl.</th>}<th className="sc" title="Sconto %">Sc. %</th><th className="iva">Codice IVA</th>
                {ritenutaPossibile && <th className="rit" title="Soggetta a ritenuta">Rit.</th>}
                <th className="num tot">Totale</th><th className="az" />
              </tr>
            </thead>
            <tbody>
              {f.righe.map((r, i) => r.commento ? (
                <tr key={i} className="commento">
                  <td colSpan={7 + (conIvaInclusa ? 1 : 0) + (ritenutaPossibile ? 1 : 0)}>
                    <input value={r.descrizione} placeholder="Testo del commento (es. estremi DDT)" onChange={(e) => setRiga(i, { descrizione: e.target.value })} />
                  </td>
                  <td className="tenue">commento</td>
                  <td className="azioni"><BottoneIcona pericolo icona="elimina" titolo="Togli la riga" onClick={() => set('righe')(f.righe.filter((_, j) => j !== i))} /></td>
                </tr>
              ) : (
                <Fragment key={i}>
                <tr>
                  <td className="medio">
                    <CampoCodiceArticolo
                      id={`f${i}`}
                      valore={r.codiceArticolo}
                      articoli={archivio.articoli}
                      cambia={(c) => setRiga(i, { codiceArticolo: c })}
                      scegli={(a) => setRiga(i, { ...rigaDaArticolo(a), quantita: r.quantita || '1', sconto: r.sconto })}
                    />
                  </td>
                  <td className="descr"><textarea className="descrizione" rows={1} value={r.descrizione} placeholder="Descrizione" onChange={(e) => setRiga(i, { descrizione: e.target.value })} /></td>
                  <td className="stretto"><input value={r.quantita ?? ''} onChange={(e) => setRiga(i, { quantita: e.target.value })} /></td>
                  <td className="stretto"><input value={r.unitaMisura ?? ''} onChange={(e) => setRiga(i, { unitaMisura: e.target.value })} /></td>
                  <td className="medio"><input value={r.prezzoUnitario} onChange={(e) => setRiga(i, { prezzoUnitario: e.target.value })} /></td>
                  {conIvaInclusa && <td><input type="checkbox" checked={!!r.ivaInclusa} onChange={(e) => setRiga(i, { ivaInclusa: e.target.checked || undefined })} /></td>}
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
                  <td className="azioni">
                    <BottoneIcona
                      icona="campi"
                      titolo="Campi avanzati della riga (2.2.1.x: periodo, codice articolo, altri dati gestionali…)"
                      attivo={!!r.campiAggiuntivi?.length || rigaAvanzata === i}
                      testo={r.campiAggiuntivi?.length ? String(r.campiAggiuntivi.length) : undefined}
                      onClick={() => setRigaAvanzata(rigaAvanzata === i ? null : i)}
                    />
                    <BottoneIcona pericolo icona="elimina" titolo="Togli la riga" onClick={() => { setRigaAvanzata(null); set('righe')(f.righe.filter((_, j) => j !== i)) }} />
                  </td>
                </tr>
                {rigaAvanzata === i && (
                  <tr className="dettaglio">
                    <td colSpan={9 + (conIvaInclusa ? 1 : 0) + (ritenutaPossibile ? 1 : 0)}>
                      <strong>Campi avanzati della riga {i + 1}</strong>
                      <EditorCampiAvanzati ambito="riga" schema={schema} campi={r.campiAggiuntivi} cambia={(c) => setRiga(i, { campiAggiuntivi: c })} />
                    </td>
                  </tr>
                )}
                </Fragment>
              ))}
            </tbody>
          </table>
        )}
      </section>

      <Riquadro titolo="Pagamento e bollo">
        <Scelta
          etichetta="Condizione di pagamento"
          valore={f.pagamento?.condizione}
          cambia={(v) => set('pagamento')(pagamentoDa(imp, f.pagamento, v || undefined, f.data))}
          opzioni={imp.condizioni.map((c): [string, string] => [c.id, c.descrizione])}
          vuota="Scadenza manuale"
          soloEtichetta
        />
        <Scelta etichetta="Modalità" valore={f.pagamento?.modalita} cambia={setPag('modalita')} opzioni={modalita} />
        {f.pagamento?.rate ? (
          <div className="campo"><span>Rate</span><div>{f.pagamento.rate.map((d) => dataIt(d)).join(' · ')}</div></div>
        ) : (
          <Testo etichetta="Scadenza" tipo="date" valore={f.pagamento?.scadenza} cambia={setPag('scadenza')} />
        )}
        <Scelta etichetta="Condizioni (XML)" valore={f.pagamento?.condizioni} cambia={(v) => setPag('condizioni')(v)} opzioni={CONDIZIONI_PAGAMENTO} />
        {f.pagamento?.modalita === 'MP05' && (
          <Testo etichetta="IBAN" valore={f.pagamento?.iban ?? cedente.iban} cambia={setPag('iban')} maiuscolo largo />
        )}
        <Scelta
          etichetta="Esigibilità IVA"
          valore={f.esigibilitaIva ?? 'I'}
          cambia={(v) => set('esigibilitaIva')(v === 'I' ? undefined : (v as 'D' | 'S'))}
          opzioni={[['I', 'Immediata'], ['D', 'Differita (IVA per cassa)'], ['S', 'Scissione dei pagamenti (split payment)']]}
          soloEtichetta
          aiuto={f.esigibilitaIva === 'D' && !p.ivaPerCassa ? "Usala solo se hai scelto l'IVA per cassa (art. 32-bis D.L. 83/2012)." : undefined}
        />
        {cedente.cassa && (
          <Spunta
            etichetta={`Applica ${TIPI_CASSA.find(([k]) => k === cedente.cassa!.tipo)?.[1] ?? cedente.cassa.tipo} ${Number(cedente.cassa.aliquota)}%`}
            valore={f.cassa !== false}
            cambia={(v) => set('cassa')(v)}
          />
        )}
        {p.esenteBollo ? (
          <p className="nota largo">Bollo non applicato: la ditta è impostata come esente (Impostazioni).</p>
        ) : <Scelta
          etichetta="Bollo da 2 €"
          valore={f.bollo ?? 'auto'}
          cambia={(v) => set('bollo')(v as Fattura['bollo'])}
          opzioni={[['auto', 'Automatico'], ['si', 'Sempre'], ['no', 'Mai']]}
          soloEtichetta
          aiuto={calcolo?.motivoBollo}
          largo
        />}
      </Riquadro>

      <details className="riquadro" open={!!f.campiAggiuntivi?.length}>
        <summary>
          <strong>Campi avanzati del documento</strong>
          {f.campiAggiuntivi?.length ? ` (${f.campiAggiuntivi.length})` : ''} <span className="tenue">– dati contratto, ordine d'acquisto, CIG/CUP, trasporto… con la numerazione delle specifiche (es. 2.1.3.2)</span>
        </summary>
        <p className="nota">
          Per i campi che l'app non compila da sola. Ogni valore è controllato con lo schema ufficiale e finisce nel punto giusto dell'XML. Nei blocchi ripetibili (es. 2.1.3 DatiContratto)
          i campi con lo stesso <em>gruppo</em> formano un blocco. Un campo singolo già scritto dall'app viene sostituito.
        </p>
        <EditorCampiAvanzati ambito="documento" schema={schema} campi={f.campiAggiuntivi} cambia={set('campiAggiuntivi')} />
      </details>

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
              <tr className="forte"><td>Netto a pagare{calcolo.rate.length === 1 && f.pagamento?.scadenza ? ` entro il ${dataIt(f.pagamento.scadenza)}` : ''}</td><td className="num">€ {euro(calcolo.netto)}</td></tr>
              {calcolo.rate.length > 1 && calcolo.rate.map((x, i) => (
                <tr key={'r' + i} className="tenue"><td>Rata {i + 1} al {dataIt(x.scadenza)}</td><td className="num">{euro(x.importo)}</td></tr>
              ))}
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
        <BottoneIcona primario icona={f.prefattura ? 'pdf' : 'xml'} titolo={etichettaCrea} testo={lavoro ? 'Salvo…' : etichettaCrea} disabled={!cliente || f.righe.length === 0 || lavoro} onClick={crea} />
        {inModifica && <button onClick={annullaModifica}>Annulla</button>}
        {!f.prefattura && <span className="nota">Progressivo invio: {prossimoProgressivo(archivio)}{p.allegaPdf ? ' · PDF allegato nell’XML' : ''}</span>}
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
