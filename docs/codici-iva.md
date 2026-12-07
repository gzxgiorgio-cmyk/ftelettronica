# Tabella codici IVA

Ogni **codice breve** inizia con l'aliquota (`22`, `10`, `05`, `04`, `00`) seguita dal motivo, così dal codice si capisce subito quanta IVA c'è.
Ogni codice corrisponde a una sola coppia *AliquotaIVA / Natura* del tracciato FatturaPA.

## Cosa cambia nel 2027

- Dal **1° gennaio 2027** si applica il **Testo unico IVA** (D.Lgs. 10/2026), che sostituisce il DPR 633/72.
- L'Agenzia delle Entrate ha pubblicato il **20/11/2026** le specifiche tecniche **1.10**, utilizzabili dall'**11/01/2027**, retrocompatibili.
- I **codici Natura (N1…N7) e TipoDocumento non cambiano**. Cambiano solo gli articoli da citare nel riferimento normativo.
- Nuovo regime fiscale **RF21** (APS/ODV in forfetario, art. 86 D.Lgs. 117/2017), già presente nello schema ufficiale FPR12 **v1.2.4** incluso nell'app. Lo SdI lo accetta dall'11/01/2027.
- I riferimenti 2027 senza ⚠ coincidono con le descrizioni dello schema ufficiale v1.2.4 (fatturapa.gov.it): per esempio forfetario "artt. 232-243 D.Lgs. 117/2026", N5 "artt. 143-148", N7 "art. 23 e artt. 149-151".
- Le aliquote 22/10/5/4 non cambiano.

Per questo il rapporto "uno a uno" è tra **lo stesso codice** e **due riferimenti normativi**: l'app sceglie quello giusto in base alla data della fattura, e in fattura puoi sempre correggerlo.

⚠ = riferimento 2027 riportato da fonti professionali ma non confermato dallo schema ufficiale: verificalo. Per N3.6 lo schema ufficiale cita gli artt. 48, 49, 50 e 52, che altre fonti attribuiscono invece a N3.4: il dubbio resta.

**Bollo**: i codici marcati "sì" concorrono all'obbligo del bollo da 2 € quando la loro somma supera 77,47 € (secondo i controlli dell'Agenzia: N2.1, N2.2, N3.5, N3.6, N4).

| Codice breve | Aliquota | Natura | Descrizione | Riferimento fino al 31/12/2026 | Riferimento dal 1/1/2027 | Bollo |
|---|---|---|---|---|---|---|
| `22-ORD` | 22% | — | IVA 22% aliquota ordinaria | — | — |  |
| `10-RID` | 10% | — | IVA 10% aliquota ridotta | — | — |  |
| `05-RID` | 5% | — | IVA 5% aliquota ridotta | — | — |  |
| `04-MIN` | 4% | — | IVA 4% aliquota minima | — | — |  |
| `00-ESCL` | 0% | N1 | Escluse: spese anticipate in nome e per conto del cliente | Escluso art. 15 DPR 633/72 | Escluso art. 29 D.Lgs. 10/2026 |  |
| `00-TERR` | 0% | N2.1 | Non soggette per territorialità (es. servizi a soggetti UE/extra UE) | Non soggetta art. 7-ter DPR 633/72 | Non soggetta artt. 17-20 D.Lgs. 10/2026 ⚠ | sì |
| `00-FORF` | 0% | N2.2 | Regime forfetario | Operazione senza IVA ex art. 1 c. 54-89 L. 190/2014 | Operazione senza IVA - regime forfetario artt. 232-243 D.Lgs. 117/2026 | sì |
| `00-MINIMI` | 0% | N2.2 | Regime di vantaggio (contribuenti minimi) | Operazione senza IVA ex art. 27 c. 1-2 D.L. 98/2011 | Operazione senza IVA ex art. 27 c. 1-2 D.L. 98/2011 ⚠ | sì |
| `00-FCAM` | 0% | N2.2 | Fuori campo IVA (mancano i presupposti, artt. 2-5) | Fuori campo IVA artt. 2-5 DPR 633/72 | Fuori campo IVA artt. 3, 4, 5 e 10 D.Lgs. 10/2026 ⚠ | sì |
| `00-EXP` | 0% | N3.1 | Non imponibili: esportazioni | Non imponibile art. 8 c. 1 lett. a) DPR 633/72 | Non imponibile art. 45 c. 1 lett. a) D.Lgs. 10/2026 |  |
| `00-UE` | 0% | N3.2 | Non imponibili: cessioni intracomunitarie di beni | Non imponibile art. 41 D.L. 331/93 | Non imponibile art. 39 D.Lgs. 10/2026 |  |
| `00-RSM` | 0% | N3.3 | Non imponibili: cessioni verso San Marino | Non imponibile art. 71 DPR 633/72 | Non imponibile art. 50 D.Lgs. 10/2026 |  |
| `00-ASSIM` | 0% | N3.4 | Non imponibili: operazioni assimilate alle esportazioni | Non imponibile art. 8-bis DPR 633/72 | Non imponibile art. 48 D.Lgs. 10/2026 ⚠ |  |
| `00-INTENTO` | 0% | N3.5 | Non imponibili: a seguito di dichiarazione d'intento | Non imponibile art. 8 c. 1 lett. c) DPR 633/72 | Non imponibile art. 45 c. 1 lett. d) D.Lgs. 10/2026 | sì |
| `00-NIALTRO` | 0% | N3.6 | Non imponibili: altre operazioni che non concorrono al plafond | Non imponibile art. 7-bis c. 1 DPR 633/72 | Non imponibile artt. 48, 49, 50 e 52 D.Lgs. 10/2026 ⚠ | sì |
| `00-ESE` | 0% | N4 | Esenti (es. prestazioni sanitarie, formazione) | Esente art. 10 DPR 633/72 | Esente art. 37 D.Lgs. 10/2026 | sì |
| `00-MARG` | 0% | N5 | Regime del margine / IVA non esposta in fattura | Regime del margine art. 36 D.L. 41/95 | Regime del margine artt. 143-148 D.Lgs. 10/2026 |  |
| `00-RC-ROTT` | 0% | N6.1 | Inversione contabile: cessione di rottami e altri materiali di recupero | Inversione contabile art. 74 c. 7-8 DPR 633/72 | Inversione contabile art. 139 c. 7-8 D.Lgs. 10/2026 ⚠ |  |
| `00-RC-ORO` | 0% | N6.2 | Inversione contabile: cessione di oro e argento | Inversione contabile art. 17 c. 5 DPR 633/72 | Inversione contabile art. 64 c. 5 D.Lgs. 10/2026 |  |
| `00-RC-SUB` | 0% | N6.3 | Inversione contabile: subappalto nel settore edile | Inversione contabile art. 17 c. 6 lett. a) DPR 633/72 | Inversione contabile art. 64 c. 6 lett. a) D.Lgs. 10/2026 ⚠ |  |
| `00-RC-FABB` | 0% | N6.4 | Inversione contabile: cessione di fabbricati | Inversione contabile art. 17 c. 6 lett. a-bis) DPR 633/72 | Inversione contabile art. 64 c. 6 lett. b) D.Lgs. 10/2026 ⚠ |  |
| `00-RC-CELL` | 0% | N6.5 | Inversione contabile: cessione di telefoni cellulari | Inversione contabile art. 17 c. 6 lett. b) DPR 633/72 | Inversione contabile art. 64 c. 6 D.Lgs. 10/2026 ⚠ |  |
| `00-RC-ELET` | 0% | N6.6 | Inversione contabile: cessione di prodotti elettronici | Inversione contabile art. 17 c. 6 lett. c) DPR 633/72 | Inversione contabile art. 64 c. 6 D.Lgs. 10/2026 ⚠ |  |
| `00-RC-EDIL` | 0% | N6.7 | Inversione contabile: prestazioni comparto edile (pulizia, demolizione, impianti) | Inversione contabile art. 17 c. 6 lett. a-ter) DPR 633/72 | Inversione contabile art. 64 c. 6 lett. c) D.Lgs. 10/2026 ⚠ |  |
| `00-RC-ENER` | 0% | N6.8 | Inversione contabile: settore energetico | Inversione contabile art. 17 c. 6 lett. d-bis/ter/quater) DPR 633/72 | Inversione contabile art. 64 c. 6 D.Lgs. 10/2026 ⚠ |  |
| `00-RC-ALTRO` | 0% | N6.9 | Inversione contabile: altri casi | Inversione contabile | Inversione contabile ⚠ |  |
| `00-OSS` | 0% | N7 | IVA assolta in altro Stato UE (vendite a distanza, servizi elettronici, OSS) | IVA assolta in altro Stato UE art. 7-octies DPR 633/72 | IVA assolta in altro Stato UE art. 23 e artt. 149-151 D.Lgs. 10/2026 |  |

## Fonti

- [fatturapa.gov.it – Formato FatturaPA, schema FPR12 v1.2.4](https://www.fatturapa.gov.it/it/norme-e-regole/documentazione-fattura-elettronica/formato-fatturapa/)

- [Studio Pizzano – Specifiche tecniche 1.10, RF21 dal 2027](https://www.studiopizzano.it/fattura-elettronica-specifiche-tecniche-1-10-codice-rf21-testo-unico-iva-2027/)
- [Agenda Fiscale – Fatturazione elettronica, dal 2027 nuove specifiche](https://www.agendafiscale.it/fatturazione-elettronica-dal-2027-nuove-specifiche/)
- [FiscoeTasse – Fattura elettronica 2027: cosa cambia dall'11 gennaio](https://www.fiscoetasse.com/new-rassegna-stampa/4831-fattura-elettronica-2027-cosa-cambia-dall-11-gennaio-e-per-chi.html)
- [Studio Ferro – Nuovo Testo unico IVA: codici e natura](https://ferrostudio.it/nuovo-testo-unico-iva-codici-fattura-elettronica-2027/)
- [TurboFattura – Codici natura N1–N7 anche dal 2027](https://www.turbofattura.com/guide/codici-natura-iva)
- [Agenzia delle Entrate – Guida al bollo sulle fatture elettroniche](https://www.agenziaentrate.gov.it/portale/documents/20143/3394067/Guida_Bollo_sulle_fatture_elettroniche2024.pdf)
