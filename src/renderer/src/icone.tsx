// Icone a tratto (24x24), disegnate qui per non aggiungere dipendenze.
const PERCORSI: Record<string, string> = {
  nuova: 'M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8zM14 3v5h5M12 11v6M9 14h6',
  fatture: 'M6 3h12v18l-3-2-3 2-3-2-3 2zM9 8h6M9 12h6M9 16h3',
  ddt: 'M3 7h11v9H3zM14 10h4l3 3v3h-7M7 19a2 2 0 1 0 0-.01M17 19a2 2 0 1 0 0-.01',
  importa: 'M12 3v12M7 10l5 5 5-5M4 17v3h16v-3',
  scadenze: 'M4 6h16v14H4zM4 10h16M9 3v5M15 3v5M8 14h3',
  incassi: 'M3 7h18v10H3zM12 12a2 2 0 1 0 0-.01M6 10v4M18 10v4',
  clienti: 'M9 11a3 3 0 1 0 0-6 3 3 0 0 0 0 6zM3 20a6 6 0 0 1 12 0M16 5a3 3 0 0 1 0 6M18 14a5 5 0 0 1 3 6',
  articoli: 'M12 3l8 4.5v9L12 21l-8-4.5v-9zM12 12l8-4.5M12 12v9M12 12L4 7.5',
  codici: 'M19 5L5 19M7 9a2 2 0 1 0 0-4 2 2 0 0 0 0 4zM17 19a2 2 0 1 0 0-4 2 2 0 0 0 0 4z',
  dati: 'M4 21V5a2 2 0 0 1 2-2h8l6 6v12zM8 11h8M8 15h8M8 7h4',
  impostazioni: 'M12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6zM19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z',
  // Azioni
  vedi: 'M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12zM12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6z',
  xml: 'M8 8l-4 4 4 4M16 8l4 4-4 4M14 5l-4 14',
  pdf: 'M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8zM14 3v5h5M12 11v6M9 14l3 3 3-3',
  duplica: 'M9 9h11v11H9zM5 15H4V4h11v1',
  notaCredito: 'M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8zM14 3v5h5M9 14h6',
  elimina: 'M4 7h16M10 11v6M14 11v6M6 7l1 13h10l1-13M9 7V4h6v3',
  modifica: 'M4 20h4L19 9l-4-4L4 16zM14 6l4 4',
  registra: 'M20 6L9 17l-5-5',
  trasforma: 'M4 12h14M13 6l6 6-6 6',
  campi: 'M4 6h10M18 6h2M4 12h4M12 12h8M4 18h12M20 18h0M16 4v4M10 10v4M18 16v4',
  rimetti: 'M3 12a9 9 0 1 0 3-6.7L3 8M3 3v5h5',
  chiudi: 'M6 6l12 12M18 6L6 18',
  csv: 'M4 4h16v16H4zM4 10h16M4 15h16M10 4v16',
  stampa: 'M7 9V3h10v6M7 17H4v-7h16v7h-3M7 14h10v7H7z',
  aggiungi: 'M12 5v14M5 12h14',
  aziende: 'M3 21h18M5 21V7l7-4 7 4v14M9 9h1M14 9h1M9 13h1M14 13h1M10 21v-4h4v4',
  utenti: 'M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2M9 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM22 21v-2a4 4 0 0 0-3-3.9M16 3.1a4 4 0 0 1 0 7.8',
  esci: 'M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4M16 17l5-5-5-5M21 12H9',
  chiave: 'M21 2l-2 2m-7.6 7.6a5.5 5.5 0 1 1-7.8 7.8 5.5 5.5 0 0 1 7.8-7.8zm0 0L15.5 7.5m0 0l3 3L22 7l-3-3m-3.5 3.5L19 4',
  sceltaGiu: 'M6 9l6 6 6-6',
  spunta: 'M20 6L9 17l-5-5',
  salva: 'M5 3h11l3 3v15H5zM8 3v5h7M8 21v-7h8v7',
  cartella: 'M3 6a2 2 0 0 1 2-2h4l2 2h8a2 2 0 0 1 2 2v10a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z',
  carica: 'M12 15V3M7 8l5-5 5 5M4 17v3h16v-3',
  indietro: 'M15 6l-6 6 6 6',
  avanti: 'M9 6l6 6-6 6',
  commento: 'M4 5h16v11H9l-5 4z',
  riga: 'M4 6h16M4 12h16M4 18h10',
}

/** Pulsante con sola icona: il testo diventa il suggerimento al passaggio del mouse. */
export function BottoneIcona(p: {
  icona: string
  titolo: string
  onClick?: () => void
  pericolo?: boolean
  primario?: boolean
  disabled?: boolean
  attivo?: boolean
  testo?: string
}) {
  return (
    <button
      type="button"
      className={['ico', p.pericolo && 'pericolo', p.primario && 'primario', p.attivo && 'con-campi', p.testo && 'con-testo'].filter(Boolean).join(' ')}
      title={p.titolo}
      aria-label={p.titolo}
      onClick={p.onClick}
      disabled={p.disabled}
    >
      <Icona nome={p.icona} dimensione={16} />
      {p.testo && <span>{p.testo}</span>}
    </button>
  )
}

export function Icona({ nome, dimensione = 18 }: { nome: string; dimensione?: number }) {
  return (
    <svg width={dimensione} height={dimensione} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d={PERCORSI[nome] ?? ''} />
    </svg>
  )
}
