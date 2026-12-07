// Struttura dell'archivio locale (un file JSON nella cartella dati dell'app).
import { Articolo, Cedente, Cliente, DatiFattura } from './tipi'

export interface Incasso {
  id: string
  data: string
  importo: string
  nota?: string
}

export interface Scadenza {
  id: string
  data: string
  importo: string
  incassi: Incasso[]
  /** Chiusa a mano anche se il residuo non è zero (es. abbuono, stralcio). */
  chiusaManualmente?: boolean
}

export interface FatturaArchiviata {
  id: string
  dati: DatiFattura
  nomeFile: string
  xml: string
  creataIl: string
  totale: string
  netto: string
  scadenze: Scadenza[]
}

export interface Archivio {
  versione: 1
  cedente?: Cedente
  clienti: Cliente[]
  articoli: Articolo[]
  fatture: FatturaArchiviata[]
  /** Ultimo progressivo invio usato (diventa la parte finale del nome file). */
  ultimoProgressivo: number
}

export function archivioVuoto(): Archivio {
  return { versione: 1, clienti: [], articoli: [], fatture: [], ultimoProgressivo: 0 }
}

export function nuovoId(): string {
  return Date.now().toString(36) + Math.random().toString(36).slice(2, 8)
}

/** Progressivo invio: 5 caratteri, numerico con zeri davanti (00001, 00002...). */
export function prossimoProgressivo(a: Archivio): string {
  return String(a.ultimoProgressivo + 1).padStart(5, '0')
}

/** Numero fattura proposto: progressivo annuale nella forma "N/AAAA". */
export function prossimoNumero(a: Archivio, data: string): string {
  const anno = data.slice(0, 4)
  let max = 0
  for (const f of a.fatture) {
    if (f.dati.fattura.data.slice(0, 4) !== anno) continue
    const n = parseInt(f.dati.fattura.numero, 10)
    if (!Number.isNaN(n) && n > max) max = n
  }
  return `${max + 1}/${anno}`
}
