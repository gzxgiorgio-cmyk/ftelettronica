import { BrowserWindow, app, dialog, ipcMain, shell } from 'electron'
import { existsSync, mkdirSync, readFileSync, renameSync, writeFileSync } from 'node:fs'
import { basename, dirname, join } from 'node:path'
import { Archivio, archivioVuoto } from '../core/archivio'
import { validaXsd } from '../core/validazione'

const cartellaSchemi = app.isPackaged ? join(process.resourcesPath, 'xsd') : join(__dirname, '../../resources/xsd')
const fileArchivio = () => join(app.getPath('userData'), 'archivio.json')

function caricaArchivio(): Archivio {
  const f = fileArchivio()
  if (!existsSync(f)) return archivioVuoto()
  return { ...archivioVuoto(), ...JSON.parse(readFileSync(f, 'utf8')) }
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
  const a = { ...archivioVuoto(), ...JSON.parse(readFileSync(r.filePaths[0], 'utf8')) } as Archivio
  salvaArchivio(a)
  return a
})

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
  const stampa = new BrowserWindow({ show: false, webPreferences: { javascript: false } })
  try {
    await stampa.loadURL('data:text/html;charset=utf-8,' + encodeURIComponent(html))
    const pdf = await stampa.webContents.printToPDF({ pageSize: 'A4', printBackground: true, preferCSSPageSize: true })
    writeFileSync(r.filePath, pdf)
  } finally {
    stampa.destroy()
  }
  return r.filePath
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
