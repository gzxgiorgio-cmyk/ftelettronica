import { CSSProperties, useEffect, useState } from 'react'
import { Icona } from './icone'
import { Archivio } from '../../core/archivio'
import { ArchivioContext, Bozza, impostazioniDi } from './archivio'
import { PaginaArticoli } from './pagine/Articoli'
import { PaginaClienti } from './pagine/Clienti'
import { PaginaCodiciIva } from './pagine/CodiciIva'
import { PaginaDdt } from './pagine/Ddt'
import { PaginaImpostazioni } from './pagine/Impostazioni'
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
} as const
export type Pagina = keyof typeof PAGINE

export function App() {
  const [archivio, setArchivio] = useState<Archivio | null>(null)
  const [pagina, setPagina] = useState<Pagina>('nuova')
  const [bozza, setBozza] = useState<Bozza | null>(null)
  const [nBozza, setNBozza] = useState(0)

  useEffect(() => {
    window.api.carica().then((a) => {
      setArchivio(a)
      if (!a.cedente) setPagina('dati')
    })
  }, [])

  if (!archivio) return <div className="caricamento">Caricamento…</div>

  const aggiorna = async (nuovo: Archivio) => {
    setArchivio(nuovo)
    await window.api.salva(nuovo)
  }

  return (
    <ArchivioContext.Provider value={{ archivio, aggiorna, vai: setPagina, bozza, apriBozza: (b) => { setBozza(b); if (b) { setNBozza((n) => n + 1); setPagina('nuova') } } }}>
      <div className={`app icone-${impostazioniDi(archivio).parametri.stileIcone ?? 'linea'}`}>
        <nav className="menu">
          <div className="logo">
            <span className="marchio">FT</span>
            <span>
              FT Elettronica
              <small>Fatture e DDT</small>
            </span>
          </div>
          {[...new Set(Object.values(PAGINE).map((x) => x.gruppo))].map((g) => (
            <div key={g} className="gruppo-menu">
              <div className="titolo-gruppo">{g}</div>
              {(Object.keys(PAGINE) as Pagina[])
                .filter((k) => PAGINE[k].gruppo === g)
                .map((k) => (
                  <button key={k} className={k === pagina ? 'attivo' : ''} onClick={() => setPagina(k)} style={{ '--accento': PAGINE[k].colore } as CSSProperties}>
                    <span className="icona"><Icona nome={k} /></span>
                    {PAGINE[k].titolo}
                  </button>
                ))}
            </div>
          ))}
        </nav>
        <main className="contenuto" style={{ '--accento': PAGINE[pagina].colore } as CSSProperties} data-pagina={pagina}>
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
        </main>
      </div>
    </ArchivioContext.Provider>
  )
}
