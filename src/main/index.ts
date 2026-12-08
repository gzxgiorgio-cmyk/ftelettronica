import { BrowserWindow, app, dialog, ipcMain, shell } from 'electron'
import { existsSync, mkdirSync, readFileSync, renameSync, writeFileSync } from 'node:fs'
import { basename, dirname, extname, join } from 'node:path'
import { Archivio, archivioVuoto } from '../core/archivio'
import { RegistroAziende, aggiornaNome, aggiungiAzienda, archivioNuovaAzienda, attivaAzienda, nomeDaArchivio, registroIniziale, rimuoviAzienda } from '../core/aziende'
import { RegistroUtenti, Utente, accedi, aggiungiUtente, aziendeDi, eliminaUtente, modificaUtente, modificaUtenteUltima, pubblico, puoVedere, togliAzienda, verificaPassword } from '../core/utenti'
import { completaImpostazioni } from '../core/impostazioni'
import { validaXsd } from '../core/validazione'

const cartellaSchemi = app.isPackaged ? join(process.resourcesPath, 'xsd') : join(__dirname, '../../resources/xsd')
const cartellaDati = () => app.getPath('userData')
const fileRegistro = () => join(cartellaDati(), 'aziende.json')

function scriviAtomico(f: string, testo: string) {
  mkdirSync(dirname(f), { recursive: true })
  const tmp = f + '.tmp'
  writeFileSync(tmp, testo, 'utf8')
  renameSync(tmp, f)
}

let registro: RegistroAziende | null = null
function leggiRegistro(): RegistroAziende {
  if (registro) return registro
  if (existsSync(fileRegistro())) registro = JSON.parse(readFileSync(fileRegistro(), 'utf8')) as RegistroAziende
  else {
    // Prima apertura dopo l'aggiornamento: i dati esistenti diventano la prima azienda.
    const vecchio = join(cartellaDati(), 'archivio.json')
    const nome = existsSync(vecchio) ? nomeDaArchivio(JSON.parse(readFileSync(vecchio, 'utf8'))) : undefined
    registro = registroIniziale(nome)
  }
  return registro
}
function salvaRegistro(r: RegistroAziende) {
  registro = r
  scriviAtomico(fileRegistro(), JSON.stringify(r, null, 2))
}

// ---------------- Utenti e sessione ----------------
const fileUtenti = () => join(cartellaDati(), 'utenti.json')
let registroUtenti: RegistroUtenti | null = null
function leggiUtenti(): RegistroUtenti {
  if (!registroUtenti) registroUtenti = existsSync(fileUtenti()) ? (JSON.parse(readFileSync(fileUtenti(), 'utf8')) as RegistroUtenti) : { utenti: [] }
  return registroUtenti
}
function salvaUtenti(r: RegistroUtenti) {
  registroUtenti = r
  scriviAtomico(fileUtenti(), JSON.stringify(r, null, 2))
}

/** Utente che ha fatto l'accesso in questa finestra. Senza accesso nessun dato è leggibile. */
let sessione: string | null = null
function utente(): Utente {
  const u = sessione ? leggiUtenti().utenti.find((x) => x.id === sessione) : undefined
  if (!u) throw new Error('Accesso richiesto.')
  return u
}
function amministratore(): Utente {
  const u = utente()
  if (!u.amministratore) throw new Error("Solo l'amministratore può farlo.")
  return u
}
const vista = () => aziendeDi(utente(), leggiRegistro())
function idAttiva(): string {
  const v = vista()
  if (!v.attiva) throw new Error('Nessuna azienda assegnata a questo utente.')
  return v.attiva
}

const fileArchivio = (id = idAttiva()) => {
  if (!puoVedere(utente(), id)) throw new Error('Azienda non disponibile per questo utente.')
  const v = leggiRegistro().elenco.find((x) => x.id === id)
  if (!v) throw new Error('Azienda non trovata.')
  return join(cartellaDati(), v.file)
}

function caricaArchivio(id?: string): Archivio {
  const f = fileArchivio(id)
  if (!existsSync(f)) return completa(archivioVuoto())
  return completa({ ...archivioVuoto(), ...JSON.parse(readFileSync(f, 'utf8')) })
}

/** Gli archivi creati da versioni precedenti ricevono le impostazioni predefinite mancanti. */
function completa(a: Archivio): Archivio {
  return { ...a, impostazioni: completaImpostazioni(a.impostazioni), ddt: a.ddt ?? [] }
}

async function htmlInPdf(html: string): Promise<Buffer> {
  const stampa = new BrowserWindow({ show: false, webPreferences: { javascript: false } })
  try {
    await stampa.loadURL('data:text/html;charset=utf-8,' + encodeURIComponent(html))
    return await stampa.webContents.printToPDF({ pageSize: 'A4', printBackground: true, preferCSSPageSize: true })
  } finally {
    stampa.destroy()
  }
}

function salvaArchivio(a: Archivio, id = idAttiva()) {
  const f = fileArchivio(id)
  const r = aggiornaNome(leggiRegistro(), id, a)
  if (r !== registro || !existsSync(fileRegistro())) salvaRegistro(r)
  mkdirSync(dirname(f), { recursive: true })
  // Scrittura atomica: prima un file temporaneo, poi rinomina. Una copia del precedente resta in .bak.
  const tmp = f + '.tmp'
  writeFileSync(tmp, JSON.stringify(a, null, 2), 'utf8')
  if (existsSync(f)) writeFileSync(f + '.bak', readFileSync(f))
  renameSync(tmp, f)
}

const attesa = (ms: number) => new Promise((r) => setTimeout(r, ms))

ipcMain.handle('sessione:stato', () => {
  const u = sessione ? leggiUtenti().utenti.find((x) => x.id === sessione) : undefined
  return { primoAvvio: leggiUtenti().utenti.length === 0, utente: u ? pubblico(u) : null }
})
ipcMain.handle('sessione:primo', (_e, nome: string, password: string) => {
  if (leggiUtenti().utenti.length > 0) throw new Error("L'amministratore esiste già: accedi con il tuo utente.")
  const { registro: r, utente: u } = aggiungiUtente(leggiUtenti(), { nome, password, amministratore: true, aziende: [] })
  salvaUtenti(r)
  if (!existsSync(fileRegistro())) salvaRegistro(leggiRegistro())
  sessione = u.id
  return pubblico(u)
})
ipcMain.handle('sessione:accedi', async (_e, nome: string, password: string) => {
  try {
    const u = accedi(leggiUtenti(), nome, password)
    sessione = u.id
    return pubblico(u)
  } catch (err) {
    await attesa(600) // rallenta i tentativi a raffica
    throw err
  }
})
ipcMain.handle('sessione:esci', () => {
  sessione = null
})
ipcMain.handle('sessione:password', (_e, vecchia: string, nuova: string) => {
  const u = utente()
  if (!verificaPassword(u, vecchia)) throw new Error('La password attuale non è corretta.')
  salvaUtenti(modificaUtente(leggiUtenti(), u.id, { password: nuova }))
})

ipcMain.handle('utenti:elenco', () => {
  amministratore()
  return leggiUtenti().utenti.map(pubblico)
})
ipcMain.handle('utenti:salva', (_e, d: { id?: string; nome: string; password?: string; amministratore: boolean; aziende: string[] }) => {
  amministratore()
  const r = d.id
    ? modificaUtente(leggiUtenti(), d.id, d)
    : aggiungiUtente(leggiUtenti(), { nome: d.nome, password: d.password ?? '', amministratore: d.amministratore, aziende: d.aziende }).registro
  salvaUtenti(r)
  return r.utenti.map(pubblico)
})
ipcMain.handle('utenti:elimina', (_e, id: string) => {
  const io = amministratore()
  const r = eliminaUtente(leggiUtenti(), id, io.id)
  salvaUtenti(r)
  return r.utenti.map(pubblico)
})

ipcMain.handle('archivio:carica', () => caricaArchivio())
ipcMain.handle('archivio:salva', (_e, a: Archivio) => salvaArchivio(a))
ipcMain.handle('archivio:cartella', () => shell.showItemInFolder(fileArchivio()))

ipcMain.handle('aziende:elenco', () => vista())
ipcMain.handle('aziende:attiva', (_e, id: string) => {
  const u = utente()
  if (!puoVedere(u, id)) throw new Error('Azienda non disponibile per questo utente.')
  salvaRegistro(attivaAzienda(leggiRegistro(), id))
  salvaUtenti(modificaUtenteUltima(leggiUtenti(), u.id, id))
  return { registro: vista(), archivio: caricaArchivio(id) }
})
ipcMain.handle('aziende:nuova', (_e, nome: string, copiaImpostazioni: boolean, copiaArticoli: boolean) => {
  const u = utente()
  const attuale = vista().attiva ? caricaArchivio() : null
  const { registro: r, voce } = aggiungiAzienda(leggiRegistro(), nome)
  salvaRegistro(r)
  // Chi crea l'azienda la vede; l'amministratore le vede già tutte.
  let ru = modificaUtenteUltima(leggiUtenti(), u.id, voce.id)
  if (!u.amministratore) ru = modificaUtente(ru, u.id, { aziende: [...u.aziende, voce.id] })
  salvaUtenti(ru)
  const a = completa(archivioNuovaAzienda(attuale, copiaImpostazioni, copiaArticoli))
  salvaArchivio(a, voce.id)
  return { registro: vista(), archivio: a }
})
ipcMain.handle('aziende:elimina', (_e, id: string) => {
  amministratore()
  const f = fileArchivio(id)
  const r = rimuoviAzienda(leggiRegistro(), id)
  // Non si cancella nulla: l'archivio finisce in "aziende-eliminate" e si può recuperare.
  if (existsSync(f)) {
    const dest = join(cartellaDati(), 'aziende-eliminate', `${id}-${new Date().toISOString().slice(0, 10)}`)
    mkdirSync(dest, { recursive: true })
    renameSync(f, join(dest, 'archivio.json'))
    if (existsSync(f + '.bak')) renameSync(f + '.bak', join(dest, 'archivio.json.bak'))
  }
  salvaRegistro(r)
  salvaUtenti(togliAzienda(leggiUtenti(), id))
  return { registro: vista(), archivio: caricaArchivio() }
})

ipcMain.handle('archivio:esporta', async (e) => {
  const win = BrowserWindow.fromWebContents(e.sender)!
  const oggi = new Date().toISOString().slice(0, 10)
  const r = await dialog.showSaveDialog(win, {
    title: 'Esporta backup',
    defaultPath: `ftelettronica-${(leggiRegistro().elenco.find((v) => v.id === idAttiva())?.nome ?? 'azienda').replace(/[^\w-]+/g, '_').slice(0, 40)}-backup-${oggi}.json`,
    filters: [{ name: 'Backup', extensions: ['json'] }],
  })
  if (r.canceled || !r.filePath) return false
  writeFileSync(r.filePath, JSON.stringify(caricaArchivio(), null, 2), 'utf8')
  return true
})

ipcMain.handle('archivio:importa', async (e) => {
  const win = BrowserWindow.fromWebContents(e.sender)!
  const r = await dialog.showOpenDialog(win, { title: 'Importa backup', filters: [{ name: 'Backup', extensions: ['json'] }] })
  if (r.canceled || !r.filePaths[0]) return null
  const a = completa({ ...archivioVuoto(), ...JSON.parse(readFileSync(r.filePaths[0], 'utf8')) } as Archivio)
  salvaArchivio(a)
  return a
})

ipcMain.handle('xsd:testo', () => readFileSync(join(cartellaSchemi, 'Schema_VFPR12_v1.2.4.xsd'), 'utf8'))

ipcMain.handle('xml:valida', (_e, xml: string) => validaXsd(xml, cartellaSchemi))

ipcMain.handle('xml:apri', async (e) => {
  const win = BrowserWindow.fromWebContents(e.sender)!
  const r = await dialog.showOpenDialog(win, {
    title: 'Scegli le fatture XML da importare',
    properties: ['openFile', 'multiSelections'],
    filters: [{ name: 'Fatture elettroniche', extensions: ['xml', 'p7m', 'XML', 'P7M'] }],
  })
  if (r.canceled) return []
  return r.filePaths.map((f) => ({ nome: basename(f), contenuto: new Uint8Array(readFileSync(f)) }))
})

ipcMain.handle('xml:salva', async (e, nomeFile: string, xml: string) => {
  const win = BrowserWindow.fromWebContents(e.sender)!
  const r = await dialog.showSaveDialog(win, {
    title: 'Salva fattura XML',
    defaultPath: join(app.getPath('documents'), nomeFile),
    filters: [{ name: 'Fattura elettronica', extensions: ['xml'] }],
  })
  if (r.canceled || !r.filePath) return null
  writeFileSync(r.filePath, xml, 'utf8')
  return r.filePath
})

ipcMain.handle('pdf:salva', async (e, html: string, nomeFile: string) => {
  const win = BrowserWindow.fromWebContents(e.sender)!
  const r = await dialog.showSaveDialog(win, {
    title: 'Salva copia di cortesia PDF',
    defaultPath: join(app.getPath('documents'), nomeFile),
    filters: [{ name: 'PDF', extensions: ['pdf'] }],
  })
  if (r.canceled || !r.filePath) return null
  writeFileSync(r.filePath, await htmlInPdf(html))
  return r.filePath
})

/** PDF in base64, da allegare dentro l'XML. */
ipcMain.handle('pdf:base64', async (_e, html: string) => (await htmlInPdf(html)).toString('base64'))

ipcMain.handle('testo:salva', async (e, nomeFile: string, testo: string, titolo: string) => {
  const win = BrowserWindow.fromWebContents(e.sender)!
  const est = extname(nomeFile).slice(1) || 'txt'
  const r = await dialog.showSaveDialog(win, {
    title: titolo,
    defaultPath: join(app.getPath('documents'), nomeFile),
    filters: [{ name: est.toUpperCase(), extensions: [est] }],
  })
  if (r.canceled || !r.filePath) return null
  writeFileSync(r.filePath, testo, 'utf8')
  return r.filePath
})

const TIPI_IMMAGINE: Record<string, string> = { '.png': 'image/png', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.gif': 'image/gif', '.svg': 'image/svg+xml', '.webp': 'image/webp' }

ipcMain.handle('logo:apri', async (e) => {
  const win = BrowserWindow.fromWebContents(e.sender)!
  const r = await dialog.showOpenDialog(win, {
    title: 'Scegli il logo',
    properties: ['openFile'],
    filters: [{ name: 'Immagini', extensions: ['png', 'jpg', 'jpeg', 'gif', 'svg', 'webp'] }],
  })
  if (r.canceled || !r.filePaths[0]) return null
  const f = r.filePaths[0]
  const dati = readFileSync(f)
  if (dati.length > 500 * 1024) throw new Error('Il logo supera 500 KB: usa un\'immagine più leggera.')
  const tipo = TIPI_IMMAGINE[extname(f).toLowerCase()] ?? 'image/png'
  return `data:${tipo};base64,${dati.toString('base64')}`
})

function creaFinestra() {
  const win = new BrowserWindow({
    width: 1280,
    height: 860,
    minWidth: 960,
    minHeight: 640,
    title: 'FT Elettronica',
    autoHideMenuBar: true,
    webPreferences: {
      preload: join(__dirname, '../preload/index.js'),
      contextIsolation: true,
      sandbox: false,
    },
  })
  // I link esterni si aprono nel browser, non dentro l'app.
  win.webContents.setWindowOpenHandler(({ url }) => {
    shell.openExternal(url)
    return { action: 'deny' }
  })
  if (process.env.ELECTRON_RENDERER_URL) win.loadURL(process.env.ELECTRON_RENDERER_URL)
  else win.loadFile(join(__dirname, '../renderer/index.html'))
}

app.whenReady().then(() => {
  creaFinestra()
  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) creaFinestra()
  })
})

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') app.quit()
})
