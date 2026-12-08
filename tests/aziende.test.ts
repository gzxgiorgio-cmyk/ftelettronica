import { describe, expect, it } from 'vitest'
import { archivioVuoto } from '../src/core/archivio'
import { aggiornaNome, aggiungiAzienda, archivioNuovaAzienda, attivaAzienda, nomeDaArchivio, registroIniziale, rimuoviAzienda, voceAttiva } from '../src/core/aziende'
import { completaImpostazioni } from '../src/core/impostazioni'

describe('aziende', () => {
  it('i dati esistenti diventano la prima azienda, nello stesso file', () => {
    const r = registroIniziale('Rossi Srl')
    expect(voceAttiva(r)).toEqual({ id: 'principale', nome: 'Rossi Srl', file: 'archivio.json' })
  })

  it('aggiunge, attiva e rimuove', () => {
    let { registro: r, voce } = aggiungiAzienda(registroIniziale(), 'Bianchi Snc', 'b1')
    expect(r.attiva).toBe('b1')
    expect(voce.file).toBe('aziende/b1/archivio.json')
    expect(() => aggiungiAzienda(r, 'bianchi snc')).toThrow(/Esiste già/)
    expect(() => aggiungiAzienda(r, '  ')).toThrow()
    r = attivaAzienda(r, 'principale')
    expect(r.attiva).toBe('principale')
    r = rimuoviAzienda(r, 'principale')
    expect(r.attiva).toBe('b1')
    expect(() => rimuoviAzienda(r, 'b1')).toThrow(/unica/)
  })

  it('il nome segue la ragione sociale', () => {
    const a = { ...archivioVuoto(), cedente: { nome: 'Mario', cognome: 'Rossi' } } as never
    expect(nomeDaArchivio(a)).toBe('Mario Rossi')
    const r = registroIniziale()
    expect(aggiornaNome(r, 'principale', a).elenco[0].nome).toBe('Mario Rossi')
    expect(aggiornaNome(r, 'principale', archivioVuoto())).toBe(r)
  })

  it('la nuova azienda riprende solo le impostazioni (e gli articoli se richiesto)', () => {
    const da = { ...archivioVuoto(), impostazioni: completaImpostazioni(undefined), articoli: [{ id: 'x', codice: 'A', descrizione: 'Vite', prezzo: '1', codiceIva: '22-ORD' }], ultimoProgressivo: 9 }
    const n = archivioNuovaAzienda(da, true)
    expect(n.impostazioni).toEqual(da.impostazioni)
    expect(n.impostazioni).not.toBe(da.impostazioni)
    expect(n.articoli).toEqual([])
    expect(n.ultimoProgressivo).toBe(0)
    expect(archivioNuovaAzienda(da, false, true).articoli).toHaveLength(1)
    expect(archivioNuovaAzienda(da, false).impostazioni).toBeUndefined()
  })
})
