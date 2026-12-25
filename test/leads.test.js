// import { test } from 'node:test';
// import assert from 'node:assert/strict';
// import { startTestServer, addUser } from './helpers.js';

// test('health check responds', async () => {
//   const t = await startTestServer();
//   const res = await t.request('/api/health');
//   assert.equal(res.status, 200);
//   assert.deepEqual(res.body, { ok: true });
//   await t.close();
// });

// test('enquiry form creates a lead and sends a thank-you email', async () => {
//   const t = await startTestServer();
//   const res = await t.request('/api/leads', {
//     method: 'POST',
//     body: { name: 'Test Person', email: 'test@mail.example', message: 'Hello' },
//   });
//   assert.equal(res.status, 201);
//   assert.equal(t.db.prepare('SELECT COUNT(*) AS n FROM leads').get().n, 1);
//   assert.equal(t.db.prepare('SELECT COUNT(*) AS n FROM outbox').get().n, 1);
//   await t.close();
// });

// test('enquiry form rejects a missing email', async () => {
//   const t = await startTestServer();
//   const res = await t.request('/api/leads', { method: 'POST', body: { name: 'A', message: 'Hi' } });
//   assert.equal(res.status, 400);
//   await t.close();
// });

// test('admin can list leads', async () => {
//   const t = await startTestServer();
//   addUser(t.db, { id: 1, role: 'admin', team: 'sales' });
//   await t.request('/api/leads', { method: 'POST', body: { name: 'A', email: 'a@mail.example', message: 'Hi' } });
//   const res = await t.request('/api/leads', { userId: 1 });
//   assert.equal(res.status, 200);
//   assert.equal(res.body.length, 1);
//   await t.close();
// });


// test('today counter remains correct after server restart', async () => {
//   const clock = () => new Date('2026-12-25T10:00:00.000Z');

//   const firstServer = await startTestServer({ clock });
//   const db = firstServer.db;

//   db.prepare(`
//     INSERT INTO leads (name, email, message, team, created_at)
//     VALUES (?, ?, ?, ?, ?)
//   `).run(
//     'Test Lead',
//     'test@example.com',
//     'Test message',
//     'sales',
//     '2026-12-25T09:00:00.000Z'
//   );

//   await firstServer.close();

//   const restartedServer = await startTestServer({ clock, db });

//   const response = await restartedServer.request('/api/stats');

//   assert.equal(response.status, 200);
//   assert.equal(response.body.leadsToday, 1);

//   await restartedServer.close();
// });


// test('duplicate submission creates only one lead and sends only one email', async () => {
//   const t = await startTestServer();

//   const submission = {
//     name: 'Test Person',
//     email: 'test@mail.example',
//     message: 'Hello',
//     submission_id: 'unique-test-123'
//   };

//   const first = await t.request('/api/leads', {
//     method: 'POST',
//     body: submission
//   });

//   const second = await t.request('/api/leads', {
//     method: 'POST',
//     body: submission
//   });

//   assert.equal(first.status, 201);
//   assert.equal(second.status, 200);
//   assert.equal(second.body.duplicate, true);
//   assert.equal(second.body.id, first.body.id);

//   assert.equal(t.db.prepare('SELECT COUNT(*) AS n FROM leads').get().n, 1);
//   assert.equal(t.db.prepare('SELECT COUNT(*) AS n FROM outbox').get().n, 1);

//   await t.close();
// });



import { test } from 'node:test';
import assert from 'node:assert/strict';
import { startTestServer, addUser } from './helpers.js';

test('health check responds', async () => {
  const t = await startTestServer();
  const res = await t.request('/api/health');
  assert.equal(res.status, 200);
  assert.deepEqual(res.body, { ok: true });
  await t.close();
});

test('enquiry form creates a lead and sends a thank-you email', async () => {
  const t = await startTestServer();
  const res = await t.request('/api/leads', {
    method: 'POST',
    body: { name: 'Test Person', email: 'test@mail.example', message: 'Hello' },
  });
  assert.equal(res.status, 201);
  assert.equal(t.db.prepare('SELECT COUNT(*) AS n FROM leads').get().n, 1);
  assert.equal(t.db.prepare('SELECT COUNT(*) AS n FROM outbox').get().n, 1);
  await t.close();
});

test('enquiry form rejects a missing email', async () => {
  const t = await startTestServer();
  const res = await t.request('/api/leads', {
    method: 'POST',
    body: { name: 'A', message: 'Hi' }
  });
  assert.equal(res.status, 400);
  await t.close();
});

test('admin can list leads', async () => {
  const t = await startTestServer();
  addUser(t.db, { id: 1, role: 'admin', team: 'sales' });
  await t.request('/api/leads', {
    method: 'POST',
    body: { name: 'A', email: 'a@mail.example', message: 'Hi' }
  });
  const res = await t.request('/api/leads', { userId: 1 });
  assert.equal(res.status, 200);
  assert.equal(res.body.length, 1);
  await t.close();
});

test('today counter remains correct after server restart', async () => {
  const clock = () => new Date('2026-12-25T10:00:00.000Z');

  const firstServer = await startTestServer({ clock });
  const db = firstServer.db;

  db.prepare(`
    INSERT INTO leads (name, email, message, team, created_at)
    VALUES (?, ?, ?, ?, ?)
  `).run(
    'Test Lead',
    'test@example.com',
    'Test message',
    'sales',
    '2026-12-25T09:00:00.000Z'
  );

  await firstServer.close();

  const restartedServer = await startTestServer({ clock, db });
  const response = await restartedServer.request('/api/stats');

  assert.equal(response.status, 200);
  assert.equal(response.body.leadsToday, 1);

  await restartedServer.close();
});

test('duplicate submission creates only one lead and sends only one email', async () => {
  const t = await startTestServer();

  const submission = {
    name: 'Test Person',
    email: 'test@mail.example',
    message: 'Hello',
    submission_id: 'unique-test-123'
  };

  const [first, second] = await Promise.all([
    t.request('/api/leads', {
      method: 'POST',
      body: submission
    }),
    t.request('/api/leads', {
      method: 'POST',
      body: submission
    })
  ]);

  assert.equal(first.status, 201);
  assert.equal(second.status, 200);
  assert.equal(second.body.duplicate, true);
  assert.equal(second.body.id, first.body.id);

  assert.equal(t.db.prepare('SELECT COUNT(*) AS n FROM leads').get().n, 1);
  assert.equal(t.db.prepare('SELECT COUNT(*) AS n FROM outbox').get().n, 1);

  await t.close();
});


test('sales manager cannot see accounts team leads', async () => {
  const t = await startTestServer();

  addUser(t.db, { id: 1, role: 'manager', team: 'sales' });

  // Create one Sales lead and one Accounts lead.
  t.db.prepare(`
    INSERT INTO leads (name, email, message, team)
    VALUES (?, ?, ?, ?)
  `).run('Sales Lead', 'sales@test.com', 'Sales enquiry', 'sales');

  t.db.prepare(`
    INSERT INTO leads (name, email, message, team)
    VALUES (?, ?, ?, ?)
  `).run('Accounts Lead', 'accounts@test.com', 'Billing enquiry', 'accounts');

  const response = await t.request('/api/leads', { userId: 1 });

  assert.equal(response.status, 200);
  assert.equal(response.body.length, 1);
  assert.equal(response.body[0].team, 'sales');

  await t.close();
});

test('leads list fetches note counts using one query', async () => {
  const t = await startTestServer();

  addUser(t.db, { id: 1, role: 'admin', team: 'sales' });

  let firstLeadId;

  for (let i = 1; i <= 5; i++) {
    const result = t.db.prepare(`
      INSERT INTO leads (name, email, message, team)
      VALUES (?, ?, ?, ?)
    `).run(
      `Lead ${i}`,
      `lead${i}@test.com`,
      `Message ${i}`,
      'sales'
    );

    if (i === 1) {
      firstLeadId = Number(result.lastInsertRowid);
    }
  }

  t.db.prepare(`
    INSERT INTO notes (lead_id, author_id, body, content)
    VALUES (?, ?, ?, ?)
  `).run(firstLeadId, 1, 'Test note', 'Test note');

  const originalPrepare = t.db.prepare.bind(t.db);
  const noteQueries = [];

  t.db.prepare = (sql) => {
    if (sql.toLowerCase().includes('notes')) {
      noteQueries.push(sql);
    }

    return originalPrepare(sql);
  };

  const response = await t.request('/api/leads', { userId: 1 });

  assert.equal(response.status, 200);
  assert.equal(response.body.length, 5);
  assert.equal(noteQueries.length, 1);

  const firstLead = response.body.find(
    lead => lead.id === firstLeadId
  );

  assert.equal(firstLead.notes_count, 1);

  await t.close();
});