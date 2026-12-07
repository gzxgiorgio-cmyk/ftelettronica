import { describe, expect, it } from 'vitest'
import { FatturaArchiviata } from '../src/core/archivio'
import { dec, formatta } from '../src/core/decimali'
import { aperta, chiudiPerIntero, registraIncasso, residuo, riapri, scadenzaIniziale, scadenzario, stato } from '../src/core/scadenze'
import { base } from './esempi'

describe('scadenze', () => {
  const s0 = scadenzaIniziale(dec('1020'), '2026-12-30')

  it('incasso parziale aggiorna il residuo', () => {
    const s1 = registraIncasso(s0, '400', '2026-12-10')
    expect(formatta(residuo(s1))).toBe('620.00')
    expect(stato(s1, '2026-12-15')).toBe('parziale')
    expect(stato(s1, '2027-01-05')).toBe('scaduta')
    const s2 = registraIncasso(s1, '620', '2026-12-20')
    expect(aperta(s2)).toBe(false)
  })

  it('non si può incassare più del residuo', () => {
    expect(() => registraIncasso(s0, '2000', '2026-12-10')).toThrow(/supera il residuo/)
    expect(() => registraIncasso(s0, '0', '2026-12-10')).toThrow()
  })

  it('chiusura per intero e riapertura', () => {
    const s1 = chiudiPerIntero(registraIncasso(s0, '100', '2026-12-01'), '2026-12-05')
    expect(aperta(s1)).toBe(false)
    expect(s1.incassi.map((i) => i.importo)).toEqual(['100.00', '920.00'])
    const s2 = riapri(s1, true)
    expect(formatta(residuo(s2))).toBe('920.00')
  })

  it('lo scadenzario elenca solo le aperte, in ordine di data', () => {
    const f = (id: string, data: string, chiusa = false): FatturaArchiviata => {
      const s = scadenzaIniziale(dec('100'), data)
      return { id, dati: base(), nomeFile: '', xml: '', creataIl: '', totale: '100', netto: '100', scadenze: [chiusa ? chiudiPerIntero(s, data) : s] }
    }
    const voci = scadenzario([f('a', '2027-02-01'), f('b', '2027-01-01'), f('c', '2027-01-15', true)], '2026-12-07')
    expect(voci.map((v) => v.fattura.id)).toEqual(['b', 'a'])
    expect(voci[0].cliente).toBe('Acme S.r.l.')
  })
})

describe('report incassi', () => {
  it('più incassi parziali in date diverse, con conto dalla modalità', async () => {
    const { reportIncassi, reportIncassiCsv, registraIncasso, scadenzaIniziale, eliminaIncasso, residuo } = await import('../src/core/scadenze')
    const { dec, formatta } = await import('../src/core/decimali')
    const { base } = await import('./esempi')
    let s = scadenzaIniziale(dec('1000'), '2026-11-30')
    s = registraIncasso(s, '300', '2026-11-10', undefined, undefined, 'MP01')
    s = registraIncasso(s, '500', '2026-12-05', 'acconto', '1901010003', 'MP05')
    expect(formatta(residuo(s))).toBe('200.00')
    const f = { id: 'f', dati: base(), nomeFile: '', xml: '', creataIl: '', totale: '1000', netto: '1000', scadenze: [s] }
    const voci = reportIncassi([f], '2026-11-01', '2026-12-31', (mp) => (mp === 'MP01' ? '190303' : undefined))
    expect(voci.map((v) => [v.data, formatta(v.importo), v.modalita, v.conto])).toEqual([
      ['2026-11-10', '300.00', 'MP01', '190303'],
      ['2026-12-05', '500.00', 'MP05', '1901010003'],
    ])
    expect(reportIncassi([f], '2026-12-01', '2026-12-31')).toHaveLength(1)
    expect(reportIncassiCsv(voci)).toContain('05/12/2026;Acme S.r.l.;')
    expect(formatta(residuo(eliminaIncasso(s, s.incassi[0].id)))).toBe('500.00')
    expect(() => registraIncasso(s, '10', '')).toThrow()
  })
})
