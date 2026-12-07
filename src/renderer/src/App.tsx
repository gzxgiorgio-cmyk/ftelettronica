import { useEffect, useState } from 'react'
import { Archivio } from '../../core/archivio'
import { ArchivioContext } from './archivio'
import { PaginaArticoli } from './pagine/Articoli'
import { PaginaClienti } from './pagine/Clienti'
import { PaginaCodiciIva } from './pagine/CodiciIva'
import { PaginaFatture } from './pagine/Fatture'
import { PaginaImporta } from './pagine/Importa'
import { PaginaMieiDati } from './pagine/MieiDati'
import { PaginaNuovaFattura } from './pagine/NuovaFattura'
import { PaginaScadenze } from './pagine/Scadenze'

const PAGINE = {
  nuova: 'Nuova fattura',
  fatture: 'Fatture emesse',
  importa: 'Importa XML',
  scadenze: 'Scadenze',
  clienti: 'Clienti',
  articoli: 'Articoli',
  codici: 'Codici IVA',
  dati: 'I miei dati',
} as const
export type Pagina = keyof typeof PAGINE

export function App() {
  const [archivio, setArchivio] = useState<Archivio | null>(null)
  const [pagina, setPagina] = useState<Pagina>('nuova')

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
    <ArchivioContext.Provider value={{ archivio, aggiorna, vai: setPagina }}>
      <div className="app">
        <nav className="menu">
          <div className="logo">FT Elettronica</div>
          {(Object.keys(PAGINE) as Pagina[]).map((p) => (
            <button key={p} className={p === pagina ? 'attivo' : ''} onClick={() => setPagina(p)}>
              {PAGINE[p]}
            </button>
          ))}
        </nav>
        <main className="contenuto">
          {pagina === 'nuova' && <PaginaNuovaFattura />}
          {pagina === 'fatture' && <PaginaFatture />}
          {pagina === 'importa' && <PaginaImporta />}
          {pagina === 'scadenze' && <PaginaScadenze />}
          {pagina === 'clienti' && <PaginaClienti />}
          {pagina === 'articoli' && <PaginaArticoli />}
          {pagina === 'codici' && <PaginaCodiciIva />}
          {pagina === 'dati' && <PaginaMieiDati />}
        </main>
      </div>
    </ArchivioContext.Provider>
  )
}
