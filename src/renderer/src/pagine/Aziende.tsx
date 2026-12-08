import { useEffect, useRef, useState } from 'react'
import { voceAttiva } from '../../../core/aziende'
import { useArchivio } from '../archivio'
import { Riquadro, Spunta, Testo } from '../campi'
import { BottoneIcona, Icona } from '../icone'

/** In cima al menu: mostra l'azienda attiva e permette di passare a un'altra. */
export function SelettoreAziende() {
  const { aziende, passaAzienda, vai } = useArchivio()
  const [aperto, setAperto] = useState(false)
  const rif = useRef<HTMLDivElement>(null)
  const attiva = voceAttiva(aziende)

  useEffect(() => {
    if (!aperto) return
    const chiudi = (e: MouseEvent) => !rif.current?.contains(e.target as Node) && setAperto(false)
    document.addEventListener('mousedown', chiudi)
    return () => document.removeEventListener('mousedown', chiudi)
  }, [aperto])

  const scegli = async (id: string) => {
    setAperto(false)
    if (id === aziende.attiva) return
    const r = await window.api.attivaAzienda(id)
    passaAzienda(r.registro, r.archivio)
  }

  return (
    <div className="selettore-aziende" ref={rif}>
      <button className="azienda-attiva" onClick={() => setAperto(!aperto)} title="Cambia azienda" aria-expanded={aperto}>
        <span className="icona"><Icona nome="aziende" /></span>
        <span className="nome-azienda">
          <small>Azienda</small>
          {attiva.nome}
        </span>
        <Icona nome="sceltaGiu" dimensione={16} />
      </button>
      {aperto && (
        <div className="tendina-aziende" role="menu">
          {aziende.elenco.map((v) => (
            <button key={v.id} role="menuitem" className={v.id === aziende.attiva ? 'attiva' : ''} onClick={() => scegli(v.id)}>
              <span className="iniziale">{v.nome.slice(0, 1).toUpperCase()}</span>
              <span className="nome">{v.nome}</span>
              {v.id === aziende.attiva && <Icona nome="spunta" dimensione={16} />}
            </button>
          ))}
          <hr />
          <button role="menuitem" onClick={() => { setAperto(false); vai('aziende') }}>
            <Icona nome="aggiungi" dimensione={16} />
            <span className="nome">Nuova o gestisci aziende…</span>
          </button>
        </div>
      )}
    </div>
  )
}

export function PaginaAziende() {
  const { archivio, aziende, passaAzienda, utente } = useArchivio()
  const [nome, setNome] = useState('')
  const [copiaImp, setCopiaImp] = useState(true)
  const [copiaArt, setCopiaArt] = useState(false)
  const [errore, setErrore] = useState('')

  const crea = async () => {
    setErrore('')
    try {
      const r = await window.api.nuovaAzienda(nome, copiaImp, copiaArt)
      setNome('')
      passaAzienda(r.registro, r.archivio)
    } catch (e) {
      setErrore(String((e as Error).message).replace(/^Error invoking remote method '[^']+': (Error: )?/, ''))
    }
  }

  const elimina = async (id: string, n: string) => {
    if (!confirm(`Eliminare l'azienda “${n}”? I suoi dati vengono spostati nella cartella “aziende-eliminate” e si possono recuperare.`)) return
    const r = await window.api.eliminaAzienda(id)
    passaAzienda(r.registro, r.archivio)
  }

  const passa = async (id: string) => {
    const r = await window.api.attivaAzienda(id)
    passaAzienda(r.registro, r.archivio)
  }

  return (
    <div className="pagina">
      <h1>Aziende</h1>
      <p className="nota">
        Ogni azienda ha i suoi dati, separati dalle altre: i miei dati, clienti, articoli, numerazioni, documenti, scadenze e incassi.
        Si passa da una all'altra dal menu in alto a sinistra.
      </p>
      <Riquadro titolo={utente.amministratore ? 'Aziende in questo computer' : 'Le tue aziende'}>
        <table className="tabella intera">
            <thead>
              <tr><th>Azienda</th><th>Stato</th><th /></tr>
            </thead>
            <tbody>
              {aziende.elenco.map((v) => (
                <tr key={v.id}>
                  <td><strong>{v.nome}</strong></td>
                  <td>{v.id === aziende.attiva ? <span className="etichetta ok">In uso</span> : <span className="nota">—</span>}</td>
                  <td className="azioni">
                    {v.id !== aziende.attiva && <BottoneIcona icona="avanti" titolo="Passa a questa azienda" testo="Apri" onClick={() => passa(v.id)} />}
                    {utente.amministratore && aziende.elenco.length > 1 && <BottoneIcona pericolo icona="elimina" titolo="Elimina azienda" onClick={() => elimina(v.id, v.nome)} />}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        <p className="nota intera">Il nome in elenco segue la ragione sociale scritta in “I miei dati”.</p>
      </Riquadro>
      <Riquadro titolo="Nuova azienda">
        <Testo etichetta="Nome" valore={nome} cambia={setNome} segnaposto="Es. Rossi S.r.l." />
        <div className="intera">
          <Spunta
            etichetta={`Riprendi le impostazioni di “${voceAttiva(aziende).nome}”`}
            valore={copiaImp}
            cambia={setCopiaImp}
            aiuto="Piano dei conti, condizioni di pagamento, tipi documento e parametri. Clienti, documenti e numerazioni partono da zero."
          />
          <Spunta
            etichetta={`Copia anche gli articoli (${archivio.articoli.length})`}
            valore={copiaArt}
            cambia={setCopiaArt}
            aiuto="Utile se le due aziende vendono gli stessi prodotti."
          />
        </div>
        {errore && <p className="messaggio errore intera">{errore}</p>}
        <div className="barra-azioni intera">
          <BottoneIcona primario icona="aggiungi" titolo="Crea l'azienda e passa a lei" testo="Crea azienda" disabled={!nome.trim()} onClick={crea} />
        </div>
      </Riquadro>
    </div>
  )
}
