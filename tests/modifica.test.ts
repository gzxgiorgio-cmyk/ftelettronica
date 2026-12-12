import { describe, expect, it } from 'vitest'
import { Archivio, FatturaArchiviata, Scadenza, archivioVuoto, impostaContoRicavo, numeroGiaUsato, riportaIncassi, sostituisciFattura } from '../src/core/archivio'
import { primaNota } from '../src/core/primaNota'
import { completaImpostazioni } from '../src/core/impostazioni'
import { base } from './esempi'

const fattura = (id: string, numero: string, righe = [{ descrizione: 'A', prezzoUnitario: '100', codiceIva: '22-ORD' }]): FatturaArchiviata => ({
  id,
  dati: base({ numero, data: '2026-03-01', righe }),
  nomeFile: '', xml: '<xml/>', creataIl: '2026-03-01T10:00:00Z', totale: '122.00', netto: '122.00', scadenze: [],
})
const scad = (id: string, importo: string, incassi: string[] = []): Scadenza => ({
  id, data: '2026-04-30', importo, incassi: incassi.map((v, i) => ({ id: id + i, data: '2026-04-01', importo: v })),
})

describe('modifica di una fattura emessa', () => {
  const a: Archivio = { ...archivioVuoto(), fatture: [fattura('a', '1/2026'), fattura('b', '2/2026')] }

  it('il numero della fattura in modifica non conta come doppione', () => {
    expect(numeroGiaUsato(a, '1/2026', '2026-03-01')).toBe(true)
    expect(numeroGiaUsato(a, '1/2026', '2026-03-01', undefined, 'a')).toBe(false)
    expect(numeroGiaUsato(a, '2/2026', '2026-03-01', undefined, 'a')).toBe(true)
  })

  it('sostituisce la fattura nella stessa posizione', () => {
    const nuova = { ...fattura('a', '1/2026'), totale: '244.00' }
    const r = sostituisciFattura(a, nuova)
    expect(r.fatture.map((f) => f.id)).toEqual(['a', 'b'])
    expect(r.fatture[0].totale).toBe('244.00')
  })

  it('riporta gli incassi già registrati sulle nuove scadenze', () => {
    const vecchie = [scad('s1', '50', ['50']), scad('s2', '50', ['10'])]
    // Una rata sola: tutti gli incassi finiscono lì.
    const una = riportaIncassi(vecchie, [scad('n1', '130')])
    expect(una).toHaveLength(1)
    expect(una[0].incassi.map((i) => i.importo)).toEqual(['50', '10'])
    expect(una[0].importo).toBe('130')
    // Due rate: ciascuna tiene i suoi incassi e il suo id.
    const due = riportaIncassi(vecchie, [scad('n1', '65'), scad('n2', '65')])
    expect(due.map((s) => s.id)).toEqual(['s1', 's2'])
    expect(due.map((s) => s.incassi.length)).toEqual([1, 1])
    expect(riportaIncassi(vecchie, [])).toEqual([])
  })
})

describe('conto di ricavo dalle fatture emesse', () => {
  const righe = [
    { descrizione: 'A', prezzoUnitario: '100', codiceIva: '22-ORD' },
    { descrizione: 'DDT n. 1', prezzoUnitario: '0', codiceIva: '22-ORD', commento: true },
    { descrizione: 'B', prezzoUnitario: '50', codiceIva: '22-ORD' },
  ]
  const a: Archivio = { ...archivioVuoto(), fatture: [fattura('a', '1/2026', righe)] }

  it('imposta il conto su una riga senza toccare XML e altre righe', () => {
    const r = impostaContoRicavo(a, 'a', 2, '471103')
    expect(r.fatture[0].dati.fattura.righe.map((x) => x.contoRicavo)).toEqual([undefined, undefined, '471103'])
    expect(r.fatture[0].xml).toBe('<xml/>')
    expect(a.fatture[0].dati.fattura.righe[2].contoRicavo).toBeUndefined()
  })

  it('imposta lo stesso conto su tutte le righe tranne i commenti, e lo toglie con il valore vuoto', () => {
    const r = impostaContoRicavo(a, 'a', null, '471103')
    expect(r.fatture[0].dati.fattura.righe.map((x) => x.contoRicavo)).toEqual(['471103', undefined, '471103'])
    const vuoto = impostaContoRicavo(r, 'a', 0, '')
    expect(vuoto.fatture[0].dati.fattura.righe[0].contoRicavo).toBeUndefined()
  })

  it('la prima nota usa il conto scelto', () => {
    const r = impostaContoRicavo(a, 'a', 2, '471103')
    const imp = completaImpostazioni(undefined)
    const mov = primaNota(r.fatture, imp.parametri, imp.pianoConti, '2026-01-01', '2026-12-31')
    const ricavi = mov.filter((m) => m.avere > 0n && (m.conto === '471103' || m.conto === imp.parametri.contoRicavi))
    expect(ricavi.map((m) => m.conto).sort()).toEqual([imp.parametri.contoRicavi, '471103'].sort())
  })
})
