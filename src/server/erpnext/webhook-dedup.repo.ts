import crypto from 'node:crypto';
import type { ResultSetHeader } from 'mysql2/promise';
import { getMariaDbPool, assertMariaDbOrTest } from '@/server/db/pool';

export class WebhookDedupRepository {
  private inMemoryStore = new Set<string>();

  /**
   * Idempotently checks whether a webhook with (doctype, docname, modified) has already been processed.
   * Returns true if it is a duplicate, false if newly recorded.
   */
  async isDuplicate(doctype: string, docname: string, modified: string): Promise<boolean> {
    if (!doctype || !docname || !modified) {
      return false;
    }

    const key = `${doctype}:${docname}:${modified}`;
    const pool = getMariaDbPool();

    if (pool) {
      const id = crypto.randomUUID();
      const sql = `
        INSERT IGNORE INTO erpnext_webhook_dedup (id, doctype, docname, modified, created_at)
        VALUES (?, ?, ?, ?, NOW())
      `;
      const [result] = await pool.execute<ResultSetHeader>(sql, [id, doctype, docname, modified]);
      return result.affectedRows === 0;
    }

    assertMariaDbOrTest(pool, 'WebhookDedupRepository');
    if (this.inMemoryStore.has(key)) {
      return true;
    }
    this.inMemoryStore.add(key);
    return false;
  }

  clearInMemoryStore(): void {
    this.inMemoryStore.clear();
  }
}

export const webhookDedupRepo = new WebhookDedupRepository();
