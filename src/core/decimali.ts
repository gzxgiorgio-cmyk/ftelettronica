// Aritmetica decimale esatta con BigInt: evita gli errori di arrotondamento
// dei numeri in virgola mobile (0.1 + 0.2 ...), che su una fattura non sono accettabili.

const SCALA = 8
const FATTORE = 10n ** BigInt(SCALA)

/** Numero decimale con 8 cifre dopo la virgola, rappresentato come intero. */
export type Dec = bigint

export function dec(valore: string | number): Dec {
  let s = String(valore).trim().replace(',', '.')
  if (s === '') return 0n
  if (!/^-?\d*(\.\d*)?$/.test(s)) throw new Error(`Numero non valido: "${valore}"`)
  const negativo = s.startsWith('-')
  if (negativo) s = s.slice(1)
  const [intera = '0', frazione = ''] = s.split('.')
  if (frazione.length > SCALA) throw new Error(`Troppe cifre decimali (max ${SCALA}): "${valore}"`)
  const v = BigInt(intera || '0') * FATTORE + BigInt((frazione + '0'.repeat(SCALA)).slice(0, SCALA))
  return negativo ? -v : v
}

export function somma(...valori: Dec[]): Dec {
  return valori.reduce((a, b) => a + b, 0n)
}

/** Arrotonda a `cifre` decimali, metà lontano da zero. */
export function arrotonda(v: Dec, cifre: number): Dec {
  if (cifre >= SCALA) return v
  const passo = 10n ** BigInt(SCALA - cifre)
  const neg = v < 0n
  const abs = neg ? -v : v
  const r = ((abs + passo / 2n) / passo) * passo
  return neg ? -r : r
}

/** Imposta = imponibile * aliquota / 100, arrotondata ai centesimi. */
export function percentuale(base: Dec, aliquota: Dec): Dec {
  // base e aliquota hanno 8 decimali: il prodotto ne ha 16, /100 e riportiamo a 8 con arrotondamento.
  const prodotto = base * aliquota // scala 16
  const diviso = prodotto / 100n // scala 16 (troncato su cifre irrilevanti)
  const passo = FATTORE * 10n ** BigInt(SCALA - 2) // da scala 16 a 2 decimali
  const neg = diviso < 0n
  const abs = neg ? -diviso : diviso
  const centesimi = (abs + passo / 2n) / passo
  const r = centesimi * 10n ** BigInt(SCALA - 2)
  return neg ? -r : r
}

/** Prodotto quantità × prezzo arrotondato ai centesimi (PrezzoTotale). */
export function totaleRiga(quantita: Dec, prezzo: Dec): Dec {
  const prodotto = quantita * prezzo // scala 16
  const passo = FATTORE * 10n ** BigInt(SCALA - 2)
  const neg = prodotto < 0n
  const abs = neg ? -prodotto : prodotto
  const r = ((abs + passo / 2n) / passo) * 10n ** BigInt(SCALA - 2)
  return neg ? -r : r
}

/** Totale riga con sconto percentuale: quantità × prezzo × (1 − sconto/100), ai centesimi. */
export function totaleRigaScontata(quantita: Dec, prezzo: Dec, scontoPercento: Dec): Dec {
  const lordo = quantita * prezzo // scala 16
  const cento = FATTORE * 100n
  const netto = (lordo * (cento - scontoPercento)) / cento // scala 16 (troncamento oltre la 16a cifra)
  const passo = FATTORE * 10n ** BigInt(SCALA - 2)
  const neg = netto < 0n
  const abs = neg ? -netto : netto
  const r = ((abs + passo / 2n) / passo) * 10n ** BigInt(SCALA - 2)
  return neg ? -r : r
}

/** Scorporo IVA: dal prezzo IVA inclusa al prezzo netto, con 8 decimali (metà per eccesso). */
export function scorpora(lordo: Dec, aliquota: Dec): Dec {
  const den = 100n * FATTORE + aliquota // (100 + aliquota) in scala 8
  const num = lordo * 100n * FATTORE // scala 16
  const neg = num < 0n
  const abs = neg ? -num : num
  const r = (abs * 2n + den) / (den * 2n) // arrotondato, scala 8
  return neg ? -r : r
}

/** Divide un importo in n parti ai centesimi: le prime uguali, l'ultima assorbe il resto. */
export function dividiInRate(totale: Dec, n: number): Dec[] {
  if (n <= 1) return [totale]
  const passo = 10n ** BigInt(SCALA - 2)
  const centesimi = totale / passo
  const quota = centesimi / BigInt(n)
  const rate = Array.from({ length: n - 1 }, () => quota * passo)
  rate.push(totale - quota * passo * BigInt(n - 1))
  return rate
}

/** Formatta con almeno `min` e al massimo `max` cifre decimali (punto come separatore). */
export function formatta(v: Dec, min = 2, max = min): string {
  const neg = v < 0n
  const abs = neg ? -v : v
  const intera = abs / FATTORE
  let frazione = (abs % FATTORE).toString().padStart(SCALA, '0').slice(0, max)
  while (frazione.length > min && frazione.endsWith('0')) frazione = frazione.slice(0, -1)
  return `${neg ? '-' : ''}${intera}${frazione ? '.' + frazione : ''}`
}

/** Formato per l'utente: 1.234,56 */
export function euro(v: Dec): string {
  const [i, f] = formatta(v, 2).replace('-', '').split('.')
  return `${v < 0n ? '-' : ''}${i.replace(/\B(?=(\d{3})+(?!\d))/g, '.')},${f}`
}
