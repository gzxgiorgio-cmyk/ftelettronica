import { useState } from 'react'
import { Archivio, FatturaArchiviata, nuovoId } from '../../../core/archivio'
import { calcolaFattura } from '../../../core/calcoli'
import { dec, euro, formatta } from '../../../core/decimali'
import { FatturaLetta, estraiXml, leggiFattura } from '../../../core/leggiXml'
import { Cedente, Cliente } from '../../../core/tipi'
import type { EsitoValidazione } from '../../../core/validazione'
import { dataIt, nomeCliente, useArchivio } from '../archivio'
import { BottoneIcona } from '../icone'

interface FileImportato {
  nome: string
  xml?: string
  errore?: string
  validazione?: EsitoValidazione
  formato?: string
  fatture: (FatturaLetta & { stato?: 'importata' | 'doppione' })[]
}

const stessoSoggetto = (a: { partitaIva?: string; codiceFiscale?: string }, b: { partitaIva?: string; codiceFiscale?: string }) =>
  (!!a.partitaIva && a.partitaIva === b.partitaIva) || (!!a.codiceFiscale && a.codiceFiscale?.toUpperCase() === b.codiceFiscale?.toUpperCase())

export function PaginaImporta() {
  const { archivio, aggiorna } = useArchivio()
  const [files, setFiles] = useState<FileImportato[]>([])
  const [lavoro, setLavoro] = useState(false)

  const scegli = async () => {
    setLavoro(true)
    try {
      const scelti = await window.api.apriXml()
      const letti: FileImportato[] = []
      for (const f of scelti) {
        const voce: FileImportato = { nome: f.nome, fatture: [] }
        try {
          voce.xml = estraiXml(f.contenuto)
          voce.validazione = await window.api.validaXml(voce.xml)
          const l = leggiFattura(voce.xml)
          voce.formato = l.formato
          voce.fatture = l.fatture
        } catch (e) {
          voce.errore = (e as Error).message
        }
        letti.push(voce)
      }
      setFiles([...letti, ...files])
    } finally {
      setLavoro(false)
    }
  }

  const usaComeMieiDati = async (c: Cedente) => {
    await aggiorna({ ...archivio, cedente: { ...c, ritenuta: c.ritenuta } })
  }

  const importa = async (file: FileImportato, i: number) => {
    const fl = file.fatture[i]
    const { cedente, fattura } = fl.dati
    const doppione = archivio.fatture.some(
      (x) => x.dati.fattura.numero === fattura.numero && x.dati.fattura.data === fattura.data && stessoSoggetto(x.dati.cedente, cedente),
    )
    if (doppione) {
      segna(file, i, 'doppione')
      return
    }
    if (file.validazione && !file.validazione.valida && !confirm('Il file non supera la validazione dello schema. Importarlo comunque?')) return
    const mia = archivio.cedente && stessoSoggetto(archivio.cedente, cedente)
    if (!mia && !confirm('Questa fattura non è emessa da te (il cedente è diverso dai tuoi dati). Importarla comunque nell’archivio delle fatture emesse?')) return

    let a: Archivio = archivio
    // Cliente: se esiste già in rubrica lo riuso, altrimenti lo aggiungo.
    let cliente: Cliente | undefined = a.clienti.find((c) => stessoSoggetto(c, fl.dati.cliente))
    if (!cliente) {
      cliente = { ...fl.dati.cliente, id: nuovoId() }
      a = { ...a, clienti: [...a.clienti, cliente] }
    }
    const calcolo = calcolaFattura(cedente, fl.dati.cliente, fattura)
    const archiviata: FatturaArchiviata = {
      id: nuovoId(),
      dati: { ...fl.dati, cliente: { ...fl.dati.cliente, id: cliente.id } },
      nomeFile: file.nome.replace(/\.p7m$/i, ''),
      xml: file.xml!,
      creataIl: new Date().toISOString(),
      totale: fl.totaleDichiarato ?? formatta(calcolo.totale),
      netto: formatta(calcolo.netto),
      scadenze: fl.scadenze.map((s) => ({ id: nuovoId(), data: s.data, importo: s.importo, incassi: [] })),
    }
    const prog = parseInt(fl.dati.progressivoInvio, 10)
    a = {
      ...a,
      fatture: [...a.fatture, archiviata],
      ultimoProgressivo: mia && !Number.isNaN(prog) ? Math.max(a.ultimoProgressivo, prog) : a.ultimoProgressivo,
    }
    await aggiorna(a)
    segna(file, i, 'importata')
  }

  const segna = (file: FileImportato, i: number, stato: 'importata' | 'doppione') =>
    setFiles((fs) => fs.map((f) => (f === file ? { ...f, fatture: f.fatture.map((x, j) => (j === i ? { ...x, stato } : x)) } : f)))

  return (
    <div className="pagina">
      <h1>Importa XML</h1>
      <p className="nota">
        Carica fatture elettroniche già fatte (<code>.xml</code> o firmate <code>.xml.p7m</code>): l’app le controlla con lo schema ufficiale,
        ricalcola i totali e, se vuoi, le aggiunge all’archivio con cliente e scadenze.
      </p>
      <div className="barra-azioni">
        <BottoneIcona primario icona="carica" titolo="Scegli i file XML da importare" testo={lavoro ? 'Leggo…' : 'Scegli file…'} disabled={lavoro} onClick={scegli} />
        {files.length > 0 && <BottoneIcona icona="chiudi" titolo="Svuota elenco" testo="Svuota" onClick={() => setFiles([])} />}
      </div>

      {files.map((f, fi) => (
        <section key={fi} className="riquadro">
          <header>
            <h2><code>{f.nome}</code> {f.formato && <span className="nota">{f.formato}</span>}</h2>
            {f.validazione && (f.validazione.valida ? <span className="etichetta chiusa">Schema XSD valido ✓</span> : <span className="etichetta scaduta">Non valido per lo schema</span>)}
          </header>
          {f.errore && <div className="messaggio errore">{f.errore}</div>}
          {f.validazione && !f.validazione.valida && (
            <div className="messaggio errore">
              <ul>{f.validazione.errori.slice(0, 10).map((e, i) => <li key={i}>{e.riga ? `Riga ${e.riga}: ` : ''}{e.messaggio}</li>)}</ul>
            </div>
          )}
          {f.fatture.map((fl, i) => {
            const d = fl.dati
            const c = calcolaFattura(d.cedente, d.cliente, d.fattura)
            const mia = archivio.cedente && stessoSoggetto(archivio.cedente, d.cedente)
            return (
              <div key={i} className="importata">
                <table className="tabella">
                  <tbody>
                    <tr><td>Documento</td><td>{d.fattura.tipoDocumento} n. <strong>{d.fattura.numero}</strong> del {dataIt(d.fattura.data)}</td></tr>
                    <tr><td>Cedente</td><td>{nomeCliente(d.cedente)} – P.IVA {d.cedente.partitaIva} {mia ? <span className="ok">(sei tu)</span> : ''}</td></tr>
                    <tr><td>Cliente</td><td>{nomeCliente(d.cliente)} – {d.cliente.partitaIva ? `P.IVA ${d.cliente.partitaIva}` : `CF ${d.cliente.codiceFiscale}`}</td></tr>
                    <tr><td>Righe</td><td>{d.fattura.righe.map((r) => `${r.descrizione} (${r.codiceIva})`).join(' · ')}</td></tr>
                    <tr><td>Totale</td><td>€ {euro(c.totale)}{fl.totaleDichiarato && dec(fl.totaleDichiarato) !== c.totale ? ` (nel file € ${euro(dec(fl.totaleDichiarato))})` : ''}{c.ritenuta ? ` · ritenuta € ${euro(c.ritenuta.importo)}` : ''}{c.bollo ? ' · bollo' : ''}</td></tr>
                    <tr><td>Scadenze</td><td>{fl.scadenze.map((s) => `${dataIt(s.data)} € ${euro(dec(s.importo))}`).join(' · ') || '—'}</td></tr>
                  </tbody>
                </table>
                {fl.avvisi.length > 0 && <div className="messaggio avviso"><ul>{fl.avvisi.map((a, j) => <li key={j}>{a}</li>)}</ul></div>}
                <div className="barra-azioni">
                  {fl.stato === 'importata' ? (
                    <span className="ok">Importata nell’archivio ✓</span>
                  ) : fl.stato === 'doppione' ? (
                    <span className="nota">Già presente in archivio (stesso numero, data e cedente).</span>
                  ) : (
                    <BottoneIcona primario icona="carica" titolo="Importa in archivio" testo="Importa" onClick={() => importa(f, i)} />
                  )}
                  {!archivio.cedente && <button onClick={() => usaComeMieiDati(d.cedente)}>Usa il cedente come “I miei dati”</button>}
                </div>
              </div>
            )
          })}
        </section>
      ))}
    </div>
  )
}
