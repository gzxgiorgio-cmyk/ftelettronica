// Scadenzario: rate da incassare, incassi parziali o totali, chiusura manuale.
import { FatturaArchiviata, Incasso, Scadenza, nuovoId } from './archivio'
import { Dec, dec, formatta, somma } from './decimali'

export function incassato(s: Scadenza): Dec {
  return somma(...s.incassi.map((i) => dec(i.importo)))
}

export function residuo(s: Scadenza): Dec {
  const r = dec(s.importo) - incassato(s)
  return r > 0n ? r : 0n
}

export function aperta(s: Scadenza): boolean {
  return !s.chiusaManualmente && residuo(s) > 0n
}

export type Stato = 'aperta' | 'parziale' | 'scaduta' | 'chiusa'

export function stato(s: Scadenza, oggi: string): Stato {
  if (!aperta(s)) return 'chiusa'
  if (s.data < oggi) return 'scaduta'
  return s.incassi.length > 0 ? 'parziale' : 'aperta'
}

/** Prima scadenza di una fattura appena creata: tutto il netto a pagare alla data di scadenza. */
export function scadenzaIniziale(netto: Dec, data: string): Scadenza {
  return { id: nuovoId(), data, importo: formatta(netto), incassi: [] }
}

/** Registra un incasso parziale. Se copre tutto il residuo, la scadenza risulta chiusa. */
export function registraIncasso(s: Scadenza, importo: string, data: string, nota?: string, conto?: string): Scadenza {
  const v = dec(importo)
  if (v <= 0n) throw new Error("L'importo incassato deve essere maggiore di zero.")
  if (v > residuo(s)) throw new Error(`L'importo supera il residuo di ${formatta(residuo(s))} euro.`)
  const inc: Incasso = { id: nuovoId(), data, importo: formatta(v), nota, conto }
  return { ...s, incassi: [...s.incassi, inc] }
}

/** Chiusura totale con il flag: registra come incassato tutto il residuo. */
export function chiudiPerIntero(s: Scadenza, data: string, conto?: string): Scadenza {
  const r = residuo(s)
  const conIncasso = r > 0n ? registraIncasso(s, formatta(r), data, 'Saldo', conto) : s
  return { ...conIncasso, chiusaManualmente: true }
}

/** Riapre una scadenza chiusa per errore, togliendo l'ultimo incasso se richiesto. */
export function riapri(s: Scadenza, annullaUltimoIncasso: boolean): Scadenza {
  return {
    ...s,
    chiusaManualmente: false,
    incassi: annullaUltimoIncasso ? s.incassi.slice(0, -1) : s.incassi,
  }
}

export interface VoceScadenzario {
  fattura: FatturaArchiviata
  scadenza: Scadenza
  cliente: string
  stato: Stato
  incassato: Dec
  residuo: Dec
}

export function scadenzario(fatture: FatturaArchiviata[], oggi: string, soloAperte = true): VoceScadenzario[] {
  const voci: VoceScadenzario[] = []
  for (const f of fatture) {
    const c = f.dati.cliente
    const nome = c.denominazione?.trim() || `${c.nome ?? ''} ${c.cognome ?? ''}`.trim()
    for (const s of f.scadenze) {
      if (soloAperte && !aperta(s)) continue
      voci.push({ fattura: f, scadenza: s, cliente: nome, stato: stato(s, oggi), incassato: incassato(s), residuo: residuo(s) })
    }
  }
  return voci.sort((a, b) => a.scadenza.data.localeCompare(b.scadenza.data))
}
