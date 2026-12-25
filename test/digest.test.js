import { test } from 'node:test';
import assert from 'node:assert/strict';
import { digestWindow, runDigest } from '../server/lib/digest.js';

test('daily digest includes leads created late at night in IST', async () => {
  const now = new Date('2026-12-23T03:30:00.000Z');

  let queryParams;
  let email;

  const db = {
    prepare(sql) {
      return {
        all(...params) {
          queryParams = params;

          return [
            {
              id: 1,
              name: 'Neha',
              email: 'neha@example.com',
              team: 'Sales',
              created_at: '2026-12-22T18:00:00.000Z'
            }
          ];
        }
      };
    }
  };

  const mailer = {
    async send(message) {
      email = message;
    }
  };

  const result = await runDigest(db, mailer, now);

  assert.equal(result.count, 1);
  assert.equal(result.leads[0].name, 'Neha');
  assert.ok(email.body.includes('1 new leads'));
});

test('digest uses the previous IST calendar day after midnight', () => {
  const now = new Date('2026-12-23T18:45:00.000Z');
  const { ymd } = digestWindow(now);

  assert.equal(ymd, '2026-12-23');
});