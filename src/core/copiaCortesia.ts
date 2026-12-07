// Copia di cortesia della fattura in HTML, pronta da stampare o salvare in PDF.
// Non ha valore fiscale: la fattura vera è l'XML trasmesso allo SdI.
import { Calcolo } from './calcoli'
import { TIPI_CASSA, TIPI_DOCUMENTO, MODALITA_PAGAMENTO, REGIMI_FISCALI } from './elenchi'
import { Dec, euro, formatta } from './decimali'
import { Anagrafica, DatiFattura, Indirizzo } from './tipi'

const esc = (s?: string) => (s ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;')
const nome = (a: Anagrafica) => a.denominazione?.trim() || `${a.nome ?? ''} ${a.cognome ?? ''}`.trim()
const dataIt = (d: string) => d.split('-').reverse().join('/')
const etichetta = (elenco: [string, string][], v?: string) => elenco.find(([k]) => k === v)?.[1] ?? v ?? ''
const num = (v: Dec) => euro(v)
const qta = (v?: Dec) => (v === undefined ? '' : formatta(v, 0, 8).replace('.', ','))

function indirizzo(s: Indirizzo) {
  return `${esc(s.indirizzo)}${s.numeroCivico ? ' ' + esc(s.numeroCivico) : ''}<br>${esc(s.cap)} ${esc(s.comune)}${s.provincia ? ` (${esc(s.provincia)})` : ''}${s.nazione !== 'IT' ? ' – ' + esc(s.nazione) : ''}`
}

export function copiaCortesia(dati: DatiFattura, c: Calcolo): string {
  const { cedente: ced, cliente: cli, fattura: f } = dati
  const tipo = etichetta(TIPI_DOCUMENTO, f.tipoDocumento)
  const righe = c.righe
    .map(
      (r) => `<tr>
        <td>${esc(r.riga.descrizione)}</td>
        <td class="n">${qta(r.quantita)} ${esc(r.riga.unitaMisura)}</td>
        <td class="n">${euro(r.prezzoUnitario)}</td>
        <td class="n">${r.sconto ? formatta(r.sconto, 0, 2).replace('.', ',') + '%' : ''}</td>
        <td class="n">${r.codice.natura ? r.codice.natura : Number(r.codice.aliquota) + '%'}</td>
        <td class="n">${num(r.prezzoTotale)}</td>
      </tr>`,
    )
    .join('')
  const riepiloghi = c.riepiloghi
    .map(
      (g) => `<tr><td>${g.natura ? `${g.natura}${g.riferimentoNormativo ? ' – ' + esc(g.riferimentoNormativo) : ''}` : `IVA ${Number(g.aliquota)}%`}</td>
      <td class="n">${num(g.imponibile)}</td><td class="n">${num(g.imposta)}</td></tr>`,
    )
    .join('')
  const pag = f.pagamento
  const iban = (pag?.iban || (pag?.modalita === 'MP05' ? ced.iban : '') || '').replace(/\s+/g, '').toUpperCase()

  return `<!doctype html><html lang="it"><head><meta charset="utf-8"><title>${esc(tipo)} ${esc(f.numero)}</title>
<style>
  @page { size: A4; margin: 16mm 14mm; }
  body { font-family: -apple-system, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif; font-size: 10.5pt; color: #1d2330; margin: 0; }
  h1 { font-size: 18pt; margin: 0 0 2mm; }
  .testa { display: flex; justify-content: space-between; gap: 10mm; margin-bottom: 8mm; }
  .box { border: 1px solid #d5dae1; border-radius: 2mm; padding: 3mm 4mm; flex: 1; line-height: 1.45; }
  .box h3 { margin: 0 0 1.5mm; font-size: 8pt; text-transform: uppercase; letter-spacing: .05em; color: #6a7383; }
  .doc { text-align: right; }
  .doc .num { font-size: 13pt; font-weight: 700; }
  table { width: 100%; border-collapse: collapse; margin-bottom: 6mm; }
  th { text-align: left; font-size: 8pt; text-transform: uppercase; color: #6a7383; border-bottom: 1.5px solid #1d2330; padding: 1.5mm 2mm; }
  td { padding: 1.8mm 2mm; border-bottom: 1px solid #e6e9ee; vertical-align: top; }
  .n { text-align: right; white-space: nowrap; }
  th.n { text-align: right; }
  .sotto { display: flex; gap: 10mm; align-items: flex-start; }
  .sotto > div { flex: 1; }
  .totali td { border: 0; padding: 1mm 2mm; }
  .totali .forte td { font-weight: 700; font-size: 12pt; border-top: 1.5px solid #1d2330; padding-top: 2mm; }
  .nota { color: #6a7383; font-size: 8.5pt; margin-top: 8mm; border-top: 1px solid #e6e9ee; padding-top: 3mm; }
</style></head><body>
<div class="testa">
  <div class="box"><h3>Da</h3><strong>${esc(nome(ced))}</strong><br>${indirizzo(ced.sede)}<br>
    P.IVA ${esc(ced.idPaese)}${esc(ced.partitaIva)}${ced.codiceFiscale ? ` – C.F. ${esc(ced.codiceFiscale)}` : ''}<br>
    <small>Regime: ${esc(etichetta(REGIMI_FISCALI, ced.regimeFiscale))}</small>
    ${ced.email || ced.telefono ? `<br><small>${esc([ced.email, ced.telefono].filter(Boolean).join(' · '))}</small>` : ''}</div>
  <div class="box"><h3>Per</h3><strong>${esc(nome(cli))}</strong><br>${indirizzo(cli.sede)}<br>
    ${cli.partitaIva ? `P.IVA ${esc(cli.idPaese || 'IT')}${esc(cli.partitaIva)}` : ''}${cli.partitaIva && cli.codiceFiscale ? ' – ' : ''}${cli.codiceFiscale ? `C.F. ${esc(cli.codiceFiscale)}` : ''}</div>
  <div class="doc"><h1>${esc(tipo)}</h1><div class="num">n. ${esc(f.numero)}</div><div>del ${dataIt(f.data)}</div>
    ${f.collegata?.numero ? `<div><small>rif. fattura ${esc(f.collegata.numero)}${f.collegata.data ? ' del ' + dataIt(f.collegata.data) : ''}</small></div>` : ''}</div>
</div>
${f.causale ? `<p><strong>Causale:</strong> ${esc(f.causale)}</p>` : ''}
<table>
  <thead><tr><th>Descrizione</th><th class="n">Quantità</th><th class="n">Prezzo</th><th class="n">Sconto</th><th class="n">IVA</th><th class="n">Importo</th></tr></thead>
  <tbody>${righe}</tbody>
</table>
<div class="sotto">
  <div>
    <table><thead><tr><th>Riepilogo IVA</th><th class="n">Imponibile</th><th class="n">Imposta</th></tr></thead><tbody>${riepiloghi}</tbody></table>
    ${pag ? `<p><strong>Pagamento:</strong> ${esc(etichetta(MODALITA_PAGAMENTO, pag.modalita))}${pag.scadenza ? ` entro il ${dataIt(pag.scadenza)}` : ''}${iban ? `<br>IBAN ${esc(iban)}` : ''}</p>` : ''}
  </div>
  <div>
    <table class="totali"><tbody>
      <tr><td>Imponibile${c.cassa ? ' (incluso contributo)' : ''}</td><td class="n">${num(c.imponibile)}</td></tr>
      ${c.cassa ? `<tr><td>di cui ${esc(etichetta(TIPI_CASSA, c.cassa.tipo))} ${formatta(c.cassa.aliquota, 0, 2).replace('.', ',')}%</td><td class="n">${num(c.cassa.importo)}</td></tr>` : ''}
      <tr><td>IVA</td><td class="n">${num(c.imposta)}</td></tr>
      <tr class="forte"><td>Totale documento</td><td class="n">€ ${num(c.totale)}</td></tr>
      ${c.ritenuta ? `<tr><td>Ritenuta d'acconto ${formatta(c.ritenuta.aliquota, 0, 2).replace('.', ',')}%</td><td class="n">− ${num(c.ritenuta.importo)}</td></tr>` : ''}
      ${c.ritenuta ? `<tr class="forte"><td>Netto a pagare</td><td class="n">€ ${num(c.netto)}</td></tr>` : ''}
      ${c.bollo ? `<tr><td colspan="2"><small>Imposta di bollo da 2,00 € assolta in modo virtuale</small></td></tr>` : ''}
    </tbody></table>
  </div>
</div>
<div class="nota">Copia di cortesia priva di valore fiscale. L'originale è il file XML trasmesso tramite il Sistema di Interscambio ed è disponibile nell'area riservata del sito dell'Agenzia delle Entrate.</div>
</body></html>`
}
