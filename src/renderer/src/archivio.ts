import { createContext, useContext } from 'react'
import type { Archivio } from '../../core/archivio'
import type { Fattura } from '../../core/tipi'
import type { Pagina } from './App'

/** Fattura precompilata da aprire in "Nuova fattura" (duplicato o nota di credito). */
export interface Bozza {
  clienteId?: string
  fattura: Fattura
}

interface Ctx {
  archivio: Archivio
  aggiorna: (a: Archivio) => Promise<void>
  vai: (p: Pagina) => void
  bozza: Bozza | null
  apriBozza: (b: Bozza | null) => void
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
