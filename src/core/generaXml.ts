// Generazione del file XML FatturaPA, formato FPR12 (fattura tra privati), schema 1.2.x.
// L'ordine degli elementi segue esattamente lo schema XSD: non cambiarlo.
import { Calcolo, calcolaFattura } from './calcoli'
import { IMPORTO_BOLLO } from './codiciIva'
import { dec, formatta } from './decimali'
import { Anagrafica, Cliente, DatiFattura, Indirizzo } from './tipi'

export const NAMESPACE = 'http://ivaservizi.agenziaentrate.gov.it/docs/xsd/fatture/v1.2'

export interface Risultato {
  xml: string
  nomeFile: string
  calcolo: Calcolo
}

export function generaFattura(dati: DatiFattura): Risultato {
  const { cedente, cliente, fattura } = dati
  const calcolo = calcolaFattura(cedente, cliente, fattura)
  const x = new Scrittore()

  x.raw('<?xml version="1.0" encoding="UTF-8"?>')
  x.apri(
    `p:FatturaElettronica versione="FPR12" xmlns:ds="http://www.w3.org/2000/09/xmldsig#" xmlns:p="${NAMESPACE}" xmlns:xsi="http://www.w3.org/2001/XMLSchema-instance"`,
  )

  // ---------------- HEADER ----------------
  x.apri('FatturaElettronicaHeader')

  x.apri('DatiTrasmissione')
  x.apri('IdTrasmittente')
  x.el('IdPaese', cedente.idPaese)
  // Chi trasmette è il cedente stesso: si usa il suo codice fiscale (o la partita IVA se manca).
  x.el('IdCodice', (cedente.codiceFiscale || cedente.partitaIva).toUpperCase())
  x.chiudi('IdTrasmittente')
  x.el('ProgressivoInvio', dati.progressivoInvio)
  x.el('FormatoTrasmissione', 'FPR12')
  x.el('CodiceDestinatario', codiceDestinatario(cliente))
  if (cliente.pec && codiceDestinatario(cliente) === '0000000') x.el('PECDestinatario', cliente.pec)
  x.chiudi('DatiTrasmissione')

  x.apri('CedentePrestatore')
  x.apri('DatiAnagrafici')
  x.apri('IdFiscaleIVA')
  x.el('IdPaese', cedente.idPaese)
  x.el('IdCodice', cedente.partitaIva)
  x.chiudi('IdFiscaleIVA')
  if (cedente.codiceFiscale) x.el('CodiceFiscale', cedente.codiceFiscale.toUpperCase())
  anagrafica(x, cedente)
  x.el('RegimeFiscale', cedente.regimeFiscale)
  x.chiudi('DatiAnagrafici')
  sede(x, cedente.sede)
  if (cedente.email || cedente.telefono) {
    x.apri('Contatti')
    if (cedente.telefono) x.el('Telefono', cedente.telefono)
    if (cedente.email) x.el('Email', cedente.email)
    x.chiudi('Contatti')
  }
  x.chiudi('CedentePrestatore')

  x.apri('CessionarioCommittente')
  x.apri('DatiAnagrafici')
  if (cliente.partitaIva) {
    x.apri('IdFiscaleIVA')
    x.el('IdPaese', cliente.idPaese || 'IT')
    x.el('IdCodice', cliente.partitaIva)
    x.chiudi('IdFiscaleIVA')
  }
  if (cliente.codiceFiscale) x.el('CodiceFiscale', cliente.codiceFiscale.toUpperCase())
  anagrafica(x, cliente)
  x.chiudi('DatiAnagrafici')
  sede(x, cliente.sede)
  x.chiudi('CessionarioCommittente')

  x.chiudi('FatturaElettronicaHeader')

  // ---------------- BODY ----------------
  x.apri('FatturaElettronicaBody')

  x.apri('DatiGenerali')
  x.apri('DatiGeneraliDocumento')
  x.el('TipoDocumento', fattura.tipoDocumento)
  x.el('Divisa', fattura.divisa || 'EUR')
  x.el('Data', fattura.data)
  x.el('Numero', fattura.numero)
  if (calcolo.ritenuta) {
    x.apri('DatiRitenuta')
    x.el('TipoRitenuta', calcolo.ritenuta.tipo)
    x.el('ImportoRitenuta', formatta(calcolo.ritenuta.importo))
    x.el('AliquotaRitenuta', formatta(calcolo.ritenuta.aliquota))
    x.el('CausalePagamento', calcolo.ritenuta.causalePagamento)
    x.chiudi('DatiRitenuta')
  }
  if (calcolo.bollo) {
    x.apri('DatiBollo')
    x.el('BolloVirtuale', 'SI')
    x.el('ImportoBollo', IMPORTO_BOLLO)
    x.chiudi('DatiBollo')
  }
  if (calcolo.cassa) {
    const c = calcolo.cassa
    x.apri('DatiCassaPrevidenziale')
    x.el('TipoCassa', c.tipo)
    x.el('AlCassa', formatta(c.aliquota))
    x.el('ImportoContributoCassa', formatta(c.importo))
    x.el('ImponibileCassa', formatta(c.imponibile))
    x.el('AliquotaIVA', formatta(dec(c.codice.aliquota)))
    if (c.ritenuta) x.el('Ritenuta', 'SI')
    if (c.codice.natura) x.el('Natura', c.codice.natura)
    x.chiudi('DatiCassaPrevidenziale')
  }
  x.el('ImportoTotaleDocumento', formatta(calcolo.totale))
  for (const pezzo of spezza(fattura.causale ?? '', 200)) x.el('Causale', pezzo)
  x.chiudi('DatiGeneraliDocumento')
  if (fattura.collegata?.numero) {
    x.apri('DatiFattureCollegate')
    x.el('IdDocumento', fattura.collegata.numero)
    if (fattura.collegata.data) x.el('Data', fattura.collegata.data)
    x.chiudi('DatiFattureCollegate')
  }
  x.chiudi('DatiGenerali')

  x.apri('DatiBeniServizi')
  for (const r of calcolo.righe) {
    x.apri('DettaglioLinee')
    x.el('NumeroLinea', String(r.numero))
    x.el('Descrizione', r.riga.descrizione.slice(0, 1000))
    if (r.quantita !== undefined) x.el('Quantita', formatta(r.quantita, 2, 8))
    if (r.riga.unitaMisura) x.el('UnitaMisura', r.riga.unitaMisura)
    x.el('PrezzoUnitario', formatta(r.prezzoUnitario, 2, 8))
    if (r.sconto) {
      x.apri('ScontoMaggiorazione')
      x.el('Tipo', 'SC')
      x.el('Percentuale', formatta(r.sconto))
      x.chiudi('ScontoMaggiorazione')
    }
    x.el('PrezzoTotale', formatta(r.prezzoTotale))
    x.el('AliquotaIVA', formatta(dec(r.codice.aliquota)))
    if (r.ritenuta) x.el('Ritenuta', 'SI')
    if (r.codice.natura) x.el('Natura', r.codice.natura)
    x.chiudi('DettaglioLinee')
  }
  for (const g of calcolo.riepiloghi) {
    x.apri('DatiRiepilogo')
    x.el('AliquotaIVA', formatta(dec(g.aliquota)))
    if (g.natura) x.el('Natura', g.natura)
    x.el('ImponibileImporto', formatta(g.imponibile))
    x.el('Imposta', formatta(g.imposta))
    if (g.esigibilita) x.el('EsigibilitaIVA', g.esigibilita)
    if (g.riferimentoNormativo) x.el('RiferimentoNormativo', g.riferimentoNormativo.slice(0, 100))
    x.chiudi('DatiRiepilogo')
  }
  x.chiudi('DatiBeniServizi')

  const pag = fattura.pagamento
  if (pag) {
    x.apri('DatiPagamento')
    x.el('CondizioniPagamento', pag.condizioni)
    x.apri('DettaglioPagamento')
    x.el('ModalitaPagamento', pag.modalita)
    if (pag.scadenza) x.el('DataScadenzaPagamento', pag.scadenza)
    x.el('ImportoPagamento', formatta(calcolo.netto))
    const iban = (pag.iban || (pag.modalita === 'MP05' ? cedente.iban : '') || '').replace(/\s+/g, '').toUpperCase()
    if (iban) x.el('IBAN', iban)
    x.chiudi('DettaglioPagamento')
    x.chiudi('DatiPagamento')
  }

  x.chiudi('FatturaElettronicaBody')
  x.chiudi('p:FatturaElettronica')

  return { xml: x.toString(), nomeFile: nomeFile(dati), calcolo }
}

/** Nome file richiesto dallo SdI: IT + identificativo del trasmittente + "_" + progressivo. */
export function nomeFile(dati: DatiFattura): string {
  const id = (dati.cedente.codiceFiscale || dati.cedente.partitaIva).toUpperCase()
  return `${dati.cedente.idPaese}${id}_${dati.progressivoInvio}.xml`
}

export function codiceDestinatario(cliente: Cliente): string {
  const c = (cliente.codiceDestinatario || '').trim().toUpperCase()
  if (c) return c
  return (cliente.idPaese || 'IT') === 'IT' ? '0000000' : 'XXXXXXX'
}

function anagrafica(x: Scrittore, a: Anagrafica) {
  x.apri('Anagrafica')
  if (a.denominazione?.trim()) {
    x.el('Denominazione', a.denominazione)
  } else {
    x.el('Nome', a.nome ?? '')
    x.el('Cognome', a.cognome ?? '')
  }
  x.chiudi('Anagrafica')
}

function sede(x: Scrittore, s: Indirizzo) {
  x.apri('Sede')
  x.el('Indirizzo', s.indirizzo)
  if (s.numeroCivico) x.el('NumeroCivico', s.numeroCivico)
  // Per l'estero il CAP non ha un formato italiano: lo SdI accetta "00000".
  x.el('CAP', s.nazione === 'IT' ? s.cap : '00000')
  x.el('Comune', s.comune)
  if (s.provincia && s.nazione === 'IT') x.el('Provincia', s.provincia.toUpperCase())
  x.el('Nazione', s.nazione)
  x.chiudi('Sede')
}

function spezza(testo: string, max: number): string[] {
  const t = testo.trim()
  if (!t) return []
  const pezzi: string[] = []
  for (let i = 0; i < t.length; i += max) pezzi.push(t.slice(i, i + max))
  return pezzi
}

/** Converte i caratteri non ammessi dallo schema (solo Latin-1) in equivalenti accettati. */
export function latin1(s: string): string {
  return s
    .replace(/[‘’‚′]/g, "'")
    .replace(/[“”„″]/g, '"')
    .replace(/[–—]/g, '-')
    .replace(/…/g, '...')
    .replace(/€/g, 'EUR')
    .replace(/[^\u0009\u000A\u000D -~ -ÿ]/g, '?')
}

function escape(s: string): string {
  return latin1(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
}

class Scrittore {
  private righe: string[] = []
  private livello = 0
  raw(s: string) {
    this.righe.push(s)
  }
  apri(tag: string) {
    this.righe.push(`${'  '.repeat(this.livello)}<${tag}>`)
    this.livello++
  }
  chiudi(tag: string) {
    this.livello--
    this.righe.push(`${'  '.repeat(this.livello)}</${tag}>`)
  }
  el(tag: string, valore: string) {
    this.righe.push(`${'  '.repeat(this.livello)}<${tag}>${escape(valore.trim())}</${tag}>`)
  }
  toString() {
    return this.righe.join('\n') + '\n'
  }
}
