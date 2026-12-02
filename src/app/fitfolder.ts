import type { FitFolderPort, KeyValueStore } from '../ports';

// Minimale Typen der File System Access API (nicht in allen lib.dom-Versionen enthalten).
interface DirHandle {
  name: string;
  queryPermission(d: { mode: 'readwrite' }): Promise<PermissionState>;
  requestPermission(d: { mode: 'readwrite' }): Promise<PermissionState>;
  getFileHandle(name: string, o: { create: boolean }): Promise<{ createWritable(): Promise<{ write(b: BufferSource): Promise<void>; close(): Promise<void> }> }>;
}

const KEY = 'fitdir:';

/** Ordner je Fahrer über die File System Access API (Chrome, Edge); das Handle liegt in IndexedDB. */
export class BrowserFitFolder implements FitFolderPort {
  constructor(private readonly kv: KeyValueStore) {}

  get supported(): boolean {
    return typeof (globalThis as { showDirectoryPicker?: unknown }).showDirectoryPicker === 'function';
  }

  private async handle(id: string): Promise<DirHandle | undefined> {
    return this.kv.get<DirHandle>(KEY + id);
  }

  async name(id: string): Promise<string | undefined> {
    return (await this.handle(id))?.name;
  }

  async choose(id: string): Promise<string | undefined> {
    try {
      const h = (await (globalThis as unknown as { showDirectoryPicker(o: object): Promise<DirHandle> }).showDirectoryPicker({ id: 'pedalo-fit', mode: 'readwrite' }));
      await this.kv.set(KEY + id, h);
      return h.name;
    } catch (e) {
      if ((e as Error).name === 'AbortError') return undefined;
      throw e;
    }
  }

  async clear(id: string): Promise<void> {
    await this.kv.delete(KEY + id);
  }

  async prepare(id: string): Promise<void> {
    try {
      const h = await this.handle(id);
      if (h && (await h.queryPermission({ mode: 'readwrite' })) !== 'granted') await h.requestPermission({ mode: 'readwrite' });
    } catch (e) {
      console.warn('Schreibberechtigung für den .fit-Ordner nicht erhalten', e);
    }
  }

  async write(id: string, bytes: Uint8Array, fileName: string): Promise<string> {
    const h = await this.handle(id);
    if (!h) throw new Error('Kein Ordner hinterlegt.');
    let perm = await h.queryPermission({ mode: 'readwrite' });
    if (perm !== 'granted') perm = await h.requestPermission({ mode: 'readwrite' });
    if (perm !== 'granted') throw new Error('Keine Schreibberechtigung für den Ordner.');
    const f = await h.getFileHandle(fileName, { create: true });
    const w = await f.createWritable();
    await w.write(bytes as BufferSource);
    await w.close();
    return h.name;
  }
}
