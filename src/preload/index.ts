import { contextBridge, ipcRenderer } from 'electron'
import type { Archivio } from '../core/archivio'
import type { RegistroAziende } from '../core/aziende'
import type { UtentePubblico } from '../core/utenti'
import type { EsitoValidazione } from '../core/validazione'

const api = {
  carica: (): Promise<Archivio> => ipcRenderer.invoke('archivio:carica'),
  salva: (a: Archivio): Promise<void> => ipcRenderer.invoke('archivio:salva', a),
  mostraCartellaDati: (): Promise<void> => ipcRenderer.invoke('archivio:cartella'),
  esportaBackup: (): Promise<boolean> => ipcRenderer.invoke('archivio:esporta'),
  importaBackup: (): Promise<Archivio | null> => ipcRenderer.invoke('archivio:importa'),
  stato: (): Promise<{ primoAvvio: boolean; utente: UtentePubblico | null }> => ipcRenderer.invoke('sessione:stato'),
  creaAmministratore: (nome: string, password: string): Promise<UtentePubblico> => ipcRenderer.invoke('sessione:primo', nome, password),
  accedi: (nome: string, password: string): Promise<UtentePubblico> => ipcRenderer.invoke('sessione:accedi', nome, password),
  esci: (): Promise<void> => ipcRenderer.invoke('sessione:esci'),
  cambiaPassword: (vecchia: string, nuova: string): Promise<void> => ipcRenderer.invoke('sessione:password', vecchia, nuova),
  utenti: (): Promise<UtentePubblico[]> => ipcRenderer.invoke('utenti:elenco'),
  salvaUtente: (d: { id?: string; nome: string; password?: string; amministratore: boolean; aziende: string[] }): Promise<UtentePubblico[]> =>
    ipcRenderer.invoke('utenti:salva', d),
  eliminaUtente: (id: string): Promise<UtentePubblico[]> => ipcRenderer.invoke('utenti:elimina', id),
  aziende: (): Promise<RegistroAziende> => ipcRenderer.invoke('aziende:elenco'),
  attivaAzienda: (id: string): Promise<{ registro: RegistroAziende; archivio: Archivio }> => ipcRenderer.invoke('aziende:attiva', id),
  nuovaAzienda: (nome: string, copiaImpostazioni: boolean, copiaArticoli: boolean): Promise<{ registro: RegistroAziende; archivio: Archivio }> =>
    ipcRenderer.invoke('aziende:nuova', nome, copiaImpostazioni, copiaArticoli),
  eliminaAzienda: (id: string): Promise<{ registro: RegistroAziende; archivio: Archivio }> => ipcRenderer.invoke('aziende:elimina', id),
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
