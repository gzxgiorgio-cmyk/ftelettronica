import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import { CODICI_IVA } from '../src/core/codiciIva'
import { controllaFattura, codiceFiscaleValido, partitaIvaValida } from '../src/core/controlli'
import { euro, formatta } from '../src/core/decimali'
import { generaFattura } from '../src/core/generaXml'
import { validaXsd } from '../src/core/validazione'
import { base } from './esempi'

const SCHEMI = join(__dirname, '..', 'resources', 'xsd')

async function valida(xml: string) {
  const esito = await validaXsd(xml, SCHEMI)
  if (!esito.valida) console.error(esito.errori, xml)
  return esito
}

describe('fattura ordinaria con ritenuta', () => {
  const r = generaFattura(base())

  it('calcola IVA, ritenuta e netto', () => {
    expect(formatta(r.calcolo.imponibile)).toBe('1000.00')
    expect(formatta(r.calcolo.imposta)).toBe('220.00')
    expect(formatta(r.calcolo.totale)).toBe('1220.00')
    expect(formatta(r.calcolo.ritenuta!.importo)).toBe('200.00')
    expect(formatta(r.calcolo.netto)).toBe('1020.00')
    expect(r.calcolo.bollo).toBe(false)
  })

  it('scrive i campi principali e il nome file', () => {
    expect(r.nomeFile).toBe('ITRSSMRA80A01H501U_00001.xml')
    expect(r.xml).toContain('<TipoRitenuta>RT01</TipoRitenuta>')
    expect(r.xml).toContain('<Ritenuta>SI</Ritenuta>')
    expect(r.xml).toContain('<ImportoPagamento>1020.00</ImportoPagamento>')
    expect(r.xml).toContain('<IBAN>IT60X0542811101000000123456</IBAN>')
  })

  it('è valida secondo lo schema XSD', async () => {
    expect((await valida(r.xml)).valida).toBe(true)
  })

  it('senza sostituto d\'imposta non c\'è ritenuta', () => {
    const r2 = generaFattura(base({}, {}, { sostitutoImposta: false }))
    expect(r2.calcolo.ritenuta).toBeUndefined()
    expect(r2.xml).not.toContain('Ritenuta')
  })
})

describe('regime forfetario e bollo', () => {
  const forf = (importo: string, data = '2026-11-30') =>
    base(
      { data, righe: [{ descrizione: 'Sviluppo sito', prezzoUnitario: importo, codiceIva: '00-FORF' }] },
      { regimeFiscale: 'RF19', ritenuta: undefined, addebitaBollo: true },
    )

  it('sopra 77,47 euro applica il bollo e aggiunge il rimborso', async () => {
    const r = generaFattura(forf('500'))
    expect(r.calcolo.bollo).toBe(true)
    expect(r.xml).toContain('<BolloVirtuale>SI</BolloVirtuale>')
    expect(r.xml).toContain('Rimborso imposta di bollo')
    expect(formatta(r.calcolo.totale)).toBe('502.00')
    expect(r.calcolo.riepiloghi.map((g) => g.natura)).toEqual(['N2.2', 'N1'])
    expect((await valida(r.xml)).valida).toBe(true)
  })

  it('sotto soglia non applica il bollo', () => {
    const r = generaFattura(forf('77.47'))
    expect(r.calcolo.bollo).toBe(false)
    expect(r.xml).not.toContain('DatiBollo')
  })

  it('usa il riferimento normativo giusto per data', () => {
    expect(generaFattura(forf('500')).xml).toContain('L. 190/2014')
    expect(generaFattura(forf('500', '2027-01-15')).xml).toContain('D.Lgs. 117/2026')
  })

  it('il bollo si può forzare o escludere', () => {
    const d = forf('50')
    d.fattura.bollo = 'si'
    expect(generaFattura(d).calcolo.bollo).toBe(true)
    d.fattura.righe[0].prezzoUnitario = '500'
    d.fattura.bollo = 'no'
    expect(generaFattura(d).calcolo.bollo).toBe(false)
  })
})

describe('calcoli', () => {
  it('arrotonda correttamente righe e imposte', () => {
    const r = generaFattura(
      base({
        righe: [
          { descrizione: 'A', quantita: '3', prezzoUnitario: '0.333', codiceIva: '22-ORD' },
          { descrizione: 'B', quantita: '1.5', prezzoUnitario: '10.10', codiceIva: '10-RID' },
          { descrizione: 'C', quantita: '2', prezzoUnitario: '0.1', codiceIva: '22-ORD' },
        ],
      }),
    )
    expect(r.calcolo.righe.map((x) => formatta(x.prezzoTotale))).toEqual(['1.00', '15.15', '0.20'])
    const g22 = r.calcolo.riepiloghi.find((g) => g.aliquota === '22.00')!
    expect(formatta(g22.imponibile)).toBe('1.20')
    expect(formatta(g22.imposta)).toBe('0.26')
    const g10 = r.calcolo.riepiloghi.find((g) => g.aliquota === '10.00')!
    expect(formatta(g10.imposta)).toBe('1.52') // 1.515 -> 1.52
    expect(euro(r.calcolo.totale)).toBe('18,13')
  })
})

describe('tabella codici IVA', () => {
  it('i codici brevi sono unici e iniziano con l\'aliquota', () => {
    const codici = CODICI_IVA.map((c) => c.codice)
    expect(new Set(codici).size).toBe(codici.length)
    for (const c of CODICI_IVA) {
      expect(Number(c.codice.slice(0, 2))).toBe(Number(c.aliquota))
      if (Number(c.aliquota) === 0) expect(c.natura).toBeTruthy()
      for (const rif of [c.rif2026, c.rif2027]) if (rif) expect(rif.length).toBeLessThanOrEqual(100)
    }
  })

  it('ogni codice produce un XML valido, prima e dopo il 2027', async () => {
    for (const data of ['2026-11-30', '2027-01-15']) {
      const r = generaFattura(
        base({
          data,
          righe: CODICI_IVA.map((c) => ({ descrizione: `Prova ${c.codice}`, quantita: '1', prezzoUnitario: '100', codiceIva: c.codice })),
        }),
      )
      expect((await valida(r.xml)).valida).toBe(true)
    }
  })
})

describe('validazione', () => {
  it('lo schema ufficiale 1.2.4 accetta il regime RF21 (2027)', async () => {
    const d = base({ data: '2027-01-15', righe: [{ descrizione: 'Attività', prezzoUnitario: '100', codiceIva: '00-FORF' }] }, { regimeFiscale: 'RF21', ritenuta: undefined })
    expect((await valida(generaFattura(d).xml)).valida).toBe(true)
  })

  it('lo schema segnala un CAP sbagliato', async () => {
    const d = base()
    d.cliente.sede.cap = '201'
    const esito = await validaXsd(generaFattura(d).xml, SCHEMI)
    expect(esito.valida).toBe(false)
    expect(esito.errori[0].messaggio).toContain('CAP')
  })

  it('i controlli trovano partita IVA e codice fiscale errati', () => {
    expect(partitaIvaValida('01234567897')).toBe(true)
    expect(partitaIvaValida('01234567890')).toBe(false)
    expect(codiceFiscaleValido('RSSMRA80A01H501U')).toBe(true)
    expect(codiceFiscaleValido('RSSMRA80A01H501X')).toBe(false)
    const d = base({}, { partitaIva: '01234567890' })
    expect(controllaFattura(d).some((p) => p.campo === 'cedente.partitaIva')).toBe(true)
    expect(controllaFattura(base()).filter((p) => p.livello === 'errore')).toEqual([])
  })

  it('caratteri non Latin-1 vengono convertiti', async () => {
    const d = base({ causale: 'Saldo “progetto” – 100 €' })
    const r = generaFattura(d)
    expect(r.xml).toContain('Saldo "progetto" - 100 EUR')
    expect((await valida(r.xml)).valida).toBe(true)
  })
})

describe('cassa previdenziale, sconti e note di credito', () => {
  it('forfetario con rivalsa INPS 4% soggetta a ritenuta', async () => {
    const d = base(
      { righe: [{ descrizione: 'Consulenza', prezzoUnitario: '1000', codiceIva: '00-FORF' }] },
      { regimeFiscale: 'RF19', cassa: { tipo: 'TC22', aliquota: '4.00', soggettoRitenuta: true } },
    )
    const r = generaFattura(d)
    expect(formatta(r.calcolo.cassa!.importo)).toBe('40.00')
    expect(r.calcolo.cassa!.codice.codice).toBe('00-FORF')
    expect(formatta(r.calcolo.ritenuta!.imponibile)).toBe('1040.00')
    expect(formatta(r.calcolo.totale)).toBe('1040.00')
    expect(r.calcolo.bollo).toBe(true)
    expect(r.xml).toContain('<TipoCassa>TC22</TipoCassa>')
    expect((await valida(r.xml)).valida).toBe(true)
  })

  it('Inarcassa 4% con IVA 22%, non soggetta a ritenuta', async () => {
    const d = base({}, { cassa: { tipo: 'TC04', aliquota: '4.00', soggettoRitenuta: false } })
    const r = generaFattura(d)
    // 1000 + 40 cassa = 1040 imponibile, IVA 228.80
    expect(formatta(r.calcolo.imponibile)).toBe('1040.00')
    expect(formatta(r.calcolo.imposta)).toBe('228.80')
    expect(formatta(r.calcolo.ritenuta!.importo)).toBe('200.00')
    expect(formatta(r.calcolo.netto)).toBe('1068.80')
    expect((await valida(r.xml)).valida).toBe(true)
  })

  it('sconto percentuale sulla riga', async () => {
    const r = generaFattura(base({ righe: [{ descrizione: 'X', quantita: '3', prezzoUnitario: '33.33', sconto: '10', codiceIva: '22-ORD' }] }))
    expect(formatta(r.calcolo.righe[0].prezzoTotale)).toBe('89.99') // 99.99 * 0.9 = 89.991
    expect(r.xml).toContain('<Percentuale>10.00</Percentuale>')
    expect((await valida(r.xml)).valida).toBe(true)
  })

  it('nota di credito collegata alla fattura', async () => {
    const r = generaFattura(base({ tipoDocumento: 'TD04', collegata: { numero: '1/2026', data: '2026-11-30' } }))
    expect(r.xml).toContain('<IdDocumento>1/2026</IdDocumento>')
    expect((await valida(r.xml)).valida).toBe(true)
  })
})

describe('copia di cortesia', () => {
  it('contiene dati, totali e avviso di non validità fiscale', async () => {
    const { copiaCortesia } = await import('../src/core/copiaCortesia')
    const d = base({ righe: [{ descrizione: 'Consulenza <web>', quantita: '2', prezzoUnitario: '100', sconto: '10', codiceIva: '22-ORD' }] })
    const r = generaFattura(d)
    const html = copiaCortesia(d, r.calcolo)
    expect(html).toContain('Consulenza &lt;web&gt;')
    expect(html).toContain('219,60') // 180 + 22% IVA
    expect(html).toContain('Ritenuta')
    expect(html).toContain('priva di valore fiscale')
  })
})

describe('codice articolo nelle righe', () => {
  it('va in CodiceArticolo (INTERNO) prima della descrizione e resta valido', async () => {
    const d = base()
    d.fattura.righe[0].codiceArticolo = 'VT-M8'
    const { xml } = generaFattura(d)
    expect(xml).toMatch(/<NumeroLinea>1<\/NumeroLinea>\s*<CodiceArticolo>\s*<CodiceTipo>INTERNO<\/CodiceTipo>\s*<CodiceValore>VT-M8<\/CodiceValore>\s*<\/CodiceArticolo>\s*<Descrizione>/)
    expect((await valida(xml)).valida).toBe(true)
  })
})
