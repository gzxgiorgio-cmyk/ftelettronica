// Valori ammessi dal tracciato, con descrizioni leggibili per i menu a tendina.

export const TIPI_DOCUMENTO: [string, string][] = [
  ['TD01', 'Fattura'],
  ['TD04', 'Nota di credito'],
  ['TD05', 'Nota di debito'],
  ['TD06', 'Parcella'],
  ['TD24', 'Fattura differita (beni con DDT)'],
  ['TD25', 'Fattura differita (triangolazione)'],
]

export const REGIMI_FISCALI: [string, string][] = [
  ['RF01', 'Ordinario'],
  ['RF02', 'Contribuenti minimi'],
  ['RF04', 'Agricoltura e pesca'],
  ['RF05', 'Vendita sali e tabacchi'],
  ['RF06', 'Commercio fiammiferi'],
  ['RF07', 'Editoria'],
  ['RF08', 'Servizi di telefonia pubblica'],
  ['RF09', 'Rivendita documenti di trasporto e sosta'],
  ['RF10', 'Intrattenimenti e giochi'],
  ['RF11', 'Agenzie di viaggi e turismo'],
  ['RF12', 'Agriturismo'],
  ['RF13', 'Vendite a domicilio'],
  ['RF14', 'Rivendita beni usati, arte, antiquariato'],
  ['RF15', "Agenzie di vendite all'asta"],
  ['RF16', 'IVA per cassa P.A.'],
  ['RF17', 'IVA per cassa'],
  ['RF18', 'Altro'],
  ['RF19', 'Forfetario'],
  ['RF20', 'Franchigia IVA transfrontaliera'],
  ['RF21', 'Forfetario APS/ODV (art. 86 D.Lgs. 117/2017), dal 2027'],
]

export const MODALITA_PAGAMENTO: [string, string][] = [
  ['MP05', 'Bonifico'],
  ['MP01', 'Contanti'],
  ['MP02', 'Assegno'],
  ['MP03', 'Assegno circolare'],
  ['MP08', 'Carta di pagamento'],
  ['MP12', 'RIBA'],
  ['MP19', 'SEPA Direct Debit'],
  ['MP23', 'PagoPA'],
]

export const CONDIZIONI_PAGAMENTO: [string, string][] = [
  ['TP02', 'Pagamento completo'],
  ['TP01', 'A rate'],
  ['TP03', 'Anticipo'],
]

export const TIPI_RITENUTA: [string, string][] = [
  ['RT01', 'Persone fisiche'],
  ['RT02', 'Persone giuridiche'],
]

export const CAUSALI_RITENUTA: [string, string][] = [
  ['A', 'A - Lavoro autonomo abituale (professionisti)'],
  ['M', 'M - Lavoro autonomo occasionale'],
  ['L', "L - Diritti d'autore"],
  ['Q', 'Q - Agente monomandatario'],
  ['R', 'R - Agente plurimandatario'],
  ['V', 'V - Vendita a domicilio'],
]
