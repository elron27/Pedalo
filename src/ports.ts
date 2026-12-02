// Schnittstellen zwischen Kern und Außenwelt. Der Kern kennt nur diese Typen,
// echte Geräte und Simulatoren setzen sie um.

export interface Clock {
  /** Aktuelle Zeit in Millisekunden. */
  now(): number;
}

export const systemClock: Clock = { now: () => Date.now() };

/** Was der Player am Bike einstellen kann. Fehler (z. B. Verbindung weg) werden als Ablehnung gemeldet. */
export interface TargetSink {
  setTargetPower(watts: number): Promise<void> | void;
  /** Freies Training: Simulationswerte mit Steigung 0 %, keine Zielleistung. */
  setFreeRide(): Promise<void> | void;
}

export interface TrainerData {
  power?: number;
  cadence?: number;
  speedKmh?: number;
}

export type ConnectionStatus = 'getrennt' | 'verbindet' | 'verbunden';

/** Gerät, das sich verbinden lässt und seine Trennung meldet. */
export interface Connectable {
  connect(): Promise<void>;
  disconnect(): void;
  onDisconnect(cb: () => void): void;
}

export interface TrainerPort extends TargetSink, Connectable {
  onData(cb: (d: TrainerData) => void): void;
}

export interface HeartRatePort extends Connectable {
  onHeartRate(cb: (bpm: number | undefined) => void): void;
}

/** Einfacher Schlüssel-Wert-Speicher (localStorage oder IndexedDB). */
export interface KeyValueStore {
  get<T>(key: string): Promise<T | undefined>;
  set<T>(key: string, value: T): Promise<void>;
  delete(key: string): Promise<void>;
  keys(prefix: string): Promise<string[]>;
}

export class MemoryStore implements KeyValueStore {
  private data = new Map<string, string>();
  async get<T>(key: string): Promise<T | undefined> {
    const v = this.data.get(key);
    return v === undefined ? undefined : (JSON.parse(v) as T);
  }
  async set<T>(key: string, value: T): Promise<void> {
    this.data.set(key, JSON.stringify(value));
  }
  async delete(key: string): Promise<void> {
    this.data.delete(key);
  }
  async keys(prefix: string): Promise<string[]> {
    return [...this.data.keys()].filter((k) => k.startsWith(prefix)).sort();
  }
}

/** Ordner je Fahrer, in den die .fit-Datei beim Beenden automatisch geschrieben wird. */
export interface FitFolderPort {
  /** false, wenn der Browser keine Ordnerwahl kann. */
  readonly supported: boolean;
  /** Name des hinterlegten Ordners, sonst undefined. */
  name(profileId: string): Promise<string | undefined>;
  /** Ordner wählen lassen (braucht einen Klick); liefert den Namen oder undefined bei Abbruch. */
  choose(profileId: string): Promise<string | undefined>;
  clear(profileId: string): Promise<void>;
  /**
   * Schreibberechtigung vorab einholen, solange ein Klick vorliegt (Fahrtstart). Am Fahrtende fehlt der Klick oft
   * (Workout endet von selbst), und ohne Klick darf der Browser nicht nachfragen. Wirft nicht.
   */
  prepare(profileId: string): Promise<void>;
  /** Datei schreiben; wirft bei fehlender Berechtigung oder Schreibfehler. Gibt den Ordnernamen zurück. */
  write(profileId: string, bytes: Uint8Array, fileName: string): Promise<string>;
}

export interface WakeLockPort {
  acquire(): Promise<void>;
  release(): Promise<void>;
}
