import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import { controllaValore, elencoCampi, leggiSchema, trovaCampo, unisciCampi } from '../src/core/campiAvanzati'
import { generaFattura } from '../src/core/generaXml'
import { validaXsd } from '../src/core/validazione'
import { base } from './esempi'

const SCHEMI = join(__dirname, '..', 'resources', 'xsd')
const schema = leggiSchema(readFileSync(join(SCHEMI, 'Schema_VFPR12_v1.2.4.xsd'), 'utf8'))
const valida = async (xml: string) => {
  const e = await validaXsd(xml, SCHEMI)
  if (!e.valida) console.error(e.errori)
  return e.valida
}

describe('albero dei campi dallo schema', () => {
  it('numerazione come nelle specifiche tecniche', () => {
    const nome = (n: string) => trovaCampo(schema, n)?.nome
    expect(nome('1.2.1.3.1')).toBe('Denominazione')
    expect(nome('1.4.4')).toBe('RappresentanteFiscale')
    expect(nome('2.1.1.11')).toBe('Causale')
    expect(nome('2.1.2')).toBe('DatiOrdineAcquisto')
    expect(nome('2.1.3.2')).toBe('IdDocumento')
    expect(nome('2.1.3.6')).toBe('CodiceCUP')
    expect(nome('2.1.3.7')).toBe('CodiceCIG')
    expect(nome('2.1.8')).toBe('DatiDDT')
    expect(nome('2.2.1.16.4')).toBe('RiferimentoData')
    expect(nome('2.4.2.13')).toBe('IBAN')
    expect(nome('2.5.1')).toBe('NomeAttachment')
    expect(elencoCampi(schema).length).toBeGreaterThan(250)
  })

  it('controllo dei valori con i vincoli dello schema', () => {
    expect(controllaValore(trovaCampo(schema, '2.1.3.2')!, 'CONTRATTO-2026/15')).toBeNull()
    expect(controllaValore(trovaCampo(schema, '2.1.3.3')!, '15/03/2026')).toMatch(/AAAA-MM-GG/)
    expect(controllaValore(trovaCampo(schema, '2.1.1.12')!, 'NO')).toMatch(/Valori ammessi: SI/)
    expect(controllaValore(trovaCampo(schema, '2.1.3.2')!, 'x'.repeat(21))).toMatch(/Formato/)
    expect(controllaValore(trovaCampo(schema, '2.1.3')!, 'x')).toMatch(/blocco/)
  })
})

describe('campi avanzati nell’XML', () => {
  it('documento e righe: posizione corretta, gruppi e validazione XSD', async () => {
    const d = base({
      campiAggiuntivi: [
        { numero: '2.1.3.2', valore: 'CONTR-15', gruppo: 1 },
        { numero: '2.1.3.3', valore: '2026-03-15', gruppo: 1 },
        { numero: '2.1.3.7', valore: 'Z1234567AB', gruppo: 1 },
        { numero: '2.1.3.2', valore: 'CONTR-16', gruppo: 2 },
        { numero: '2.1.2.2', valore: 'ORD-99' },
        { numero: '2.1.1.11', valore: 'Seconda causale con città' },
        { numero: '1.4.1.3.4', valore: 'Spett.le' },
      ],
    })
    d.fattura.righe[0].campiAggiuntivi = [
      { numero: '2.2.1.16.1', valore: 'COMMESSA' },
      { numero: '2.2.1.16.2', valore: 'C-2026-7' },
      { numero: '2.2.1.7', valore: '2026-11-01' },
      { numero: '2.2.1.8', valore: '2026-11-30' },
    ]
    const r = generaFattura(d, { schema })
    const xml = r.xml.replace(/>\s+</g, '><')
    // DatiOrdineAcquisto prima di DatiContratto, entrambi dopo DatiGeneraliDocumento
    const i = (s: string) => xml.indexOf(s)
    expect(i('</DatiGeneraliDocumento>')).toBeLessThan(i('<DatiOrdineAcquisto>'))
    expect(i('<DatiOrdineAcquisto>')).toBeLessThan(i('<DatiContratto>'))
    expect(xml.match(/<DatiContratto>/g)!.length).toBe(2)
    expect(xml).toMatch(/<DatiContratto><IdDocumento>CONTR-15<\/IdDocumento><Data>2026-03-15<\/Data><CodiceCIG>Z1234567AB<\/CodiceCIG><\/DatiContratto>/)
    expect(xml).toContain('<Causale>Seconda causale con città</Causale>')
    expect(xml).toMatch(/<Cognome>[^<]*<\/Cognome><Titolo>Spett.le<\/Titolo>|<Denominazione>[^<]*<\/Denominazione><Titolo>Spett.le<\/Titolo>/)
    expect(xml).toMatch(/<Quantita>[^<]*<\/Quantita>(<UnitaMisura>[^<]*<\/UnitaMisura>)?<DataInizioPeriodo>2026-11-01<\/DataInizioPeriodo><DataFinePeriodo>2026-11-30<\/DataFinePeriodo><PrezzoUnitario>/)
    expect(xml).toMatch(/<AltriDatiGestionali><TipoDato>COMMESSA<\/TipoDato><RiferimentoTesto>C-2026-7<\/RiferimentoTesto><\/AltriDatiGestionali><\/DettaglioLinee>/)
    expect(await valida(r.xml)).toBe(true)
  })

  it('valori non validi e campi di riga sul documento vengono rifiutati', () => {
    expect(() => generaFattura(base({ campiAggiuntivi: [{ numero: '2.1.3.3', valore: 'ieri' }] }), { schema })).toThrow(/2\.1\.3\.3 Data/)
    expect(() => generaFattura(base({ campiAggiuntivi: [{ numero: '2.2.1.16.1', valore: 'X' }] }), { schema })).toThrow(/singola riga/)
    expect(() => generaFattura(base({ campiAggiuntivi: [{ numero: '2.1.3.2', valore: 'X' }] }))).toThrow(/schema/)
  })

  it('predefiniti di cliente e tipo documento, sostituiti dal documento', () => {
    const c = unisciCampi(
      [{ numero: '2.1.3.2', valore: 'DA-CLIENTE' }, { numero: '2.1.3.7', valore: 'CIG-CLIENTE' }],
      [{ numero: '2.1.3.2', valore: 'DAL-DOCUMENTO' }],
    )
    expect(c).toEqual([{ numero: '2.1.3.7', valore: 'CIG-CLIENTE' }, { numero: '2.1.3.2', valore: 'DAL-DOCUMENTO' }])
  })
})

describe('campi obbligatori dei blocchi nuovi', () => {
  it('segnala il campo obbligatorio mancante', () => {
    expect(() => generaFattura(base({ campiAggiuntivi: [{ numero: '2.1.2.7', valore: 'Z1234567AB' }] }), { schema })).toThrow(/2\.1\.2 DatiOrdineAcquisto manca 2\.1\.2\.2 IdDocumento/)
  })
})
