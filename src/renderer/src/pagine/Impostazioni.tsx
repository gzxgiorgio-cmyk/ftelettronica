import { ReactNode, useState } from 'react'
import { TIPI_DOCUMENTO } from '../../../core/elenchi'
import {
  CondizionePagamento,
  Conto,
  DocumentoParticolare,
  Impostazioni,
  NOTA_BOLLO_PREDEFINITA,
  NOTE_PDF_PREDEFINITE,
  Parametri,
  TIPI_DOCUMENTO_PREDEFINITI,
  TipoConto,
  TipoDocumentoDitta,
  dateScadenza,
} from '../../../core/impostazioni'
import { nuovoId } from '../../../core/archivio'
import { dataIt, impostazioniDi, oggi, useArchivio } from '../archivio'
import { Riquadro, Scelta, Spunta, Testo } from '../campi'
import { BottoneIcona } from '../icone'
import { EditorCampiAvanzati, useSchema } from '../campiAvanzati'

const SCHEDE = {
  parametri: 'Parametri documenti',
  elettronica: 'Fattura elettronica e PDF',
  tipi: 'Tipi documento',
  pagamenti: 'Pagamenti',
  conti: 'Piano dei conti',
} as const
type Scheda = keyof typeof SCHEDE

const PARTICOLARI: [DocumentoParticolare, string][] = [
  ['', 'Nessuno'],
  ['autotrasportatore', 'Autotrasportatore'],
  ['margine', 'Regime del margine'],
  ['corrispettivi', 'Su corrispettivi'],
  ['notaDebito', 'Nota di debito'],
]
const TIPI_CONTO: TipoConto[] = ['Patrimoniale - clienti', 'Patrimoniale', 'Economico']

function AreaTesto(p: { etichetta: string; valore?: string; cambia: (v: string) => void; segnaposto?: string; aiuto?: ReactNode }) {
  return (
    <label className="campo pieno">
      <span>{p.etichetta}</span>
      <textarea rows={3} value={p.valore ?? ''} placeholder={p.segnaposto} onChange={(e) => p.cambia(e.target.value)} />
      {p.aiuto && <small>{p.aiuto}</small>}
    </label>
  )
}

export function PaginaImpostazioni() {
  const { archivio, aggiorna } = useArchivio()
  const [imp, setImp] = useState<Impostazioni>(() => structuredClone(impostazioniDi(archivio)))
  const [progressivo, setProgressivo] = useState(String(archivio.ultimoProgressivo))
  const [scheda, setScheda] = useState<Scheda>('parametri')
  const [stato, setStato] = useState<'' | 'salvato' | 'modificato'>('')
  const [errore, setErrore] = useState('')

  const cambia = (i: Impostazioni) => {
    setImp(i)
    setStato('modificato')
  }
  const p = imp.parametri
  const setP = <K extends keyof Parametri>(k: K) => (v: Parametri[K]) => cambia({ ...imp, parametri: { ...p, [k]: v } })

  const salva = async () => {
    const n = Number(progressivo)
    if (!Number.isInteger(n) || n < 0 || n > 99999) return setErrore('Il progressivo invio deve essere un numero intero tra 0 e 99999.')
    const codici = imp.pianoConti.map((c) => c.codice.trim())
    if (codici.some((c) => !c)) return setErrore('Ogni conto deve avere un codice.')
    if (new Set(codici).size !== codici.length) return setErrore('Nel piano dei conti ci sono codici ripetuti.')
    if (imp.condizioni.some((c) => !c.descrizione.trim() || !c.giorni.length)) return setErrore('Ogni condizione di pagamento deve avere descrizione e almeno una scadenza.')
    setErrore('')
    await aggiorna({ ...archivio, impostazioni: imp, ultimoProgressivo: n })
    setStato('salvato')
  }

  const conti = (filtro?: (c: Conto) => boolean): [string, string][] =>
    imp.pianoConti.filter((c) => c.attivo && (!filtro || filtro(c))).map((c) => [c.codice, `${c.codice} – ${c.descrizione}`])
  const contoScelta = (etichetta: string, k: keyof Parametri, filtro?: (c: Conto) => boolean) => (
    <Scelta etichetta={etichetta} valore={p[k] as string} cambia={(v) => setP(k)((v || undefined) as never)} opzioni={conti(filtro)} vuota="—" soloEtichetta largo />
  )
  const economico = (c: Conto) => c.tipo === 'Economico'
  const patrimoniale = (c: Conto) => c.tipo !== 'Economico'

  return (
    <div className="pagina">
      <h1>Impostazioni</h1>
      <div className="linguette">
        {(Object.keys(SCHEDE) as Scheda[]).map((k) => (
          <button key={k} className={k === scheda ? 'attivo' : ''} onClick={() => setScheda(k)}>
            {SCHEDE[k]}
          </button>
        ))}
      </div>

      {scheda === 'parametri' && (
        <>
          <Riquadro titolo="Documenti">
            <Testo etichetta="Causale predefinita" valore={p.causalePredefinita} cambia={(v) => setP('causalePredefinita')(v || undefined)} largo segnaposto="es. Vendita" />
            <Scelta
              etichetta="Data proposta per un nuovo documento"
              valore={p.dataProposta}
              cambia={(v) => setP('dataProposta')(v as Parametri['dataProposta'])}
              opzioni={[['oggi', 'Data di oggi'], ['ultima', 'Data dell’ultima fattura emessa']]}
              soloEtichetta
              largo
            />
            <Scelta
              etichetta="Codice IVA delle righe: prima quello del…"
              valore={p.prioritaCodiceIva}
              cambia={(v) => setP('prioritaCodiceIva')(v as Parametri['prioritaCodiceIva'])}
              opzioni={[['cliente', 'Cliente (es. esente, split, estero)'], ['articolo', 'Articolo']]}
              soloEtichetta
              largo
              aiuto="Se quello scelto è vuoto si usa l’altro."
            />
            <Spunta etichetta="Prezzi IVA inclusa (scorporo IVA)" valore={p.prezziIvaInclusa} cambia={setP('prezziIvaInclusa')} aiuto="Le nuove righe nascono con il prezzo IVA compresa e l’app scorpora l’imponibile. Utile per chi vende al pubblico." />
            <Spunta
              etichetta="IVA per cassa (art. 32-bis D.L. 83/2012)"
              valore={p.ivaPerCassa}
              cambia={setP('ivaPerCassa')}
              aiuto="Le fatture nascono con esigibilità differita (D). Va scelta anche in dichiarazione IVA; non vale per regime forfettario o split payment."
            />
            <Spunta etichetta="Nel duplicare un documento ricalcola le scadenze dalla nuova data" valore={p.ricalcolaScadenzeDuplica} cambia={setP('ricalcolaScadenzeDuplica')} />
          </Riquadro>
          <Riquadro titolo="DDT e fattura differita">
            <Spunta etichetta="Riporta gli estremi del DDT come riga di commento" valore={p.ddtComeCommento} cambia={setP('ddtComeCommento')} aiuto="Nella fattura differita, prima delle righe di ogni DDT: “DDT n. 3/2026 del 12/11/2026”. I riferimenti DatiDDT nell’XML ci sono comunque." />
            <Spunta etichetta="Stampa prezzi e importi sul DDT" valore={p.ddtConPrezzi} cambia={setP('ddtConPrezzi')} />
          </Riquadro>
          <Riquadro titolo="Imposta di bollo">
            <Spunta etichetta="La ditta è esente dall’imposta di bollo" valore={p.esenteBollo} cambia={setP('esenteBollo')} aiuto="Il bollo non viene mai applicato, anche con operazioni esenti o non imponibili sopra 77,47 €." />
            <AreaTesto etichetta="Dicitura del bollo sulla copia di cortesia" valore={p.notaBollo} cambia={(v) => setP('notaBollo')(v || undefined)} segnaposto={NOTA_BOLLO_PREDEFINITA} aiuto="Vuoto = testo proposto. L’addebito del bollo al cliente si imposta in “I miei dati”." />
          </Riquadro>
        </>
      )}

      {scheda === 'elettronica' && (
        <>
          <Riquadro titolo="File XML">
            <Testo
              etichetta="Ultimo progressivo invio usato"
              valore={progressivo}
              cambia={(v) => {
                setProgressivo(v.replace(/\D/g, ''))
                setStato('modificato')
              }}
              max={5}
              aiuto={`Il prossimo file sarà …_${String(Number(progressivo || 0) + 1).padStart(5, '0')}.xml. Se arrivi da un altro programma, metti l’ultimo progressivo usato lì.`}
              largo
            />
            <Scelta
              etichetta="Dove scrivere “Inversione contabile”"
              valore={p.inversioneContabile}
              cambia={(v) => setP('inversioneContabile')(v as Parametri['inversioneContabile'])}
              opzioni={[['riferimentoNormativo', 'Nel riferimento normativo del riepilogo IVA'], ['altriDatiGestionali', 'In Altri dati gestionali delle righe (INVCONT)']]}
              soloEtichetta
              largo
              aiuto="Vale per il reverse charge (N6) e per i servizi a clienti di altri Paesi UE (N2.1)."
            />
            <Spunta etichetta="Scrivi i dati di pagamento nell’XML" valore={p.datiPagamentoXml} cambia={setP('datiPagamentoXml')} aiuto="Modalità, scadenze, importi e IBAN. Consigliato." />
            <Spunta etichetta="Allega la copia di cortesia PDF dentro l’XML" valore={p.allegaPdf} cambia={setP('allegaPdf')} aiuto="Il cliente la vede aprendo la fattura. Il file XML diventa più pesante (limite SdI 5 MB)." />
          </Riquadro>
          <Riquadro titolo="Aspetto">
            <label className="campo">
              <span>Stile delle icone</span>
              <select value={p.stileIcone ?? 'linea'} onChange={(e) => setP('stileIcone')(e.target.value as 'linea' | 'pieno' | 'duotono')}>
                <option value="linea">Linea (contorno blu)</option>
                <option value="pieno">Pieno (icona bianca su blu)</option>
                <option value="duotono">Duotono (fondo azzurro)</option>
              </select>
            </label>
          </Riquadro>
          <Riquadro titolo="Copia di cortesia PDF">
            <label className="campo">
              <span>Colore</span>
              <input type="color" value={p.colorePdf} onChange={(e) => setP('colorePdf')(e.target.value)} />
            </label>
            <Spunta etichetta="Con il logo stampa anche i dati dell’azienda" valore={p.datiAziendaConLogo} cambia={setP('datiAziendaConLogo')} aiuto="Togli la spunta se il logo contiene già ragione sociale e indirizzo. Il logo si carica in “I miei dati”." />
            <AreaTesto etichetta="Nota per clienti italiani con partita IVA" valore={p.notaPdfPartitaIva} cambia={(v) => setP('notaPdfPartitaIva')(v || undefined)} segnaposto={NOTE_PDF_PREDEFINITE.partitaIva} />
            <AreaTesto etichetta="Nota per privati (senza partita IVA)" valore={p.notaPdfPrivati} cambia={(v) => setP('notaPdfPrivati')(v || undefined)} segnaposto={NOTE_PDF_PREDEFINITE.privati} />
            <AreaTesto etichetta="Nota per clienti esteri" valore={p.notaPdfEsteri} cambia={(v) => setP('notaPdfEsteri')(v || undefined)} segnaposto={NOTE_PDF_PREDEFINITE.esteri} aiuto="Vuoto = testo proposto (in grigio)." />
          </Riquadro>
        </>
      )}

      {scheda === 'tipi' && <TipiDocumento imp={imp} cambia={cambia} sezionali={(archivio.sezionali ?? []).map((s) => s.codice)} />}
      {scheda === 'pagamenti' && <Pagamenti imp={imp} cambia={cambia} conti={conti(patrimoniale)} />}
      {scheda === 'conti' && (
        <>
          <PianoConti imp={imp} cambia={cambia} />
          <Riquadro titolo="Conti usati nella prima nota">
            <p className="nota pieno">
              La prima nota proposta (Fatture emesse → Esporta prima nota CSV) usa questi conti. Il conto ricavi si può cambiare anche sul singolo articolo, il conto clienti sul singolo cliente,
              il conto di incasso sulla modalità di pagamento o sul singolo incasso.
            </p>
            {contoScelta('Clienti Italia', 'contoClientiItalia', patrimoniale)}
            {contoScelta('Clienti estero', 'contoClientiEstero', patrimoniale)}
            {contoScelta('Ricavi (predefinito)', 'contoRicavi', economico)}
            {contoScelta('IVA a debito', 'contoIva', patrimoniale)}
            {contoScelta('Ritenute subite', 'contoRitenute', patrimoniale)}
            {contoScelta('Rivalsa, spese escluse e bollo', 'contoRivalsa', economico)}
            {contoScelta('Arrotondamenti attivi', 'contoArrotondamentiAttivi', economico)}
            {contoScelta('Arrotondamenti passivi', 'contoArrotondamentiPassivi', economico)}
          </Riquadro>
        </>
      )}

      {errore && <p className="messaggio errore">{errore}</p>}
      <div className="barra-azioni fissa">
        <BottoneIcona primario icona="salva" titolo="Salva impostazioni" testo="Salva impostazioni" onClick={salva} disabled={stato !== 'modificato'} />
        {stato === 'salvato' && <span className="ok">Salvato ✓</span>}
        {stato === 'modificato' && <span className="nota">Modifiche non salvate</span>}
      </div>
    </div>
  )
}

interface Sezione {
  imp: Impostazioni
  cambia: (i: Impostazioni) => void
}

function TipiDocumento({ imp, cambia, sezionali }: Sezione & { sezionali: string[] }) {
  const schema = useSchema()
  const [conCampi, setConCampi] = useState<string | null>(null)
  const predefiniti = new Set(TIPI_DOCUMENTO_PREDEFINITI.map((t) => t.id))
  const set = (i: number, t: Partial<TipoDocumentoDitta>) =>
    cambia({
      ...imp,
      tipiDocumento: imp.tipiDocumento.map((x, j) => (j === i ? { ...x, ...t } : t.prioritario ? { ...x, prioritario: false } : x)),
    })
  const aggiungi = () =>
    cambia({ ...imp, tipiDocumento: [...imp.tipiDocumento, { id: nuovoId(), descrizione: 'Nuovo documento', td: 'TD01', attivo: true }] })
  return (
    <section className="riquadro">
      <header>
        <h2>Tipi di documento usati dalla ditta</h2>
        <BottoneIcona icona="aggiungi" titolo="Nuovo tipo" testo="Nuovo tipo" onClick={aggiungi} />
      </header>
      <p className="nota">
        Solo i tipi attivi compaiono in “Nuova fattura”. Il prioritario è quello proposto. La <strong>prefattura</strong> non è un documento fiscale: niente XML, numerazione propria (n/PF/anno).
      </p>
      <table className="tabella compatta">
        <thead>
          <tr><th>Attivo</th><th>Descrizione</th><th>Codice</th><th title="Proposto per primo">Prior.</th><th>Descrizione in stampa</th><th>Particolare</th><th>Registro</th><th title="Campi avanzati predefiniti">Campi</th><th /></tr>
        </thead>
        <tbody>
          {imp.tipiDocumento.map((t, i) => (
            <tr key={t.id} className={t.attivo ? '' : 'spento'}>
              <td><input type="checkbox" checked={t.attivo} onChange={(e) => set(i, { attivo: e.target.checked })} /></td>
              <td><input value={t.descrizione} onChange={(e) => set(i, { descrizione: e.target.value })} /></td>
              <td>
                {t.prefattura ? (
                  <span className="tenue">non fiscale</span>
                ) : (
                  <select value={t.td} onChange={(e) => set(i, { td: e.target.value })} title={TIPI_DOCUMENTO.find(([k]) => k === t.td)?.[1]}>
                    {TIPI_DOCUMENTO.map(([k, l]) => <option key={k} value={k} title={l}>{k}</option>)}
                  </select>
                )}
              </td>
              <td><input type="radio" name="prioritario" checked={!!t.prioritario} onChange={() => set(i, { prioritario: true, attivo: true })} /></td>
              <td><input value={t.descrizioneStampa ?? ''} placeholder={t.descrizione} onChange={(e) => set(i, { descrizioneStampa: e.target.value || undefined })} /></td>
              <td>
                <select value={t.particolare ?? ''} onChange={(e) => set(i, { particolare: (e.target.value || undefined) as DocumentoParticolare })}>
                  {PARTICOLARI.map(([k, l]) => <option key={k} value={k}>{l}</option>)}
                </select>
              </td>
              <td>
                {t.prefattura ? (
                  <code>PF</code>
                ) : (
                  <select value={t.sezionale ?? ''} onChange={(e) => set(i, { sezionale: e.target.value || undefined })}>
                    <option value="">Principale</option>
                    {sezionali.map((s) => <option key={s} value={s}>{s}</option>)}
                  </select>
                )}
              </td>
              <td>
                <BottoneIcona icona="campi" titolo="Campi avanzati proposti in ogni documento di questo tipo" attivo={!!t.campiAggiuntivi?.length} testo={t.campiAggiuntivi?.length ? String(t.campiAggiuntivi.length) : undefined} onClick={() => setConCampi(conCampi === t.id ? null : t.id)} />
              </td>
              <td className="azioni">
                {!predefiniti.has(t.id) && (
                  <BottoneIcona pericolo icona="elimina" titolo="Elimina" onClick={() => cambia({ ...imp, tipiDocumento: imp.tipiDocumento.filter((_, j) => j !== i) })} />
                )}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
      {conCampi && (() => {
        const i = imp.tipiDocumento.findIndex((t) => t.id === conCampi)
        const t = imp.tipiDocumento[i]
        return t ? (
          <div className="riquadro" style={{ marginTop: 12 }}>
            <strong>Campi avanzati predefiniti per “{t.descrizione}”</strong>
            <EditorCampiAvanzati ambito="documento" schema={schema} campi={t.campiAggiuntivi} cambia={(c) => set(i, { campiAggiuntivi: c })} />
          </div>
        ) : null
      })()}
      <p className="nota">I registri (sezionali) si creano in “I miei dati → Numerazione e sezionali”.</p>
    </section>
  )
}

function Pagamenti({ imp, cambia, conti }: Sezione & { conti: [string, string][] }) {
  const setM = (i: number, v: Partial<Impostazioni['modalita'][number]>) => cambia({ ...imp, modalita: imp.modalita.map((x, j) => (j === i ? { ...x, ...v } : x)) })
  const setC = (i: number, v: Partial<CondizionePagamento>) => cambia({ ...imp, condizioni: imp.condizioni.map((x, j) => (j === i ? { ...x, ...v } : x)) })
  const attive = imp.modalita.filter((m) => m.attiva)
  const esempio = oggi()
  return (
    <>
      <section className="riquadro">
        <header><h2>Modalità di pagamento</h2></header>
        <p className="nota">Le modalità attive compaiono in fattura. Il conto è quello su cui finisce l’incasso nella prima nota (banca o cassa).</p>
        <table className="tabella compatta">
          <thead><tr><th>Attiva</th><th>Codice</th><th>Descrizione</th><th>Conto di incasso</th></tr></thead>
          <tbody>
            {imp.modalita.map((m, i) => (
              <tr key={m.codice} className={m.attiva ? '' : 'spento'}>
                <td><input type="checkbox" checked={m.attiva} onChange={(e) => setM(i, { attiva: e.target.checked })} /></td>
                <td><code>{m.codice}</code></td>
                <td><input value={m.descrizione} onChange={(e) => setM(i, { descrizione: e.target.value })} /></td>
                <td>
                  <select value={m.conto ?? ''} onChange={(e) => setM(i, { conto: e.target.value || undefined })}>
                    <option value="">—</option>
                    {conti.map(([k, l]) => <option key={k} value={k}>{l}</option>)}
                  </select>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </section>

      <section className="riquadro">
        <header>
          <h2>Condizioni di pagamento</h2>
          <BottoneIcona icona="aggiungi" titolo="Nuova condizione" testo="Nuova condizione" onClick={() => cambia({ ...imp, condizioni: [...imp.condizioni, { id: nuovoId(), descrizione: 'Nuova condizione', giorni: [30], fineMese: true }] })} />
        </header>
        <p className="nota">
          Ogni condizione genera le rate: giorni separati da virgola (0 = alla data fattura). “Fine mese”: la scadenza cade a fine del mese (30 gg = fine mese successivo).
          Quelle di sistema non si modificano. Esempio calcolato da oggi, {dataIt(esempio)}.
        </p>
        <table className="tabella compatta">
          <thead><tr><th>Descrizione</th><th>Giorni</th><th>Fine mese</th><th>Modalità</th><th>Scadenze di esempio</th><th /></tr></thead>
          <tbody>
            {imp.condizioni.map((c, i) => (
              <tr key={c.id}>
                {c.sistema ? (
                  <>
                    <td>{c.descrizione} <span className="tenue">sistema</span></td>
                    <td>{c.giorni.join(', ')}</td>
                    <td>{c.fineMese ? 'Sì' : 'No'}</td>
                    <td>—</td>
                  </>
                ) : (
                  <>
                    <td><input value={c.descrizione} onChange={(e) => setC(i, { descrizione: e.target.value })} /></td>
                    <td>
                      <input
                        defaultValue={c.giorni.join(', ')}
                        onBlur={(e) => setC(i, { giorni: e.target.value.split(/[,;\s/]+/).filter(Boolean).map(Number).filter((n) => Number.isInteger(n) && n >= 0) })}
                        style={{ width: 110 }}
                      />
                    </td>
                    <td><input type="checkbox" checked={c.fineMese} onChange={(e) => setC(i, { fineMese: e.target.checked })} /></td>
                    <td>
                      <select value={c.modalita ?? ''} onChange={(e) => setC(i, { modalita: e.target.value || undefined })}>
                        <option value="">Come da cliente</option>
                        {attive.map((m) => <option key={m.codice} value={m.codice}>{m.codice} – {m.descrizione}</option>)}
                      </select>
                    </td>
                  </>
                )}
                <td className="tenue">{c.giorni.length ? dateScadenza(c, esempio).map(dataIt).join(' · ') : '—'}</td>
                <td className="azioni">
                  {!c.sistema && <BottoneIcona pericolo icona="elimina" titolo="Elimina" onClick={() => cambia({ ...imp, condizioni: imp.condizioni.filter((_, j) => j !== i) })} />}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </section>
    </>
  )
}

function PianoConti({ imp, cambia }: Sezione) {
  const set = (i: number, v: Partial<Conto>) => cambia({ ...imp, pianoConti: imp.pianoConti.map((x, j) => (j === i ? { ...x, ...v } : x)) })
  return (
    <section className="riquadro">
      <header>
        <h2>Piano dei conti</h2>
        <BottoneIcona icona="aggiungi" titolo="Nuovo conto" testo="Nuovo conto" onClick={() => cambia({ ...imp, pianoConti: [...imp.pianoConti, { codice: '', descrizione: '', tipo: 'Economico', attivo: true }] })} />
      </header>
      <p className="nota">Precodifica dei conti per la prima nota. Usa gli stessi codici del programma di contabilità o del commercialista, così l’importazione è diretta.</p>
      <table className="tabella compatta">
        <thead><tr><th>Attivo</th><th>Codice</th><th>Descrizione</th><th>Tipo</th><th /></tr></thead>
        <tbody>
          {imp.pianoConti.map((c, i) => (
            <tr key={i} className={c.attivo ? '' : 'spento'}>
              <td><input type="checkbox" checked={c.attivo} onChange={(e) => set(i, { attivo: e.target.checked })} /></td>
              <td><input value={c.codice} onChange={(e) => set(i, { codice: e.target.value.trim() })} style={{ width: 120 }} /></td>
              <td><input value={c.descrizione} onChange={(e) => set(i, { descrizione: e.target.value })} style={{ width: '100%' }} /></td>
              <td>
                <select value={c.tipo} onChange={(e) => set(i, { tipo: e.target.value as TipoConto })}>
                  {TIPI_CONTO.map((t) => <option key={t}>{t}</option>)}
                </select>
              </td>
              <td className="azioni"><BottoneIcona pericolo icona="elimina" titolo="Elimina" onClick={() => cambia({ ...imp, pianoConti: imp.pianoConti.filter((_, j) => j !== i) })} /></td>
            </tr>
          ))}
        </tbody>
      </table>
    </section>
  )
}
