// Validazione XSD con xmllint (libxml2 compilato in WebAssembly): funziona offline e su ogni sistema.
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { validateXML } from 'xmllint-wasm'

export const FILE_SCHEMA = 'Schema_del_file_xml_FatturaPA_v1.2.3.xsd'
export const FILE_XMLDSIG = 'xmldsig-core-schema.xsd'

export interface ErroreValidazione {
  riga?: number
  messaggio: string
}

export interface EsitoValidazione {
  valida: boolean
  errori: ErroreValidazione[]
}

export async function validaXsd(xml: string, cartellaSchemi: string): Promise<EsitoValidazione> {
  const schema = readFileSync(join(cartellaSchemi, FILE_SCHEMA), 'utf8')
  const xmldsig = readFileSync(join(cartellaSchemi, FILE_XMLDSIG), 'utf8')
  const esito = await validateXML({
    xml: [{ fileName: 'fattura.xml', contents: xml }],
    schema: [{ fileName: FILE_SCHEMA, contents: schema }],
    preload: [{ fileName: FILE_XMLDSIG, contents: xmldsig }],
  })
  return {
    valida: esito.valid,
    errori: esito.errors.map((e) => ({ riga: e.loc?.lineNumber, messaggio: traduci(e.message) })),
  }
}

// Messaggi di libxml2 resi un po' più leggibili.
function traduci(m: string): string {
  return m
    .replace(/^Schemas validity error : /, '')
    .replace(/Element '([^']+)'/g, "Campo '$1'")
    .replace(/This element is not expected\. Expected is \( ([^)]+) \)/, 'Campo non previsto in questa posizione; era atteso: $1')
    .replace(/is not a valid value of the atomic type/, 'non è un valore valido per il tipo')
    .replace(/is not a valid value of the local atomic type/, 'non è un valore valido')
    .replace(/\[facet 'pattern'\] The value '([^']*)' is not accepted by the pattern '([^']*)'/, "il valore '$1' non rispetta il formato richiesto ($2)")
    .replace(/\[facet 'enumeration'\] The value '([^']*)' is not an element of the set \{([^}]*)\}/, "il valore '$1' non è tra quelli ammessi ($2)")
    .replace(/\[facet 'maxLength'\] The value '([^']*)' has a length of '(\d+)'; this exceeds the allowed maximum length of '(\d+)'/, "il valore '$1' è lungo $2 caratteri, massimo $3")
    .replace(/\[facet 'minLength'\] The value '([^']*)' has a length of '(\d+)'; this underruns the allowed minimum length of '(\d+)'/, "il valore '$1' è lungo $2 caratteri, minimo $3")
    .trim()
}
