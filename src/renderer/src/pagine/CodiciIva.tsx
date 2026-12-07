import { CODICI_IVA } from '../../../core/codiciIva'

export function PaginaCodiciIva() {
  return (
    <div className="pagina">
      <h1>Codici IVA</h1>
      <p className="nota">
        Il <strong>codice breve</strong> inizia sempre con l’aliquota (22, 10, 05, 04, 00) seguita dal motivo. Ogni codice corrisponde a una sola
        combinazione aliquota/natura del tracciato. Dal 1° gennaio 2027 entra in vigore il Testo unico IVA (D.Lgs. 10/2026): i codici natura
        restano gli stessi, cambiano gli articoli da citare. L’app usa il riferimento giusto in base alla data della fattura.
        I riferimenti segnati ⚠ non sono ancora confermati da un testo ufficiale dell’Agenzia.
      </p>
      <table className="tabella codici">
        <thead>
          <tr><th>Codice breve</th><th className="num">Aliquota</th><th>Natura</th><th>Descrizione</th><th>Riferimento fino al 31/12/2026</th><th>Riferimento dal 1/1/2027</th><th>Bollo</th></tr>
        </thead>
        <tbody>
          {CODICI_IVA.map((c) => (
            <tr key={c.codice}>
              <td><code>{c.codice}</code></td>
              <td className="num">{Number(c.aliquota)}%</td>
              <td>{c.natura ?? '—'}</td>
              <td>{c.descrizione}</td>
              <td>{c.rif2026 ?? '—'}</td>
              <td>{c.rif2027 ?? '—'}{c.daVerificare ? ' ⚠' : ''}</td>
              <td>{c.bollo ? 'Sì, oltre 77,47 €' : ''}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}
