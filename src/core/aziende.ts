// Più aziende nella stessa installazione: ogni azienda ha il suo archivio, separato dalle altre.
import { Archivio, archivioVuoto, nuovoId } from './archivio'

export interface VoceAzienda {
  id: string
  nome: string
  /** Percorso dell'archivio, relativo alla cartella dati dell'app. */
  file: string
}

export interface RegistroAziende {
  attiva: string
  elenco: VoceAzienda[]
}

/** I dati delle versioni precedenti diventano la prima azienda, senza spostare il file. */
export function registroIniziale(nome = 'Azienda principale'): RegistroAziende {
  return { attiva: 'principale', elenco: [{ id: 'principale', nome, file: 'archivio.json' }] }
}

/** Nome da mostrare: la ragione sociale dei "miei dati", se compilata. */
export function nomeDaArchivio(a: Archivio): string | undefined {
  const c = a.cedente
  if (!c) return undefined
  const n = c.denominazione?.trim() || [c.nome, c.cognome].filter(Boolean).join(' ').trim()
  return n || undefined
}

export function voceAttiva(r: RegistroAziende): VoceAzienda {
  return r.elenco.find((v) => v.id === r.attiva) ?? r.elenco[0]
}

export function aggiungiAzienda(r: RegistroAziende, nome: string, id = nuovoId()): { registro: RegistroAziende; voce: VoceAzienda } {
  const n = nome.trim()
  if (!n) throw new Error('Scrivi il nome della nuova azienda.')
  if (r.elenco.some((v) => v.nome.toLowerCase() === n.toLowerCase())) throw new Error(`Esiste già un'azienda chiamata “${n}”.`)
  const voce = { id, nome: n, file: `aziende/${id}/archivio.json` }
  return { registro: { attiva: id, elenco: [...r.elenco, voce] }, voce }
}

export function attivaAzienda(r: RegistroAziende, id: string): RegistroAziende {
  if (!r.elenco.some((v) => v.id === id)) throw new Error('Azienda non trovata.')
  return { ...r, attiva: id }
}

/** Il nome in elenco segue la ragione sociale dei "miei dati", quando c'è. */
export function aggiornaNome(r: RegistroAziende, id: string, a: Archivio): RegistroAziende {
  const n = nomeDaArchivio(a)
  if (!n || r.elenco.find((v) => v.id === id)?.nome === n) return r
  return { ...r, elenco: r.elenco.map((v) => (v.id === id ? { ...v, nome: n } : v)) }
}

/** Toglie l'azienda dall'elenco. Il file non si cancella qui: il chiamante lo mette da parte. */
export function rimuoviAzienda(r: RegistroAziende, id: string): RegistroAziende {
  if (r.elenco.length <= 1) throw new Error("Non puoi eliminare l'unica azienda.")
  const elenco = r.elenco.filter((v) => v.id !== id)
  return { attiva: r.attiva === id ? elenco[0].id : r.attiva, elenco }
}

/**
 * Archivio di una nuova azienda. Se richiesto riprende dalle impostazioni dell'azienda attuale
 * piano dei conti, condizioni di pagamento, tipi documento e parametri; documenti, clienti,
 * articoli e numerazioni ripartono da zero.
 */
export function archivioNuovaAzienda(da: Archivio | null, copiaImpostazioni: boolean, copiaArticoli = false): Archivio {
  const a = archivioVuoto()
  if (da && copiaImpostazioni && da.impostazioni) a.impostazioni = structuredClone(da.impostazioni)
  if (da && copiaArticoli) a.articoli = structuredClone(da.articoli)
  return a
}
