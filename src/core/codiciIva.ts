// Tabella dei codici IVA dell'app.
//
// Ogni voce ha un CODICE BREVE pensato per essere digitato a mano: le prime due cifre
// sono sempre l'aliquota (22, 10, 05, 04, 00), il suffisso dice il motivo.
//   22-ORD  -> 22% ordinaria          00-FORF -> 0%, regime forfetario (N2.2)
//   00-ESE  -> 0%, esente art. 10      00-RC-EDIL -> 0%, reverse charge edilizia (N6.7)
//
// Ogni codice breve corrisponde uno a uno a una coppia (AliquotaIVA, Natura) del tracciato
// FatturaPA. Il 1° gennaio 2027 entra in vigore il Testo unico IVA (D.Lgs. 10/2026), che
// sostituisce il DPR 633/72: i codici Natura NON cambiano (specifiche tecniche 1.10, pubblicate
// il 20/11/2026, utilizzabili dall'11/01/2027), cambiano solo gli articoli da citare.
// Per questo ogni voce ha due riferimenti normativi: uno valido fino al 31/12/2026 e uno dal
// 1/1/2027. L'app sceglie quello giusto in base alla data della fattura.
//
// I riferimenti 2027 senza `daVerificare` coincidono con le descrizioni dello schema ufficiale
// FPR12 v1.2.4 (fatturapa.gov.it, specifiche 1.5 del formato). Quelli marcati `daVerificare` vengono
// da fonti professionali (studi, software house) e non ancora da un testo ufficiale: controllali.
// Il campo RiferimentoNormativo del tracciato ammette al massimo 100 caratteri.

export const DATA_TESTO_UNICO = '2027-01-01'

export type Gruppo =
  | 'Imponibile'
  | 'Escluso'
  | 'Non soggetto'
  | 'Non imponibile'
  | 'Esente'
  | 'Regime del margine'
  | 'Reverse charge'
  | 'IVA assolta in altro Stato UE'

export interface CodiceIva {
  codice: string
  aliquota: string // percentuale, es. "22.00"
  natura?: string // solo se aliquota 0
  gruppo: Gruppo
  descrizione: string
  rif2026?: string
  rif2027?: string
  /** Il riferimento 2027 non è ancora confermato da un testo ufficiale. */
  daVerificare?: boolean
  /** Le operazioni con questo codice concorrono all'obbligo del bollo da 2 euro. */
  bollo: boolean
}

export const CODICI_IVA: CodiceIva[] = [
  // --- Aliquote ordinarie e ridotte: nessuna natura, nessun riferimento normativo richiesto ---
  { codice: '22-ORD', aliquota: '22.00', gruppo: 'Imponibile', descrizione: 'IVA 22% aliquota ordinaria', bollo: false },
  { codice: '10-RID', aliquota: '10.00', gruppo: 'Imponibile', descrizione: 'IVA 10% aliquota ridotta', bollo: false },
  { codice: '05-RID', aliquota: '5.00', gruppo: 'Imponibile', descrizione: 'IVA 5% aliquota ridotta', bollo: false },
  { codice: '04-MIN', aliquota: '4.00', gruppo: 'Imponibile', descrizione: 'IVA 4% aliquota minima', bollo: false },

  // --- Aliquota zero: la natura spiega il motivo ---
  {
    codice: '00-ESCL', aliquota: '0.00', natura: 'N1', gruppo: 'Escluso',
    descrizione: 'Escluse: spese anticipate in nome e per conto del cliente',
    rif2026: 'Escluso art. 15 DPR 633/72',
    rif2027: 'Escluso art. 29 D.Lgs. 10/2026', bollo: false,
  },
  {
    codice: '00-TERR', aliquota: '0.00', natura: 'N2.1', gruppo: 'Non soggetto',
    descrizione: 'Non soggette per territorialità (es. servizi a soggetti UE/extra UE)',
    rif2026: 'Non soggetta art. 7-ter DPR 633/72',
    rif2027: 'Non soggetta artt. 17-20 D.Lgs. 10/2026', daVerificare: true, bollo: true,
  },
  {
    codice: '00-FORF', aliquota: '0.00', natura: 'N2.2', gruppo: 'Non soggetto',
    descrizione: 'Regime forfetario',
    rif2026: 'Operazione senza IVA ex art. 1 c. 54-89 L. 190/2014',
    rif2027: 'Operazione senza IVA - regime forfetario artt. 232-243 D.Lgs. 117/2026', bollo: true,
  },
  {
    codice: '00-MINIMI', aliquota: '0.00', natura: 'N2.2', gruppo: 'Non soggetto',
    descrizione: 'Regime di vantaggio (contribuenti minimi)',
    rif2026: 'Operazione senza IVA ex art. 27 c. 1-2 D.L. 98/2011',
    rif2027: 'Operazione senza IVA ex art. 27 c. 1-2 D.L. 98/2011', daVerificare: true, bollo: true,
  },
  {
    codice: '00-FCAM', aliquota: '0.00', natura: 'N2.2', gruppo: 'Non soggetto',
    descrizione: 'Fuori campo IVA (mancano i presupposti, artt. 2-5)',
    rif2026: 'Fuori campo IVA artt. 2-5 DPR 633/72',
    rif2027: 'Fuori campo IVA artt. 3, 4, 5 e 10 D.Lgs. 10/2026', daVerificare: true, bollo: true,
  },
  {
    codice: '00-EXP', aliquota: '0.00', natura: 'N3.1', gruppo: 'Non imponibile',
    descrizione: 'Non imponibili: esportazioni',
    rif2026: 'Non imponibile art. 8 c. 1 lett. a) DPR 633/72',
    rif2027: 'Non imponibile art. 45 c. 1 lett. a) D.Lgs. 10/2026', bollo: false,
  },
  {
    codice: '00-UE', aliquota: '0.00', natura: 'N3.2', gruppo: 'Non imponibile',
    descrizione: 'Non imponibili: cessioni intracomunitarie di beni',
    rif2026: 'Non imponibile art. 41 D.L. 331/93',
    rif2027: 'Non imponibile art. 39 D.Lgs. 10/2026', bollo: false,
  },
  {
    codice: '00-RSM', aliquota: '0.00', natura: 'N3.3', gruppo: 'Non imponibile',
    descrizione: 'Non imponibili: cessioni verso San Marino',
    rif2026: 'Non imponibile art. 71 DPR 633/72',
    rif2027: 'Non imponibile art. 50 D.Lgs. 10/2026', bollo: false,
  },
  {
    codice: '00-ASSIM', aliquota: '0.00', natura: 'N3.4', gruppo: 'Non imponibile',
    descrizione: 'Non imponibili: operazioni assimilate alle esportazioni',
    rif2026: 'Non imponibile art. 8-bis DPR 633/72',
    rif2027: 'Non imponibile art. 48 D.Lgs. 10/2026', daVerificare: true, bollo: false,
  },
  {
    codice: '00-INTENTO', aliquota: '0.00', natura: 'N3.5', gruppo: 'Non imponibile',
    descrizione: "Non imponibili: a seguito di dichiarazione d'intento",
    rif2026: 'Non imponibile art. 8 c. 1 lett. c) DPR 633/72',
    rif2027: 'Non imponibile art. 45 c. 1 lett. d) D.Lgs. 10/2026', bollo: true,
  },
  {
    codice: '00-NIALTRO', aliquota: '0.00', natura: 'N3.6', gruppo: 'Non imponibile',
    descrizione: 'Non imponibili: altre operazioni che non concorrono al plafond',
    rif2026: 'Non imponibile art. 7-bis c. 1 DPR 633/72',
    rif2027: 'Non imponibile artt. 48, 49, 50 e 52 D.Lgs. 10/2026', daVerificare: true, bollo: true,
  },
  {
    codice: '00-ESE', aliquota: '0.00', natura: 'N4', gruppo: 'Esente',
    descrizione: 'Esenti (es. prestazioni sanitarie, formazione)',
    rif2026: 'Esente art. 10 DPR 633/72',
    rif2027: 'Esente art. 37 D.Lgs. 10/2026', bollo: true,
  },
  {
    codice: '00-MARG', aliquota: '0.00', natura: 'N5', gruppo: 'Regime del margine',
    descrizione: 'Regime del margine / IVA non esposta in fattura',
    rif2026: 'Regime del margine art. 36 D.L. 41/95',
    rif2027: 'Regime del margine artt. 143-148 D.Lgs. 10/2026', bollo: false,
  },
  {
    codice: '00-RC-ROTT', aliquota: '0.00', natura: 'N6.1', gruppo: 'Reverse charge',
    descrizione: 'Inversione contabile: cessione di rottami e altri materiali di recupero',
    rif2026: 'Inversione contabile art. 74 c. 7-8 DPR 633/72',
    rif2027: 'Inversione contabile art. 139 c. 7-8 D.Lgs. 10/2026', daVerificare: true, bollo: false,
  },
  {
    codice: '00-RC-ORO', aliquota: '0.00', natura: 'N6.2', gruppo: 'Reverse charge',
    descrizione: 'Inversione contabile: cessione di oro e argento',
    rif2026: 'Inversione contabile art. 17 c. 5 DPR 633/72',
    rif2027: 'Inversione contabile art. 64 c. 5 D.Lgs. 10/2026', bollo: false,
  },
  {
    codice: '00-RC-SUB', aliquota: '0.00', natura: 'N6.3', gruppo: 'Reverse charge',
    descrizione: 'Inversione contabile: subappalto nel settore edile',
    rif2026: 'Inversione contabile art. 17 c. 6 lett. a) DPR 633/72',
    rif2027: 'Inversione contabile art. 64 c. 6 lett. a) D.Lgs. 10/2026', daVerificare: true, bollo: false,
  },
  {
    codice: '00-RC-FABB', aliquota: '0.00', natura: 'N6.4', gruppo: 'Reverse charge',
    descrizione: 'Inversione contabile: cessione di fabbricati',
    rif2026: 'Inversione contabile art. 17 c. 6 lett. a-bis) DPR 633/72',
    rif2027: 'Inversione contabile art. 64 c. 6 lett. b) D.Lgs. 10/2026', daVerificare: true, bollo: false,
  },
  {
    codice: '00-RC-CELL', aliquota: '0.00', natura: 'N6.5', gruppo: 'Reverse charge',
    descrizione: 'Inversione contabile: cessione di telefoni cellulari',
    rif2026: 'Inversione contabile art. 17 c. 6 lett. b) DPR 633/72',
    rif2027: 'Inversione contabile art. 64 c. 6 D.Lgs. 10/2026', daVerificare: true, bollo: false,
  },
  {
    codice: '00-RC-ELET', aliquota: '0.00', natura: 'N6.6', gruppo: 'Reverse charge',
    descrizione: 'Inversione contabile: cessione di prodotti elettronici',
    rif2026: 'Inversione contabile art. 17 c. 6 lett. c) DPR 633/72',
    rif2027: 'Inversione contabile art. 64 c. 6 D.Lgs. 10/2026', daVerificare: true, bollo: false,
  },
  {
    codice: '00-RC-EDIL', aliquota: '0.00', natura: 'N6.7', gruppo: 'Reverse charge',
    descrizione: 'Inversione contabile: prestazioni comparto edile (pulizia, demolizione, impianti)',
    rif2026: 'Inversione contabile art. 17 c. 6 lett. a-ter) DPR 633/72',
    rif2027: 'Inversione contabile art. 64 c. 6 lett. c) D.Lgs. 10/2026', daVerificare: true, bollo: false,
  },
  {
    codice: '00-RC-ENER', aliquota: '0.00', natura: 'N6.8', gruppo: 'Reverse charge',
    descrizione: 'Inversione contabile: settore energetico',
    rif2026: 'Inversione contabile art. 17 c. 6 lett. d-bis/ter/quater) DPR 633/72',
    rif2027: 'Inversione contabile art. 64 c. 6 D.Lgs. 10/2026', daVerificare: true, bollo: false,
  },
  {
    codice: '00-RC-ALTRO', aliquota: '0.00', natura: 'N6.9', gruppo: 'Reverse charge',
    descrizione: 'Inversione contabile: altri casi',
    rif2026: 'Inversione contabile',
    rif2027: 'Inversione contabile', daVerificare: true, bollo: false,
  },
  {
    codice: '00-OSS', aliquota: '0.00', natura: 'N7', gruppo: 'IVA assolta in altro Stato UE',
    descrizione: 'IVA assolta in altro Stato UE (vendite a distanza, servizi elettronici, OSS)',
    rif2026: 'IVA assolta in altro Stato UE art. 7-octies DPR 633/72',
    rif2027: 'IVA assolta in altro Stato UE art. 23 e artt. 149-151 D.Lgs. 10/2026', bollo: false,
  },
]

const PER_CODICE = new Map(CODICI_IVA.map((c) => [c.codice, c]))

export function trovaCodiceIva(codice: string): CodiceIva {
  const c = PER_CODICE.get(codice.trim().toUpperCase())
  if (!c) throw new Error(`Codice IVA sconosciuto: "${codice}"`)
  return c
}

/** Riferimento normativo da scrivere in fattura, scelto in base alla data del documento. */
export function riferimentoNormativo(codice: CodiceIva, dataFattura: string): string | undefined {
  return dataFattura >= DATA_TESTO_UNICO ? codice.rif2027 : codice.rif2026
}

/** Soglia oltre la quale il bollo da 2 euro è obbligatorio. */
export const SOGLIA_BOLLO = '77.47'
export const IMPORTO_BOLLO = '2.00'
