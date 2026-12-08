// Generazione del file XML FatturaPA, formato FPR12 (fattura tra privati), schema 1.2.x.
// L'ordine degli elementi segue esattamente lo schema XSD: non cambiarlo.
import { Calcolo, OpzioniCalcolo, calcolaFattura } from './calcoli'
import { IMPORTO_BOLLO } from './codiciIva'
import { dec, formatta } from './decimali'
import { Anagrafica, Cliente, DatiFattura, Indirizzo } from './tipi'
import { NodoSchema, applicaCampiAggiuntivi } from './campiAvanzati'

export const NAMESPACE = 'http://ivaservizi.agenziaentrate.gov.it/docs/xsd/fatture/v1.2'

export interface Risultato {
  xml: string
  nomeFile: string
  calcolo: Calcolo
}

export interface OpzioniXml extends OpzioniCalcolo {
  /** PDF da allegare (base64) con il suo nome file. */
  allegatoPdf?: { nome: string; base64: string }
  /** Albero dello schema XSD: serve solo se la fattura ha campi avanzati. */
  schema?: NodoSchema
}

// Paesi UE (per la dicitura "Inversione contabile" sui servizi N2.1 verso clienti UE).
const UE = new Set('AT BE BG CY CZ DE DK EE ES FI FR GR HR HU IE IT LT LU LV MT NL PL PT RO SE SI SK'.split(' '))

export function richiedeInversioneContabile(natura: string | undefined, paeseCliente: string | undefined): boolean {
  if (!natura) return false
  if (natura.startsWith('N6')) return true
  return natura === 'N2.1' && !!paeseCliente && paeseCliente !== 'IT' && UE.has(paeseCliente)
}

export function generaFattura(dati: DatiFattura, opzioni: OpzioniXml = {}): Risultato {
  const { cedente, cliente, fattura } = dati
  const calcolo = calcolaFattura(cedente, cliente, fattura, opzioni)
  const paeseCliente = cliente.idPaese || cliente.sede.nazione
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
  if (cedente.albo?.nome?.trim()) {
    x.el('AlboProfessionale', cedente.albo.nome)
    if (cedente.albo.provincia) x.el('ProvinciaAlbo', cedente.albo.provincia.toUpperCase())
    if (cedente.albo.numero) x.el('NumeroIscrizioneAlbo', cedente.albo.numero)
    if (cedente.albo.data) x.el('DataIscrizioneAlbo', cedente.albo.data)
  }
  x.el('RegimeFiscale', cedente.regimeFiscale)
  x.chiudi('DatiAnagrafici')
  sede(x, cedente.sede)
  const rea = cedente.rea
  if (rea?.ufficio?.trim() && rea.numero?.trim()) {
    x.apri('IscrizioneREA')
    x.el('Ufficio', rea.ufficio.toUpperCase())
    x.el('NumeroREA', rea.numero)
    if (rea.capitaleSociale?.trim()) x.el('CapitaleSociale', formatta(dec(rea.capitaleSociale)))
    if (rea.socioUnico) x.el('SocioUnico', rea.socioUnico)
    x.el('StatoLiquidazione', rea.inLiquidazione ? 'LS' : 'LN')
    x.chiudi('IscrizioneREA')
  }
  if (cedente.email || cedente.telefono || cedente.fax) {
    x.apri('Contatti')
    if (cedente.telefono) x.el('Telefono', cedente.telefono.slice(0, 12))
    if (cedente.fax) x.el('Fax', cedente.fax.slice(0, 12))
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
  // DatiDDT: un blocco per DDT, con le linee della fattura che ne derivano.
  const ddt = new Map<string, { numero: string; data: string; linee: number[] }>()
  for (const r of calcolo.righe) {
    if (!r.riga.ddt) continue
    const k = r.riga.ddt.numero + '|' + r.riga.ddt.data
    if (!ddt.has(k)) ddt.set(k, { ...r.riga.ddt, linee: [] })
    ddt.get(k)!.linee.push(r.numero)
  }
  for (const d of ddt.values()) {
    x.apri('DatiDDT')
    x.el('NumeroDDT', d.numero)
    x.el('DataDDT', d.data)
    for (const l of d.linee) x.el('RiferimentoNumeroLinea', String(l))
    x.chiudi('DatiDDT')
  }
  x.chiudi('DatiGenerali')

  x.apri('DatiBeniServizi')
  for (const r of calcolo.righe) {
    x.apri('DettaglioLinee')
    x.el('NumeroLinea', String(r.numero))
    const codiceArt = r.riga.codiceArticolo?.trim()
    if (codiceArt && !r.riga.commento) {
      x.apri('CodiceArticolo')
      x.el('CodiceTipo', 'INTERNO')
      x.el('CodiceValore', codiceArt.slice(0, 35))
      x.chiudi('CodiceArticolo')
    }
    x.el('Descrizione', r.riga.descrizione.slice(0, 1000))
    if (r.quantita !== undefined && !r.riga.commento) x.el('Quantita', formatta(r.quantita, 2, 8))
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
    if (fattura.inversioneInAltriDati && richiedeInversioneContabile(r.codice.natura, paeseCliente)) {
      x.apri('AltriDatiGestionali')
      x.el('TipoDato', 'INVCONT')
      x.el('RiferimentoTesto', 'Inversione contabile')
      x.chiudi('AltriDatiGestionali')
    }
    x.chiudi('DettaglioLinee')
  }
  for (const g of calcolo.riepiloghi) {
    x.apri('DatiRiepilogo')
    x.el('AliquotaIVA', formatta(dec(g.aliquota)))
    if (g.natura) x.el('Natura', g.natura)
    x.el('ImponibileImporto', formatta(g.imponibile))
    x.el('Imposta', formatta(g.imposta))
    if (g.esigibilita) x.el('EsigibilitaIVA', g.esigibilita)
    let rif = g.riferimentoNormativo
    if (!fattura.inversioneInAltriDati && richiedeInversioneContabile(g.natura, paeseCliente) && !/inversione contabile/i.test(rif ?? ''))
      rif = `Inversione contabile - ${rif ?? ''}`.replace(/ - $/, '')
    if (rif) x.el('RiferimentoNormativo', rif.slice(0, 100))
    x.chiudi('DatiRiepilogo')
  }
  x.chiudi('DatiBeniServizi')

  const pag = fattura.pagamento
  if (pag && !fattura.senzaDatiPagamento) {
    const iban = (pag.iban || (['MP05', 'MP12', 'MP19', 'MP20', 'MP21'].includes(pag.modalita) ? cedente.iban : '') || '').replace(/\s+/g, '').toUpperCase()
    x.apri('DatiPagamento')
    x.el('CondizioniPagamento', calcolo.rate.length > 1 ? 'TP01' : pag.condizioni)
    for (const rata of calcolo.rate) {
      x.apri('DettaglioPagamento')
      x.el('ModalitaPagamento', pag.modalita)
      x.el('DataScadenzaPagamento', rata.scadenza)
      x.el('ImportoPagamento', formatta(rata.importo))
      if (iban && pag.modalita !== 'MP12') x.el('IBAN', iban)
      x.chiudi('DettaglioPagamento')
    }
    x.chiudi('DatiPagamento')
  }

  if (opzioni.allegatoPdf) {
    x.apri('Allegati')
    x.el('NomeAttachment', opzioni.allegatoPdf.nome.slice(0, 60))
    x.el('FormatoAttachment', 'PDF')
    x.el('DescrizioneAttachment', 'Copia di cortesia')
    x.el('Attachment', opzioni.allegatoPdf.base64)
    x.chiudi('Allegati')
  }

  x.chiudi('FatturaElettronicaBody')
  x.chiudi('p:FatturaElettronica')

  let xml = x.toString()
  const campiRighe = calcolo.righe.map((r) => r.riga.campiAggiuntivi)
  if (fattura.campiAggiuntivi?.length || campiRighe.some((c) => c?.length)) {
    if (!opzioni.schema) throw new Error('Per i campi avanzati serve lo schema XSD.')
    xml = applicaCampiAggiuntivi(xml, opzioni.schema, fattura.campiAggiuntivi ?? [], campiRighe)
  }
  return { xml, nomeFile: nomeFile(dati), calcolo }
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
