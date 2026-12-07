// Calcolo di totali, riepiloghi IVA, ritenuta d'acconto e bollo.
import { CodiceIva, IMPORTO_BOLLO, SOGLIA_BOLLO, riferimentoNormativo, trovaCodiceIva } from './codiciIva'
import { Dec, dec, dividiInRate, percentuale, scorpora, somma, totaleRiga, totaleRigaScontata } from './decimali'
import { Cedente, Cliente, Fattura, Riga } from './tipi'

export interface RigaCalcolata {
  numero: number
  riga: Riga
  codice: CodiceIva
  quantita?: Dec
  prezzoUnitario: Dec
  sconto?: Dec
  prezzoTotale: Dec
  ritenuta: boolean
}

export interface Cassa {
  tipo: string
  aliquota: Dec
  imponibile: Dec
  importo: Dec
  codice: CodiceIva
  ritenuta: boolean
}

export interface Riepilogo {
  aliquota: string
  natura?: string
  imponibile: Dec
  imposta: Dec
  esigibilita?: 'I' | 'D' | 'S'
  riferimentoNormativo?: string
}

export interface Ritenuta {
  tipo: string
  aliquota: Dec
  causalePagamento: string
  imponibile: Dec
  importo: Dec
}

export interface Calcolo {
  righe: RigaCalcolata[]
  riepiloghi: Riepilogo[]
  imponibile: Dec
  imposta: Dec
  /** ImportoTotaleDocumento: imponibile + IVA (la ritenuta non si sottrae). */
  totale: Dec
  cassa?: Cassa
  ritenuta?: Ritenuta
  bollo: boolean
  /** Perché il bollo è (o non è) applicato, da mostrare all'utente. */
  motivoBollo: string
  /** Netto da pagare: totale meno ritenuta. */
  netto: Dec
  /** Rate di pagamento (una sola per il pagamento completo). */
  rate: { scadenza: string; importo: Dec }[]
}

export const DESCRIZIONE_RIMBORSO_BOLLO = 'Rimborso imposta di bollo'

// Documenti per cui l'Agenzia non richiede il bollo (autofatture, integrazioni).
const TIPI_SENZA_BOLLO = new Set(['TD16', 'TD17', 'TD18', 'TD19', 'TD28'])

export interface OpzioniCalcolo {
  esenteBollo?: boolean
}

export function calcolaFattura(cedente: Cedente, cliente: Cliente, fattura: Fattura, opzioni: OpzioniCalcolo = {}): Calcolo {
  let righe = fattura.righe.map((r, i) => calcolaRiga(r, i + 1))

  // --- Bollo ---
  const importoSoggettoBollo = somma(...righe.filter((r) => r.codice.bollo).map((r) => r.prezzoTotale))
  let bollo: boolean
  let motivoBollo: string
  const scelta = fattura.bollo ?? 'auto'
  if (scelta === 'si') {
    bollo = true
    motivoBollo = 'Bollo applicato manualmente.'
  } else if (scelta === 'no') {
    bollo = false
    motivoBollo = 'Bollo escluso manualmente.'
  } else if (opzioni.esenteBollo) {
    bollo = false
    motivoBollo = 'La ditta è esente dall’imposta di bollo.'
  } else if (TIPI_SENZA_BOLLO.has(fattura.tipoDocumento)) {
    bollo = false
    motivoBollo = `Il tipo documento ${fattura.tipoDocumento} non richiede il bollo.`
  } else if (importoSoggettoBollo > dec(SOGLIA_BOLLO)) {
    bollo = true
    motivoBollo = 'Bollo obbligatorio: le operazioni senza IVA soggette a bollo superano 77,47 euro.'
  } else {
    bollo = false
    motivoBollo =
      importoSoggettoBollo > 0n
        ? 'Bollo non dovuto: le operazioni senza IVA non superano 77,47 euro.'
        : 'Bollo non dovuto: nessuna operazione senza IVA soggetta a bollo.'
  }

  if (bollo && cedente.addebitaBollo && !fattura.righe.some((r) => r.descrizione === DESCRIZIONE_RIMBORSO_BOLLO)) {
    righe = [
      ...righe,
      calcolaRiga(
        { descrizione: DESCRIZIONE_RIMBORSO_BOLLO, quantita: '1', prezzoUnitario: IMPORTO_BOLLO, codiceIva: '00-ESCL', ritenuta: false },
        righe.length + 1,
      ),
    ]
  }

  // --- Cassa previdenziale / rivalsa INPS: calcolata su tutte le righe tranne le spese escluse (N1) ---
  let cassa: Cassa | undefined
  if (cedente.cassa && fattura.cassa !== false) {
    const base = somma(...righe.filter((r) => r.codice.natura !== 'N1').map((r) => r.prezzoTotale))
    if (base !== 0n) {
      const codiceCassa = cedente.cassa.codiceIva
        ? trovaCodiceIva(cedente.cassa.codiceIva)
        : (righe.find((r) => r.codice.natura !== 'N1')?.codice ?? trovaCodiceIva('22-ORD'))
      const aliquota = dec(cedente.cassa.aliquota)
      cassa = {
        tipo: cedente.cassa.tipo,
        aliquota,
        imponibile: base,
        importo: percentuale(base, aliquota),
        codice: codiceCassa,
        ritenuta: !!cedente.cassa.soggettoRitenuta,
      }
    }
  }

  // --- Riepiloghi per (aliquota, natura) ---
  const gruppi = new Map<string, Riepilogo>()
  const aggiungiAlRiepilogo = (codice: CodiceIva, importo: Dec) => {
    const chiave = `${codice.aliquota}|${codice.natura ?? ''}`
    let g = gruppi.get(chiave)
    if (!g) {
      const rif = fattura.riferimentiNormativi?.[codice.codice]?.trim() || riferimentoNormativo(codice, fattura.data)
      g = {
        aliquota: codice.aliquota,
        natura: codice.natura,
        imponibile: 0n,
        imposta: 0n,
        esigibilita: codice.natura ? undefined : (fattura.esigibilitaIva ?? 'I'),
        riferimentoNormativo: codice.natura ? rif : undefined,
      }
      gruppi.set(chiave, g)
    }
    g.imponibile += importo
  }
  for (const r of righe) aggiungiAlRiepilogo(r.codice, r.prezzoTotale)
  if (cassa) aggiungiAlRiepilogo(cassa.codice, cassa.importo)
  const riepiloghi = [...gruppi.values()]
  for (const g of riepiloghi) g.imposta = percentuale(g.imponibile, dec(g.aliquota))

  const imponibile = somma(...riepiloghi.map((g) => g.imponibile))
  const imposta = somma(...riepiloghi.map((g) => g.imposta))
  const totale = imponibile + imposta

  // --- Ritenuta d'acconto ---
  let ritenuta: Ritenuta | undefined
  if (cliente.sostitutoImposta && cedente.ritenuta) {
    const base =
      somma(...righe.filter((r) => r.ritenuta).map((r) => r.prezzoTotale)) + (cassa?.ritenuta ? cassa.importo : 0n)
    if (base !== 0n) {
      const aliquota = dec(cedente.ritenuta.aliquota)
      ritenuta = {
        tipo: cedente.ritenuta.tipo,
        aliquota,
        causalePagamento: cedente.ritenuta.causalePagamento,
        imponibile: base,
        importo: percentuale(base, aliquota),
      }
    }
  }
  // Con la ritenuta, la riga deve riportare Ritenuta=SI solo se la ritenuta esiste davvero.
  if (!ritenuta) {
    righe = righe.map((r) => ({ ...r, ritenuta: false }))
    if (cassa) cassa.ritenuta = false
  }

  const netto = totale - (ritenuta?.importo ?? 0n)
  const pag = fattura.pagamento
  const date = pag?.rate?.length ? pag.rate : [pag?.scadenza || fattura.data]
  const importi = dividiInRate(netto, date.length)
  const rate = date.map((scadenza, i) => ({ scadenza, importo: importi[i] }))

  return {
    rate,
    righe,
    riepiloghi,
    imponibile,
    imposta,
    totale,
    cassa,
    ritenuta,
    bollo,
    motivoBollo,
    netto,
  }
}

function calcolaRiga(riga: Riga, numero: number): RigaCalcolata {
  const codice = trovaCodiceIva(riga.codiceIva)
  if (riga.commento) {
    return { numero, riga, codice, prezzoUnitario: 0n, prezzoTotale: 0n, ritenuta: false }
  }
  const quantita = riga.quantita?.trim() ? dec(riga.quantita) : undefined
  const prezzoInserito = dec(riga.prezzoUnitario)
  const prezzoUnitario = riga.ivaInclusa && dec(codice.aliquota) > 0n ? scorpora(prezzoInserito, dec(codice.aliquota)) : prezzoInserito
  const sconto = riga.sconto?.trim() ? dec(riga.sconto) : undefined
  if (sconto !== undefined && (sconto < 0n || sconto > dec(100))) throw new Error('Lo sconto deve essere tra 0 e 100%.')
  return {
    numero,
    riga,
    codice,
    quantita,
    prezzoUnitario,
    sconto: sconto || undefined,
    prezzoTotale: sconto ? totaleRigaScontata(quantita ?? dec(1), prezzoUnitario, sconto) : totaleRiga(quantita ?? dec(1), prezzoUnitario),
    ritenuta: riga.ritenuta ?? codice.codice !== '00-ESCL',
  }
}
