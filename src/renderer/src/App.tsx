import { CSSProperties, useEffect, useState } from 'react'
import { Icona } from './icone'
import { Archivio } from '../../core/archivio'
import { ArchivioContext, Bozza, impostazioniDi } from './archivio'
import { PaginaArticoli } from './pagine/Articoli'
import { PaginaClienti } from './pagine/Clienti'
import { PaginaCodiciIva } from './pagine/CodiciIva'
import { PaginaDdt } from './pagine/Ddt'
import { PaginaImpostazioni } from './pagine/Impostazioni'
import { PaginaAziende, SelettoreAziende } from './pagine/Aziende'
import type { RegistroAziende } from '../../core/aziende'
import type { UtentePubblico } from '../../core/utenti'
import { MenuUtente, PaginaUtenti, SchermataAccesso, SchermataSenzaAziende } from './pagine/Utenti'
import { PaginaIncassi } from './pagine/Incassi'
import { PaginaFatture } from './pagine/Fatture'
import { PaginaImporta } from './pagine/Importa'
import { PaginaMieiDati } from './pagine/MieiDati'
import { PaginaNuovaFattura } from './pagine/NuovaFattura'
import { PaginaScadenze } from './pagine/Scadenze'

/** Pagine del menu: gruppo, e colore che caratterizza la sezione. */
const PAGINE = {
  nuova: { titolo: 'Nuova fattura', gruppo: 'Documenti', colore: '#2563eb' },
  fatture: { titolo: 'Fatture emesse', gruppo: 'Documenti', colore: '#2563eb' },
  ddt: { titolo: 'DDT', gruppo: 'Documenti', colore: '#2563eb' },
  importa: { titolo: 'Importa XML', gruppo: 'Documenti', colore: '#2563eb' },
  scadenze: { titolo: 'Scadenze', gruppo: 'Incassi', colore: '#2563eb' },
  incassi: { titolo: 'Incassi', gruppo: 'Incassi', colore: '#2563eb' },
  clienti: { titolo: 'Clienti', gruppo: 'Anagrafiche', colore: '#2563eb' },
  articoli: { titolo: 'Articoli', gruppo: 'Anagrafiche', colore: '#2563eb' },
  codici: { titolo: 'Codici IVA', gruppo: 'Configurazione', colore: '#2563eb' },
  dati: { titolo: 'I miei dati', gruppo: 'Configurazione', colore: '#2563eb' },
  impostazioni: { titolo: 'Impostazioni', gruppo: 'Configurazione', colore: '#2563eb' },
  aziende: { titolo: 'Aziende', gruppo: 'Configurazione', colore: '#2563eb' },
  utenti: { titolo: 'Utenti', gruppo: 'Configurazione', colore: '#2563eb' },
} as const
export type Pagina = keyof typeof PAGINE

export function App() {
  const [archivio, setArchivio] = useState<Archivio | null>(null)
  const [pagina, setPagina] = useState<Pagina>('nuova')
  const [bozza, setBozza] = useState<Bozza | null>(null)
  const [nBozza, setNBozza] = useState(0)
  const [aziende, setAziende] = useState<RegistroAziende | null>(null)
  const [stato, setStato] = useState<{ primoAvvio: boolean; utente: UtentePubblico | null } | null>(null)

  const apri = async (u: UtentePubblico) => {
    const r = await window.api.aziende()
    const a = r.attiva ? await window.api.carica() : null
    setAziende(r)
    setArchivio(a)
    setStato({ primoAvvio: false, utente: u })
    setPagina(a && !a.cedente ? 'dati' : 'nuova')
  }

  useEffect(() => {
    window.api.stato().then((st) => (st.utente ? apri(st.utente) : setStato(st)))
  }, [])

  const esci = async () => {
    await window.api.esci()
    setArchivio(null)
    setAziende(null)
    setBozza(null)
    setStato({ primoAvvio: false, utente: null })
  }

  if (!stato) return <div className="caricamento">Caricamento…</div>
  if (!stato.utente) return <SchermataAccesso primoAvvio={stato.primoAvvio} entra={apri} />
  if (!aziende) return <div className="caricamento">Caricamento…</div>
  if (!archivio) return <SchermataSenzaAziende utente={stato.utente} esci={esci} entrato={(r, a) => { setAziende(r); setArchivio(a); setPagina('dati') }} />
  const utente = stato.utente
  const visibili = (Object.keys(PAGINE) as Pagina[]).filter((k) => k !== 'utenti' || utente.amministratore)

  const aggiorna = async (nuovo: Archivio) => {
    setArchivio(nuovo)
    await window.api.salva(nuovo)
  }

  const passaAzienda = (r: RegistroAziende, a: Archivio) => {
    setAziende(r)
    setArchivio(a)
    setBozza(null)
    setNBozza((n) => n + 1)
    if (!a.cedente) setPagina('dati')
  }

  return (
    <ArchivioContext.Provider value={{ archivio, aggiorna, vai: setPagina, bozza, apriBozza: (b) => { setBozza(b); if (b) { setNBozza((n) => n + 1); setPagina('nuova') } }, aziende, passaAzienda, utente, esci }}>
      <div className={`app icone-${impostazioniDi(archivio).parametri.stileIcone ?? 'linea'}`}>
        <nav className="menu">
          <div className="logo">
            <span className="marchio">FT</span>
            <span>
              FT Elettronica
              <small>Fatture e DDT</small>
            </span>
          </div>
          <SelettoreAziende />
          {[...new Set(Object.values(PAGINE).map((x) => x.gruppo))].map((g) => (
            <div key={g} className="gruppo-menu">
              <div className="titolo-gruppo">{g}</div>
              {visibili
                .filter((k) => PAGINE[k].gruppo === g)
                .map((k) => (
                  <button key={k} className={k === pagina ? 'attivo' : ''} onClick={() => setPagina(k)} style={{ '--accento': PAGINE[k].colore } as CSSProperties}>
                    <span className="icona"><Icona nome={k} /></span>
                    {PAGINE[k].titolo}
                  </button>
                ))}
            </div>
          ))}
          <MenuUtente />
        </nav>
        <main key={aziende.attiva} className="contenuto" style={{ '--accento': PAGINE[pagina].colore } as CSSProperties} data-pagina={pagina}>
          <div className="fascia" />
          {pagina === 'nuova' && <PaginaNuovaFattura key={nBozza} />}
          {pagina === 'fatture' && <PaginaFatture />}
          {pagina === 'importa' && <PaginaImporta />}
          {pagina === 'scadenze' && <PaginaScadenze />}
          {pagina === 'incassi' && <PaginaIncassi />}
          {pagina === 'clienti' && <PaginaClienti />}
          {pagina === 'articoli' && <PaginaArticoli />}
          {pagina === 'codici' && <PaginaCodiciIva />}
          {pagina === 'dati' && <PaginaMieiDati />}
          {pagina === 'ddt' && <PaginaDdt />}
          {pagina === 'impostazioni' && <PaginaImpostazioni />}
          {pagina === 'aziende' && <PaginaAziende />}
          {pagina === 'utenti' && utente.amministratore && <PaginaUtenti />}
        </main>
      </div>
    </ArchivioContext.Provider>
  )
}
