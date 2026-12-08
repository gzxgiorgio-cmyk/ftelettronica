// Utenti con login: ognuno vede solo le aziende che gli sono assegnate.
// Gira solo nel processo principale (usa node:crypto); il resto dell'app ne importa solo i tipi.
import { randomBytes, scryptSync, timingSafeEqual } from 'node:crypto'
import { nuovoId } from './archivio'
import { RegistroAziende } from './aziende'

export interface Utente {
  id: string
  nome: string
  sale: string
  hash: string
  amministratore: boolean
  /** Aziende visibili. L'amministratore le vede tutte. */
  aziende: string[]
  /** Ultima azienda usata: si riapre al login successivo. */
  ultimaAzienda?: string
}

export interface RegistroUtenti {
  utenti: Utente[]
}

/** Quello che l'interfaccia sa di un utente: mai sale e hash. */
export interface UtentePubblico {
  id: string
  nome: string
  amministratore: boolean
  aziende: string[]
}

export const pubblico = (u: Utente): UtentePubblico => ({ id: u.id, nome: u.nome, amministratore: u.amministratore, aziende: [...u.aziende] })

const LUNGHEZZA_MINIMA = 6

function controllaPassword(p: string) {
  if (p.length < LUNGHEZZA_MINIMA) throw new Error(`La password deve avere almeno ${LUNGHEZZA_MINIMA} caratteri.`)
}

function controllaNome(r: RegistroUtenti, nome: string, tranne?: string): string {
  const n = nome.trim()
  if (!n) throw new Error("Scrivi il nome dell'utente.")
  if (r.utenti.some((u) => u.id !== tranne && u.nome.toLowerCase() === n.toLowerCase())) throw new Error(`Esiste già un utente “${n}”.`)
  return n
}

function cifra(password: string, sale = randomBytes(16).toString('hex')) {
  return { sale, hash: scryptSync(password.normalize('NFC'), sale, 64).toString('hex') }
}

export function verificaPassword(u: Utente, password: string): boolean {
  const atteso = Buffer.from(u.hash, 'hex')
  const dato = scryptSync(password.normalize('NFC'), u.sale, 64)
  return atteso.length === dato.length && timingSafeEqual(atteso, dato)
}

export function accedi(r: RegistroUtenti, nome: string, password: string): Utente {
  const u = r.utenti.find((x) => x.nome.toLowerCase() === nome.trim().toLowerCase())
  // Stesso messaggio per nome o password sbagliati.
  if (!u || !verificaPassword(u, password)) throw new Error('Nome utente o password non corretti.')
  return u
}

export function aggiungiUtente(
  r: RegistroUtenti,
  dati: { nome: string; password: string; amministratore: boolean; aziende: string[] },
  id = nuovoId(),
): { registro: RegistroUtenti; utente: Utente } {
  const nome = controllaNome(r, dati.nome)
  controllaPassword(dati.password)
  // Il primo utente è sempre amministratore.
  const utente: Utente = { id, nome, ...cifra(dati.password), amministratore: dati.amministratore || r.utenti.length === 0, aziende: [...dati.aziende] }
  return { registro: { utenti: [...r.utenti, utente] }, utente }
}

export function modificaUtente(
  r: RegistroUtenti,
  id: string,
  dati: { nome?: string; password?: string; amministratore?: boolean; aziende?: string[] },
): RegistroUtenti {
  const u = r.utenti.find((x) => x.id === id)
  if (!u) throw new Error('Utente non trovato.')
  const nuovo: Utente = { ...u }
  if (dati.nome !== undefined) nuovo.nome = controllaNome(r, dati.nome, id)
  if (dati.password) {
    controllaPassword(dati.password)
    Object.assign(nuovo, cifra(dati.password))
  }
  if (dati.amministratore !== undefined) nuovo.amministratore = dati.amministratore
  if (dati.aziende) nuovo.aziende = [...dati.aziende]
  const utenti = r.utenti.map((x) => (x.id === id ? nuovo : x))
  if (!utenti.some((x) => x.amministratore)) throw new Error('Deve restare almeno un amministratore.')
  return { utenti }
}

export function eliminaUtente(r: RegistroUtenti, id: string, chiEliminaId: string): RegistroUtenti {
  if (id === chiEliminaId) throw new Error('Non puoi eliminare te stesso.')
  const utenti = r.utenti.filter((x) => x.id !== id)
  if (!utenti.some((x) => x.amministratore)) throw new Error('Deve restare almeno un amministratore.')
  return { utenti }
}

export function puoVedere(u: Utente | UtentePubblico, idAzienda: string): boolean {
  return u.amministratore || u.aziende.includes(idAzienda)
}

/** Elenco aziende come lo vede l'utente: solo le sue, con l'azienda attiva tra queste (o nessuna). */
export function aziendeDi(u: Utente, r: RegistroAziende): RegistroAziende {
  const elenco = r.elenco.filter((v) => puoVedere(u, v.id))
  const preferita = [u.ultimaAzienda, r.attiva].find((id) => id && elenco.some((v) => v.id === id))
  return { attiva: preferita ?? elenco[0]?.id ?? '', elenco }
}

/** Quando un'azienda viene eliminata, nessuno la vede più. */
export function togliAzienda(r: RegistroUtenti, idAzienda: string): RegistroUtenti {
  return {
    utenti: r.utenti.map((u) => ({
      ...u,
      aziende: u.aziende.filter((a) => a !== idAzienda),
      ultimaAzienda: u.ultimaAzienda === idAzienda ? undefined : u.ultimaAzienda,
    })),
  }
}

export function modificaUtenteUltima(r: RegistroUtenti, id: string, idAzienda: string): RegistroUtenti {
  return { utenti: r.utenti.map((u) => (u.id === id ? { ...u, ultimaAzienda: idAzienda } : u)) }
}
