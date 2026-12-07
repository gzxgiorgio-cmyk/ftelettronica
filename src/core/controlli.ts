// Controlli "di buon senso" che lo schema XSD non fa ma che lo SdI o il buon senso richiedono.
// Restituiscono errori (bloccanti) e avvisi (da guardare).
import { calcolaFattura } from './calcoli'
import { trovaCodiceIva } from './codiciIva'
import { DatiFattura } from './tipi'

export interface Problema {
  livello: 'errore' | 'avviso'
  campo: string
  messaggio: string
}

export function controllaFattura(dati: DatiFattura): Problema[] {
  const p: Problema[] = []
  const err = (campo: string, messaggio: string) => p.push({ livello: 'errore', campo, messaggio })
  const avv = (campo: string, messaggio: string) => p.push({ livello: 'avviso', campo, messaggio })
  const { cedente, cliente, fattura } = dati

  // Cedente
  if (cedente.idPaese === 'IT' && !partitaIvaValida(cedente.partitaIva))
    err('cedente.partitaIva', 'La tua partita IVA non è valida (11 cifre con cifra di controllo).')
  if (cedente.codiceFiscale && !codiceFiscaleValido(cedente.codiceFiscale))
    err('cedente.codiceFiscale', 'Il tuo codice fiscale non ha un formato valido.')
  if (!cedente.denominazione?.trim() && !(cedente.nome?.trim() && cedente.cognome?.trim()))
    err('cedente.anagrafica', 'Indica la tua denominazione oppure nome e cognome.')
  controllaSede(cedente.sede, 'cedente', err)

  // Cliente
  if (!cliente.denominazione?.trim() && !(cliente.nome?.trim() && cliente.cognome?.trim()))
    err('cliente.anagrafica', 'Indica la denominazione del cliente oppure nome e cognome.')
  if (!cliente.partitaIva && !cliente.codiceFiscale)
    err('cliente.partitaIva', 'Il cliente deve avere almeno partita IVA o codice fiscale.')
  if ((cliente.idPaese || 'IT') === 'IT' && cliente.partitaIva && !partitaIvaValida(cliente.partitaIva))
    err('cliente.partitaIva', 'La partita IVA del cliente non è valida.')
  if (cliente.codiceFiscale && (cliente.idPaese || 'IT') === 'IT' && !codiceFiscaleValido(cliente.codiceFiscale))
    err('cliente.codiceFiscale', 'Il codice fiscale del cliente non ha un formato valido.')
  const cd = (cliente.codiceDestinatario || '').trim()
  if (cd && !/^[A-Z0-9]{7}$/i.test(cd)) err('cliente.codiceDestinatario', 'Il codice destinatario deve avere 7 caratteri.')
  if ((!cd || cd === '0000000') && !cliente.pec && (cliente.idPaese || 'IT') === 'IT')
    avv('cliente.codiceDestinatario', 'Né codice destinatario né PEC: la fattura sarà disponibile al cliente solo nel suo cassetto fiscale.')
  controllaSede(cliente.sede, 'cliente', err)

  // Documento
  if (!/^\d{4}-\d{2}-\d{2}$/.test(fattura.data)) err('fattura.data', 'La data deve essere nel formato AAAA-MM-GG.')
  else if (fattura.data > oggi()) err('fattura.data', 'La data della fattura non può essere nel futuro.')
  if (!/\d/.test(fattura.numero)) err('fattura.numero', 'Il numero della fattura deve contenere almeno una cifra.')
  if (!/^[A-Za-z0-9]{1,5}$/.test(dati.progressivoInvio))
    err('progressivoInvio', 'Il progressivo invio deve avere da 1 a 5 caratteri alfanumerici.')
  if (fattura.righe.length === 0) err('righe', 'Aggiungi almeno una riga.')

  fattura.righe.forEach((r, i) => {
    const n = i + 1
    if (!r.descrizione.trim()) err(`righe.${i}.descrizione`, `Riga ${n}: manca la descrizione.`)
    try {
      trovaCodiceIva(r.codiceIva)
    } catch {
      err(`righe.${i}.codiceIva`, `Riga ${n}: codice IVA "${r.codiceIva}" sconosciuto.`)
    }
    if (!/^-?\d+([.,]\d{1,8})?$/.test(r.prezzoUnitario.trim())) err(`righe.${i}.prezzoUnitario`, `Riga ${n}: prezzo non valido.`)
    if (r.quantita?.trim() && !/^\d+([.,]\d{1,8})?$/.test(r.quantita.trim())) err(`righe.${i}.quantita`, `Riga ${n}: quantità non valida.`)
  })

  if (p.some((x) => x.livello === 'errore')) return p

  // Coerenza regime / codici IVA
  const calcolo = calcolaFattura(cedente, cliente, fattura)
  if (cedente.regimeFiscale === 'RF19' && calcolo.righe.some((r) => !r.codice.natura))
    avv('righe', 'Sei in regime forfetario (RF19) ma ci sono righe con IVA: di solito si usa il codice 00-FORF.')
  if (cedente.regimeFiscale === 'RF19' && cliente.sostitutoImposta && cedente.ritenuta)
    avv('ritenuta', 'I forfetari di norma non subiscono la ritenuta d\'acconto: controlla le impostazioni.')
  if (cedente.regimeFiscale === 'RF21' && fattura.data < '2027-01-11')
    avv('cedente.regimeFiscale', 'Il regime RF21 è accettato dallo SdI solo dall\'11 gennaio 2027.')
  if (calcolo.righe.some((r) => r.codice.daVerificare) && fattura.data >= '2027-01-01')
    avv('riferimentoNormativo', 'Alcuni riferimenti normativi 2027 (Testo unico IVA) non sono ancora confermati dall\'Agenzia: controllali.')
  if (calcolo.totale <= 0n && fattura.tipoDocumento === 'TD01')
    avv('totale', 'Il totale è zero o negativo: per uno storno usa una nota di credito (TD04).')
  return p
}

function controllaSede(s: DatiFattura['cedente']['sede'], chi: string, err: (c: string, m: string) => void) {
  if (!s.indirizzo?.trim()) err(`${chi}.sede.indirizzo`, `Manca l'indirizzo (${chi}).`)
  if (!s.comune?.trim()) err(`${chi}.sede.comune`, `Manca il comune (${chi}).`)
  if (s.nazione === 'IT') {
    if (!/^\d{5}$/.test(s.cap)) err(`${chi}.sede.cap`, `Il CAP deve avere 5 cifre (${chi}).`)
    if (s.provincia && !/^[A-Z]{2}$/i.test(s.provincia)) err(`${chi}.sede.provincia`, `La provincia va indicata con la sigla di 2 lettere (${chi}).`)
  }
  if (!/^[A-Z]{2}$/.test(s.nazione)) err(`${chi}.sede.nazione`, `La nazione va indicata con il codice di 2 lettere, es. IT (${chi}).`)
}

export function partitaIvaValida(piva: string): boolean {
  if (!/^\d{11}$/.test(piva)) return false
  let s = 0
  for (let i = 0; i < 10; i++) {
    let c = Number(piva[i])
    if (i % 2 === 1) {
      c *= 2
      if (c > 9) c -= 9
    }
    s += c
  }
  return (10 - (s % 10)) % 10 === Number(piva[10])
}

export function codiceFiscaleValido(cf: string): boolean {
  const v = cf.toUpperCase()
  if (/^\d{11}$/.test(v)) return partitaIvaValida(v) // società: CF numerico
  if (!/^[A-Z]{6}[0-9LMNPQRSTUV]{2}[A-EHLMPRST][0-9LMNPQRSTUV]{2}[A-Z][0-9LMNPQRSTUV]{3}[A-Z]$/.test(v)) return false
  const dispari = [1, 0, 5, 7, 9, 13, 15, 17, 19, 21, 2, 4, 18, 20, 11, 3, 6, 8, 12, 14, 16, 10, 22, 25, 24, 23]
  let s = 0
  for (let i = 0; i < 15; i++) {
    const ch = v[i]
    const k = /\d/.test(ch) ? Number(ch) : ch.charCodeAt(0) - 65
    s += i % 2 === 0 ? dispari[k] : k
  }
  return String.fromCharCode(65 + (s % 26)) === v[15]
}

function oggi(): string {
  const d = new Date()
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
}
