// Struttura dell'archivio locale (un file JSON nella cartella dati dell'app).
import { Ddt } from './ddt'
import { Impostazioni } from './impostazioni'
import { Articolo, Cedente, Cliente, DatiFattura } from './tipi'

export interface Incasso {
  id: string
  data: string
  importo: string
  nota?: string
  /** Conto banca o cassa dell'incasso (contabilità). */
  conto?: string
  /** Modalità con cui è arrivato il pagamento (MP01 contanti, MP05 bonifico…). */
  modalita?: string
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
  /** Ultima modifica dopo la creazione (tasto "Modifica" in Fatture emesse). */
  modificataIl?: string
}

/** Registro di numerazione aggiuntivo (sezionale), es. "A" per un'attività separata. */
export interface Sezionale {
  codice: string // 1-5 caratteri, entra nel numero: 1/A/2026
  descrizione: string
}

export interface Archivio {
  versione: 1
  /** Registri aggiuntivi. Il registro principale esiste sempre e non è in questo elenco. */
  sezionali?: Sezionale[]
  cedente?: Cedente
  clienti: Cliente[]
  articoli: Articolo[]
  fatture: FatturaArchiviata[]
  impostazioni?: Impostazioni
  ddt?: Ddt[]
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

const registro = (sezionale?: string) => (sezionale ?? '').trim().toUpperCase()

/** Formato del numero: "N/AAAA" nel registro principale, "N/SEZ/AAAA" nei sezionali. */
export function formattaNumero(n: number, anno: string, sezionale?: string): string {
  const s = registro(sezionale)
  return s ? `${n}/${s}/${anno}` : `${n}/${anno}`
}

/**
 * Numero proposto: progressivo annuale per registro. Nel registro principale fatture,
 * note di credito e note di debito condividono la stessa sequenza.
 */
export function prossimoNumero(a: Archivio, data: string, sezionale?: string): string {
  const anno = data.slice(0, 4)
  const s = registro(sezionale)
  let max = 0
  for (const f of a.fatture) {
    if (f.dati.fattura.data.slice(0, 4) !== anno || registro(f.dati.fattura.sezionale) !== s) continue
    const n = parseInt(f.dati.fattura.numero, 10)
    if (!Number.isNaN(n) && n > max) max = n
  }
  return formattaNumero(max + 1, anno, s)
}

/** Esiste già un documento con lo stesso numero, nello stesso anno e registro? */
export function numeroGiaUsato(a: Archivio, numero: string, data: string, sezionale?: string, escludiId?: string): boolean {
  const anno = data.slice(0, 4)
  const s = registro(sezionale)
  const norm = numero.trim().toUpperCase()
  return a.fatture.some(
    (f) =>
      f.id !== escludiId &&
      f.dati.fattura.data.slice(0, 4) === anno &&
      registro(f.dati.fattura.sezionale) === s &&
      f.dati.fattura.numero.trim().toUpperCase() === norm,
  )
}

/**
 * Scadenze della fattura modificata: quelle nuove, con gli incassi già registrati riportati
 * sulla rata nella stessa posizione (quelli in più finiscono sull'ultima rata).
 */
export function riportaIncassi(vecchie: Scadenza[], nuove: Scadenza[]): Scadenza[] {
  if (!nuove.length) return nuove
  return nuove.map((s, i) => {
    const ultima = i === nuove.length - 1
    const da = ultima ? vecchie.slice(i) : vecchie[i] ? [vecchie[i]] : []
    return {
      ...s,
      id: vecchie[i]?.id ?? s.id,
      incassi: da.flatMap((x) => x.incassi),
      chiusaManualmente: vecchie[i]?.chiusaManualmente || undefined,
    }
  })
}

/** Sostituisce una fattura dell'archivio con la versione modificata, nella stessa posizione. */
export function sostituisciFattura(a: Archivio, modificata: FatturaArchiviata): Archivio {
  return { ...a, fatture: a.fatture.map((f) => (f.id === modificata.id ? modificata : f)) }
}

/**
 * Imposta il conto ricavo di una riga di una fattura archiviata. Il conto serve solo alla
 * contabilità (prima nota) e non entra nell'XML: il file già creato resta valido.
 * Con indice null il conto va su tutte le righe (non di commento).
 */
export function impostaContoRicavo(a: Archivio, fatturaId: string, indice: number | null, conto: string | undefined): Archivio {
  return {
    ...a,
    fatture: a.fatture.map((f) =>
      f.id !== fatturaId
        ? f
        : {
            ...f,
            dati: {
              ...f.dati,
              fattura: {
                ...f.dati.fattura,
                righe: f.dati.fattura.righe.map((r, i) => ((indice === null ? !r.commento : i === indice) ? { ...r, contoRicavo: conto || undefined } : r)),
              },
            },
          },
    ),
  }
}
