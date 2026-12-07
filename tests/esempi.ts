import { Cedente, Cliente, DatiFattura } from '../src/core/tipi'

export const cedente: Cedente = {
  idPaese: 'IT',
  partitaIva: '01234567897',
  codiceFiscale: 'RSSMRA80A01H501U',
  nome: 'Mario',
  cognome: 'Rossi',
  regimeFiscale: 'RF01',
  sede: { indirizzo: 'Via Roma', numeroCivico: '1', cap: '00100', comune: 'Roma', provincia: 'RM', nazione: 'IT' },
  email: 'mario@example.com',
  iban: 'IT60 X054 2811 1010 0000 0123 456',
  ritenuta: { tipo: 'RT01', aliquota: '20.00', causalePagamento: 'A' },
}

export const clienteAzienda: Cliente = {
  id: 'c1',
  denominazione: 'Acme S.r.l.',
  idPaese: 'IT',
  partitaIva: '12345678903',
  codiceDestinatario: 'ABC1234',
  sede: { indirizzo: 'Via Milano 5', cap: '20100', comune: 'Milano', provincia: 'MI', nazione: 'IT' },
  sostitutoImposta: true,
}

export function base(over: Partial<DatiFattura['fattura']> = {}, ced: Partial<Cedente> = {}, cli: Partial<Cliente> = {}): DatiFattura {
  return structuredClone({
    cedente: { ...cedente, ...ced },
    cliente: { ...clienteAzienda, ...cli },
    progressivoInvio: '00001',
    fattura: {
      tipoDocumento: 'TD01',
      divisa: 'EUR',
      data: '2026-11-30',
      numero: '1/2026',
      righe: [{ descrizione: 'Consulenza', quantita: '1', prezzoUnitario: '1000', codiceIva: '22-ORD' }],
      pagamento: { condizioni: 'TP02', modalita: 'MP05', scadenza: '2026-12-30' },
      ...over,
    },
  })
}
