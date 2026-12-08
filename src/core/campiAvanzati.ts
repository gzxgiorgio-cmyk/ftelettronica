// Campi avanzati: qualsiasi campo del tracciato FatturaPA, identificato con la numerazione
// delle specifiche tecniche ministeriali (es. 2.1.3.2 DatiContratto > IdDocumento).
// L'albero dei campi, l'ordine e i vincoli vengono letti dallo schema XSD ufficiale, così la
// numerazione coincide con quella delle specifiche e i valori finiscono nel punto giusto dell'XML.
import { XMLBuilder, XMLParser } from 'fast-xml-parser'
import { latin1 } from './generaXml'

/** Un valore da scrivere in un campo del tracciato. */
export interface CampoAggiuntivo {
  /** Numerazione delle specifiche, es. "2.1.3.2". Per i campi di riga: "2.2.1.16.1". */
  numero: string
  /**
   * Gruppo: i campi con lo stesso gruppo finiscono nello stesso blocco ripetibile
   * (es. due DatiContratto distinti = gruppi 1 e 2). Predefinito 1.
   */
  gruppo?: number
  valore: string
}

export interface Vincoli {
  base: string // xs:string, xs:decimal, xs:date...
  pattern?: string
  valori?: [string, string][] // enumerazioni con descrizione
  lunghezza?: number
  minLunghezza?: number
  maxLunghezza?: number
  min?: string
  max?: string
}

export interface NodoSchema {
  numero: string
  nome: string
  /** Percorso dei nomi dalla radice, es. ["FatturaElettronicaBody","DatiGenerali","DatiContratto","IdDocumento"]. */
  percorso: string[]
  minOccurs: number
  maxOccurs: number // Infinity = unbounded
  descrizione?: string
  figli: NodoSchema[]
  /** Solo per i campi semplici (foglie). */
  vincoli?: Vincoli
  /** Il campo fa parte di un'alternativa (es. Denominazione oppure Nome e Cognome). */
  alternativa?: boolean
}

const parserXsd = () =>
  new XMLParser({ ignoreAttributes: false, attributeNamePrefix: '', preserveOrder: true, trimValues: true, parseTagValue: false })

type NodoXml = Record<string, any>
const nomeTag = (n: NodoXml) => Object.keys(n).find((k) => k !== ':@')!
const figliDi = (n: NodoXml): NodoXml[] => n[nomeTag(n)] ?? []
const attr = (n: NodoXml): Record<string, string> => n[':@'] ?? {}
const testo = (n: NodoXml): string =>
  figliDi(n)
    .map((c) => (c['#text'] !== undefined ? String(c['#text']) : testo(c)))
    .join(' ')
    .replace(/\s+/g, ' ')
    .trim()

function documentazione(n: NodoXml): string | undefined {
  const ann = figliDi(n).find((c) => nomeTag(c) === 'xs:annotation')
  const doc = ann && figliDi(ann).find((c) => nomeTag(c) === 'xs:documentation')
  return doc ? testo(doc) || undefined : undefined
}

/** Legge lo schema XSD e restituisce l'albero dei campi con la numerazione delle specifiche. */
export function leggiSchema(xsd: string): NodoSchema {
  const radice = parserXsd().parse(xsd.replace(/^﻿/, ''))
  const schema = radice.find((n: NodoXml) => nomeTag(n) === 'xs:schema')
  const complessi = new Map<string, NodoXml>()
  const semplici = new Map<string, NodoXml>()
  let elementoRadice: NodoXml | undefined
  for (const n of figliDi(schema)) {
    const t = nomeTag(n)
    if (t === 'xs:complexType') complessi.set(attr(n).name, n)
    else if (t === 'xs:simpleType') semplici.set(attr(n).name, n)
    else if (t === 'xs:element') elementoRadice = n
  }

  const vincoliDi = (tipo: string): Vincoli => {
    if (tipo.startsWith('xs:')) return { base: tipo }
    const st = semplici.get(tipo)
    const restr = st && figliDi(st).find((c) => nomeTag(c) === 'xs:restriction')
    if (!restr) return { base: 'xs:string' }
    const v: Vincoli = { base: attr(restr).base }
    const valori: [string, string][] = []
    for (const c of figliDi(restr)) {
      const val = attr(c).value
      switch (nomeTag(c)) {
        case 'xs:pattern': v.pattern = val; break
        case 'xs:enumeration': valori.push([val, documentazione(c) ?? '']); break
        case 'xs:length': v.lunghezza = Number(val); break
        case 'xs:minLength': v.minLunghezza = Number(val); break
        case 'xs:maxLength': v.maxLunghezza = Number(val); break
        case 'xs:minInclusive': v.min = val; break
        case 'xs:maxInclusive': v.max = val; break
      }
    }
    if (valori.length) v.valori = valori
    return v
  }

  const costruisci = (el: NodoXml, numero: string, percorso: string[], alternativa: boolean, visitati: string[]): NodoSchema => {
    const a = attr(el)
    const nodo: NodoSchema = {
      numero,
      nome: a.name,
      percorso: [...percorso, a.name],
      minOccurs: a.minOccurs === undefined ? 1 : Number(a.minOccurs),
      maxOccurs: a.maxOccurs === 'unbounded' ? Infinity : a.maxOccurs === undefined ? 1 : Number(a.maxOccurs),
      descrizione: documentazione(el),
      figli: [],
      alternativa: alternativa || undefined,
    }
    const tipo = a.type ?? ''
    const ct = complessi.get(tipo)
    if (ct && !visitati.includes(tipo)) {
      if (!nodo.descrizione) nodo.descrizione = documentazione(ct)
      // Gli elementi figli in ordine, appiattendo sequenze e alternative come fanno le specifiche.
      const elementi: { el: NodoXml; alternativa: boolean }[] = []
      const raccogli = (n: NodoXml, inScelta: boolean) => {
        for (const c of figliDi(n)) {
          const t = nomeTag(c)
          if (t === 'xs:element' && attr(c).name) elementi.push({ el: c, alternativa: inScelta })
          else if (t === 'xs:sequence') raccogli(c, inScelta)
          else if (t === 'xs:choice') raccogli(c, true)
        }
      }
      raccogli(ct, false)
      nodo.figli = elementi.map((e, i) => costruisci(e.el, `${numero ? numero + '.' : ''}${i + 1}`, nodo.percorso, e.alternativa, [...visitati, tipo]))
    } else nodo.vincoli = vincoliDi(tipo)
    return nodo
  }

  if (!elementoRadice) throw new Error('Schema senza elemento radice.')
  return costruisci(elementoRadice, '', [], false, [])
}

/** Tutti i nodi in elenco (visita in profondità), utile per la ricerca. */
export function elencoCampi(radice: NodoSchema): NodoSchema[] {
  const out: NodoSchema[] = []
  const visita = (n: NodoSchema) => {
    if (n.numero) out.push(n)
    n.figli.forEach(visita)
  }
  visita(radice)
  return out
}

export function trovaCampo(radice: NodoSchema, numero: string): NodoSchema | undefined {
  let n: NodoSchema | undefined = radice
  for (const p of numero.split('.')) {
    n = n?.figli[Number(p) - 1]
    if (!n) return undefined
  }
  return n
}

/** Converte un pattern XSD in RegExp JavaScript (le classi Unicode a blocchi diventano intervalli). */
const BLOCCHI: Record<string, string> = { IsBasicLatin: '\\u0000-\\u007F', 'IsLatin-1Supplement': '\\u0080-\\u00FF' }

function regex(pattern: string): RegExp | undefined {
  let js = ''
  let inClasse = false
  for (let i = 0; i < pattern.length; i++) {
    const ch = pattern[i]
    const m = pattern.slice(i).match(/^\\p\{(IsBasicLatin|IsLatin-1Supplement)\}/)
    if (m) {
      js += inClasse ? BLOCCHI[m[1]] : `[${BLOCCHI[m[1]]}]`
      i += m[0].length - 1
      continue
    }
    if (ch === '\\') {
      js += ch + (pattern[i + 1] ?? '')
      i++
      continue
    }
    if (ch === '[') inClasse = true
    else if (ch === ']') inClasse = false
    js += ch
  }
  try {
    return new RegExp(`^(?:${js})$`, 'u')
  } catch {
    return undefined
  }
}

/** Controlla un valore secondo i vincoli dello schema. Restituisce il messaggio di errore o null. */
export function controllaValore(n: NodoSchema, valore: string): string | null {
  const v = n.vincoli
  if (!v) return 'È un blocco: scegli uno dei campi al suo interno.'
  if (!valore) return 'Valore mancante.'
  if (v.valori && !v.valori.some(([k]) => k === valore)) return `Valori ammessi: ${v.valori.map(([k]) => k).join(', ')}.`
  if (v.lunghezza !== undefined && valore.length !== v.lunghezza) return `Deve avere esattamente ${v.lunghezza} caratteri.`
  if (v.minLunghezza !== undefined && valore.length < v.minLunghezza) return `Almeno ${v.minLunghezza} caratteri.`
  if (v.maxLunghezza !== undefined && valore.length > v.maxLunghezza) return `Al massimo ${v.maxLunghezza} caratteri.`
  if (v.base === 'xs:date' && !/^\d{4}-\d{2}-\d{2}$/.test(valore)) return 'Data nel formato AAAA-MM-GG.'
  if (v.base === 'xs:dateTime' && !/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(:\d{2})?/.test(valore)) return 'Data e ora nel formato AAAA-MM-GGThh:mm:ss.'
  if ((v.base === 'xs:decimal' || v.base === 'xs:integer') && !/^-?\d+(\.\d+)?$/.test(valore)) return 'Numero con il punto come separatore decimale (es. 12.50).'
  if (v.min !== undefined && Number(valore) < Number(v.min)) return `Minimo ${v.min}.`
  if (v.max !== undefined && Number(valore) > Number(v.max)) return `Massimo ${v.max}.`
  if (v.pattern) {
    const r = regex(v.pattern)
    if (r && !r.test(valore)) return `Formato non valido (schema: ${v.pattern}).`
  }
  return null
}

/** Breve descrizione del formato atteso, da mostrare accanto al campo. */
export function formatoAtteso(n: NodoSchema): string {
  const v = n.vincoli
  if (!v) return 'blocco'
  if (v.valori) return 'scelta da elenco'
  if (v.base === 'xs:date') return 'data'
  if (v.base === 'xs:dateTime') return 'data e ora'
  if (v.pattern && /\[0-9\]\{1,\d+\}\\\.\[0-9\]\{2/.test(v.pattern)) return 'importo (es. 10.00)'
  const lun = v.lunghezza ?? v.maxLunghezza ?? Number(v.pattern?.match(/\{(?:\d+,)?(\d+)\}\)?$/)?.[1] ?? NaN)
  if (v.base === 'xs:integer') return 'numero intero'
  return Number.isFinite(lun) ? `testo fino a ${lun} caratteri` : 'testo'
}

// ---------------- Inserimento nell'XML ----------------

const parserFattura = () =>
  new XMLParser({ ignoreAttributes: false, attributeNamePrefix: '@_', preserveOrder: true, trimValues: true, parseTagValue: false, processEntities: true })

/** Nome dell'elemento senza prefisso di namespace (p:FatturaElettronica → FatturaElettronica). */
const locale = (t: string) => t.replace(/^[^:]+:/, '')
const elementi = (figli: NodoXml[]) => figli.filter((c) => !('#text' in c) && !('#comment' in c))

function posizione(schema: NodoSchema, nome: string) {
  return schema.figli.findIndex((f) => f.nome === nome)
}

/** Inserisce un nuovo elemento tra i figli rispettando l'ordine dello schema. */
function inserisci(figli: NodoXml[], schemaPadre: NodoSchema, nuovo: NodoXml) {
  const idx = posizione(schemaPadre, nomeTag(nuovo))
  let dove = figli.length
  // dopo l'ultimo elemento con posizione <= idx
  for (let i = figli.length - 1; i >= 0; i--) {
    const c = figli[i]
    if ('#text' in c) continue
    if (posizione(schemaPadre, locale(nomeTag(c))) <= idx) {
      dove = i + 1
      break
    }
    dove = i
  }
  figli.splice(dove, 0, nuovo)
}

const nuovoElemento = (nome: string): NodoXml => ({ [nome]: [] })

/**
 * Scrive i campi nell'elemento "ancora" (la radice per i campi di documento, la DettaglioLinee per quelli di riga).
 * I blocchi ripetibili ricevono un nuovo elemento per ogni gruppo; i blocchi singoli esistenti vengono riusati;
 * un campo singolo già presente viene sostituito.
 */
function scriviCampi(ancora: NodoXml, schemaAncora: NodoSchema, numeroAncora: string, campi: CampoAggiuntivo[], radiceSchema: NodoSchema) {
  // Elemento ripetibile creato per ciascun (percorso del blocco, gruppo)
  const creati = new Map<string, NodoXml>()
  // Blocchi nuovi: alla fine si controlla che abbiano i campi obbligatori
  const nuovi: { xml: NodoXml; schema: NodoSchema; gruppo?: number }[] = []
  for (const c of campi) {
    const campo = trovaCampo(radiceSchema, c.numero)
    if (!campo || !campo.vincoli) throw new Error(`Campo ${c.numero} non presente nello schema o non compilabile.`)
    if (numeroAncora && !c.numero.startsWith(numeroAncora + '.')) throw new Error(`Il campo ${c.numero} non appartiene a ${numeroAncora}.`)
    const errore = controllaValore(campo, latin1(c.valore))
    if (errore) throw new Error(`${c.numero} ${campo.nome}: ${errore}`)
    const passi = c.numero.slice(numeroAncora ? numeroAncora.length + 1 : 0).split('.').map(Number)
    let nodoXml = ancora
    let nodoSchema = schemaAncora
    let primoRipetibile = true
    let chiave = numeroAncora
    for (let i = 0; i < passi.length; i++) {
      const figlioSchema = nodoSchema.figli[passi[i] - 1]
      chiave += (chiave ? '.' : '') + passi[i]
      const figliXml = nodoXml[nomeTag(nodoXml)] as NodoXml[]
      const ultimo = i === passi.length - 1
      const esistenti = elementi(figliXml).filter((x) => locale(nomeTag(x)) === figlioSchema.nome)
      if (ultimo) {
        const valore = [{ '#text': latin1(c.valore) }]
        if (figlioSchema.maxOccurs === 1 && esistenti.length) esistenti[0][nomeTag(esistenti[0])] = valore
        else inserisci(figliXml, nodoSchema, { [figlioSchema.nome]: valore })
        break
      }
      // Il corpo della fattura è uno solo: si usa sempre quello esistente.
      const ripetibile = figlioSchema.maxOccurs > 1 && figlioSchema.nome !== 'FatturaElettronicaBody'
      let prossimo: NodoXml | undefined
      if (ripetibile && primoRipetibile) {
        primoRipetibile = false
        const k = `${chiave}#${c.gruppo ?? 1}`
        prossimo = creati.get(k)
        if (!prossimo) {
          prossimo = nuovoElemento(figlioSchema.nome)
          inserisci(figliXml, nodoSchema, prossimo)
          creati.set(k, prossimo)
          nuovi.push({ xml: prossimo, schema: figlioSchema, gruppo: c.gruppo })
        }
      } else {
        prossimo = esistenti[0]
        if (!prossimo) {
          prossimo = nuovoElemento(figlioSchema.nome)
          inserisci(figliXml, nodoSchema, prossimo)
          nuovi.push({ xml: prossimo, schema: figlioSchema, gruppo: c.gruppo })
        }
      }
      nodoXml = prossimo
      nodoSchema = figlioSchema
    }
  }
  for (const n of nuovi) {
    const presenti = new Set(elementi(n.xml[nomeTag(n.xml)]).map((x) => locale(nomeTag(x))))
    const mancanti = n.schema.figli.filter((f) => f.minOccurs >= 1 && !f.alternativa && !presenti.has(f.nome))
    if (mancanti.length)
      throw new Error(
        `nel blocco ${n.schema.numero} ${n.schema.nome}${n.gruppo && n.gruppo > 1 ? ` (gruppo ${n.gruppo})` : ''} manca${mancanti.length > 1 ? 'no' : ''} ${mancanti.map((f) => `${f.numero} ${f.nome}`).join(', ')}: ${mancanti.length > 1 ? 'sono obbligatori' : 'è obbligatorio'}.`,
      )
  }
}

/**
 * Aggiunge all'XML generato i campi avanzati del documento e delle righe.
 * `righe[i]` contiene i campi della riga con NumeroLinea i+1 (numerati da 2.2.1).
 */
export function applicaCampiAggiuntivi(xml: string, schema: NodoSchema, documento: CampoAggiuntivo[], righe: (CampoAggiuntivo[] | undefined)[] = []): string {
  if (!documento.length && !righe.some((r) => r?.length)) return xml
  const albero = parserFattura().parse(xml) as NodoXml[]
  const radice = albero.find((n) => locale(nomeTag(n)) === 'FatturaElettronica')
  if (!radice) throw new Error('XML senza FatturaElettronica.')

  const perRiga = documento.filter((c) => c.numero === '2.2.1' || c.numero.startsWith('2.2.1.'))
  if (perRiga.length) throw new Error(`I campi ${perRiga.map((c) => c.numero).join(', ')} vanno indicati sulla singola riga.`)
  scriviCampi(radice, schema, '', documento, schema)

  const body = elementi(radice[nomeTag(radice)]).find((n) => locale(nomeTag(n)) === 'FatturaElettronicaBody')!
  const beni = elementi(body.FatturaElettronicaBody).find((n) => nomeTag(n) === 'DatiBeniServizi')!
  const linee = elementi(beni.DatiBeniServizi).filter((n) => nomeTag(n) === 'DettaglioLinee')
  const schemaLinee = trovaCampo(schema, '2.2.1')!
  righe.forEach((campi, i) => {
    if (!campi?.length) return
    const linea = linee[i]
    if (!linea) throw new Error(`Riga ${i + 1} non trovata nell'XML.`)
    scriviCampi(linea, schemaLinee, '2.2.1', campi, schema)
  })

  const builder = new XMLBuilder({ ignoreAttributes: false, attributeNamePrefix: '@_', preserveOrder: true, format: true, indentBy: '  ', suppressEmptyNode: false, processEntities: true })
  return builder.build(albero)
}

/**
 * Unisce i campi predefiniti (cliente, tipo documento) con quelli del documento, in quest'ordine di precedenza crescente:
 * se una lista successiva ha lo stesso campo (numero e gruppo), sostituisce quelli delle liste precedenti.
 */
export function unisciCampi(...liste: (CampoAggiuntivo[] | undefined)[]): CampoAggiuntivo[] {
  let risultato: CampoAggiuntivo[] = []
  for (const l of liste) {
    if (!l?.length) continue
    const chiavi = new Set(l.map((c) => `${c.numero}#${c.gruppo ?? 1}`))
    risultato = [...risultato.filter((c) => !chiavi.has(`${c.numero}#${c.gruppo ?? 1}`)), ...l]
  }
  return risultato
}
