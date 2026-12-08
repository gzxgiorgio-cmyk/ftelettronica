import { describe, expect, it } from 'vitest'
import { aggiungiAzienda, registroIniziale } from '../src/core/aziende'
import { accedi, aggiungiUtente, aziendeDi, eliminaUtente, modificaUtente, modificaUtenteUltima, pubblico, togliAzienda, verificaPassword } from '../src/core/utenti'

describe('utenti', () => {
  const base = () => {
    let r = aggiungiUtente({ utenti: [] }, { nome: 'Giorgio', password: 'segreta1', amministratore: false, aziende: [] }, 'a').registro
    r = aggiungiUtente(r, { nome: 'Anna', password: 'annapass', amministratore: false, aziende: ['b1'] }, 'b').registro
    return r
  }

  it('il primo utente è amministratore e la password non è salvata in chiaro', () => {
    const r = base()
    expect(r.utenti[0].amministratore).toBe(true)
    expect(r.utenti[1].amministratore).toBe(false)
    expect(JSON.stringify(r)).not.toContain('segreta1')
    expect(pubblico(r.utenti[0])).not.toHaveProperty('hash')
  })

  it('accesso con nome (senza maiuscole) e password', () => {
    const r = base()
    expect(accedi(r, ' giorgio ', 'segreta1').id).toBe('a')
    expect(() => accedi(r, 'Giorgio', 'sbagliata')).toThrow('Nome utente o password non corretti.')
    expect(() => accedi(r, 'Nessuno', 'segreta1')).toThrow('Nome utente o password non corretti.')
  })

  it('regole su nomi, password e amministratori', () => {
    const r = base()
    expect(() => aggiungiUtente(r, { nome: 'anna', password: 'xxxxxx', amministratore: false, aziende: [] })).toThrow(/Esiste già/)
    expect(() => aggiungiUtente(r, { nome: 'Luca', password: '123', amministratore: false, aziende: [] })).toThrow(/almeno 6/)
    expect(() => modificaUtente(r, 'a', { amministratore: false })).toThrow(/almeno un amministratore/)
    expect(() => eliminaUtente(r, 'a', 'a')).toThrow(/te stesso/)
    const r2 = modificaUtente(r, 'b', { password: 'nuova123' })
    expect(verificaPassword(r2.utenti[1], 'nuova123')).toBe(true)
    expect(verificaPassword(r2.utenti[1], 'annapass')).toBe(false)
    expect(eliminaUtente(r, 'b', 'a').utenti).toHaveLength(1)
  })

  it('ognuno vede solo le sue aziende', () => {
    const az = aggiungiAzienda(registroIniziale('Rossi'), 'Bianchi', 'b1').registro // attiva: b1
    let r = base()
    expect(aziendeDi(r.utenti[0], az).elenco.map((v) => v.id)).toEqual(['principale', 'b1'])
    const vistaAnna = aziendeDi(r.utenti[1], { ...az, attiva: 'principale' })
    expect(vistaAnna.elenco.map((v) => v.id)).toEqual(['b1'])
    expect(vistaAnna.attiva).toBe('b1')
    r = modificaUtenteUltima(r, 'a', 'principale')
    expect(aziendeDi(r.utenti[0], az).attiva).toBe('principale')
    r = togliAzienda(r, 'b1')
    expect(aziendeDi(r.utenti[1], az)).toEqual({ attiva: '', elenco: [] })
  })
})
