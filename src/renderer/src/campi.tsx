// Piccoli componenti per i moduli.
import { ReactNode } from 'react'

interface Base {
  etichetta: string
  aiuto?: string
  largo?: boolean
}

export function Testo(p: Base & { valore?: string; cambia: (v: string) => void; tipo?: string; segnaposto?: string; maiuscolo?: boolean; max?: number }) {
  return (
    <label className={p.largo ? 'campo largo' : 'campo'}>
      <span>{p.etichetta}</span>
      <input
        type={p.tipo ?? 'text'}
        value={p.valore ?? ''}
        placeholder={p.segnaposto}
        maxLength={p.max}
        onChange={(e) => p.cambia(p.maiuscolo ? e.target.value.toUpperCase() : e.target.value)}
      />
      {p.aiuto && <small>{p.aiuto}</small>}
    </label>
  )
}

export function Scelta(p: Base & { valore?: string; cambia: (v: string) => void; opzioni: [string, string][]; vuota?: string; soloEtichetta?: boolean }) {
  return (
    <label className={p.largo ? 'campo largo' : 'campo'}>
      <span>{p.etichetta}</span>
      <select value={p.valore ?? ''} onChange={(e) => p.cambia(e.target.value)}>
        {p.vuota !== undefined && <option value="">{p.vuota}</option>}
        {p.opzioni.map(([v, l]) => (
          <option key={v} value={v}>
            {p.soloEtichetta ? l : v === l ? v : `${v} – ${l}`}
          </option>
        ))}
      </select>
      {p.aiuto && <small>{p.aiuto}</small>}
    </label>
  )
}

export function Spunta(p: { etichetta: string; valore?: boolean; cambia: (v: boolean) => void; aiuto?: string }) {
  return (
    <label className="spunta">
      <input type="checkbox" checked={!!p.valore} onChange={(e) => p.cambia(e.target.checked)} />
      <span>{p.etichetta}</span>
      {p.aiuto && <small>{p.aiuto}</small>}
    </label>
  )
}

export function Riquadro(p: { titolo: string; children: ReactNode; azioni?: ReactNode }) {
  return (
    <section className="riquadro">
      <header>
        <h2>{p.titolo}</h2>
        {p.azioni}
      </header>
      <div className="griglia">{p.children}</div>
    </section>
  )
}
