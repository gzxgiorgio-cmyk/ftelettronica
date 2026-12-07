// Documenti di trasporto (DDT) e fatturazione differita di fine mese (TD24).
import { Riga, Cliente, Fattura } from './tipi'

export interface Ddt {
  id: string
  numero: string // N/AAAA, numerazione propria dei DDT
  data: string
  clienteId: string
  /** Copia dei dati del cliente al momento del DDT. */
  cliente: Cliente
  /** Luogo di destinazione se diverso dalla sede del cliente. */
  destinazione?: string
  causaleTrasporto: string // es. "Vendita"
  trasportoACura: 'Mittente' | 'Destinatario' | 'Vettore'
  vettore?: string
  aspettoBeni?: string
  colli?: string
  peso?: string
  porto?: 'Franco' | 'Assegnato'
  dataOraTrasporto?: string
  righe: Riga[]
  note?: string
  /** Fattura differita in cui il DDT è stato fatturato. */
  fatturaId?: string
  fatturaNumero?: string
}

export function prossimoNumeroDdt(elenco: Ddt[], data: string): string {
  const anno = data.slice(0, 4)
  let max = 0
  for (const d of elenco) {
    if (d.data.slice(0, 4) !== anno) continue
    const n = parseInt(d.numero, 10)
    if (!Number.isNaN(n) && n > max) max = n
  }
  return `${max + 1}/${anno}`
}

/** DDT di un cliente non ancora fatturati, fino alla data indicata, in ordine di data. */
export function ddtDaFatturare(elenco: Ddt[], clienteId: string, finoAl: string): Ddt[] {
  return elenco
    .filter((d) => d.clienteId === clienteId && !d.fatturaId && d.data <= finoAl)
    .sort((a, b) => a.data.localeCompare(b.data) || parseInt(a.numero, 10) - parseInt(b.numero, 10))
}

const dataIt = (d: string) => d.split('-').reverse().join('/')

/**
 * Righe della fattura differita: per ogni DDT una riga di commento con gli estremi (se richiesta)
 * seguita dalle righe del DDT. Tutte le righe portano il riferimento al DDT, che finisce in DatiDDT.
 */
export function righeDifferita(ddt: Ddt[], conCommento: boolean): Riga[] {
  const righe: Riga[] = []
  for (const d of ddt) {
    const rif = { numero: d.numero, data: d.data }
    const valide = d.righe.filter((r) => !r.commento)
    if (conCommento && valide.length) {
      righe.push({
        descrizione: `DDT n. ${d.numero} del ${dataIt(d.data)}`,
        prezzoUnitario: '0',
        codiceIva: valide[0].codiceIva,
        commento: true,
        ritenuta: false,
        ddt: rif,
      })
    }
    for (const r of valide) righe.push({ ...r, ddt: rif })
  }
  return righe
}

/** Bozza della fattura differita TD24 che raggruppa i DDT indicati. */
export function bozzaDifferita(ddt: Ddt[], base: Omit<Fattura, 'righe' | 'tipoDocumento' | 'ddtIds'>, conCommento: boolean): Fattura {
  const elenco = ddt.map((d) => `n. ${d.numero} del ${dataIt(d.data)}`).join(', ')
  return {
    ...base,
    tipoDocumento: 'TD24',
    tipoDitta: 'differita-a',
    causale: base.causale || `Fattura differita relativa ai DDT ${elenco}`.slice(0, 200),
    righe: righeDifferita(ddt, conCommento),
    ddtIds: ddt.map((d) => d.id),
  }
}
