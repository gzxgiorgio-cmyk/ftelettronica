// Prima nota proposta: scritture contabili di fatture e incassi, esportabili in CSV per il gestionale.
import { FatturaArchiviata } from './archivio'
import { calcolaFattura } from './calcoli'
import { Dec, dec, formatta } from './decimali'
import { Conto, Parametri } from './impostazioni'

export interface Movimento {
  data: string
  registrazione: 'Fattura' | 'Nota di credito' | 'Incasso'
  documento: string
  conto: string
  descrizioneConto: string
  dare: Dec
  avere: Dec
  descrizione: string
}

export function contoCliente(f: FatturaArchiviata, p: Parametri): string {
  if (f.dati.cliente.conto) return f.dati.cliente.conto
  const paese = f.dati.cliente.idPaese || f.dati.cliente.sede.nazione || 'IT'
  return (paese === 'IT' ? p.contoClientiItalia : p.contoClientiEstero) ?? ''
}

export function primaNota(fatture: FatturaArchiviata[], p: Parametri, piano: Conto[], da: string, a: string): Movimento[] {
  const nomeConto = (c: string) => piano.find((x) => x.codice === c)?.descrizione ?? ''
  const mov: Movimento[] = []
  const push = (m: Omit<Movimento, 'descrizioneConto'>, descrizioneSeVuoto = '') => {
    if (m.dare === 0n && m.avere === 0n) return
    // Importi negativi: si scambiano dare e avere.
    let { dare, avere } = m
    if (dare < 0n || avere < 0n) [dare, avere] = [-avere, -dare]
    mov.push({ ...m, dare, avere, descrizioneConto: nomeConto(m.conto) || descrizioneSeVuoto })
  }

  for (const f of fatture) {
    const doc = f.dati.fattura
    if (doc.prefattura) continue
    const nome = f.dati.cliente.denominazione?.trim() || `${f.dati.cliente.nome ?? ''} ${f.dati.cliente.cognome ?? ''}`.trim()
    const clienteC = contoCliente(f, p)
    const numero = `${doc.numero} del ${doc.data.split('-').reverse().join('/')}`

    if (doc.data >= da && doc.data <= a) {
      const c = calcolaFattura(f.dati.cedente, f.dati.cliente, doc)
      const nota = doc.tipoDocumento === 'TD04'
      const segno = (v: Dec) => (nota ? -v : v)
      const reg = nota ? 'Nota di credito' : 'Fattura'
      const descr = `${reg} ${numero} - ${nome}`
      const base = { data: doc.data, registrazione: reg, documento: doc.numero, descrizione: descr } as const

      push({ ...base, conto: clienteC, dare: segno(c.totale), avere: 0n }, 'Clienti')
      // Ricavi per conto: righe escluse (N1) e cassa vanno sul conto rivalsa.
      const ricavi = new Map<string, Dec>()
      const aggiungi = (conto: string, v: Dec) => ricavi.set(conto, (ricavi.get(conto) ?? 0n) + v)
      for (const r of c.righe) {
        const conto = r.codice.natura === 'N1' ? (p.contoRivalsa ?? '') : r.riga.contoRicavo || p.contoRicavi || ''
        aggiungi(conto, r.prezzoTotale)
      }
      if (c.cassa) aggiungi(p.contoRivalsa ?? '', c.cassa.importo)
      for (const [conto, v] of ricavi) push({ ...base, conto, dare: 0n, avere: segno(v) }, 'Ricavi')
      push({ ...base, conto: p.contoIva ?? '', dare: 0n, avere: segno(c.imposta) }, 'IVA a debito')
      if (c.ritenuta) {
        push({ ...base, conto: p.contoRitenute ?? '', dare: segno(c.ritenuta.importo), avere: 0n, descrizione: `Ritenuta d'acconto - ${descr}` }, 'Ritenute subite')
        push({ ...base, conto: clienteC, dare: 0n, avere: segno(c.ritenuta.importo), descrizione: `Ritenuta d'acconto - ${descr}` }, 'Clienti')
      }
    }

    for (const s of f.scadenze) {
      for (const i of s.incassi) {
        if (i.data < da || i.data > a) continue
        const base = { data: i.data, registrazione: 'Incasso', documento: doc.numero, descrizione: `Incasso fattura ${numero} - ${nome}` } as const
        const v = dec(i.importo)
        push({ ...base, conto: i.conto ?? '', dare: v, avere: 0n }, 'Banca / cassa')
        push({ ...base, conto: clienteC, dare: 0n, avere: v }, 'Clienti')
      }
    }
  }
  return mov.sort((x, y) => x.data.localeCompare(y.data))
}

/** CSV per Excel italiano: separatore ";" e virgola decimale. */
export function primaNotaCsv(mov: Movimento[]): string {
  const q = (s: string) => (/[;"\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s)
  const n = (v: Dec) => (v === 0n ? '' : formatta(v).replace('.', ','))
  const righe = mov.map((m) =>
    [m.data.split('-').reverse().join('/'), m.registrazione, m.documento, m.conto, m.descrizioneConto, n(m.dare), n(m.avere), m.descrizione].map(q).join(';'),
  )
  return '﻿' + ['Data;Registrazione;Documento;Conto;Descrizione conto;Dare;Avere;Descrizione', ...righe].join('\r\n') + '\r\n'
}
