import type { CampoAggiuntivo } from './campiAvanzati'
// Impostazioni generali dell'app: parametri dei documenti, piano dei conti, pagamenti.
// Tutto ha un valore predefinito, così un archivio vecchio o vuoto funziona senza configurazione.

export type TipoConto = 'Patrimoniale - clienti' | 'Patrimoniale' | 'Economico'

export interface Conto {
  codice: string
  descrizione: string
  tipo: TipoConto
  attivo: boolean
}

export interface ModalitaPagamento {
  codice: string // MP01...MP23
  descrizione: string
  attiva: boolean
  /** Conto banca o cassa su cui arrivano gli incassi con questa modalità. */
  conto?: string
}

/** Condizione di pagamento: genera una o più rate. */
export interface CondizionePagamento {
  id: string
  descrizione: string
  /** Giorni di ogni rata dalla data fattura, es. [30, 60]. [0] = rimessa diretta. */
  giorni: number[]
  /** Scadenza a fine mese (f.m.) invece che a data fattura. */
  fineMese: boolean
  /** Modalità di pagamento collegata (es. MP12 per la Ri.Ba.). Se assente, quella scelta in fattura. */
  modalita?: string
  /** Le condizioni di sistema si possono solo consultare. */
  sistema?: boolean
}

export interface Parametri {
  // Documento
  causalePredefinita?: string
  /** Prezzi inseriti IVA inclusa (scorporo) come impostazione proposta per le nuove fatture. */
  prezziIvaInclusa?: boolean
  /** IVA per cassa (art. 32-bis D.L. 83/2012): esigibilità differita "D". */
  ivaPerCassa?: boolean
  /** Da dove prendere il codice IVA delle righe: dal cliente (se ne ha uno) o dall'articolo. */
  prioritaCodiceIva: 'cliente' | 'articolo'
  /** Data proposta per una nuova fattura. */
  dataProposta: 'oggi' | 'ultima'
  /** Nel duplicare un documento le scadenze vengono ricalcolate dalla nuova data. */
  ricalcolaScadenzeDuplica: boolean
  /** Nella fattura differita, una riga di commento con gli estremi di ogni DDT. */
  ddtComeCommento: boolean
  /** Il DDT stampato riporta prezzi e importi. */
  ddtConPrezzi: boolean
  // Bollo
  /** La ditta è esente dall'imposta di bollo: il bollo non viene mai applicato. */
  esenteBollo?: boolean
  notaBollo?: string
  // Fattura elettronica
  /** Scrive DatiPagamento nell'XML. */
  datiPagamentoXml: boolean
  /** Allega la copia di cortesia PDF dentro l'XML (blocco Allegati). */
  allegaPdf?: boolean
  /** Dove scrivere la dicitura "Inversione contabile" (N2.1 verso UE e N6.x). */
  inversioneContabile: 'riferimentoNormativo' | 'altriDatiGestionali'
  // Copia di cortesia
  colorePdf: string
  /** Aspetto dei pulsanti a icona nell’app. */
  stileIcone?: 'linea' | 'pieno' | 'duotono'
  /** Mostra i dati dell'azienda anche quando c'è il logo. */
  datiAziendaConLogo: boolean
  notaPdfPartitaIva?: string
  notaPdfPrivati?: string
  notaPdfEsteri?: string
  // Contabilità
  contoClientiItalia?: string
  contoClientiEstero?: string
  contoRicavi?: string
  contoIva?: string
  contoRitenute?: string
  contoRivalsa?: string
  contoArrotondamentiAttivi?: string
  contoArrotondamentiPassivi?: string
}

export const PARAMETRI_PREDEFINITI: Parametri = {
  prioritaCodiceIva: 'cliente',
  dataProposta: 'oggi',
  ricalcolaScadenzeDuplica: true,
  ddtComeCommento: true,
  ddtConPrezzi: false,
  datiPagamentoXml: true,
  inversioneContabile: 'riferimentoNormativo',
  colorePdf: '#1d2330',
  datiAziendaConLogo: true,
  contoClientiItalia: '110301',
  contoClientiEstero: '110303',
  contoRicavi: '470103',
  contoRitenute: '350551',
  contoRivalsa: '530113',
  contoArrotondamentiAttivi: '530129',
  contoArrotondamentiPassivi: '710317',
}

const c = (codice: string, descrizione: string, tipo: TipoConto, attivo = true): Conto => ({ codice, descrizione, tipo, attivo })

/** Piano dei conti iniziale (modificabile). */
export const PIANO_CONTI_PREDEFINITO: Conto[] = [
  c('110301', 'Clienti terzi Italia', 'Patrimoniale - clienti'),
  c('110303', 'Clienti terzi Estero', 'Patrimoniale - clienti'),
  c('190101', 'Banca c/corrente', 'Patrimoniale', false),
  c('1901010003', 'Banco BPM', 'Patrimoniale'),
  c('190301', 'Cassa assegni', 'Patrimoniale'),
  c('190303', 'Cassa contanti', 'Patrimoniale'),
  c('190305', 'Cassa valori', 'Patrimoniale', false),
  c('190307', 'Cassa valuta', 'Patrimoniale', false),
  c('190390', 'Cassa conto Clienti', 'Patrimoniale', false),
  c('350503', 'Ritenute subite su provvigioni', 'Patrimoniale'),
  c('350551', 'Altre ritenute subite', 'Patrimoniale'),
  c('470103', 'Vendita merci', 'Economico'),
  c('470117', 'Ricavi da regime del margine globale', 'Economico'),
  c('470191', 'Ricavi vendita energia elettrica da fotovolt.', 'Economico'),
  c('470365', 'Vendite sottoprodotti', 'Economico'),
  c('471103', 'Prestazioni di servizi', 'Economico'),
  c('530113', 'Rivalsa costi diversi', 'Economico'),
  c('530129', 'Arrotondamenti attivi diversi', 'Economico', false),
  c('53015191', 'Provvigioni attive (occasionali)', 'Economico'),
  c('530303', 'Ricavi per cessione cespiti ammortizzati', 'Economico'),
  c('61012301', 'Contr.lav.occas/assoc.in partecip.aff.', 'Economico', false),
  c('710317', 'Arrotondamenti passivi diversi', 'Economico'),
  c('731317', 'Differenze attive su cambi', 'Economico', false),
  c('750317', 'Differenze passive su cambi', 'Economico', false),
]

const m = (codice: string, descrizione: string, attiva = false, conto?: string): ModalitaPagamento => ({ codice, descrizione, attiva, conto })

export const MODALITA_PREDEFINITE: ModalitaPagamento[] = [
  m('MP01', 'Contanti', true, '190303'),
  m('MP02', 'Assegno', true, '190301'),
  m('MP03', 'Assegno circolare'),
  m('MP04', 'Contanti presso Tesoreria'),
  m('MP05', 'Bonifico', true, '1901010003'),
  m('MP06', 'Vaglia cambiario'),
  m('MP07', 'Bollettino bancario'),
  m('MP08', 'Carta di pagamento'),
  m('MP09', 'RID'),
  m('MP10', 'RID utenze'),
  m('MP11', 'RID veloce'),
  m('MP12', 'Ri.Ba.', true, '1901010003'),
  m('MP13', 'MAV'),
  m('MP14', 'Quietanza erario'),
  m('MP15', 'Giroconto su conti di contabilità speciale'),
  m('MP16', 'Domiciliazione bancaria'),
  m('MP17', 'Domiciliazione postale'),
  m('MP18', 'Bollettino di c/c postale'),
  m('MP19', 'SEPA Direct Debit'),
  m('MP20', 'SEPA Direct Debit CORE'),
  m('MP21', 'SEPA Direct Debit B2B'),
  m('MP22', 'Trattenuta su somme già riscosse'),
  m('MP23', 'PagoPA'),
]

const cp = (id: string, descrizione: string, giorni: number[], fineMese: boolean, sistema = true, modalita?: string): CondizionePagamento => ({
  id, descrizione, giorni, fineMese, sistema, modalita,
})

export const CONDIZIONI_PREDEFINITE: CondizionePagamento[] = [
  cp('rd', 'R.D.', [0], false),
  cp('30fm', '30 f.m.', [30], true),
  cp('60fm', '60 f.m.', [60], true),
  cp('90fm', '90 f.m.', [90], true),
  cp('120fm', '120 f.m.', [120], true),
  cp('150fm', '150 f.m.', [150], true),
  cp('180fm', '180 f.m.', [180], true),
  cp('30-60fm', '30/60 f.m.', [30, 60], true),
  cp('30-60-90fm', '30/60/90 f.m.', [30, 60, 90], true),
  cp('60-90fm', '60/90 f.m.', [60, 90], true),
  cp('30', '30', [30], false),
  cp('60', '60', [60], false),
  cp('90', '90', [90], false),
  cp('rb-0-30fm', 'R.B. 0 - 30 FM', [0, 30], true, false, 'MP12'),
]

export type DocumentoParticolare = '' | 'autotrasportatore' | 'margine' | 'corrispettivi' | 'notaDebito'

/** Tipo di documento usato dalla ditta: descrizione propria, codice TD e comportamento. */
export interface TipoDocumentoDitta {
  id: string
  descrizione: string
  td: string // TD01...TD27
  attivo: boolean
  /** Proposto per primo nella nuova fattura. */
  prioritario?: boolean
  /** Titolo stampato sulla copia di cortesia (es. "Fattura accompagnatoria"). Vuoto = descrizione. */
  descrizioneStampa?: string
  particolare?: DocumentoParticolare
  /** Registro di numerazione. Vuoto = registro principale. */
  sezionale?: string
  /** Documento non fiscale: niente XML né numerazione fiscale (registro "PF"). */
  prefattura?: boolean
  /** Campi avanzati proposti in ogni documento di questo tipo. */
  campiAggiuntivi?: CampoAggiuntivo[]
}

const td = (id: string, descrizione: string, tdc: string, attivo: boolean, extra: Partial<TipoDocumentoDitta> = {}): TipoDocumentoDitta => ({
  id, descrizione, td: tdc, attivo, ...extra,
})

export const TIPI_DOCUMENTO_PREDEFINITI: TipoDocumentoDitta[] = [
  td('fattura', 'Fattura', 'TD01', true, { prioritario: true }),
  td('ricevuta', 'Ricevuta', 'TD01', false),
  td('fattura-corrispettivi', 'Fattura su corrispettivi', 'TD01', false, { particolare: 'corrispettivi' }),
  td('prefattura', 'Prefattura', 'TD01', true, { prefattura: true }),
  td('fattura-autotrasportatore', 'Fattura autotrasportatore', 'TD01', true, { particolare: 'autotrasportatore' }),
  td('fattura-margine', 'Fattura regime del margine', 'TD01', true, { particolare: 'margine' }),
  td('acconto-fattura', 'Acconto/anticipo su fattura', 'TD02', true),
  td('acconto-parcella', 'Acconto/anticipo su parcella', 'TD03', false),
  td('nota-credito', 'Nota di credito', 'TD04', true),
  td('nota-credito-corrispettivi', 'Nota di credito su corrispettivi', 'TD04', false, { particolare: 'corrispettivi' }),
  td('nota-credito-autotrasportatore', 'Nota di credito autotrasportatore', 'TD04', true, { particolare: 'autotrasportatore' }),
  td('nota-credito-margine', 'Nota di credito regime del margine', 'TD04', true, { particolare: 'margine' }),
  td('nota-debito', 'Nota di debito', 'TD05', true, { particolare: 'notaDebito' }),
  td('parcella', 'Parcella', 'TD06', false),
  td('differita-a', 'Fattura differita (art. 21 c. 4 lett. a)', 'TD24', true),
  td('differita-b', 'Fattura differita (art. 21 c. 4 lett. b)', 'TD25', true),
  td('beni-ammortizzabili', 'Cessione di beni ammortizzabili', 'TD26', true),
  td('autoconsumo', 'Fattura per autoconsumo o cessioni gratuite senza rivalsa', 'TD27', true),
]

export interface Impostazioni {
  parametri: Parametri
  tipiDocumento: TipoDocumentoDitta[]
  pianoConti: Conto[]
  modalita: ModalitaPagamento[]
  condizioni: CondizionePagamento[]
}

export function impostazioniPredefinite(): Impostazioni {
  return {
    parametri: { ...PARAMETRI_PREDEFINITI },
    tipiDocumento: TIPI_DOCUMENTO_PREDEFINITI.map((x) => ({ ...x })),
    pianoConti: PIANO_CONTI_PREDEFINITO.map((x) => ({ ...x })),
    modalita: MODALITA_PREDEFINITE.map((x) => ({ ...x })),
    condizioni: CONDIZIONI_PREDEFINITE.map((x) => ({ ...x, giorni: [...x.giorni] })),
  }
}

/** Completa impostazioni parziali (archivi creati con versioni precedenti). */
export function completaImpostazioni(i?: Partial<Impostazioni>): Impostazioni {
  const d = impostazioniPredefinite()
  if (!i) return d
  return {
    parametri: { ...d.parametri, ...i.parametri },
    tipiDocumento: i.tipiDocumento ?? d.tipiDocumento,
    pianoConti: i.pianoConti ?? d.pianoConti,
    modalita: i.modalita ?? d.modalita,
    condizioni: i.condizioni ?? d.condizioni,
  }
}

// ---- Rate e scadenze ----

function fineMese(d: Date): Date {
  return new Date(d.getFullYear(), d.getMonth() + 1, 0, 12)
}

/**
 * Date di scadenza generate da una condizione di pagamento.
 * "f.m." = si aggiungono i giorni alla data fattura e si va a fine mese; per 0 f.m. è la fine del mese della fattura.
 */
export function dateScadenza(condizione: Pick<CondizionePagamento, 'giorni' | 'fineMese'>, dataFattura: string): string[] {
  const base = new Date(dataFattura + 'T12:00:00')
  return condizione.giorni.map((g) => {
    let d: Date
    if (condizione.fineMese) {
      // Prassi commerciale: 30 f.m. = fine del mese successivo (mesi interi), non +30 giorni.
      const mesi = Math.round(g / 30)
      d = fineMese(new Date(base.getFullYear(), base.getMonth() + mesi, 1, 12))
    } else {
      d = new Date(base)
      d.setDate(d.getDate() + g)
    }
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
  })
}

export const NOTA_BOLLO_PREDEFINITA = "Imposta di bollo da 2,00 € assolta in modo virtuale ai sensi dell'art. 6 del DM 17/06/2014"

export const NOTE_PDF_PREDEFINITE = {
  partitaIva: "Copia di cortesia priva di valore fiscale. Il documento valido è il file XML trasmesso tramite il Sistema di Interscambio.",
  privati:
    "Copia di cortesia priva di valore fiscale. L'originale elettronico è a sua disposizione nell'area riservata \"Fatture e Corrispettivi\" del sito dell'Agenzia delle Entrate (art. 1, comma 3, D.Lgs. 127/2015).",
  esteri: 'Courtesy copy, not valid for tax purposes. The original e-invoice has been transmitted through the Italian Exchange System (SdI).',
}

/** Nota da stampare sulla copia di cortesia in base al tipo di cliente. */
export function notaPdf(p: Parametri, cliente: { idPaese?: string; partitaIva?: string; sede: { nazione: string } }): string {
  const estero = (cliente.sede.nazione || 'IT') !== 'IT' || (cliente.idPaese && cliente.idPaese !== 'IT')
  if (estero) return p.notaPdfEsteri || NOTE_PDF_PREDEFINITE.esteri
  if (cliente.partitaIva) return p.notaPdfPartitaIva || NOTE_PDF_PREDEFINITE.partitaIva
  return p.notaPdfPrivati || NOTE_PDF_PREDEFINITE.privati
}
