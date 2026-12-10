import fs from 'node:fs';
import path from 'node:path';

export interface User {
  id: string;
  email: string;
  name: string;
  passwordHash: string;
  role: 'user' | 'admin';
  disabled: boolean;
  /** Bumped on password change / reset to invalidate old sessions. */
  tokenVersion: number;
  licenseId: string | null;
  createdAt: number;
  lastLoginAt: number | null;
}

export interface Device {
  deviceId: string;
  name: string;
  activatedAt: number;
  lastSeenAt: number;
}

export interface License {
  id: string;
  keyHash: string;
  /** Last 4 chars of the key, for admin lists (the full key is shown only once). */
  hint: string;
  plan: 'pro';
  /** null = lifetime */
  durationDays: number | null;
  maxDevices: number;
  note: string;
  status: 'active' | 'revoked';
  createdAt: number;
  createdBy: string;
  /** Set on first activation (account or device). */
  activatedAt: number | null;
  expiresAt: number | null;
  redeemedBy: string | null;
  devices: Device[];
}

export interface ContactMessage {
  id: string;
  name: string;
  email: string;
  subject: string;
  message: string;
  createdAt: number;
  read: boolean;
  ip: string;
}

export interface Settings {
  siteName: string;
  contactEmail: string;
  /** Free text on how to buy a key (bKash / Nagad / bank ...). */
  howToBuy: string;
  desktop: {
    version: string;
    releaseNotes: string;
    windowsUrl: string;
    macUrl: string;
    linuxUrl: string;
    updatedAt: number | null;
  };
}

export interface DbShape {
  users: User[];
  licenses: License[];
  contacts: ContactMessage[];
  /** key: `${subject}|${yyyy-mm-dd}` -> { feature: count } */
  usage: Record<string, Record<string, number>>;
  settings: Settings;
}

export function defaultSettings(): Settings {
  return {
    siteName: 'MAISHAA WORKSPACE',
    contactEmail: '',
    howToBuy:
      'Pro key কিনতে Contact পেজে মেসেজ দিন। পেমেন্ট নিশ্চিত হলে আমরা ইমেইলে আপনার Pro key পাঠিয়ে দেব। (Send us a message from the Contact page; we email your Pro key after payment is confirmed.)',
    desktop: { version: '', releaseNotes: '', windowsUrl: '', macUrl: '', linuxUrl: '', updatedAt: null },
  };
}

function emptyDb(): DbShape {
  return { users: [], licenses: [], contacts: [], usage: {}, settings: defaultSettings() };
}

function mergeDb(parsed: Partial<DbShape>): DbShape {
  return {
    ...emptyDb(),
    ...parsed,
    settings: {
      ...defaultSettings(),
      ...(parsed.settings || {}),
      desktop: { ...defaultSettings().desktop, ...(parsed.settings?.desktop || {}) },
    },
  };
}

/** Minimal shape of a remote database (see pgBackend.ts). */
export interface RemoteLike {
  load(): Promise<Partial<DbShape> | null>;
  save(data: DbShape): Promise<void>;
}

/**
 * Tiny JSON-file database. Single process only (Render: one instance + a
 * persistent disk mounted at DATA_DIR). Writes are atomic (tmp file + rename)
 * and debounced. Pass dir=null for a purely in-memory database (tests).
 */
export class Store {
  data: DbShape;
  private file: string | null;
  private timer: NodeJS.Timeout | null = null;

  constructor(dir: string | null) {
    this.file = dir ? path.join(dir, 'maishaa-db.json') : null;
    this.data = emptyDb();
    if (this.file) {
      fs.mkdirSync(dir as string, { recursive: true });
      if (fs.existsSync(this.file)) {
        try {
          const parsed = JSON.parse(fs.readFileSync(this.file, 'utf8')) as Partial<DbShape>;
          this.data = mergeDb(parsed);
        } catch (err) {
          // Never silently overwrite a database we could not read.
          const backup = `${this.file}.corrupt-${Date.now()}`;
          fs.copyFileSync(this.file, backup);
          console.error(`[store] Could not parse ${this.file}; copied to ${backup} and starting empty.`, err);
        }
      }
    }
  }

  private remote: RemoteLike | null = null;
  private remoteWriting: Promise<void> = Promise.resolve();
  private remoteDirty = false;

  /**
   * Switch this store to a remote database. If the remote already holds data it replaces what is in memory;
   * if it is empty, the current data (e.g. an existing JSON file) is uploaded once so nothing is lost.
   * Call this before the server starts accepting requests and before any admin seeding.
   */
  async attachRemote(remote: RemoteLike): Promise<'loaded' | 'seeded'> {
    const existing = await remote.load();
    this.remote = remote;
    if (existing) {
      this.data = mergeDb(existing);
      return 'loaded';
    }
    await remote.save(this.data);
    return 'seeded';
  }

  get hasRemote(): boolean {
    return this.remote !== null;
  }

  private queueRemoteWrite(): void {
    this.remoteDirty = true;
    this.remoteWriting = this.remoteWriting.then(async () => {
      if (!this.remoteDirty || !this.remote) return;
      this.remoteDirty = false; // changes arriving during the write set it again and trigger another write
      try {
        await this.remote.save(this.data);
      } catch (err) {
        this.remoteDirty = true;
        console.error('[store] Remote save failed, will retry on the next change:', (err as Error).message);
      }
    });
  }

  /** Resolves when every change made so far has reached the remote database. */
  async flushRemote(): Promise<void> {
    if (!this.remote) return;
    if (this.timer) {
      clearTimeout(this.timer);
      this.timer = null;
    }
    this.queueRemoteWrite();
    await this.remoteWriting;
  }

  save(): void {
    if (this.remote) {
      if (this.timer) return;
      this.timer = setTimeout(() => {
        this.timer = null;
        this.queueRemoteWrite();
      }, 150);
      this.timer.unref?.();
      return;
    }
    if (!this.file) return;
    if (this.timer) return;
    this.timer = setTimeout(() => {
      this.timer = null;
      this.flush();
    }, 150);
    this.timer.unref?.();
  }

  flush(): void {
    if (this.remote) {
      if (this.timer) {
        clearTimeout(this.timer);
        this.timer = null;
      }
      this.queueRemoteWrite();
      return;
    }
    if (!this.file) return;
    if (this.timer) {
      clearTimeout(this.timer);
      this.timer = null;
    }
    const tmp = `${this.file}.tmp`;
    fs.writeFileSync(tmp, JSON.stringify(this.data), { mode: 0o600 });
    fs.renameSync(tmp, this.file);
  }
}
