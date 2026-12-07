// Lettura di file XML FatturaPA già esistenti (fatti con altri programmi o scaricati dal cassetto fiscale).
// Converte il tracciato nei dati dell'app, così si possono rivedere, ricalcolare e archiviare.
import { XMLParser } from 'fast-xml-parser'
import { calcolaFattura } from './calcoli'
import { CODICI_IVA, CodiceIva } from './codiciIva'
import { dec, formatta, totaleRiga, totaleRigaScontata } from './decimali'
import { nuovoId } from './archivio'
import { Anagrafica, Cedente, Cliente, DatiFattura, Indirizzo, Riga } from './tipi'

export interface ScadenzaLetta {
  data: string
  importo: string
}

export interface FatturaLetta {
  dati: DatiFattura
  /** ImportoTotaleDocumento scritto nel file (può mancare). */
  totaleDichiarato?: string
  scadenze: ScadenzaLetta[]
  /** Differenze o semplificazioni fatte durante la lettura. */
  avvisi: string[]
}

export interface FileLetto {
  formato: string // FPR12, FPA12...
  fatture: FatturaLetta[]
}

const SEMPRE_ARRAY = new Set([
  'FatturaElettronicaBody', 'DettaglioLinee', 'DatiRiepilogo', 'DatiPagamento', 'DettaglioPagamento',
  'Causale', 'DatiRitenuta', 'ScontoMaggiorazione', 'CodiceArticolo', 'AltriDatiGestionali',
  'DatiCassaPrevidenziale', 'DatiFattureCollegate', 'DatiDDT', 'RiferimentoNumeroLinea', 'Allegati',
])

/** Estrae l'XML da un file .xml oppure da un .xml.p7m firmato (formato CAdES, anche in base64). */
export function estraiXml(contenuto: Uint8Array): string {
  let testo = new TextDecoder('latin1').decode(contenuto)
  if (!testo.includes('FatturaElettronica') && /^[A-Za-z0-9+/=\s]+$/.test(testo.trim())) {
    // .p7m codificato in base64
    const bin = atob(testo.replace(/\s+/g, ''))
    testo = bin
  }
  const inizio = testo.indexOf('<?xml')
  const fineTag = testo.search(/<\/([A-Za-z0-9_]+:)?FatturaElettronica>/)
  if (fineTag < 0) throw new Error('Il file non contiene una fattura elettronica.')
  const chiusura = testo.slice(fineTag).match(/^<\/([A-Za-z0-9_]+:)?FatturaElettronica>/)![0]
  const start = inizio >= 0 && inizio < fineTag ? inizio : testo.search(/<([A-Za-z0-9_]+:)?FatturaElettronica[\s>]/)
  let xml = testo.slice(start, fineTag + chiusura.length)
  // Nei p7m il contenuto può essere spezzato in blocchi: togliamo i byte di controllo spuri.
  xml = xml.replace(/[\x00-\x08\x0B\x0C\x0E-\x1F]/g, '')
  // Rileggi in UTF-8 se il file lo dichiara (i caratteri accentati diventano corretti).
  if (/encoding=["']utf-8["']/i.test(xml) || !/encoding=/i.test(xml)) {
    try {
      xml = new TextDecoder('utf-8', { fatal: true }).decode(Uint8Array.from(xml, (c) => c.charCodeAt(0)))
    } catch {
      /* resta latin1 */
    }
  }
  return xml
}

export function leggiFattura(xml: string): FileLetto {
  const parser = new XMLParser({
    ignoreAttributes: false,
    attributeNamePrefix: '@',
    removeNSPrefix: true,
    parseTagValue: false,
    trimValues: true,
    isArray: (nome) => SEMPRE_ARRAY.has(nome),
  })
  const doc = parser.parse(xml)
  const radice = doc.FatturaElettronica
  if (!radice) throw new Error('Non è un file FatturaPA (manca FatturaElettronica).')
  const formato: string = radice['@versione'] ?? ''
  const h = radice.FatturaElettronicaHeader
  const trasm = h.DatiTrasmissione ?? {}

  const cp = h.CedentePrestatore
  const cedente: Cedente = {
    idPaese: cp.DatiAnagrafici.IdFiscaleIVA?.IdPaese ?? 'IT',
    partitaIva: cp.DatiAnagrafici.IdFiscaleIVA?.IdCodice ?? '',
    codiceFiscale: cp.DatiAnagrafici.CodiceFiscale,
    ...anagrafica(cp.DatiAnagrafici.Anagrafica),
    regimeFiscale: cp.DatiAnagrafici.RegimeFiscale ?? 'RF01',
    sede: sede(cp.Sede),
    email: cp.Contatti?.Email,
    telefono: cp.Contatti?.Telefono,
    fax: cp.Contatti?.Fax,
    rea: cp.IscrizioneREA?.NumeroREA
      ? {
          ufficio: cp.IscrizioneREA.Ufficio,
          numero: cp.IscrizioneREA.NumeroREA,
          capitaleSociale: cp.IscrizioneREA.CapitaleSociale,
          socioUnico: cp.IscrizioneREA.SocioUnico,
          inLiquidazione: cp.IscrizioneREA.StatoLiquidazione === 'LS',
        }
      : undefined,
    albo: cp.DatiAnagrafici.AlboProfessionale
      ? {
          nome: cp.DatiAnagrafici.AlboProfessionale,
          provincia: cp.DatiAnagrafici.ProvinciaAlbo,
          numero: cp.DatiAnagrafici.NumeroIscrizioneAlbo,
          data: cp.DatiAnagrafici.DataIscrizioneAlbo,
        }
      : undefined,
  }
  const cc = h.CessionarioCommittente
  const cliente: Cliente = {
    id: nuovoId(),
    idPaese: cc.DatiAnagrafici.IdFiscaleIVA?.IdPaese ?? (cc.DatiAnagrafici.CodiceFiscale ? 'IT' : undefined),
    partitaIva: cc.DatiAnagrafici.IdFiscaleIVA?.IdCodice,
    codiceFiscale: cc.DatiAnagrafici.CodiceFiscale,
    ...anagrafica(cc.DatiAnagrafici.Anagrafica),
    codiceDestinatario: trasm.CodiceDestinatario ?? '0000000',
    pec: trasm.PECDestinatario,
    sede: sede(cc.Sede),
  }

  const fatture: FatturaLetta[] = (radice.FatturaElettronicaBody as any[]).map((body) => {
    const avvisi: string[] = []
    const g = body.DatiGenerali.DatiGeneraliDocumento
    const ritenute = (g.DatiRitenuta ?? []) as any[]
    const rit = ritenute.find((r) => r.TipoRitenuta === 'RT01' || r.TipoRitenuta === 'RT02')
    const ced: Cedente = { ...cedente }
    const cli: Cliente = { ...cliente, id: nuovoId() }
    if (rit) {
      ced.ritenuta = { tipo: rit.TipoRitenuta, aliquota: rit.AliquotaRitenuta, causalePagamento: rit.CausalePagamento ?? 'A' }
      cli.sostitutoImposta = true
    }
    if (ritenute.some((r) => !['RT01', 'RT02'].includes(r.TipoRitenuta)))
      avvisi.push('Contributi previdenziali (INPS/ENASARCO…) non ancora gestiti: ignorati.')
    const casse = (g.DatiCassaPrevidenziale ?? []) as any[]
    if (casse.length > 1) avvisi.push('Più casse previdenziali nello stesso documento: importata solo la prima.')
    if (casse[0]) {
      const c = casse[0]
      ced.cassa = {
        tipo: c.TipoCassa,
        aliquota: formatta(dec(c.AlCassa)),
        codiceIva: codiceDa(c.AliquotaIVA, c.Natura, undefined, cedente.regimeFiscale)?.codice,
        soggettoRitenuta: c.Ritenuta === 'SI',
      }
    }
    if (g.ScontoMaggiorazione) avvisi.push('Sconti sul totale documento non gestiti: ignorati.')

    const riepiloghi = (body.DatiBeniServizi.DatiRiepilogo ?? []) as any[]
    const riferimenti: Record<string, string> = {}
    // DDT richiamati: numero di linea -> estremi del DDT
    const ddtDiLinea = new Map<number, { numero: string; data: string }>()
    const ddtSenzaLinee: { numero: string; data: string }[] = []
    for (const d of (body.DatiGenerali.DatiDDT ?? []) as any[]) {
      const est = { numero: String(d.NumeroDDT), data: d.DataDDT }
      const linee = (d.RiferimentoNumeroLinea ?? []) as string[]
      if (!linee.length) ddtSenzaLinee.push(est)
      for (const n of linee) ddtDiLinea.set(Number(n), est)
    }
    const esigibilita = riepiloghi.find((r) => r.EsigibilitaIVA)?.EsigibilitaIVA as 'I' | 'D' | 'S' | undefined
    const righe: Riga[] = ((body.DatiBeniServizi.DettaglioLinee ?? []) as any[]).map((l) => {
      const natura: string | undefined = l.Natura
      const rif = riepiloghi.find((r) => Number(r.AliquotaIVA) === Number(l.AliquotaIVA) && (r.Natura ?? '') === (natura ?? ''))?.RiferimentoNormativo
      const codice = codiceDa(l.AliquotaIVA, natura, rif, cedente.regimeFiscale)
      if (!codice) throw new Error(`Riga ${l.NumeroLinea}: aliquota ${l.AliquotaIVA}% ${natura ?? ''} non presente nella tabella codici IVA.`)
      if (rif && codice.natura) riferimenti[codice.codice] = rif
      let quantita: string | undefined = l.Quantita
      let prezzo: string = l.PrezzoUnitario
      const sm = (l.ScontoMaggiorazione ?? []) as any[]
      let sconto: string | undefined
      if (sm.length === 1 && sm[0].Tipo === 'SC' && sm[0].Percentuale) sconto = formatta(dec(sm[0].Percentuale), 0, 8)
      const atteso = sconto
        ? totaleRigaScontata(dec(quantita ?? '1'), dec(prezzo), dec(sconto))
        : totaleRiga(dec(quantita ?? '1'), dec(prezzo))
      if (atteso !== dec(l.PrezzoTotale)) {
        sconto = undefined
        avvisi.push(`Riga ${l.NumeroLinea}: sconto o arrotondamento sulla riga, importata con il prezzo totale (${l.PrezzoTotale}).`)
        quantita = '1'
        prezzo = l.PrezzoTotale
      }
      const commento = !l.Quantita && dec(l.PrezzoUnitario) === 0n && dec(l.PrezzoTotale) === 0n
      return {
        codiceArticolo: ((l.CodiceArticolo ?? []) as any[])[0]?.CodiceValore,
        commento: commento || undefined,
        ddt: ddtDiLinea.get(Number(l.NumeroLinea)) ?? (ddtSenzaLinee.length === 1 ? ddtSenzaLinee[0] : undefined),
        descrizione: l.Descrizione ?? '',
        quantita: quantita && !commento ? formatta(dec(quantita), 0, 8) : undefined,
        unitaMisura: l.UnitaMisura,
        prezzoUnitario: formatta(dec(prezzo), 2, 8),
        codiceIva: codice.codice,
        ritenuta: l.Ritenuta === 'SI',
        sconto,
      }
    })
    const collegata = ((body.DatiGenerali.DatiFattureCollegate ?? []) as any[])[0]

    const pagamenti = ((body.DatiPagamento ?? []) as any[]).flatMap((p) =>
      ((p.DettaglioPagamento ?? []) as any[]).map((d) => ({ condizioni: p.CondizioniPagamento, ...d })),
    )
    const primo = pagamenti[0]
    const dati: DatiFattura = {
      cedente: ced,
      cliente: cli,
      progressivoInvio: (trasm.ProgressivoInvio ?? '00000').slice(0, 5),
      fattura: {
        tipoDocumento: g.TipoDocumento,
        divisa: g.Divisa ?? 'EUR',
        data: g.Data,
        numero: g.Numero,
        causale: (g.Causale ?? []).join(' ') || undefined,
        righe,
        bollo: g.DatiBollo ? 'si' : 'no',
        riferimentiNormativi: riferimenti,
        collegata: collegata?.IdDocumento ? { numero: collegata.IdDocumento, data: collegata.Data ?? '' } : undefined,
        esigibilitaIva: esigibilita && esigibilita !== 'I' ? esigibilita : undefined,
        pagamento: primo
          ? {
              condizioni: primo.condizioni ?? 'TP02',
              modalita: primo.ModalitaPagamento,
              scadenza: primo.DataScadenzaPagamento,
              iban: primo.IBAN,
              rate: pagamenti.length > 1 ? pagamenti.map((p) => p.DataScadenzaPagamento ?? g.Data) : undefined,
            }
          : undefined,
        senzaDatiPagamento: pagamenti.length ? undefined : true,
      },
    }
    if (ddtSenzaLinee.length > 1) avvisi.push(`${ddtSenzaLinee.length} DDT richiamati senza numero di riga: riferimenti non collegati alle righe.`)
    if (body.Allegati?.length) avvisi.push(`${body.Allegati.length} allegato/i nel file: non importati.`)
    if (pagamenti.length > 1) avvisi.push(`${pagamenti.length} rate di pagamento: diventano ${pagamenti.length} scadenze.`)

    // Ricalcolo e confronto con quanto dichiarato nel file
    const calcolo = calcolaFattura(ced, cli, dati.fattura)
    const totaleDichiarato: string | undefined = g.ImportoTotaleDocumento
    if (totaleDichiarato && dec(totaleDichiarato) !== calcolo.totale)
      avvisi.push(`Il totale ricalcolato (${formatta(calcolo.totale)}) è diverso da quello nel file (${totaleDichiarato}).`)
    for (const r of riepiloghi) {
      const mio = calcolo.riepiloghi.find((x) => Number(x.aliquota) === Number(r.AliquotaIVA) && (x.natura ?? '') === (r.Natura ?? ''))
      if (mio && dec(r.Imposta) !== mio.imposta)
        avvisi.push(`IVA al ${Number(r.AliquotaIVA)}%: nel file ${r.Imposta}, ricalcolata ${formatta(mio.imposta)}.`)
    }

    const scadenze: ScadenzaLetta[] = pagamenti.length
      ? pagamenti.map((p) => ({ data: p.DataScadenzaPagamento ?? g.Data, importo: formatta(dec(p.ImportoPagamento ?? '0')) }))
      : [{ data: g.Data, importo: formatta(calcolo.netto) }]

    return { dati, totaleDichiarato, scadenze: scadenze.filter((s) => dec(s.importo) > 0n), avvisi }
  })

  return { formato, fatture }
}

function codiceDa(aliquota: string, natura: string | undefined, rif: string | undefined, regime: string): CodiceIva | undefined {
  const candidati = CODICI_IVA.filter((c) => Number(c.aliquota) === Number(aliquota) && (c.natura ?? '') === (natura ?? ''))
  if (candidati.length <= 1) return candidati[0]
  // Più codici con la stessa natura (N2.2): scegli in base al riferimento normativo o al regime.
  const r = (rif ?? '').toLowerCase()
  if (r.includes('190/2014') || r.includes('forfet') || r.includes('forfett') || regime === 'RF19') return candidati.find((c) => c.codice === '00-FORF')
  if (r.includes('98/2011') || r.includes('minimi') || regime === 'RF02') return candidati.find((c) => c.codice === '00-MINIMI')
  return candidati.find((c) => c.codice === '00-FCAM') ?? candidati[0]
}

function anagrafica(a: any): Anagrafica {
  return a?.Denominazione ? { denominazione: a.Denominazione } : { nome: a?.Nome, cognome: a?.Cognome }
}

function sede(s: any): Indirizzo {
  return {
    indirizzo: s?.Indirizzo ?? '',
    numeroCivico: s?.NumeroCivico,
    cap: s?.CAP ?? '',
    comune: s?.Comune ?? '',
    provincia: s?.Provincia,
    nazione: s?.Nazione ?? 'IT',
  }
}
