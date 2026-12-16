import fs from "node:fs";
import path from "node:path";
import { DatabaseSync } from "node:sqlite";
import { neon, type NeonQueryFunction } from "@neondatabase/serverless";
import { metric } from "@vercel/functions";
import { env } from "../config/env.js";
import {
  DecodedDocumentResultSchema,
  type DecodedDocumentResult,
} from "../schemas/medical.schema.js";

export interface HistoryListItem {
  id: string;
  documentType: "prescription" | "lab_report";
  title: string;
  createdAt: string;
  hasLowConfidenceItems: boolean;
  summaryText: string;
  record: DecodedDocumentResult;
}

export interface StorageInfo {
  driver: "neon-postgres" | "sqlite";
  location: string;
}

interface DbRow {
  id: string;
  document_type: string;
  title: string;
  payload_json: string;
  created_at: string | Date;
}

function buildRecordTitle(record: DecodedDocumentResult): string {
  if (record.documentType === "prescription") {
    const names = record.medicines
      .slice(0, 2)
      .map((m) => m.name)
      .filter(Boolean);
    return names.length > 0
      ? `প্রেসক্রিপশন: ${names.join(", ")}${record.medicines.length > 2 ? "..." : ""}`
      : "প্রেসক্রিপশন ডিকোড";
  }
  return `ল্যাব রিপোর্ট: ${record.reportCategory}`;
}

function toListItem(title: string, record: DecodedDocumentResult): HistoryListItem {
  return {
    id: record.id,
    documentType: record.documentType,
    title,
    createdAt: record.createdAt,
    hasLowConfidenceItems: record.hasLowConfidenceItems,
    summaryText: record.voiceSummaryBn,
    record,
  };
}

function parseRow(row: DbRow): HistoryListItem | null {
  try {
    const parsed = DecodedDocumentResultSchema.safeParse(
      JSON.parse(row.payload_json)
    );
    if (!parsed.success) return null;
    return toListItem(row.title, parsed.data);
  } catch {
    return null;
  }
}

export class HistoryStore {
  private readonly db: DatabaseSync;

  constructor(dbPath: string) {
    if (dbPath !== ":memory:") {
      const resolvedDir = path.dirname(path.resolve(dbPath));
      fs.mkdirSync(resolvedDir, { recursive: true });
    }

    this.db = new DatabaseSync(dbPath);
    this.db.exec(`
      CREATE TABLE IF NOT EXISTS decoded_records (
        id TEXT PRIMARY KEY,
        document_type TEXT NOT NULL,
        title TEXT NOT NULL,
        payload_json TEXT NOT NULL,
        created_at TEXT NOT NULL
      );
      CREATE INDEX IF NOT EXISTS idx_decoded_records_created_at
      ON decoded_records (created_at DESC);
    `);
  }

  save(record: DecodedDocumentResult): HistoryListItem {
    const title = buildRecordTitle(record);
    const payloadJson = JSON.stringify(record);

    const stmt = this.db.prepare(`
      INSERT INTO decoded_records (id, document_type, title, payload_json, created_at)
      VALUES (?, ?, ?, ?, ?)
      ON CONFLICT(id) DO UPDATE SET
        document_type = excluded.document_type,
        title = excluded.title,
        payload_json = excluded.payload_json,
        created_at = excluded.created_at
    `);

    stmt.run(
      record.id,
      record.documentType,
      title,
      payloadJson,
      record.createdAt
    );

    return toListItem(title, record);
  }

  list(limit = 50): HistoryListItem[] {
    const safeLimit = Math.max(1, Math.min(200, Math.floor(limit)));
    const stmt = this.db.prepare(`
      SELECT id, document_type, title, payload_json, created_at
      FROM decoded_records
      ORDER BY created_at DESC
      LIMIT ?
    `);

    const rows = stmt.all(safeLimit) as unknown as DbRow[];
    const items: HistoryListItem[] = [];

    for (const row of rows) {
      const item = parseRow(row);
      if (item) items.push(item);
    }

    return items;
  }

  getById(id: string): HistoryListItem | null {
    const stmt = this.db.prepare(`
      SELECT id, document_type, title, payload_json, created_at
      FROM decoded_records
      WHERE id = ?
    `);

    const row = stmt.get(id) as unknown as DbRow | undefined;
    if (!row) return null;

    return parseRow(row);
  }

  deleteById(id: string): boolean {
    const stmt = this.db.prepare(`DELETE FROM decoded_records WHERE id = ?`);
    const result = stmt.run(id);
    return Number(result.changes) > 0;
  }

  checkHealth(): boolean {
    this.db.prepare("SELECT 1").get();
    return true;
  }

  close(): void {
    this.db.close();
  }
}

export class NeonHistoryStore {
  private sqlClient: NeonQueryFunction<false, false> | null = null;
  private schemaInitPromise: Promise<void> | null = null;

  constructor(private readonly databaseUrl: string) {}

  private getSql(): NeonQueryFunction<false, false> {
    if (!this.sqlClient) {
      this.sqlClient = neon(this.databaseUrl);
    }
    return this.sqlClient;
  }

  private async ensureSchema(): Promise<void> {
    if (!this.schemaInitPromise) {
      const sql = this.getSql();
      this.schemaInitPromise = (async () => {
        await sql`
          CREATE TABLE IF NOT EXISTS decoded_records (
            id TEXT PRIMARY KEY,
            document_type TEXT NOT NULL,
            title TEXT NOT NULL,
            payload_json TEXT NOT NULL,
            created_at TIMESTAMPTZ NOT NULL
          )
        `;
        await sql`
          CREATE INDEX IF NOT EXISTS idx_decoded_records_created_at
          ON decoded_records (created_at DESC)
        `;
      })().catch((err) => {
        this.schemaInitPromise = null;
        throw err;
      });
    }
    await this.schemaInitPromise;
  }

  async save(record: DecodedDocumentResult): Promise<HistoryListItem> {
    const startedAt = performance.now();
    try {
      await this.ensureSchema();
      const sql = this.getSql();
      const title = buildRecordTitle(record);
      const payloadJson = JSON.stringify(record);

      await sql`
        INSERT INTO decoded_records (id, document_type, title, payload_json, created_at)
        VALUES (${record.id}, ${record.documentType}, ${title}, ${payloadJson}, ${record.createdAt})
        ON CONFLICT (id) DO UPDATE SET
          document_type = EXCLUDED.document_type,
          title = EXCLUDED.title,
          payload_json = EXCLUDED.payload_json,
          created_at = EXCLUDED.created_at
      `;

      metric("history.db.query", 1, { operation: "save", outcome: "success" });
      return toListItem(title, record);
    } catch (err) {
      metric("history.db.query", 1, { operation: "save", outcome: "error" });
      throw err;
    } finally {
      metric("history.db.duration_ms", performance.now() - startedAt, {
        operation: "save",
      });
    }
  }

  async list(limit = 50): Promise<HistoryListItem[]> {
    const startedAt = performance.now();
    const safeLimit = Math.max(1, Math.min(200, Math.floor(limit)));
    try {
      await this.ensureSchema();
      const sql = this.getSql();
      const rows = (await sql`
        SELECT id, document_type, title, payload_json, created_at
        FROM decoded_records
        ORDER BY created_at DESC
        LIMIT ${safeLimit}
      `) as DbRow[];

      const items: HistoryListItem[] = [];
      for (const row of rows) {
        const item = parseRow(row);
        if (item) items.push(item);
      }

      metric("history.db.query", 1, { operation: "list", outcome: "success" });
      return items;
    } catch (err) {
      metric("history.db.query", 1, { operation: "list", outcome: "error" });
      throw err;
    } finally {
      metric("history.db.duration_ms", performance.now() - startedAt, {
        operation: "list",
      });
    }
  }

  async getById(id: string): Promise<HistoryListItem | null> {
    const startedAt = performance.now();
    try {
      await this.ensureSchema();
      const sql = this.getSql();
      const rows = (await sql`
        SELECT id, document_type, title, payload_json, created_at
        FROM decoded_records
        WHERE id = ${id}
        LIMIT 1
      `) as DbRow[];

      metric("history.db.query", 1, { operation: "get", outcome: "success" });
      const row = rows[0];
      return row ? parseRow(row) : null;
    } catch (err) {
      metric("history.db.query", 1, { operation: "get", outcome: "error" });
      throw err;
    } finally {
      metric("history.db.duration_ms", performance.now() - startedAt, {
        operation: "get",
      });
    }
  }

  async deleteById(id: string): Promise<boolean> {
    const startedAt = performance.now();
    try {
      await this.ensureSchema();
      const sql = this.getSql();
      const rows = (await sql`
        DELETE FROM decoded_records
        WHERE id = ${id}
        RETURNING id
      `) as Array<{ id: string }>;

      metric("history.db.query", 1, { operation: "delete", outcome: "success" });
      return rows.length > 0;
    } catch (err) {
      metric("history.db.query", 1, { operation: "delete", outcome: "error" });
      throw err;
    } finally {
      metric("history.db.duration_ms", performance.now() - startedAt, {
        operation: "delete",
      });
    }
  }

  async checkHealth(): Promise<boolean> {
    await this.ensureSchema();
    const sql = this.getSql();
    await sql`SELECT 1`;
    return true;
  }
}

export interface AsyncHistoryStore {
  save(record: DecodedDocumentResult): Promise<HistoryListItem>;
  list(limit?: number): Promise<HistoryListItem[]>;
  getById(id: string): Promise<HistoryListItem | null>;
  deleteById(id: string): Promise<boolean>;
  checkHealth(): Promise<boolean>;
}

let cachedNeonStore: NeonHistoryStore | null = null;
let cachedSqliteStore: HistoryStore | null = null;

function getActiveNeonStore(): NeonHistoryStore {
  if (!cachedNeonStore) {
    cachedNeonStore = new NeonHistoryStore(env.DATABASE_URL);
  }
  return cachedNeonStore;
}

function getActiveSqliteStore(): HistoryStore {
  if (!cachedSqliteStore) {
    cachedSqliteStore = new HistoryStore(env.SQLITE_PATH);
  }
  return cachedSqliteStore;
}

export function getStorageInfo(): StorageInfo {
  if (env.DATABASE_URL) {
    return { driver: "neon-postgres", location: "neon-postgres" };
  }
  return { driver: "sqlite", location: env.SQLITE_PATH };
}

export const historyStore: AsyncHistoryStore = {
  async save(record) {
    if (env.DATABASE_URL) {
      return getActiveNeonStore().save(record);
    }
    return getActiveSqliteStore().save(record);
  },
  async list(limit = 50) {
    if (env.DATABASE_URL) {
      return getActiveNeonStore().list(limit);
    }
    return getActiveSqliteStore().list(limit);
  },
  async getById(id) {
    if (env.DATABASE_URL) {
      return getActiveNeonStore().getById(id);
    }
    return getActiveSqliteStore().getById(id);
  },
  async deleteById(id) {
    if (env.DATABASE_URL) {
      return getActiveNeonStore().deleteById(id);
    }
    return getActiveSqliteStore().deleteById(id);
  },
  async checkHealth() {
    if (env.DATABASE_URL) {
      return getActiveNeonStore().checkHealth();
    }
    return getActiveSqliteStore().checkHealth();
  },
};
