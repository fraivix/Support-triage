import 'dotenv/config';
import express from 'express';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { classifyEmailsBatch, sortTickets } from './server/triage.ts';
import type { RawEmail, Ticket } from './src/types/ticket.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const SAMPLE_EMAILS_PATH = path.resolve(__dirname, 'data', 'sample-emails.json');
const SIMULATION_EMAILS_PATH = path.resolve(
  __dirname,
  'data',
  'simulation-emails.json'
);

interface SimulationTemplate {
  fromName: string;
  fromEmail: string;
  subject: string;
  body: string;
}

// In-memory store for the hackathon MVP
let ticketsStore: Ticket[] = [];
let lastTriageSource: 'gemini' | 'fallback' | null = null;
let simulationCounter = 1;
let unusedSimIndices: number[] = [];

function loadJsonFile<T>(filePath: string): T {
  const raw = fs.readFileSync(filePath, 'utf-8');
  return JSON.parse(raw) as T;
}

function formatCurrentTime(): string {
  return new Date().toLocaleTimeString('en-US', {
    hour: '2-digit',
    minute: '2-digit',
    hour12: true,
  });
}

function pickNextSimulationEmail(): RawEmail {
  const pool = loadJsonFile<SimulationTemplate[]>(SIMULATION_EMAILS_PATH);
  if (unusedSimIndices.length === 0) {
    unusedSimIndices = pool.map((_, idx) => idx);
    // Fisher-Yates shuffle so simulation order feels natural and non-repetitive
    for (let i = unusedSimIndices.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [unusedSimIndices[i], unusedSimIndices[j]] = [
        unusedSimIndices[j],
        unusedSimIndices[i],
      ];
    }
  }

  const nextIdx = unusedSimIndices.pop() ?? 0;
  const template = pool[nextIdx] ?? pool[0];
  const id = `sim-${Date.now()}-${simulationCounter++}`;

  return {
    id,
    fromName: template.fromName,
    fromEmail: template.fromEmail,
    subject: template.subject,
    body: template.body,
    receivedAt: formatCurrentTime(),
  };
}

async function startServer() {
  const app = express();
  app.use(express.json());

  app.get('/api/health', (_req, res) => {
    res.json({ ok: true });
  });

  app.get('/api/inbox', (_req, res) => {
    res.json({
      tickets: ticketsStore,
      source: lastTriageSource,
    });
  });

  app.post('/api/inbox/process', async (_req, res) => {
    try {
      const sampleEmails = loadJsonFile<RawEmail[]>(SAMPLE_EMAILS_PATH);
      const result = await classifyEmailsBatch(sampleEmails);
      ticketsStore = result.tickets;
      lastTriageSource = result.source;
      res.json(result);
    } catch (error) {
      console.error('[Priority Desk] Failed to process inbox:', error);
      res.status(500).json({ error: 'Failed to process inbox' });
    }
  });

  app.post('/api/inbox/simulate', async (_req, res) => {
    try {
      const newEmail = pickNextSimulationEmail();
      const result = await classifyEmailsBatch([newEmail]);
      const newTicket = result.tickets[0];
      ticketsStore = sortTickets([newTicket, ...ticketsStore]);
      lastTriageSource = result.source;
      res.json({
        ticket: newTicket,
        tickets: ticketsStore,
        source: result.source,
      });
    } catch (error) {
      console.error('[Priority Desk] Failed to simulate new email:', error);
      res.status(500).json({ error: 'Failed to simulate incoming email' });
    }
  });

  app.patch('/api/tickets/:id', (req, res) => {
    const { id } = req.params;
    const { suggestedReply, resolved } = req.body as {
      suggestedReply?: unknown;
      resolved?: unknown;
    };

    const index = ticketsStore.findIndex((t) => t.id === id);
    if (index === -1) {
      res.status(404).json({ error: 'Ticket not found' });
      return;
    }

    const updated: Ticket = {
      ...ticketsStore[index],
      ...(typeof suggestedReply === 'string' ? { suggestedReply } : {}),
      ...(typeof resolved === 'boolean' ? { resolved } : {}),
    };

    ticketsStore = ticketsStore.map((t) => (t.id === id ? updated : t));
    res.json({ ticket: updated, tickets: ticketsStore });
  });

  const isProduction = process.env.NODE_ENV === 'production';

  if (isProduction) {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  } else {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  }

  const port = Number(process.env.PORT) || 3000;
  app.listen(port, '0.0.0.0', () => {
    console.log(`Priority Desk server running on http://0.0.0.0:${port}`);
  });
}

startServer();
