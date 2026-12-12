import { GoogleGenAI, Type } from '@google/genai';
import type {
  PriorityLevel,
  RawEmail,
  SentimentType,
  Ticket,
} from '../src/types/ticket.ts';

export const GEMINI_MODEL = 'gemini-2.5-flash';

const PRIORITY_RANK: Record<PriorityLevel, number> = {
  'P1 Urgent': 1,
  'P2 High': 2,
  'P3 Medium': 3,
  'P4 Low': 4,
  Skipped: 5,
};

const VALID_PRIORITIES = new Set<PriorityLevel>([
  'P1 Urgent',
  'P2 High',
  'P3 Medium',
  'P4 Low',
  'Skipped',
]);

const VALID_SENTIMENTS = new Set<SentimentType>([
  'Positive',
  'Neutral',
  'Negative',
  'Angry',
]);

interface GeminiClassificationItem {
  id: string;
  isSupport: boolean;
  customerName: string;
  category: string;
  priority: PriorityLevel;
  sentiment: SentimentType;
  orderReference: string;
  summary: string;
  priorityReason: string;
  suggestedReply: string;
}

function createGenAIClient(): GoogleGenAI | null {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  const forceVertex =
    process.env.USE_VERTEX_AI === 'true' || Boolean(process.env.K_SERVICE);

  if (forceVertex) {
    return new GoogleGenAI({
      vertexai: true,
      project: process.env.GOOGLE_CLOUD_PROJECT || 'gdp-event-q7drlb',
      location: process.env.GOOGLE_CLOUD_LOCATION || 'us-central1',
      httpOptions: {
        headers: {
          'User-Agent': 'aistudio-build',
        },
      },
    });
  }

  if (apiKey && apiKey !== 'MY_GEMINI_API_KEY') {
    return new GoogleGenAI({
      apiKey,
      httpOptions: {
        headers: {
          'User-Agent': 'aistudio-build',
        },
      },
    });
  }

  // Default to Vertex AI ADC when running on GCP / local gcloud ADC without an API key
  return new GoogleGenAI({
    vertexai: true,
    project: process.env.GOOGLE_CLOUD_PROJECT || 'gdp-event-q7drlb',
    location: process.env.GOOGLE_CLOUD_LOCATION || 'us-central1',
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

function extractOrderRef(text: string): string | null {
  const match = text.match(/\b(?:INV|ORD)-\d+\b/i);
  return match ? match[0].toUpperCase() : null;
}

export function classifyEmailWithRules(email: RawEmail): Ticket {
  const combined = `${email.fromName} ${email.fromEmail} ${email.subject} ${email.body}`.toLowerCase();
  const orderReference = extractOrderRef(`${email.subject} ${email.body}`);

  // Non-support promos, newsletters, automated digests
  if (
    combined.includes('no-reply') ||
    combined.includes('noreply') ||
    combined.includes('flash sale') ||
    combined.includes('top stories') ||
    combined.includes('digest') ||
    combined.includes('cashback') ||
    combined.includes('promo') ||
    combined.includes('newsletter')
  ) {
    return {
      ...email,
      isSupport: false,
      customerName: email.fromName,
      category: 'Promotional / Newsletter',
      priority: 'Skipped',
      sentiment: 'Neutral',
      orderReference: null,
      summary: `Automated promotional or newsletter email from ${email.fromName} regarding "${email.subject}".`,
      priorityReason:
        'Non-support promotional broadcast or automated digest filtered out of the active queue.',
      suggestedReply: '',
      resolved: false,
      classificationSource: 'fallback',
    };
  }

  // P1 Urgent: outage, double charge, unauthorized charge, security, legal threat
  if (
    combined.includes('error 500') ||
    combined.includes('error 503') ||
    combined.includes('outage') ||
    combined.includes('losing sales') ||
    combined.includes('storefront is down') ||
    combined.includes('charged twice') ||
    combined.includes('double charge') ||
    combined.includes('unauthorized charge') ||
    combined.includes('legal action') ||
    combined.includes('lawfirm') ||
    combined.includes('security') ||
    combined.includes('breach') ||
    combined.includes('unknown api key')
  ) {
    let category = 'Critical Incident';
    let summary = `${email.fromName} reported a critical issue requiring immediate escalation.`;
    let priorityReason =
      'P1 Urgent due to active service outage, duplicate/unauthorized billing, security risk, or legal escalation.';
    let suggestedReply = `Hi ${email.fromName},\n\nThank you for alerting us immediately. We have escalated your request to our senior incident team as highest priority${orderReference ? ` for reference ${orderReference}` : ''} and will update you within 30 minutes.\n\nBest regards,\nPriority Desk Support`;
    let sentiment: SentimentType = 'Angry';

    if (combined.includes('charged twice') || combined.includes('double charge')) {
      category = 'Billing Emergency';
      summary = `${email.fromName} was charged twice${orderReference ? ` for ${orderReference}` : ''} and requested an immediate refund.`;
      priorityReason =
        'P1 Urgent because duplicate customer billing requires immediate refund verification.';
      suggestedReply = `Hi ${email.fromName},\n\nI sincerely apologize for the duplicate charge${orderReference ? ` on ${orderReference}` : ''}. I have flagged your account for an immediate refund reversal, which will reflect on your statement within 1-3 business days.\n\nBest regards,\nPriority Desk Billing Team`;
    } else if (combined.includes('error 500') || combined.includes('error 503') || combined.includes('outage')) {
      category = 'Service Outage';
      summary = `${email.fromName} is experiencing a live store outage impacting customer sales.`;
      priorityReason =
        'P1 Urgent because an active 500/503 outage is directly blocking merchant revenue.';
      suggestedReply = `Hi ${email.fromName},\n\nWe are actively investigating the store outage you reported and have paged our on-call engineering team. We will share a live status update as soon as service is restored.\n\nBest regards,\nPriority Desk Engineering Support`;
      sentiment = 'Negative';
    } else if (combined.includes('legal') || combined.includes('unauthorized')) {
      category = 'Legal & Compliance';
      summary = `${email.fromName} demanded a refund for unauthorized charges under a 3-day legal deadline.`;
      priorityReason =
        'P1 Urgent due to unauthorized charge dispute coupled with an explicit legal action threat.';
      suggestedReply = `Dear ${email.fromName},\n\nWe take unauthorized billing and compliance matters very seriously. Our billing compliance lead is reviewing the disputed charges right now and will provide written refund confirmation today.\n\nSincerely,\nPriority Desk Compliance Team`;
    } else if (combined.includes('security') || combined.includes('api key')) {
      category = 'Security Alert';
      summary = `${email.fromName} reported an unrecognized API key generated on their production workspace.`;
      priorityReason =
        'P1 Urgent due to potential unauthorized workspace access and security exposure.';
      suggestedReply = `Hi ${email.fromName},\n\nWe have immediately initiated a security lock review on your workspace and rotated suspicious credentials. Our security team is auditing recent access logs and will follow up shortly.\n\nBest regards,\nPriority Desk Security`;
    }

    return {
      ...email,
      isSupport: true,
      customerName: email.fromName,
      category,
      priority: 'P1 Urgent',
      sentiment,
      orderReference,
      summary,
      priorityReason,
      suggestedReply,
      resolved: false,
      classificationSource: 'fallback',
    };
  }

  // P2 High: order not received, cannot log in, refund
  if (
    combined.includes('not received') ||
    combined.includes("can't log in") ||
    combined.includes('cannot log in') ||
    combined.includes('locked out') ||
    combined.includes('password reset') ||
    combined.includes('two-factor') ||
    combined.includes('2fa') ||
    combined.includes('refund')
  ) {
    let category = 'Account Access';
    let summary = `${email.fromName} cannot access their account and needs login recovery assistance.`;
    let priorityReason =
      'P2 High because the customer is blocked from accessing their account or receiving a paid order.';
    let suggestedReply = `Hi ${email.fromName},\n\nSorry you are having trouble signing in. I have triggered a manual account recovery link and verified our mail delivery queue—please check your inbox shortly or reply here so we can unlock your access directly.\n\nBest regards,\nPriority Desk Support`;

    if (combined.includes('not received') || combined.includes('refund')) {
      category = 'Order & Refund';
      summary = `${email.fromName} reported an undelivered order or pending refund${orderReference ? ` (${orderReference})` : ''}.`;
      priorityReason =
        'P2 High because an unfulfilled order or delayed refund directly impacts customer fulfillment.';
      suggestedReply = `Hi ${email.fromName},\n\nThank you for reaching out${orderReference ? ` about ${orderReference}` : ''}. I am checking directly with our carrier and billing team to confirm your shipment/refund status and will send an update within 2 hours.\n\nBest regards,\nPriority Desk Support`;
    }

    return {
      ...email,
      isSupport: true,
      customerName: email.fromName,
      category,
      priority: 'P2 High',
      sentiment: 'Negative',
      orderReference,
      summary,
      priorityReason,
      suggestedReply,
      resolved: false,
      classificationSource: 'fallback',
    };
  }

  // P3 Medium: how-to questions, change requests
  if (
    combined.includes('how do i') ||
    combined.includes('how to') ||
    combined.includes('export') ||
    combined.includes('change delivery') ||
    combined.includes('address') ||
    combined.includes('invite') ||
    combined.includes('add a second')
  ) {
    const isChange =
      combined.includes('change') || combined.includes('address');
    return {
      ...email,
      isSupport: true,
      customerName: email.fromName,
      category: isChange ? 'Order Modification' : 'How-To Question',
      priority: 'P3 Medium',
      sentiment: 'Neutral',
      orderReference,
      summary: isChange
        ? `${email.fromName} requested a delivery address update${orderReference ? ` for ${orderReference}` : ''} prior to shipment.`
        : `${email.fromName} asked a product how-to question regarding "${email.subject}".`,
      priorityReason:
        'P3 Medium because this is a standard how-to inquiry or non-urgent order modification request.',
      suggestedReply: isChange
        ? `Hi ${email.fromName},\n\nWe have updated the delivery address${orderReference ? ` for order ${orderReference}` : ''} in our fulfillment queue before dispatch. Let us know if you need any further adjustments!\n\nBest regards,\nPriority Desk Support`
        : `Hi ${email.fromName},\n\nGreat question! You can find that option in Settings > Billing & Reports, where you can export or manage team preferences in one click. Let me know if you would like step-by-step screenshots.\n\nBest regards,\nPriority Desk Support`,
      resolved: false,
      classificationSource: 'fallback',
    };
  }

  // P4 Low: feedback, feature ideas, thank-you notes
  return {
    ...email,
    isSupport: true,
    customerName: email.fromName,
    category:
      combined.includes('feature') || combined.includes('idea')
        ? 'Feature Idea'
        : 'Customer Feedback',
    priority: 'P4 Low',
    sentiment: 'Positive',
    orderReference,
    summary: `${email.fromName} shared positive feedback or a product suggestion.`,
    priorityReason:
      'P4 Low because this is an appreciation note or non-blocking feature suggestion.',
    suggestedReply: `Hi ${email.fromName},\n\nThank you so much for your kind note! We have shared your feedback with our team and truly appreciate your support.\n\nWarm regards,\nPriority Desk Support`,
    resolved: false,
    classificationSource: 'fallback',
  };
}

export function sortTickets(tickets: Ticket[]): Ticket[] {
  return [...tickets].sort((a, b) => {
    const rankDiff = PRIORITY_RANK[a.priority] - PRIORITY_RANK[b.priority];
    if (rankDiff !== 0) return rankDiff;
    return a.id.localeCompare(b.id);
  });
}

function normalizeTicket(
  raw: RawEmail,
  item: Partial<GeminiClassificationItem> | undefined
): Ticket {
  if (!item) {
    return classifyEmailWithRules(raw);
  }

  const isSupport =
    typeof item.isSupport === 'boolean' ? item.isSupport : true;
  let priority: PriorityLevel = VALID_PRIORITIES.has(
    item.priority as PriorityLevel
  )
    ? (item.priority as PriorityLevel)
    : 'P3 Medium';

  if (!isSupport) {
    priority = 'Skipped';
  }

  const sentiment: SentimentType = VALID_SENTIMENTS.has(
    item.sentiment as SentimentType
  )
    ? (item.sentiment as SentimentType)
    : 'Neutral';

  const orderRef =
    item.orderReference && item.orderReference.trim().length > 0
      ? item.orderReference.trim()
      : extractOrderRef(`${raw.subject} ${raw.body}`);

  return {
    ...raw,
    isSupport,
    customerName: item.customerName?.trim() || raw.fromName,
    category: item.category?.trim() || (isSupport ? 'General Support' : 'Promotional'),
    priority,
    sentiment,
    orderReference: orderRef,
    summary:
      item.summary?.trim() ||
      `${raw.fromName} sent a message regarding "${raw.subject}".`,
    priorityReason:
      item.priorityReason?.trim() ||
      `Assigned ${priority} based on email urgency and customer impact.`,
    suggestedReply: isSupport
      ? item.suggestedReply?.trim() ||
        `Hi ${raw.fromName},\n\nThank you for contacting support. We are reviewing your message and will follow up shortly.\n\nBest regards,\nPriority Desk Support`
      : '',
    resolved: false,
    classificationSource: 'gemini',
  };
}

const SYSTEM_INSTRUCTION = `You are Priority Desk, an expert AI customer service triage assistant.
Analyze each incoming email and classify it accurately according to these strict priority rules:

- "P1 Urgent": Outages, HTTP 500/503 errors, double charges, unauthorized charges, security incidents, or legal action threats.
- "P2 High": Orders not received, inability to log in, password reset failures, 2FA lockouts, or refund requests.
- "P3 Medium": How-to product questions, export inquiries, or non-urgent change requests (such as delivery address updates).
- "P4 Low": Positive feedback, feature ideas, or thank-you notes.
- "Skipped": Non-support emails such as promotional flash sales, marketing blasts, automated newsletters, digests, or automated no-reply receipts. Set isSupport=false for these.

For each email:
1. Preserve the exact input "id".
2. Write "summary" as 1 crisp sentence.
3. Write "priorityReason" as 1 crisp sentence explaining why that priority applies.
4. Write "suggestedReply" as a helpful, empathetic, ready-to-send customer service response (empty string if Skipped).
5. Extract "orderReference" (e.g. INV-88213, ORD-55102) if present, otherwise empty string.`;

export async function classifyEmailsBatch(
  emails: RawEmail[]
): Promise<{ tickets: Ticket[]; source: 'gemini' | 'fallback'; model: string }> {
  const client = createGenAIClient();
  if (!client) {
    return {
      tickets: sortTickets(emails.map(classifyEmailWithRules)),
      source: 'fallback',
      model: 'keyword-rules',
    };
  }

  try {
    const response = await client.models.generateContent({
      model: GEMINI_MODEL,
      contents: JSON.stringify(
        emails.map((e) => ({
          id: e.id,
          fromName: e.fromName,
          fromEmail: e.fromEmail,
          subject: e.subject,
          body: e.body,
        }))
      ),
      config: {
        systemInstruction: SYSTEM_INSTRUCTION,
        responseMimeType: 'application/json',
        responseSchema: {
          type: Type.ARRAY,
          items: {
            type: Type.OBJECT,
            properties: {
              id: { type: Type.STRING },
              isSupport: { type: Type.BOOLEAN },
              customerName: { type: Type.STRING },
              category: { type: Type.STRING },
              priority: {
                type: Type.STRING,
                description:
                  'One of: P1 Urgent, P2 High, P3 Medium, P4 Low, Skipped',
              },
              sentiment: {
                type: Type.STRING,
                description: 'One of: Positive, Neutral, Negative, Angry',
              },
              orderReference: { type: Type.STRING },
              summary: { type: Type.STRING },
              priorityReason: { type: Type.STRING },
              suggestedReply: { type: Type.STRING },
            },
            required: [
              'id',
              'isSupport',
              'customerName',
              'category',
              'priority',
              'sentiment',
              'orderReference',
              'summary',
              'priorityReason',
              'suggestedReply',
            ],
          },
        },
      },
    });

    const rawText = (response.text ?? '[]').trim();
    const parsed = JSON.parse(rawText) as GeminiClassificationItem[];

    if (!Array.isArray(parsed) || parsed.length === 0) {
      throw new Error('Gemini returned empty classification array');
    }

    const byId = new Map<string, GeminiClassificationItem>();
    for (const item of parsed) {
      if (item && typeof item.id === 'string') {
        byId.set(item.id, item);
      }
    }

    const tickets = emails.map((email, idx) =>
      normalizeTicket(email, byId.get(email.id) ?? parsed[idx])
    );

    return {
      tickets: sortTickets(tickets),
      source: 'gemini',
      model: GEMINI_MODEL,
    };
  } catch (error) {
    console.warn(
      '[Priority Desk] Gemini triage failed, falling back to keyword rules:',
      error instanceof Error ? error.message : String(error)
    );
    return {
      tickets: sortTickets(emails.map(classifyEmailWithRules)),
      source: 'fallback',
      model: 'keyword-rules',
    };
  }
}
