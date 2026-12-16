import fs from "node:fs";
import path from "node:path";
import { DatabaseSync } from "node:sqlite";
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

interface DbRow {
  id: string;
  document_type: string;
  title: string;
  payload_json: string;
  created_at: string;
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

    return this.toListItem(title, record);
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
      const parsed = DecodedDocumentResultSchema.safeParse(
        JSON.parse(row.payload_json)
      );
      if (parsed.success) {
        items.push(this.toListItem(row.title, parsed.data));
      }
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

    const parsed = DecodedDocumentResultSchema.safeParse(
      JSON.parse(row.payload_json)
    );
    if (!parsed.success) return null;

    return this.toListItem(row.title, parsed.data);
  }

  deleteById(id: string): boolean {
    const stmt = this.db.prepare(`DELETE FROM decoded_records WHERE id = ?`);
    const result = stmt.run(id);
    return Number(result.changes) > 0;
  }

  close(): void {
    this.db.close();
  }

  private toListItem(title: string, record: DecodedDocumentResult): HistoryListItem {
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
}

export const historyStore = new HistoryStore(env.SQLITE_PATH);
