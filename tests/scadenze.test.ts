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
