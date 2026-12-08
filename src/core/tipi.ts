import type { CampoAggiuntivo } from './campiAvanzati'

// Tipi di dominio dell'app. I nomi seguono il tracciato FatturaPA dove possibile.

export interface Indirizzo {
  indirizzo: string
  numeroCivico?: string
  cap: string
  comune: string
  provincia?: string // sigla, 2 lettere (solo Italia)
  nazione: string // codice ISO 3166-1 alpha-2, es. "IT"
}

export interface Anagrafica {
  /** Ditta / società. Se valorizzata, nome e cognome vengono ignorati. */
  denominazione?: string
  nome?: string
  cognome?: string
}

export interface Cedente extends Anagrafica {
  idPaese: string // "IT"
  partitaIva: string
  codiceFiscale?: string
  regimeFiscale: string // RF01, RF19, ...
  sede: Indirizzo
  email?: string
  telefono?: string
  iban?: string
  /** Ritenuta d'acconto subita quando il cliente è sostituto d'imposta (professionisti, agenti...). */
  ritenuta?: ImpostazioniRitenuta
  /** Se true, l'app aggiunge una riga "Rimborso imposta di bollo" da 2 euro (esclusa IVA art. 15). */
  addebitaBollo?: boolean
  /** Cassa previdenziale o rivalsa INPS addebitata in fattura. */
  cassa?: ImpostazioniCassa
  fax?: string
  sitoWeb?: string
  /** Iscrizione al Registro delle imprese (obbligatoria per le società). */
  rea?: IscrizioneRea
  /** Solo per professionisti iscritti a un albo. */
  albo?: { nome: string; provincia?: string; numero?: string; data?: string }
  /** Logo per la copia di cortesia, come data URL (PNG/JPG, max 500 KB). */
  logo?: string
}

export interface IscrizioneRea {
  ufficio: string // sigla provincia della Camera di commercio, es. "NO"
  numero: string // es. "131137"
  /** Solo società di capitali. */
  capitaleSociale?: string
  /** Solo S.r.l./S.p.A.: SU socio unico, SM più soci. */
  socioUnico?: 'SU' | 'SM'
  inLiquidazione?: boolean
}

export interface ImpostazioniCassa {
  /** TC22 = INPS (rivalsa 4% gestione separata), TC04 = Inarcassa, TC01 = avvocati, ... */
  tipo: string
  aliquota: string // es. "4.00"
  /** Codice IVA del contributo. Se assente si usa quello delle righe (il primo trovato). */
  codiceIva?: string
  /** Il contributo entra nella base della ritenuta d'acconto (vero per la rivalsa INPS 4%). */
  soggettoRitenuta?: boolean
}

export interface ImpostazioniRitenuta {
  /** RT01 persone fisiche, RT02 persone giuridiche. */
  tipo: 'RT01' | 'RT02'
  aliquota: string // es. "20.00"
  /** Causale del modello 770, es. "A" lavoro autonomo abituale. */
  causalePagamento: string
}

export interface Cliente extends Anagrafica {
  /** Campi avanzati proposti in ogni fattura a questo cliente. */
  campiAggiuntivi?: CampoAggiuntivo[]
  id: string
  idPaese?: string
  partitaIva?: string
  codiceFiscale?: string
  /** 7 caratteri; "0000000" se il cliente riceve via PEC o non ha un codice. */
  codiceDestinatario: string
  pec?: string
  sede: Indirizzo
  email?: string
  telefono?: string
  /** Il cliente è sostituto d'imposta: sulle fatture si applica la ritenuta d'acconto. */
  sostitutoImposta?: boolean
  /** Codice IVA proposto per le nuove righe di questo cliente, es. "00-TERR" per un cliente UE. */
  codiceIvaPredefinito?: string
  modalitaPagamento?: string
  giorniPagamento?: number
  /** Condizione di pagamento (id della tabella condizioni), es. "30-60fm". */
  condizionePagamento?: string
  /** Conto cliente della contabilità. Se assente: clienti Italia o Estero dai parametri. */
  conto?: string
  note?: string
}

export interface Articolo {
  id: string
  codice: string
  descrizione: string
  unitaMisura?: string
  prezzo: string
  codiceIva: string
  /** La riga è soggetta a ritenuta d'acconto (se il cliente è sostituto d'imposta). */
  soggettoRitenuta?: boolean
  /** Conto ricavo della contabilità. */
  contoRicavo?: string
}

export interface Riga {
  /** Campi del tracciato non gestiti dall'app, numerati come nelle specifiche (2.2.1.x). */
  campiAggiuntivi?: CampoAggiuntivo[]
  /** Codice articolo: va nell'XML (2.2.1.3, CodiceTipo INTERNO) e nelle stampe. */
  codiceArticolo?: string
  descrizione: string
  quantita?: string // stringhe decimali con il punto, es. "1.5"
  unitaMisura?: string
  prezzoUnitario: string
  /** Codice breve della tabella codici IVA, es. "22-ORD" o "00-FORF". */
  codiceIva: string
  /** Soggetta a ritenuta d'acconto. Se assente vale true, tranne per le spese escluse (00-ESCL). */
  ritenuta?: boolean
  /** Sconto in percentuale sulla riga, es. "10". */
  sconto?: string
  /** Il prezzo è IVA inclusa: l'app scorpora l'IVA per ottenere il prezzo unitario. */
  ivaInclusa?: boolean
  /** Conto ricavo della contabilità (dall'articolo o dai parametri). */
  contoRicavo?: string
  /** Riga descrittiva (es. estremi del DDT): importi a zero, non entra nei totali. */
  commento?: boolean
  /** DDT da cui proviene la riga: alimenta DatiDDT nell'XML. */
  ddt?: { numero: string; data: string }
}

export interface Pagamento {
  condizioni: 'TP01' | 'TP02' | 'TP03'
  modalita: string // MP01 contanti, MP05 bonifico, ...
  /** Scadenza unica (pagamento completo). */
  scadenza?: string // AAAA-MM-GG
  /** Più rate: una data per rata. L'importo viene diviso in parti uguali (l'ultima assorbe i centesimi). */
  rate?: string[]
  /** Condizione di pagamento da cui sono state calcolate le date (solo informativo). */
  condizione?: string
  iban?: string
}

export interface Fattura {
  /** Campi del tracciato non gestiti dall'app, numerati come nelle specifiche (es. 2.1.3.2). */
  campiAggiuntivi?: CampoAggiuntivo[]
  tipoDocumento: string // TD01 fattura, TD04 nota di credito, ...
  divisa: string
  data: string // AAAA-MM-GG
  numero: string
  causale?: string
  righe: Riga[]
  /**
   * Bollo virtuale da 2 euro. "auto" (predefinito): l'app lo applica quando le righe con codici IVA
   * soggetti a bollo superano 77,47 euro.
   */
  bollo?: 'auto' | 'si' | 'no'
  pagamento?: Pagamento
  /** Tipo documento della ditta (tabella tipi documento), es. "fattura-margine". */
  tipoDitta?: string
  /** Esigibilità IVA: I immediata (predefinita), D differita (IVA per cassa), S scissione dei pagamenti. */
  esigibilitaIva?: 'I' | 'D' | 'S'
  /** Non scrivere DatiPagamento nell'XML. */
  senzaDatiPagamento?: boolean
  /** Dicitura "Inversione contabile" in AltriDatiGestionali delle righe invece che nel riferimento normativo. */
  inversioneInAltriDati?: boolean
  /** Documento non fiscale (prefattura): niente XML. */
  prefattura?: boolean
  /** DDT raggruppati in questa fattura differita (id dell'archivio DDT). */
  ddtIds?: string[]
  /** Applica la cassa previdenziale impostata nei dati del cedente (predefinito: sì). */
  cassa?: boolean
  /**
   * Registro (sezionale) di numerazione. Vuoto = registro principale, che numera insieme
   * fatture, note di credito e note di debito con un'unica sequenza annuale.
   */
  sezionale?: string
  /** Fattura a cui si riferisce (per le note di credito o di debito). */
  collegata?: { numero: string; data: string }
  /** Testo libero per sovrascrivere il riferimento normativo proposto dalla tabella codici IVA. */
  riferimentiNormativi?: Record<string, string>
}

export interface DatiFattura {
  cedente: Cedente
  cliente: Cliente
  fattura: Fattura
  /** Progressivo invio, max 5 caratteri alfanumerici: entra nel nome file. */
  progressivoInvio: string
}
