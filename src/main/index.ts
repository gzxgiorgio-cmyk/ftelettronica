import { BrowserWindow, app, dialog, ipcMain, shell } from 'electron'
import { existsSync, mkdirSync, readFileSync, renameSync, writeFileSync } from 'node:fs'
import { basename, dirname, extname, join } from 'node:path'
import { Archivio, archivioVuoto } from '../core/archivio'
import { completaImpostazioni } from '../core/impostazioni'
import { validaXsd } from '../core/validazione'

const cartellaSchemi = app.isPackaged ? join(process.resourcesPath, 'xsd') : join(__dirname, '../../resources/xsd')
const fileArchivio = () => join(app.getPath('userData'), 'archivio.json')

function caricaArchivio(): Archivio {
  const f = fileArchivio()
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

function salvaArchivio(a: Archivio) {
  const f = fileArchivio()
  mkdirSync(dirname(f), { recursive: true })
  // Scrittura atomica: prima un file temporaneo, poi rinomina. Una copia del precedente resta in .bak.
  const tmp = f + '.tmp'
  writeFileSync(tmp, JSON.stringify(a, null, 2), 'utf8')
  if (existsSync(f)) writeFileSync(f + '.bak', readFileSync(f))
  renameSync(tmp, f)
}

ipcMain.handle('archivio:carica', () => caricaArchivio())
ipcMain.handle('archivio:salva', (_e, a: Archivio) => salvaArchivio(a))
ipcMain.handle('archivio:cartella', () => shell.showItemInFolder(fileArchivio()))

ipcMain.handle('archivio:esporta', async (e) => {
  const win = BrowserWindow.fromWebContents(e.sender)!
  const oggi = new Date().toISOString().slice(0, 10)
  const r = await dialog.showSaveDialog(win, {
    title: 'Esporta backup',
    defaultPath: `ftelettronica-backup-${oggi}.json`,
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
