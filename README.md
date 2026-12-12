# Priority Desk

AI customer service inbox that reads incoming support emails, filters out promotional clutter, ranks tickets from **P1 Urgent** to **P4 Low**, explains why each priority was assigned, and drafts editable replies.

---

## Problem Statement

Customer support teams receive mixed inboxes where critical, revenue-impacting issues—such as double charges, production outages, security alerts, and legal threats—get buried beneath promotional newsletters and routine how-to questions. Manually scanning every message slows down first-response times on high-urgency incidents.

## Solution & Features

Priority Desk uses Gemini (`gemini-2.5-flash` via Vertex AI / `@google/genai`) to triage the inbox in a single batch or live per incoming email:

- **One-Click Batch Triage**: **Process inbox** classifies all incoming emails, filters out non-support promos/newsletters as `Skipped`, and sorts active tickets from `P1 Urgent` down to `P4 Low`.
- **Explainable Priority & Sentiment**: Displays a 1-sentence AI summary, a 1-sentence priority reason, order reference extraction, and sentiment indicator (`Angry`, `Negative`, `Neutral`, `Positive`).
- **Editable Suggested Replies**: Pre-drafts tailored responses in an editable textarea with one-click **Copy reply** and **Mark resolved** controls.
- **Live Simulation & P1 Alerts**: **Simulate new email** adds and classifies a new message live, surfacing a toast notification whenever a `P1 Urgent` ticket arrives.
- **Resilient Fallback**: Automatically falls back to deterministic keyword priority rules if an AI call fails so demos never break.

## Tech Stack

- **Frontend**: React 19, TypeScript, Tailwind CSS v4, Lucide Icons (`lucide-react`)
- **Backend**: Node.js + Express (`server.ts`), in-memory ticket store seeded from `/data/sample-emails.json`
- **AI**: Google `@google/genai` SDK (`gemini-2.5-flash` via Vertex AI ADC on Cloud Run or `GEMINI_API_KEY` locally)
- **Build & Runtime**: Vite 8, `tsx` (dev), `Dockerfile` for Cloud Run

---

## Run Locally

1. Install dependencies:
   ```bash
   npm install
   ```
2. Optional: configure environment variables (copy `.env.example` to `.env` and set `GEMINI_API_KEY` or use Application Default Credentials via `gcloud auth application-default login` with `USE_VERTEX_AI=true`).
3. Start the app:
   ```bash
   npm run dev
   ```
4. Open [http://localhost:3000](http://localhost:3000) and click **Process inbox**.

---

## Deploy to Google Cloud Run

### 1. Enable required Google Cloud APIs

```bash
gcloud services enable \
  run.googleapis.com \
  cloudbuild.googleapis.com \
  aiplatform.googleapis.com \
  --project gdp-event-q7drlb
```

### 2. Grant the Cloud Run service account the Vertex AI User role

By default, Cloud Run uses the Compute Engine default service account (`<PROJECT_NUMBER>-compute@developer.gserviceaccount.com`). Grant it `roles/aiplatform.user`:

```bash
PROJECT_NUMBER=$(gcloud projects describe gdp-event-q7drlb --format="value(projectNumber)")

gcloud projects add-iam-policy-binding gdp-event-q7drlb \
  --member="serviceAccount:${PROJECT_NUMBER}-compute@developer.gserviceaccount.com" \
  --role="roles/aiplatform.user"
```

### 3. Deploy from source

```bash
gcloud run deploy priority-desk \
  --source . \
  --region us-central1 \
  --project gdp-event-q7drlb \
  --allow-unauthenticated
```

On Cloud Run, `@google/genai` automatically authenticates to Vertex AI (`vertexai: true`, project `gdp-event-q7drlb`, location `us-central1`) using the attached Cloud Run service account—no API key required.
