import { describe, expect, it } from 'vitest'
import { Archivio, FatturaArchiviata, archivioVuoto, numeroGiaUsato, prossimoNumero } from '../src/core/archivio'
import { base } from './esempi'

const fattura = (numero: string, data: string, tipo = 'TD01', sezionale?: string): FatturaArchiviata => ({
  id: numero + data + (sezionale ?? ''),
  dati: base({ numero, data, tipoDocumento: tipo, sezionale }),
  nomeFile: '', xml: '', creataIl: '', totale: '0', netto: '0', scadenze: [],
})

describe('numerazione e sezionali', () => {
  const a: Archivio = {
    ...archivioVuoto(),
    sezionali: [{ codice: 'A', descrizione: 'Attività secondaria' }],
    fatture: [
      fattura('1/2026', '2026-01-10'),
      fattura('2/2026', '2026-02-10', 'TD04'), // nota di credito sullo stesso registro
      fattura('1/A/2026', '2026-03-01', 'TD01', 'A'),
      fattura('7/2025', '2025-12-31'),
    ],
  }

  it('fatture e note di credito condividono la numerazione del registro principale', () => {
    expect(prossimoNumero(a, '2026-12-07')).toBe('3/2026')
  })

  it('ogni sezionale ha la sua numerazione', () => {
    expect(prossimoNumero(a, '2026-12-07', 'A')).toBe('2/A/2026')
    expect(prossimoNumero(a, '2026-12-07', 'B')).toBe('1/B/2026')
  })

  it('la numerazione riparte ogni anno', () => {
    expect(prossimoNumero(a, '2027-01-02')).toBe('1/2027')
  })

  it('riconosce i numeri già usati nello stesso registro e anno', () => {
    expect(numeroGiaUsato(a, '2/2026', '2026-06-01')).toBe(true)
    expect(numeroGiaUsato(a, '1/A/2026', '2026-06-01', 'A')).toBe(true)
    expect(numeroGiaUsato(a, '1/A/2026', '2026-06-01')).toBe(false)
    expect(numeroGiaUsato(a, '1/2026', '2027-01-05')).toBe(false)
  })
})
