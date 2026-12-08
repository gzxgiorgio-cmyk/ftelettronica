import type { Articolo } from '../../core/tipi'

/**
 * Codice articolo nella riga: suggerisce i codici dell'archivio mentre scrivi e, quando il codice
 * corrisponde a un articolo, compila descrizione, prezzo, unità di misura e IVA.
 */
export function CampoCodiceArticolo(p: { valore?: string; articoli: Articolo[]; cambia: (codice: string | undefined) => void; scegli: (a: Articolo) => void; id: string }) {
  const lista = `codici-${p.id}`
  return (
    <>
      <input
        className="codice-articolo"
        list={lista}
        value={p.valore ?? ''}
        placeholder="Codice"
        onChange={(e) => {
          const v = e.target.value
          const a = trovaPerCodice(p.articoli, v)
          if (a) p.scegli(a)
          else p.cambia(v || undefined)
        }}
      />
      <datalist id={lista}>
        {p.articoli.filter((a) => a.codice).map((a) => (
          <option key={a.id} value={a.codice}>{a.descrizione}</option>
        ))}
      </datalist>
    </>
  )
}

export function trovaPerCodice(articoli: Articolo[], codice: string): Articolo | undefined {
  const c = codice.trim().toLowerCase()
  return c ? articoli.find((a) => a.codice.trim().toLowerCase() === c) : undefined
}
