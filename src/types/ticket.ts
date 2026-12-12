export type PriorityLevel =
  | 'P1 Urgent'
  | 'P2 High'
  | 'P3 Medium'
  | 'P4 Low'
  | 'Skipped';

export type SentimentType = 'Positive' | 'Neutral' | 'Negative' | 'Angry';

export type FilterOption = 'All' | 'P1' | 'P2' | 'P3' | 'P4' | 'Skipped';

export interface RawEmail {
  id: string;
  fromName: string;
  fromEmail: string;
  subject: string;
  body: string;
  receivedAt: string;
}

export interface Ticket extends RawEmail {
  isSupport: boolean;
  customerName: string;
  category: string;
  priority: PriorityLevel;
  sentiment: SentimentType;
  orderReference: string | null;
  summary: string;
  priorityReason: string;
  suggestedReply: string;
  resolved: boolean;
  classificationSource: 'gemini' | 'fallback';
}

export interface TriageResponse {
  tickets: Ticket[];
  source: 'gemini' | 'fallback';
  model: string;
}

export interface SimulateResponse {
  ticket: Ticket;
  tickets: Ticket[];
  source: 'gemini' | 'fallback';
}
