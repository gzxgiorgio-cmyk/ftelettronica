// Copia di cortesia della fattura in HTML, pronta da stampare o salvare in PDF.
// Non ha valore fiscale: la fattura vera è l'XML trasmesso allo SdI.
import { Calcolo } from './calcoli'
import type { VoceIncasso } from './scadenze'
import { TIPI_CASSA, TIPI_DOCUMENTO, MODALITA_PAGAMENTO, REGIMI_FISCALI } from './elenchi'
import { Dec, dec, euro, formatta, totaleRiga } from './decimali'
import { Anagrafica, Cedente, Cliente, DatiFattura, Indirizzo, Riga } from './tipi'

export interface OpzioniCortesia {
  colore?: string
  /** Mostra i dati dell'azienda accanto al logo. */
  datiConLogo?: boolean
  /** Titolo stampato al posto del nome del tipo documento. */
  titolo?: string
  nota?: string
  notaBollo?: string
}

const esc = (s?: string) => (s ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;')
const nome = (a: Anagrafica) => a.denominazione?.trim() || `${a.nome ?? ''} ${a.cognome ?? ''}`.trim()
const dataIt = (d: string) => d.split('-').reverse().join('/')
const etichetta = (elenco: [string, string][], v?: string) => elenco.find(([k]) => k === v)?.[1] ?? v ?? ''
const num = (v: Dec) => euro(v)
const qta = (v?: Dec) => (v === undefined ? '' : formatta(v, 0, 8).replace('.', ','))

function indirizzo(s: Indirizzo) {
  return `${esc(s.indirizzo)}${s.numeroCivico ? ' ' + esc(s.numeroCivico) : ''}<br>${esc(s.cap)} ${esc(s.comune)}${s.provincia ? ` (${esc(s.provincia)})` : ''}${s.nazione !== 'IT' ? ' – ' + esc(s.nazione) : ''}`
}

function stile(colore: string) {
  return `
  @page { size: A4; margin: 16mm 14mm; }
  body { font-family: -apple-system, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif; font-size: 10.5pt; color: #1d2330; margin: 0; }
  h1 { font-size: 18pt; margin: 0 0 2mm; color: ${colore}; }
  .testa { display: flex; justify-content: space-between; gap: 8mm; margin-bottom: 6mm; }
  .box { border: 1px solid #d5dae1; border-radius: 2mm; padding: 3mm 4mm; flex: 1; line-height: 1.45; }
  .box h3 { margin: 0 0 1.5mm; font-size: 8pt; text-transform: uppercase; letter-spacing: .05em; color: #6a7383; }
  .logo { max-width: 55mm; max-height: 22mm; display: block; margin-bottom: 2mm; }
  .estremi { display: flex; align-items: flex-end; gap: 10mm; border-top: 2px solid ${colore}; border-bottom: 1px solid #d5dae1; padding: 3mm 1mm; margin-bottom: 6mm; }
  .estremi h1 { flex: 1; margin: 0; font-size: 16pt; }
  .estremi div { line-height: 1.3; }
  .estremi small { display: block; font-size: 7.5pt; text-transform: uppercase; letter-spacing: .05em; color: #6a7383; }
  .estremi strong { font-size: 12pt; }
  table { width: 100%; border-collapse: collapse; margin-bottom: 6mm; }
  th { text-align: left; font-size: 8pt; text-transform: uppercase; color: #6a7383; border-bottom: 1.5px solid ${colore}; padding: 1.5mm 2mm; }
  td { padding: 1.8mm 2mm; border-bottom: 1px solid #e6e9ee; vertical-align: top; }
  tr.commento td { font-style: italic; color: #4a5263; background: #f6f7f9; }
  .n { text-align: right; white-space: nowrap; }
  th.n { text-align: right; }
  .cod { color: #64748b; font-size: 0.92em; margin-right: 4px; }
  .sotto { display: flex; gap: 10mm; align-items: flex-start; }
  .sotto > div { flex: 1; }
  .totali td { border: 0; padding: 1mm 2mm; }
  .totali .forte td { font-weight: 700; font-size: 12pt; border-top: 1.5px solid ${colore}; padding-top: 2mm; }
  .firme { display: flex; gap: 10mm; margin-top: 14mm; }
  .firme div { flex: 1; border-top: 1px solid #6a7383; padding-top: 1.5mm; font-size: 8pt; color: #6a7383; }
  .nota { color: #6a7383; font-size: 8.5pt; margin-top: 8mm; border-top: 1px solid #e6e9ee; padding-top: 3mm; }`
}

function boxCedente(ced: Cedente, conLogo: boolean) {
  const logo = ced.logo ? `<img class="logo" src="${esc(ced.logo)}" alt="">` : ''
  if (logo && !conLogo) return `<div class="box">${logo}</div>`
  const rea = ced.rea?.numero
    ? `<br><small>REA ${esc(ced.rea.ufficio)} ${esc(ced.rea.numero)}${ced.rea.capitaleSociale ? ` – Cap. soc. € ${esc(ced.rea.capitaleSociale)} i.v.` : ''}${ced.rea.socioUnico === 'SU' ? ' – Socio unico' : ''}${ced.rea.inLiquidazione ? ' – In liquidazione' : ''}</small>`
    : ''
  const contatti = [ced.telefono && 'Tel. ' + ced.telefono, ced.fax && 'Fax ' + ced.fax, ced.email, ced.sitoWeb].filter(Boolean).join(' · ')
  return `<div class="box">${logo}<h3>Mittente</h3><strong>${esc(nome(ced))}</strong><br>${indirizzo(ced.sede)}<br>
    P.IVA ${esc(ced.idPaese)}${esc(ced.partitaIva)}${ced.codiceFiscale ? ` – C.F. ${esc(ced.codiceFiscale)}` : ''}${rea}
    <br><small>Regime: ${esc(etichetta(REGIMI_FISCALI, ced.regimeFiscale))}</small>
    ${contatti ? `<br><small>${esc(contatti)}</small>` : ''}</div>`
}

function boxCliente(cli: Cliente, titolo = 'Destinatario') {
  return `<div class="box"><h3>${titolo}</h3><strong>${esc(nome(cli))}</strong><br>${indirizzo(cli.sede)}<br>
    ${cli.partitaIva ? `P.IVA ${esc(cli.idPaese || 'IT')}${esc(cli.partitaIva)}` : ''}${cli.partitaIva && cli.codiceFiscale ? ' – ' : ''}${cli.codiceFiscale ? `C.F. ${esc(cli.codiceFiscale)}` : ''}</div>`
}

export function copiaCortesia(dati: DatiFattura, c: Calcolo, o: OpzioniCortesia = {}): string {
  const { cedente: ced, cliente: cli, fattura: f } = dati
  const tipo = o.titolo || etichetta(TIPI_DOCUMENTO, f.tipoDocumento)
  const colore = o.colore || '#1d2330'
  const righe = c.righe
    .map(
      (r) => r.riga.commento ? `<tr class="commento"><td colspan="6">${esc(r.riga.descrizione).replace(/\n/g, '<br>')}</td></tr>` : `<tr>
        <td>${r.riga.codiceArticolo ? `<span class="cod">${esc(r.riga.codiceArticolo)}</span> ` : ''}${esc(r.riga.descrizione).replace(/\n/g, '<br>')}</td>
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
<style>${stile(colore)}</style></head><body>
<div class="testa">
  ${boxCedente(ced, o.datiConLogo !== false)}
  ${boxCliente(cli)}
</div>
<div class="estremi">
  <h1>${esc(tipo)}</h1>
  <div><small>Numero</small><strong>${esc(f.numero)}</strong></div>
  <div><small>Data</small><strong>${dataIt(f.data)}</strong></div>
  ${f.collegata?.numero ? `<div><small>Rif. fattura</small>${esc(f.collegata.numero)}${f.collegata.data ? ' del ' + dataIt(f.collegata.data) : ''}</div>` : ''}
</div>
${f.causale ? `<p><strong>Causale:</strong> ${esc(f.causale)}</p>` : ''}
<table>
  <thead><tr><th>Descrizione</th><th class="n">Quantità</th><th class="n">Prezzo</th><th class="n">Sconto</th><th class="n">IVA</th><th class="n">Importo</th></tr></thead>
  <tbody>${righe}</tbody>
</table>
<div class="sotto">
  <div>
    <table><thead><tr><th>Riepilogo IVA</th><th class="n">Imponibile</th><th class="n">Imposta</th></tr></thead><tbody>${riepiloghi}</tbody></table>
    ${pag ? `<p><strong>Pagamento:</strong> ${esc(etichetta(MODALITA_PAGAMENTO, pag.modalita))}${c.rate.length > 1 ? '' : ` entro il ${dataIt(c.rate[0]?.scadenza ?? f.data)}`}${iban ? `<br>IBAN ${esc(iban)}` : ''}</p>
    ${c.rate.length > 1 ? `<table><thead><tr><th>Scadenza</th><th class="n">Importo</th></tr></thead><tbody>${c.rate.map((r) => `<tr><td>${dataIt(r.scadenza)}</td><td class="n">${num(r.importo)}</td></tr>`).join('')}</tbody></table>` : ''}` : ''}
  </div>
  <div>
    <table class="totali"><tbody>
      <tr><td>Imponibile${c.cassa ? ' (incluso contributo)' : ''}</td><td class="n">${num(c.imponibile)}</td></tr>
      ${c.cassa ? `<tr><td>di cui ${esc(etichetta(TIPI_CASSA, c.cassa.tipo))} ${formatta(c.cassa.aliquota, 0, 2).replace('.', ',')}%</td><td class="n">${num(c.cassa.importo)}</td></tr>` : ''}
      <tr><td>IVA</td><td class="n">${num(c.imposta)}</td></tr>
      <tr class="forte"><td>Totale documento</td><td class="n">€ ${num(c.totale)}</td></tr>
      ${c.ritenuta ? `<tr><td>Ritenuta d'acconto ${formatta(c.ritenuta.aliquota, 0, 2).replace('.', ',')}%</td><td class="n">− ${num(c.ritenuta.importo)}</td></tr>` : ''}
      ${c.ritenuta ? `<tr class="forte"><td>Netto a pagare</td><td class="n">€ ${num(c.netto)}</td></tr>` : ''}
      ${c.bollo ? `<tr><td colspan="2"><small>${esc(o.notaBollo || "Imposta di bollo da 2,00 € assolta in modo virtuale ai sensi dell'art. 6 del DM 17/06/2014")}</small></td></tr>` : ''}
    </tbody></table>
  </div>
</div>
<div class="nota">${esc(o.nota || "Copia di cortesia priva di valore fiscale. L'originale è il file XML trasmesso tramite il Sistema di Interscambio ed è disponibile nell'area riservata del sito dell'Agenzia delle Entrate.")}</div>
</body></html>`
}


export interface DatiStampaDdt {
  cedente: Cedente
  numero: string
  data: string
  cliente: Cliente
  destinazione?: string
  causaleTrasporto: string
  trasportoACura: string
  vettore?: string
  aspettoBeni?: string
  colli?: string
  peso?: string
  porto?: string
  dataOraTrasporto?: string
  righe: Riga[]
  note?: string
}

/** Documento di trasporto stampabile. */
export function stampaDdt(d: DatiStampaDdt, o: OpzioniCortesia & { conPrezzi?: boolean } = {}): string {
  const colore = o.colore || '#1d2330'
  const prezzi = !!o.conPrezzi
  const righe = d.righe
    .map((r) => {
      const q = r.quantita ?? '1'
      const imp = prezzi && r.prezzoUnitario ? euro(totaleRiga(dec(q), dec(r.prezzoUnitario))) : ''
      return `<tr><td>${esc(r.codiceArticolo)}</td><td>${esc(r.descrizione).replace(/\n/g, '<br>')}</td><td>${esc(r.unitaMisura)}</td><td class="n">${esc(q.replace('.', ','))}</td>${prezzi ? `<td class="n">${r.prezzoUnitario ? esc(String(r.prezzoUnitario).replace('.', ',')) : ''}</td><td class="n">${imp}</td>` : ''}</tr>`
    })
    .join('')
  const voce = (k: string, v?: string) => (v ? `<div><small>${k}</small><br>${esc(v)}</div>` : '')
  return `<!doctype html><html lang="it"><head><meta charset="utf-8"><title>DDT ${esc(d.numero)}</title><style>${stile(colore)}
  .trasporto { display: grid; grid-template-columns: repeat(4, 1fr); gap: 2mm 6mm; border: 1px solid #d5dae1; border-radius: 2mm; padding: 3mm 4mm; margin-bottom: 6mm; }
  .trasporto small { color: #6a7383; font-size: 7.5pt; text-transform: uppercase; }</style></head><body>
<div class="testa">
  ${boxCedente(d.cedente, o.datiConLogo !== false)}
  ${boxCliente(d.cliente, 'Destinatario')}
</div>
<div class="estremi">
  <h1>Documento di trasporto <span style="font-size:8pt;font-weight:400;color:#6a7383">D.P.R. 472/1996</span></h1>
  <div><small>Numero</small><strong>${esc(d.numero)}</strong></div>
  <div><small>Data</small><strong>${dataIt(d.data)}</strong></div>
</div>
${d.destinazione ? `<p><strong>Luogo di destinazione:</strong> ${esc(d.destinazione)}</p>` : ''}
<div class="trasporto">
  ${voce('Causale del trasporto', d.causaleTrasporto)}${voce('Trasporto a cura del', d.trasportoACura)}${voce('Vettore', d.vettore)}${voce('Inizio trasporto', d.dataOraTrasporto?.replace('T', ' '))}
  ${voce('Aspetto dei beni', d.aspettoBeni)}${voce('N. colli', d.colli)}${voce('Peso', d.peso)}${voce('Porto', d.porto)}
</div>
<table><thead><tr><th>Codice</th><th>Descrizione</th><th>U.M.</th><th class="n">Quantità</th>${prezzi ? '<th class="n">Prezzo</th><th class="n">Importo</th>' : ''}</tr></thead><tbody>${righe}</tbody></table>
${d.note ? `<p><strong>Note:</strong> ${esc(d.note)}</p>` : ''}
<div class="firme"><div>Firma conducente</div><div>Firma vettore</div><div>Firma destinatario</div></div>
</body></html>`
}

/** Report degli incassi di un periodo, stampabile in PDF per la contabilità. */
export function stampaReportIncassi(
  ced: Cedente,
  voci: VoceIncasso[],
  da: string,
  a: string,
  descrizioneConto: (c?: string) => string,
  o: { colore?: string } = {},
): string {
  const colore = o.colore || '#1d2330'
  const totale = voci.reduce((s, v) => s + v.importo, 0n)
  const perConto = new Map<string, Dec>()
  for (const v of voci) perConto.set(v.conto ?? '', (perConto.get(v.conto ?? '') ?? 0n) + v.importo)
  const righe = voci
    .map(
      (v) => `<tr><td>${dataIt(v.data)}</td><td>${esc(v.cliente)}</td><td>${esc(v.fattura)} del ${dataIt(v.dataFattura)}</td><td>${dataIt(v.scadenza)}</td>
      <td>${esc(v.modalita)}</td><td>${esc(v.conto)}${v.conto ? ' – ' + esc(descrizioneConto(v.conto)) : ''}</td><td class="n">${euro(v.importo)}</td></tr>`,
    )
    .join('')
  const conti = [...perConto]
    .map(([c, t]) => `<tr><td>${c ? `${esc(c)} – ${esc(descrizioneConto(c))}` : 'Senza conto'}</td><td class="n">${euro(t)}</td></tr>`)
    .join('')
  return `<!doctype html><html lang="it"><head><meta charset="utf-8"><title>Incassi</title><style>${stile(colore)}
  @page { size: A4 landscape; } td, th { font-size: 9pt; }</style></head><body>
<div class="estremi"><h1>Incassi dal ${dataIt(da)} al ${dataIt(a)}</h1><div><small>Ditta</small><strong>${esc(nome(ced))}</strong></div></div>
<table><thead><tr><th>Data incasso</th><th>Cliente</th><th>Fattura</th><th>Scadenza</th><th>Modalità</th><th>Conto</th><th class="n">Importo</th></tr></thead>
<tbody>${righe}</tbody></table>
<div class="sotto"><div><table><thead><tr><th>Totale per conto</th><th class="n">Importo</th></tr></thead><tbody>${conti}</tbody></table></div>
<div><table class="totali"><tbody><tr class="forte"><td>Totale incassi (${voci.length})</td><td class="n">€ ${euro(totale)}</td></tr></tbody></table></div></div>
</body></html>`
}
