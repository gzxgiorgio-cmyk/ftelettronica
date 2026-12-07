import { Indirizzo } from '../../../core/tipi'
import { Testo } from '../campi'

export function CampiSede({ sede, cambia }: { sede: Indirizzo; cambia: (s: Indirizzo) => void }) {
  const set = (k: keyof Indirizzo) => (v: string) => cambia({ ...sede, [k]: v })
  const italia = sede.nazione === 'IT'
  return (
    <>
      <Testo etichetta="Indirizzo" valore={sede.indirizzo} cambia={set('indirizzo')} largo />
      <Testo etichetta="N. civico" valore={sede.numeroCivico} cambia={set('numeroCivico')} max={8} />
      <Testo etichetta="CAP" valore={sede.cap} cambia={set('cap')} max={5} aiuto={italia ? undefined : 'Per l’estero viene scritto 00000'} />
      <Testo etichetta="Comune" valore={sede.comune} cambia={set('comune')} />
      {italia && <Testo etichetta="Provincia" valore={sede.provincia} cambia={set('provincia')} maiuscolo max={2} segnaposto="RM" />}
      <Testo etichetta="Nazione" valore={sede.nazione} cambia={set('nazione')} maiuscolo max={2} aiuto="Codice di 2 lettere, es. IT, DE, FR" />
    </>
  )
}

export const sedeVuota = (): Indirizzo => ({ indirizzo: '', cap: '', comune: '', provincia: '', nazione: 'IT' })
