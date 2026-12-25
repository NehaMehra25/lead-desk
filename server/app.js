
import express from 'express';
import { createMailer } from './lib/mailer.js';
import { leadScope } from './lib/access.js';
import { runDigest } from './lib/digest.js';

const TEAMS = ['sales', 'accounts'];
const IST_OFFSET_MS = 5.5 * 60 * 60 * 1000;

// Calculate today's midnight in Indian Standard Time.
function getTodayISTStart(now) {
  const istNow = new Date(now.getTime() + IST_OFFSET_MS);

  const midnightIST = Date.UTC(
    istNow.getUTCFullYear(),
    istNow.getUTCMonth(),
    istNow.getUTCDate()
  );

  return new Date(midnightIST - IST_OFFSET_MS).toISOString();
}

export function createApp({
  db,
  mailer = createMailer(db),
  clock = () => new Date()
} = {}) {
  const app = express();
  app.use(express.json());

  function currentUser(req) {
    const id = Number(req.get('x-user-id'));
    if (!id) return null;

    return db.prepare('SELECT * FROM users WHERE id = ?').get(id) ?? null;
  }

  function requireUser(req, res, next) {
    const user = currentUser(req);

    if (!user) {
      return res.status(401).json({ error: 'Not signed in' });
    }

    req.user = user;
    next();
  }

  app.get('/api/health', (req, res) => {
    res.json({ ok: true });
  });

  app.get('/api/users', (req, res) => {
    res.json(
      db.prepare('SELECT id, name, role, team FROM users ORDER BY id').all()
    );
  });

  // Public enquiry form with duplicate submission protection.
  app.post('/api/leads', async (req, res, next) => {
    try {
      const {
        name,
        email,
        phone,
        message,
        team,
        submission_id
      } = req.body ?? {};

      if (!name?.trim() || !email?.includes('@') || !message?.trim()) {
        return res.status(400).json({
          error: 'Name, a valid email and a message are required'
        });
      }

      const leadTeam = TEAMS.includes(team) ? team : 'sales';
      const submissionId = submission_id?.trim() || null;

      // Return the existing lead if this submission was already processed.
      if (submissionId) {
        const existingLead = db.prepare(
          'SELECT id FROM leads WHERE submission_id = ?'
        ).get(submissionId);

        if (existingLead) {
          return res.status(200).json({
            id: Number(existingLead.id),
            duplicate: true
          });
        }
      }

      let result;

      try {
        result = db.prepare(`
          INSERT INTO leads
            (name, email, phone, message, team, submission_id)
          VALUES (?, ?, ?, ?, ?, ?)
        `).run(
          name.trim(),
          email.trim(),
          phone ?? null,
          message.trim(),
          leadTeam,
          submissionId
        );
      } catch (error) {
        // Handle simultaneous requests using the same submission ID.
        if (
          submissionId &&
          error.code === 'SQLITE_CONSTRAINT_UNIQUE'
        ) {
          const existingLead = db.prepare(
            'SELECT id FROM leads WHERE submission_id = ?'
          ).get(submissionId);

          if (existingLead) {
            return res.status(200).json({
              id: Number(existingLead.id),
              duplicate: true
            });
          }
        }

        throw error;
      }

      // Send the thank-you email only after a new lead is inserted.
      await mailer.send({
        to: email.trim(),
        subject: 'Thanks for your enquiry',
        body: `Hi ${name.trim()}, thanks for getting in touch. Our ${leadTeam} team will reply shortly.`
      });

      res.status(201).json({
        id: Number(result.lastInsertRowid)
      });
    } catch (error) {
      next(error);
    }
  });

  // Dashboard counter: calculate from persistent database records.
  app.get('/api/stats', (req, res) => {
    const now = clock();
    const start = getTodayISTStart(now);

    const { count } = db.prepare(`
      SELECT COUNT(*) AS count
      FROM leads
      WHERE created_at >= ? AND created_at <= ?
    `).get(start, now.toISOString());

    res.json({ leadsToday: count });
  });

  // Fetch leads, owners and note counts in one query.
  app.get('/api/leads', requireUser, (req, res) => {
    const scope = leadScope(req.user);

    const leads = db.prepare(`
      SELECT
        leads.*,
        users.name AS owner_name,
        COUNT(notes.id) AS notes_count
      FROM leads
      LEFT JOIN users ON users.id = leads.owner_id
      LEFT JOIN notes ON notes.lead_id = leads.id
      WHERE ${scope.where}
      GROUP BY leads.id
      ORDER BY leads.created_at DESC
    `).all(...scope.params);

    res.json(leads);
  });

  // Lead details: users can only access leads within their permitted scope.
  app.get('/api/leads/:id', requireUser, (req, res) => {
    const scope = leadScope(req.user);

    const lead = db.prepare(`
      SELECT *
      FROM leads
      WHERE id = ? AND ${scope.where}
    `).get(Number(req.params.id), ...scope.params);

    if (!lead) {
      return res.status(404).json({ error: 'Lead not found' });
    }

    const notes = db.prepare(`
      SELECT
        notes.id,
        notes.content AS text,
        notes.created_at,
        users.name AS author
      FROM notes
      JOIN users ON users.id = notes.author_id
      WHERE notes.lead_id = ?
      ORDER BY notes.created_at
    `).all(lead.id);

    res.json({ ...lead, notes });
  });

  // Add a note only if the lead is within the user's permitted scope.
  app.post('/api/leads/:id/notes', requireUser, (req, res) => {
    const text = req.body?.text?.trim();

    if (!text) {
      return res.status(400).json({ error: 'Note text is required' });
    }

    const scope = leadScope(req.user);

    const lead = db.prepare(`
      SELECT leads.id
      FROM leads
      WHERE leads.id = ? AND ${scope.where}
    `).get(Number(req.params.id), ...scope.params);

    if (!lead) {
      return res.status(404).json({ error: 'Lead not found' });
    }

    const result = db.prepare(`
      INSERT INTO notes (lead_id, author_id, body, content)
      VALUES (?, ?, ?, ?)
    `).run(lead.id, req.user.id, text, text);

    res.status(201).json({
      id: Number(result.lastInsertRowid)
    });
  });

  // Daily summary scheduler endpoint.
  app.post('/api/internal/digest', async (req, res, next) => {
    try {
      res.json(await runDigest(db, mailer, clock()));
    } catch (error) {
      next(error);
    }
  });

  return app;
}
