import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import { FatturaArchiviata } from '../src/core/archivio'
import { bozzaDifferita, ddtDaFatturare, Ddt, prossimoNumeroDdt } from '../src/core/ddt'
import { dec, formatta, scorpora, dividiInRate } from '../src/core/decimali'
import { generaFattura } from '../src/core/generaXml'
import { CONDIZIONI_PREDEFINITE, PARAMETRI_PREDEFINITI, PIANO_CONTI_PREDEFINITO, dateScadenza } from '../src/core/impostazioni'
import { primaNota, primaNotaCsv } from '../src/core/primaNota'
import { scadenzaIniziale, registraIncasso } from '../src/core/scadenze'
import { validaXsd } from '../src/core/validazione'
import { base, clienteAzienda } from './esempi'

const SCHEMI = join(__dirname, '..', 'resources', 'xsd')
const valida = async (xml: string) => {
  const e = await validaXsd(xml, SCHEMI)
  if (!e.valida) console.error(e.errori)
  return e.valida
}

describe('condizioni di pagamento', () => {
  const cond = (id: string) => CONDIZIONI_PREDEFINITE.find((c) => c.id === id)!
  it('fine mese e data fattura', () => {
    expect(dateScadenza(cond('rd'), '2026-11-15')).toEqual(['2026-11-15'])
    expect(dateScadenza(cond('30fm'), '2026-11-15')).toEqual(['2026-12-31'])
    expect(dateScadenza(cond('30-60-90fm'), '2026-11-30')).toEqual(['2026-12-31', '2027-01-31', '2027-02-28'])
    expect(dateScadenza(cond('rb-0-30fm'), '2026-11-15')).toEqual(['2026-11-30', '2026-12-31'])
    expect(dateScadenza(cond('60'), '2026-11-15')).toEqual(['2027-01-14'])
  })

  it('rate divise ai centesimi e scritte nell’XML', async () => {
    expect(dividiInRate(dec('100'), 3).map((v) => formatta(v))).toEqual(['33.33', '33.33', '33.34'])
    const d = base({ pagamento: { condizioni: 'TP02', modalita: 'MP12', rate: ['2026-12-31', '2027-01-31'] } })
    const r = generaFattura(d)
    expect(r.xml).toContain('<CondizioniPagamento>TP01</CondizioniPagamento>')
    expect(r.xml.match(/<DettaglioPagamento>/g)!.length).toBe(2)
    expect(r.calcolo.rate.map((x) => formatta(x.importo))).toEqual(['510.00', '510.00'])
    expect(await valida(r.xml)).toBe(true)
  })
})

describe('parametri documento', () => {
  it('scorporo IVA dal prezzo lordo', () => {
    expect(formatta(scorpora(dec('122'), dec('22')), 2, 8)).toBe('100.00')
    const r = generaFattura(base({ righe: [{ descrizione: 'X', prezzoUnitario: '10', ivaInclusa: true, codiceIva: '22-ORD' }] }, { ritenuta: undefined }))
    expect(formatta(r.calcolo.righe[0].prezzoUnitario, 2, 8)).toBe('8.19672131')
    expect(formatta(r.calcolo.totale)).toBe('10.00')
  })

  it('IVA per cassa, REA, albo, fax e PDF allegato superano lo schema', async () => {
    const d = base(
      { esigibilitaIva: 'D', senzaDatiPagamento: true },
      { fax: '0322111', rea: { ufficio: 'no', numero: '131137', inLiquidazione: false }, albo: { nome: 'Ingegneri', provincia: 'NO', numero: '123' } },
    )
    const r = generaFattura(d, { allegatoPdf: { nome: 'copia.pdf', base64: Buffer.from('%PDF-1.4 prova').toString('base64') } })
    expect(r.xml).toContain('<EsigibilitaIVA>D</EsigibilitaIVA>')
    expect(r.xml).toContain('<Ufficio>NO</Ufficio>')
    expect(r.xml).toContain('<StatoLiquidazione>LN</StatoLiquidazione>')
    expect(r.xml).not.toContain('DatiPagamento')
    expect(r.xml).toContain('<FormatoAttachment>PDF</FormatoAttachment>')
    expect(await valida(r.xml)).toBe(true)
  })

  it('bollo non applicato se la ditta è esente', () => {
    const d = base({ righe: [{ descrizione: 'X', prezzoUnitario: '500', codiceIva: '00-ESE' }] })
    expect(generaFattura(d).calcolo.bollo).toBe(true)
    expect(generaFattura(d, { esenteBollo: true }).calcolo.bollo).toBe(false)
  })

  it('dicitura inversione contabile per servizi a cliente UE', async () => {
    const cli = { idPaese: 'DE', partitaIva: '123456789', codiceDestinatario: 'XXXXXXX', sede: { indirizzo: 'Hauptstr. 1', cap: '10115', comune: 'Berlin', nazione: 'DE' } }
    const righe = [{ descrizione: 'Consulenza', prezzoUnitario: '100', codiceIva: '00-TERR' }]
    const r1 = generaFattura(base({ righe }, {}, cli))
    expect(r1.xml).toMatch(/<RiferimentoNormativo>Inversione contabile - /)
    const r2 = generaFattura(base({ righe, inversioneInAltriDati: true }, {}, cli))
    expect(r2.xml).toContain('<TipoDato>INVCONT</TipoDato>')
    expect(await valida(r1.xml)).toBe(true)
    expect(await valida(r2.xml)).toBe(true)
  })
})

describe('DDT e fattura differita', () => {
  const ddt = (id: string, numero: string, data: string, prezzo: string, fatturaId?: string): Ddt => ({
    id, numero, data, clienteId: 'c1', cliente: clienteAzienda, causaleTrasporto: 'Vendita', trasportoACura: 'Mittente', fatturaId,
    righe: [{ descrizione: 'Articolo ' + numero, quantita: '2', unitaMisura: 'pz', prezzoUnitario: prezzo, codiceIva: '22-ORD' }],
  })
  const elenco = [ddt('a', '1/2026', '2026-11-03', '10'), ddt('b', '2/2026', '2026-11-20', '15'), ddt('c', '3/2026', '2026-12-02', '5'), ddt('d', '4/2026', '2026-11-25', '7', 'f1')]

  it('numerazione e DDT da fatturare', () => {
    expect(prossimoNumeroDdt(elenco, '2026-12-10')).toBe('5/2026')
    expect(ddtDaFatturare(elenco, 'c1', '2026-11-30').map((d) => d.id)).toEqual(['a', 'b'])
  })

  it('TD24 con righe di commento, somma dei DDT e DatiDDT validi', async () => {
    const f = bozzaDifferita(ddtDaFatturare(elenco, 'c1', '2026-11-30'), { divisa: 'EUR', data: '2026-11-30', numero: '9/2026' }, true)
    const r = generaFattura({ ...base(), fattura: f })
    expect(f.ddtIds).toEqual(['a', 'b'])
    expect(formatta(r.calcolo.imponibile)).toBe('50.00')
    expect(r.calcolo.righe.map((x) => x.riga.descrizione)).toEqual(['DDT n. 1/2026 del 03/11/2026', 'Articolo 1/2026', 'DDT n. 2/2026 del 20/11/2026', 'Articolo 2/2026'])
    expect(r.xml).toContain('<NumeroDDT>1/2026</NumeroDDT>')
    expect(r.xml).toMatch(/<NumeroDDT>2\/2026<\/NumeroDDT>\s*<DataDDT>2026-11-20<\/DataDDT>\s*<RiferimentoNumeroLinea>3<\/RiferimentoNumeroLinea>\s*<RiferimentoNumeroLinea>4<\/RiferimentoNumeroLinea>/)
    expect(r.xml).toContain('<TipoDocumento>TD24</TipoDocumento>')
    expect(await valida(r.xml)).toBe(true)
  })
})

describe('prima nota', () => {
  it('fattura con ritenuta e incasso: dare = avere', () => {
    const d = base({ righe: [{ descrizione: 'X', prezzoUnitario: '1000', codiceIva: '22-ORD', contoRicavo: '471103' }] })
    const r = generaFattura(d)
    let s = scadenzaIniziale(r.calcolo.netto, '2026-12-30')
    s = registraIncasso(s, '1020', '2026-12-15')
    s = { ...s, incassi: s.incassi.map((i) => ({ ...i, conto: '1901010003' })) }
    const f: FatturaArchiviata = { id: 'f', dati: d, nomeFile: '', xml: '', creataIl: '', totale: '1220', netto: '1020', scadenze: [s] }
    const mov = primaNota([f], { ...PARAMETRI_PREDEFINITI, contoIva: '250101' }, PIANO_CONTI_PREDEFINITO, '2026-01-01', '2026-12-31')
    const dare = mov.reduce((t, m) => t + m.dare, 0n)
    const avere = mov.reduce((t, m) => t + m.avere, 0n)
    expect(dare).toBe(avere)
    expect(mov.map((m) => [m.conto, formatta(m.dare), formatta(m.avere)])).toEqual([
      ['110301', '1220.00', '0.00'],
      ['471103', '0.00', '1000.00'],
      ['250101', '0.00', '220.00'],
      ['350551', '200.00', '0.00'],
      ['110301', '0.00', '200.00'],
      ['1901010003', '1020.00', '0.00'],
      ['110301', '0.00', '1020.00'],
    ])
    const csv = primaNotaCsv(mov)
    expect(csv).toContain('30/11/2026;Fattura;1/2026;110301;Clienti terzi Italia;1220,00;;')
  })
})

describe('rilettura dei nuovi campi', () => {
  it('REA, rate, esigibilità e DDT tornano indietro', async () => {
    const { leggiFattura } = await import('../src/core/leggiXml')
    const d = base(
      { esigibilitaIva: 'D', pagamento: { condizioni: 'TP02', modalita: 'MP12', rate: ['2026-12-31', '2027-01-31'] } },
      { fax: '0322111', rea: { ufficio: 'NO', numero: '131137' } },
    )
    d.fattura.righe = [
      { descrizione: 'DDT n. 1/2026 del 03/11/2026', prezzoUnitario: '0', codiceIva: '22-ORD', commento: true, ddt: { numero: '1/2026', data: '2026-11-03' } },
      { descrizione: 'Pezzo', quantita: '2', prezzoUnitario: '10', codiceIva: '22-ORD', ddt: { numero: '1/2026', data: '2026-11-03' } },
    ]
    const r = generaFattura(d)
    const f = leggiFattura(r.xml).fatture[0]
    expect(f.dati.cedente.rea).toMatchObject({ ufficio: 'NO', numero: '131137' })
    expect(f.dati.cedente.fax).toBe('0322111')
    expect(f.dati.fattura.esigibilitaIva).toBe('D')
    expect(f.dati.fattura.pagamento?.rate).toEqual(['2026-12-31', '2027-01-31'])
    expect(f.dati.fattura.righe[0].commento).toBe(true)
    expect(f.dati.fattura.righe[1].ddt).toEqual({ numero: '1/2026', data: '2026-11-03' })
    expect(f.scadenze.length).toBe(2)
  })
})
