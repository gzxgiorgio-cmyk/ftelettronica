import { contextBridge, ipcRenderer } from 'electron'
import type { Archivio } from '../core/archivio'
import type { EsitoValidazione } from '../core/validazione'

const api = {
  carica: (): Promise<Archivio> => ipcRenderer.invoke('archivio:carica'),
  salva: (a: Archivio): Promise<void> => ipcRenderer.invoke('archivio:salva', a),
  mostraCartellaDati: (): Promise<void> => ipcRenderer.invoke('archivio:cartella'),
  esportaBackup: (): Promise<boolean> => ipcRenderer.invoke('archivio:esporta'),
  importaBackup: (): Promise<Archivio | null> => ipcRenderer.invoke('archivio:importa'),
  schemaXsd: (): Promise<string> => ipcRenderer.invoke('xsd:testo'),
  validaXml: (xml: string): Promise<EsitoValidazione> => ipcRenderer.invoke('xml:valida', xml),
  apriXml: (): Promise<{ nome: string; contenuto: Uint8Array }[]> => ipcRenderer.invoke('xml:apri'),
  salvaPdf: (html: string, nomeFile: string): Promise<string | null> => ipcRenderer.invoke('pdf:salva', html, nomeFile),
  pdfBase64: (html: string): Promise<string> => ipcRenderer.invoke('pdf:base64', html),
  salvaTesto: (nomeFile: string, testo: string, titolo: string): Promise<string | null> => ipcRenderer.invoke('testo:salva', nomeFile, testo, titolo),
  scegliLogo: (): Promise<string | null> => ipcRenderer.invoke('logo:apri'),
  salvaXml: (nomeFile: string, xml: string): Promise<string | null> => ipcRenderer.invoke('xml:salva', nomeFile, xml),
}

export type Api = typeof api

contextBridge.exposeInMainWorld('api', api)
