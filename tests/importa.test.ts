import { describe, expect, it } from 'vitest'
import { formatta } from '../src/core/decimali'
import { generaFattura } from '../src/core/generaXml'
import { estraiXml, leggiFattura } from '../src/core/leggiXml'
import { base } from './esempi'

const enc = (s: string) => new TextEncoder().encode(s)

describe('importazione XML', () => {
  it('rilegge una fattura creata dall’app e ottiene gli stessi totali', () => {
    const orig = base({
      righe: [
        { descrizione: 'Consulenza', quantita: '10', unitaMisura: 'ore', prezzoUnitario: '50', codiceIva: '22-ORD' },
        { descrizione: 'Corso di formazione città', quantita: '1', prezzoUnitario: '300', codiceIva: '00-ESE' },
      ],
    })
    const r = generaFattura(orig)
    const letto = leggiFattura(estraiXml(enc(r.xml)))
    expect(letto.formato).toBe('FPR12')
    const f = letto.fatture[0]
    expect(f.avvisi).toEqual([])
    expect(f.dati.cliente.denominazione).toBe('Acme S.r.l.')
    expect(f.dati.cliente.sostitutoImposta).toBe(true)
    expect(f.dati.fattura.righe.map((x) => x.codiceIva)).toEqual(['22-ORD', '00-ESE'])
    expect(f.dati.fattura.righe[1].descrizione).toBe('Corso di formazione città')
    expect(f.totaleDichiarato).toBe(formatta(r.calcolo.totale))
    expect(f.scadenze).toEqual([{ data: '2026-12-30', importo: formatta(r.calcolo.netto) }])
    // Rigenerando dai dati letti si ottiene lo stesso XML
    expect(generaFattura(f.dati).xml).toBe(r.xml)
  })

  it('riconosce il forfetario da regime e riferimento normativo', () => {
    const r = generaFattura(
      base({ righe: [{ descrizione: 'Sito', prezzoUnitario: '500', codiceIva: '00-FORF' }] }, { regimeFiscale: 'RF19', ritenuta: undefined }),
    )
    const f = leggiFattura(r.xml).fatture[0]
    expect(f.dati.fattura.righe[0].codiceIva).toBe('00-FORF')
    expect(f.dati.fattura.bollo).toBe('si')
  })

  it('segnala sconti di riga e differenze di totale', () => {
    const xml = generaFattura(base()).xml.replace('<PrezzoTotale>1000.00</PrezzoTotale>', '<PrezzoTotale>900.00</PrezzoTotale>')
    const f = leggiFattura(xml).fatture[0]
    expect(f.avvisi.join(' ')).toMatch(/Riga 1: sconto/)
    expect(f.dati.fattura.righe[0].prezzoUnitario).toBe('900.00')
  })

  it('estrae l’XML da un p7m (anche in base64)', () => {
    const xml = generaFattura(base()).xml
    const finto = '\x30\x80\x06\x09garbage' + xml + '\x00\x00firma'
    const bytes = Uint8Array.from(finto, (c) => c.charCodeAt(0))
    expect(leggiFattura(estraiXml(bytes)).fatture[0].dati.fattura.numero).toBe('1/2026')
    const b64 = btoa(finto)
    expect(leggiFattura(estraiXml(enc(b64))).fatture[0].dati.fattura.numero).toBe('1/2026')
  })

  it('rilegge cassa, sconti e fattura collegata', () => {
    const orig = base(
      { tipoDocumento: 'TD04', collegata: { numero: '1/2026', data: '2026-11-30' }, righe: [{ descrizione: 'X', quantita: '2', prezzoUnitario: '100', sconto: '15', codiceIva: '22-ORD' }] },
      { cassa: { tipo: 'TC22', aliquota: '4.00', soggettoRitenuta: true } },
    )
    const r = generaFattura(orig)
    const f = leggiFattura(r.xml).fatture[0]
    expect(f.avvisi).toEqual([])
    expect(f.dati.cedente.cassa).toEqual({ tipo: 'TC22', aliquota: '4.00', codiceIva: '22-ORD', soggettoRitenuta: true })
    expect(generaFattura(f.dati).xml).toBe(r.xml)
  })

  it('rifiuta file che non sono fatture', () => {
    expect(() => estraiXml(enc('<ciao/>'))).toThrow(/non contiene/)
  })
})
