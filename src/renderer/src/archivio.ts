import { createContext, useContext } from 'react'
import type { Archivio } from '../../core/archivio'
import type { RegistroAziende } from '../../core/aziende'
import type { UtentePubblico } from '../../core/utenti'
import type { Cliente, DatiFattura, Fattura, Pagamento } from '../../core/tipi'
import type { OpzioniCortesia } from '../../core/copiaCortesia'
import { completaImpostazioni, dateScadenza, Impostazioni, NOTA_BOLLO_PREDEFINITA, notaPdf } from '../../core/impostazioni'
import type { Pagina } from './App'

/** Fattura precompilata da aprire in "Nuova fattura" (duplicato o nota di credito). */
export interface Bozza {
  clienteId?: string
  fattura: Fattura
  /** Id della fattura archiviata da modificare: salvando, la sostituisce invece di aggiungerne una nuova. */
  modifica?: string
  /** Cliente com'era in fattura, se non è (più) in rubrica. */
  cliente?: Cliente
}

interface Ctx {
  archivio: Archivio
  aggiorna: (a: Archivio) => Promise<void>
  vai: (p: Pagina) => void
  bozza: Bozza | null
  apriBozza: (b: Bozza | null) => void
  aziende: RegistroAziende
  /** Dopo aver cambiato, creato o eliminato un'azienda: nuovo elenco e archivio dell'azienda attiva. */
  passaAzienda: (r: RegistroAziende, a: Archivio) => void
  utente: UtentePubblico
  esci: () => Promise<void>
}

export const ArchivioContext = createContext<Ctx>(null as unknown as Ctx)
export const useArchivio = () => useContext(ArchivioContext)

export function oggi(): string {
  const d = new Date()
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
}

export function aggiungiGiorni(data: string, giorni: number): string {
  const d = new Date(data + 'T12:00:00')
  d.setDate(d.getDate() + giorni)
  return d.toISOString().slice(0, 10)
}

export function dataIt(data: string): string {
  const [a, m, g] = data.split('-')
  return `${g}/${m}/${a}`
}

export function nomeCliente(c: { denominazione?: string; nome?: string; cognome?: string }): string {
  return c.denominazione?.trim() || `${c.nome ?? ''} ${c.cognome ?? ''}`.trim() || '(senza nome)'
}

/** Impostazioni dell'archivio, completate con i valori predefiniti. */
export function impostazioniDi(a: Archivio): Impostazioni {
  return completaImpostazioni(a.impostazioni)
}

/** Opzioni di stampa della copia di cortesia secondo i parametri e il tipo di cliente. */
export function opzioniCortesia(a: Archivio, dati: DatiFattura): OpzioniCortesia {
  const imp = impostazioniDi(a)
  const p = imp.parametri
  const tipo = imp.tipiDocumento.find((t) => t.id === dati.fattura.tipoDitta)
  return {
    colore: p.colorePdf,
    datiConLogo: p.datiAziendaConLogo,
    titolo: dati.fattura.prefattura ? 'Prefattura' : tipo?.descrizioneStampa || undefined,
    nota: dati.fattura.prefattura ? 'Documento non fiscale: la fattura sarà emessa al momento del pagamento.' : notaPdf(p, dati.cliente),
    notaBollo: p.notaBollo || NOTA_BOLLO_PREDEFINITA,
  }
}

/** Pagamento proposto per un cliente: dalla sua condizione (rate) o dai giorni fissi. */
export function pagamentoPerCliente(imp: Impostazioni, c: Cliente | undefined, data: string): Pagamento {
  const modalita = c?.modalitaPagamento || 'MP05'
  const cond = imp.condizioni.find((x) => x.id === c?.condizionePagamento)
  if (!cond) return { condizioni: 'TP02', modalita, scadenza: aggiungiGiorni(data, c?.giorniPagamento ?? 30) }
  const rate = dateScadenza(cond, data)
  return {
    condizioni: rate.length > 1 ? 'TP01' : 'TP02',
    modalita: cond.modalita || modalita,
    condizione: cond.id,
    scadenza: rate[rate.length - 1],
    rate: rate.length > 1 ? rate : undefined,
  }
}

/** Ultimo giorno del mese della data indicata. */
export function fineMese(data: string): string {
  const [a, m] = data.split('-').map(Number)
  const g = new Date(a, m, 0).getDate()
  return `${a}-${String(m).padStart(2, '0')}-${String(g).padStart(2, '0')}`
}
