import { FormEvent, useEffect, useState } from 'react'
import type { Archivio } from '../../../core/archivio'
import type { RegistroAziende } from '../../../core/aziende'
import type { UtentePubblico } from '../../../core/utenti'
import { useArchivio } from '../archivio'
import { Riquadro, Spunta, Testo } from '../campi'
import { BottoneIcona, Icona } from '../icone'

/** Toglie dal messaggio d'errore il prefisso tecnico aggiunto da Electron. */
export const messaggio = (e: unknown) => String((e as Error)?.message ?? e).replace(/^Error invoking remote method '[^']+': (Error: )?/, '')

/** All'apertura: login, oppure creazione del primo utente (amministratore). */
export function SchermataAccesso(p: { primoAvvio: boolean; entra: (u: UtentePubblico) => void }) {
  const [nome, setNome] = useState('')
  const [password, setPassword] = useState('')
  const [ripeti, setRipeti] = useState('')
  const [errore, setErrore] = useState('')
  const [lavoro, setLavoro] = useState(false)

  const invia = async (e: FormEvent) => {
    e.preventDefault()
    setErrore('')
    if (p.primoAvvio && password !== ripeti) return setErrore('Le due password non coincidono.')
    setLavoro(true)
    try {
      p.entra(p.primoAvvio ? await window.api.creaAmministratore(nome, password) : await window.api.accedi(nome, password))
    } catch (err) {
      setErrore(messaggio(err))
      setPassword('')
      setRipeti('')
    } finally {
      setLavoro(false)
    }
  }

  return (
    <div className="schermata-accesso">
      <form className="scheda-accesso" onSubmit={invia}>
        <div className="logo-accesso">
          <span className="marchio">FT</span>
          <span>
            FT Elettronica
            <small>Fatture e DDT</small>
          </span>
        </div>
        <h2>{p.primoAvvio ? 'Crea il primo utente' : 'Accedi'}</h2>
        {p.primoAvvio && (
          <p className="nota">
            Questo utente sarà l'amministratore: vede tutte le aziende, aggiunge gli altri utenti e decide chi vede cosa. I dati già presenti restano e
            diventano la prima azienda.
          </p>
        )}
        <label className="campo">
          <span>Nome utente</span>
          <input autoFocus value={nome} onChange={(e) => setNome(e.target.value)} autoComplete="username" />
        </label>
        <label className="campo">
          <span>Password</span>
          <input type="password" value={password} onChange={(e) => setPassword(e.target.value)} autoComplete={p.primoAvvio ? 'new-password' : 'current-password'} />
        </label>
        {p.primoAvvio && (
          <label className="campo">
            <span>Ripeti la password</span>
            <input type="password" value={ripeti} onChange={(e) => setRipeti(e.target.value)} autoComplete="new-password" />
          </label>
        )}
        {errore && <p className="messaggio errore">{errore}</p>}
        <button type="submit" className="primario ico con-testo" disabled={lavoro || !nome.trim() || !password}>
          <Icona nome={p.primoAvvio ? 'aggiungi' : 'avanti'} dimensione={16} />
          <span>{p.primoAvvio ? 'Crea utente ed entra' : 'Entra'}</span>
        </button>
        {!p.primoAvvio && <p className="nota">Password dimenticata? Chiedi all'amministratore di impostarne una nuova da Configurazione → Utenti.</p>}
      </form>
    </div>
  )
}

/** Utente senza aziende assegnate: può crearne una o uscire. */
export function SchermataSenzaAziende(p: { utente: UtentePubblico; esci: () => void; entrato: (r: RegistroAziende, a: Archivio) => void }) {
  const [nome, setNome] = useState('')
  const [errore, setErrore] = useState('')
  const crea = async (e: FormEvent) => {
    e.preventDefault()
    try {
      const r = await window.api.nuovaAzienda(nome, false, false)
      p.entrato(r.registro, r.archivio)
    } catch (err) {
      setErrore(messaggio(err))
    }
  }
  return (
    <div className="schermata-accesso">
      <form className="scheda-accesso" onSubmit={crea}>
        <h2>Ciao {p.utente.nome}</h2>
        <p className="nota">Non hai ancora aziende assegnate. Chiedi all'amministratore di assegnartene una, oppure creane una nuova.</p>
        <label className="campo">
          <span>Nome della nuova azienda</span>
          <input autoFocus value={nome} onChange={(e) => setNome(e.target.value)} />
        </label>
        {errore && <p className="messaggio errore">{errore}</p>}
        <div className="barra-azioni">
          <button type="submit" className="primario ico con-testo" disabled={!nome.trim()}>
            <Icona nome="aggiungi" dimensione={16} />
            <span>Crea azienda</span>
          </button>
          <BottoneIcona icona="esci" titolo="Esci" testo="Esci" onClick={p.esci} />
        </div>
      </form>
    </div>
  )
}

/** In fondo al menu: utente collegato, cambio password, uscita. */
export function MenuUtente() {
  const { utente, esci } = useArchivio()
  const [cambio, setCambio] = useState(false)
  const [vecchia, setVecchia] = useState('')
  const [nuova, setNuova] = useState('')
  const [esito, setEsito] = useState('')

  const salva = async (e: FormEvent) => {
    e.preventDefault()
    try {
      await window.api.cambiaPassword(vecchia, nuova)
      setEsito('Password cambiata.')
      setVecchia('')
      setNuova('')
      setTimeout(() => { setCambio(false); setEsito('') }, 1200)
    } catch (err) {
      setEsito(messaggio(err))
    }
  }

  return (
    <div className="menu-utente">
      {cambio && (
        <form className="cambio-password" onSubmit={salva}>
          <input type="password" placeholder="Password attuale" value={vecchia} onChange={(e) => setVecchia(e.target.value)} autoFocus />
          <input type="password" placeholder="Nuova password (min. 6)" value={nuova} onChange={(e) => setNuova(e.target.value)} />
          {esito && <small>{esito}</small>}
          <div>
            <button type="submit" disabled={!vecchia || !nuova}>Salva</button>
            <button type="button" onClick={() => { setCambio(false); setEsito('') }}>Annulla</button>
          </div>
        </form>
      )}
      <div className="utente-collegato">
        <span className="avatar">{utente.nome.slice(0, 1).toUpperCase()}</span>
        <span className="chi">
          {utente.nome}
          <small>{utente.amministratore ? 'Amministratore' : 'Utente'}</small>
        </span>
        <button className="ico-menu" title="Cambia password" aria-label="Cambia password" onClick={() => setCambio(!cambio)}>
          <Icona nome="chiave" dimensione={16} />
        </button>
        <button className="ico-menu" title="Esci" aria-label="Esci" onClick={esci}>
          <Icona nome="esci" dimensione={16} />
        </button>
      </div>
    </div>
  )
}

interface Modulo {
  id?: string
  nome: string
  password: string
  amministratore: boolean
  aziende: string[]
}

/** Solo per l'amministratore: utenti e aziende che ognuno può vedere. */
export function PaginaUtenti() {
  const { aziende, utente: io } = useArchivio()
  const [utenti, setUtenti] = useState<UtentePubblico[]>([])
  const [m, setM] = useState<Modulo | null>(null)
  const [errore, setErrore] = useState('')

  useEffect(() => {
    window.api.utenti().then(setUtenti)
  }, [])

  const nomeAzienda = (id: string) => aziende.elenco.find((v) => v.id === id)?.nome ?? '—'

  const salva = async () => {
    if (!m) return
    setErrore('')
    try {
      setUtenti(await window.api.salvaUtente({ ...m, password: m.password || undefined }))
      setM(null)
    } catch (err) {
      setErrore(messaggio(err))
    }
  }

  const elimina = async (u: UtentePubblico) => {
    if (!confirm(`Eliminare l'utente “${u.nome}”? Le aziende e i loro dati restano.`)) return
    try {
      setUtenti(await window.api.eliminaUtente(u.id))
    } catch (err) {
      alert(messaggio(err))
    }
  }

  const cambiaAzienda = (id: string, si: boolean) => m && setM({ ...m, aziende: si ? [...m.aziende, id] : m.aziende.filter((x) => x !== id) })

  return (
    <div className="pagina">
      <h1>Utenti</h1>
      <p className="nota">
        Chi apre l'app entra con nome e password e vede solo le aziende che gli assegni qui. L'amministratore le vede tutte e gestisce gli utenti.
      </p>
      {m && (
        <Riquadro titolo={m.id ? `Modifica ${m.nome}` : 'Nuovo utente'}>
          <Testo etichetta="Nome utente" valore={m.nome} cambia={(v) => setM({ ...m, nome: v })} />
          <label className="campo">
            <span>{m.id ? 'Nuova password (vuoto = non cambiare)' : 'Password (min. 6 caratteri)'}</span>
            <input type="password" value={m.password} onChange={(e) => setM({ ...m, password: e.target.value })} autoComplete="new-password" />
          </label>
          <div className="intera">
            <Spunta
              etichetta="Amministratore"
              valore={m.amministratore}
              cambia={(v) => setM({ ...m, amministratore: v })}
              aiuto="Vede tutte le aziende, crea ed elimina aziende e gestisce gli utenti."
            />
          </div>
          {!m.amministratore && (
            <div className="intera elenco-spunte">
              <strong>Aziende che può vedere</strong>
              {aziende.elenco.map((v) => (
                <Spunta key={v.id} etichetta={v.nome} valore={m.aziende.includes(v.id)} cambia={(si) => cambiaAzienda(v.id, si)} />
              ))}
            </div>
          )}
          {errore && <p className="messaggio errore intera">{errore}</p>}
          <div className="barra-azioni intera">
            <BottoneIcona primario icona="salva" titolo="Salva utente" testo="Salva utente" disabled={!m.nome.trim() || (!m.id && !m.password)} onClick={salva} />
            <button onClick={() => { setM(null); setErrore('') }}>Annulla</button>
          </div>
        </Riquadro>
      )}
      <Riquadro
        titolo="Utenti"
        azioni={<BottoneIcona primario icona="aggiungi" titolo="Nuovo utente" testo="Nuovo utente" onClick={() => setM({ nome: '', password: '', amministratore: false, aziende: [aziende.attiva] })} />}
      >
        <table className="tabella intera">
            <thead>
              <tr><th>Utente</th><th>Ruolo</th><th>Aziende</th><th /></tr>
            </thead>
            <tbody>
              {utenti.map((u) => (
                <tr key={u.id}>
                  <td><strong>{u.nome}</strong>{u.id === io.id && <span className="nota"> (tu)</span>}</td>
                  <td>{u.amministratore ? <span className="etichetta ok">Amministratore</span> : 'Utente'}</td>
                  <td>{u.amministratore ? 'Tutte' : u.aziende.map(nomeAzienda).join(', ') || <span className="nota">Nessuna</span>}</td>
                  <td className="azioni">
                    <BottoneIcona icona="modifica" titolo="Modifica" onClick={() => setM({ id: u.id, nome: u.nome, password: '', amministratore: u.amministratore, aziende: u.aziende })} />
                    {u.id !== io.id && <BottoneIcona pericolo icona="elimina" titolo="Elimina utente" onClick={() => elimina(u)} />}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
      </Riquadro>
    </div>
  )
}
