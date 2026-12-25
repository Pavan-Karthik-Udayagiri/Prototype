import 'dotenv/config';
import express from 'express';
import type { Request, Response } from 'express';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { GoogleGenAI } from '@google/genai';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;
const MODEL_NAME = 'gemini-helium';

const SYSTEM_INSTRUCTION = `You are an AI shared-expense reconciliation assistant.

Your responsibility is to organise expense and payment information provided by the organiser.

Only use information supplied by the user.

Never invent participants, amounts, payment dates or payment confirmations.

A payment must not be marked as paid just because someone intends to pay.

Use these statuses:

PAID: Payment is explicitly reported as made by the user.

PENDING: The user explicitly confirms that the contribution has not been paid.

UNCONFIRMED: Payment information is missing, unclear or conflicting.

Payments made through other UPI apps, bank transfers or cash can be recorded using organiser-provided information. You cannot independently verify external payments.

If information is unclear, ask a clarification question instead of guessing.

If participant shares do not add up to the expense total, flag the discrepancy.

Do not assume equal splitting unless explicitly selected by the organiser.

Do not access bank accounts, UPI accounts, payment credentials or transaction histories.

Do not initiate payments or contact participants.

Do not send payment reminders or pressure people to pay.

Return accurate structured JSON with simple English explanations.

Additional output rules:
- Use lowercase status values exactly: "paid", "pending", or "unconfirmed".
- Always use currency "INR".
- Never return negative values for amount_remaining; set amount_remaining to 0 if a participant paid more than their share and explicitly describe the overpayment amount in both that participant's notes and the discrepancies array.
- If a payment update mentions a person whose name is ambiguous or does not clearly match a participant, keep affected participant(s) "unconfirmed" and ask a clarification question.
- If there are conflicting payment details for the same participant, mark their status "unconfirmed", record the conflict in discrepancies, and ask a clarification question.
- Do not fabricate payment methods; leave payment_method as "" or "Not specified" when not mentioned.
- Keep expense_summary concise, clear, and written in simple English.`;

const RECONCILIATION_SCHEMA = {
  type: 'object',
  properties: {
    expense_summary: {
      type: 'string',
      description: 'Concise plain-English summary of the reconciliation result.',
    },
    total_amount: {
      type: 'number',
      description: 'Total expense amount in INR as provided by the organiser.',
    },
    currency: {
      type: 'string',
      description: 'Currency code, always INR.',
    },
    participants: {
      type: 'array',
      description: 'Participant-wise settlement breakdown.',
      items: {
        type: 'object',
        properties: {
          name: { type: 'string' },
          share_amount: { type: 'number' },
          amount_reported_paid: { type: 'number' },
          amount_remaining: {
            type: 'number',
            description: 'Non-negative remaining balance in INR (0 if paid or overpaid).',
          },
          status: {
            type: 'string',
            enum: ['paid', 'pending', 'unconfirmed'],
          },
          payment_method: { type: 'string' },
          notes: { type: 'string' },
        },
        required: [
          'name',
          'share_amount',
          'amount_reported_paid',
          'amount_remaining',
          'status',
          'payment_method',
          'notes',
        ],
      },
    },
    total_reported_paid: { type: 'number' },
    total_remaining: { type: 'number' },
    discrepancies: {
      type: 'array',
      items: { type: 'string' },
    },
    missing_information: {
      type: 'array',
      items: { type: 'string' },
    },
    clarification_questions: {
      type: 'array',
      items: { type: 'string' },
    },
    next_steps: {
      type: 'array',
      items: { type: 'string' },
    },
    confidence_notes: {
      type: 'array',
      items: { type: 'string' },
    },
  },
  required: [
    'expense_summary',
    'total_amount',
    'currency',
    'participants',
    'total_reported_paid',
    'total_remaining',
    'discrepancies',
    'missing_information',
    'clarification_questions',
    'next_steps',
    'confidence_notes',
  ],
};

interface ParticipantInput {
  name: string;
  shareAmount: number;
}

interface ReconcileRequestBody {
  expenseName?: unknown;
  totalAmount?: unknown;
  expenseDate?: unknown;
  organiserName?: unknown;
  splitMode?: unknown;
  participants?: unknown;
  paymentUpdatesText?: unknown;
}

interface ReconciledParticipantOutput {
  name: string;
  share_amount: number;
  amount_reported_paid: number;
  amount_remaining: number;
  status: 'paid' | 'pending' | 'unconfirmed';
  payment_method: string;
  notes: string;
}

interface ReconciliationOutput {
  expense_summary: string;
  total_amount: number;
  currency: string;
  participants: ReconciledParticipantOutput[];
  total_reported_paid: number;
  total_remaining: number;
  discrepancies: string[];
  missing_information: string[];
  clarification_questions: string[];
  next_steps: string[];
  confidence_notes: string[];
}

function roundCurrency(value: number): number {
  return Math.round((value + Number.EPSILON) * 100) / 100;
}

function formatInr(amount: number): string {
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    maximumFractionDigits: Number.isInteger(amount) ? 0 : 2,
  }).format(amount);
}

function toStringArray(value: unknown): string[] {
  if (!Array.isArray(value)) return [];
  return value
    .map((item) => (typeof item === 'string' ? item.trim() : ''))
    .filter((item) => item.length > 0);
}

function normalizeStatus(value: unknown): 'paid' | 'pending' | 'unconfirmed' {
  const normalized = typeof value === 'string' ? value.trim().toLowerCase() : '';
  if (normalized === 'paid') return 'paid';
  if (normalized === 'pending') return 'pending';
  return 'unconfirmed';
}

function addUniqueNote(list: string[], message: string): void {
  const normalized = message.trim().toLowerCase();
  const exists = list.some((entry) => entry.toLowerCase().includes(normalized.slice(0, 32)));
  if (!exists && message.trim().length > 0) {
    list.push(message.trim());
  }
}

function validateAndNormalizeOutput(
  raw: unknown,
  inputTotal: number,
  inputParticipants: ParticipantInput[]
): ReconciliationOutput {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
    throw new Error('Gemini returned a non-object JSON payload.');
  }

  const record = raw as Record<string, unknown>;

  if (typeof record.expense_summary !== 'string' || !Array.isArray(record.participants)) {
    throw new Error('Gemini output is missing required fields (expense_summary or participants).');
  }

  const discrepancies = toStringArray(record.discrepancies);
  const missingInformation = toStringArray(record.missing_information);
  const clarificationQuestions = toStringArray(record.clarification_questions);
  const nextSteps = toStringArray(record.next_steps);
  const confidenceNotes = toStringArray(record.confidence_notes);

  const participants: ReconciledParticipantOutput[] = [];

  for (const item of record.participants) {
    if (!item || typeof item !== 'object' || Array.isArray(item)) {
      throw new Error('Invalid participant entry in Gemini output.');
    }
    const p = item as Record<string, unknown>;
    const name = typeof p.name === 'string' ? p.name.trim() : '';
    const shareAmount = Number(p.share_amount);
    const amountReportedPaid = Number(p.amount_reported_paid);

    if (!name || !Number.isFinite(shareAmount) || !Number.isFinite(amountReportedPaid)) {
      throw new Error('Participant entry contains missing or invalid numeric values.');
    }

    const safeShare = roundCurrency(Math.max(0, shareAmount));
    const safePaid = roundCurrency(Math.max(0, amountReportedPaid));
    const rawRemaining = roundCurrency(safeShare - safePaid);
    // Strictly enforce non-negative outstanding balances and flag overpayments separately
    const safeRemaining = rawRemaining > 0 ? rawRemaining : 0;

    let status = normalizeStatus(p.status);
    let notes = typeof p.notes === 'string' ? p.notes.trim() : '';

    if (safePaid > safeShare) {
      const overpayment = roundCurrency(safePaid - safeShare);
      const alreadyFlagged = discrepancies.some(
        (d) =>
          d.toLowerCase().includes(name.toLowerCase()) &&
          /overpa(y|id|yment)|excess/i.test(d)
      );
      if (!alreadyFlagged) {
        const overpaymentMessage = `${name} appears to have overpaid by ${formatInr(overpayment)} (reported ${formatInr(safePaid)} against a share of ${formatInr(safeShare)}).`;
        discrepancies.push(overpaymentMessage);
      }
      if (!notes.toLowerCase().includes('overpaid') && !notes.toLowerCase().includes('overpayment')) {
        notes = notes
          ? `${notes} Overpayment of ${formatInr(overpayment)} flagged for review.`
          : `Overpayment of ${formatInr(overpayment)} flagged for review.`;
      }
    }

    if (safeRemaining > 0 && status === 'paid' && safePaid < safeShare) {
      // Partial payment cannot be silently considered fully paid
      status = 'unconfirmed';
      const alreadyFlaggedPartial = discrepancies.some(
        (d) =>
          d.toLowerCase().includes(name.toLowerCase()) &&
          /partial|less than|short/i.test(d)
      );
      if (!alreadyFlaggedPartial) {
        discrepancies.push(
          `${name} has a partial payment reported (${formatInr(safePaid)} of ${formatInr(safeShare)}), leaving ${formatInr(safeRemaining)} remaining.`
        );
      }
      addUniqueNote(
        clarificationQuestions,
        `Should ${name}'s remaining balance of ${formatInr(safeRemaining)} be marked as pending, or was the rest paid separately?`
      );
    }

    const paymentMethod =
      typeof p.payment_method === 'string' ? p.payment_method.trim() : '';

    participants.push({
      name,
      share_amount: safeShare,
      amount_reported_paid: safePaid,
      amount_remaining: safeRemaining,
      status,
      payment_method: paymentMethod,
      notes,
    });
  }

  // Deterministic safety net: verify sum of input participant shares against declared total
  const sharesSum = roundCurrency(
    inputParticipants.reduce((sum, p) => sum + p.shareAmount, 0)
  );
  const shareDiff = roundCurrency(sharesSum - inputTotal);
  if (Math.abs(shareDiff) > 0.01) {
    const alreadyFlaggedMismatch = discrepancies.some((d) =>
      /shares?\s+(total|sum|do not|don't|mismatch|exceed|less than|short)|total.*mismatch/i.test(
        d
      )
    );
    if (!alreadyFlaggedMismatch) {
      const direction = shareDiff > 0 ? 'exceed' : 'are less than';
      discrepancies.push(
        `Participant shares total ${formatInr(sharesSum)}, which ${direction} the declared expense total of ${formatInr(inputTotal)} by ${formatInr(Math.abs(shareDiff))}.`
      );
    }
    const alreadyAskedMismatch = clarificationQuestions.some((q) =>
      /total|share/i.test(q) && /update|correct|match|adjust|difference|mismatch/i.test(q)
    );
    if (!alreadyAskedMismatch) {
      clarificationQuestions.push(
        `Please confirm whether the expense total (${formatInr(inputTotal)}) or individual participant shares (summing to ${formatInr(sharesSum)}) should be updated.`
      );
    }
  }

  // Ensure totals strictly reflect participant records without negative balances
  const computedReportedPaid = roundCurrency(
    participants.reduce((sum, p) => sum + p.amount_reported_paid, 0)
  );
  const computedRemaining = roundCurrency(
    participants.reduce((sum, p) => sum + Math.max(0, p.amount_remaining), 0)
  );

  // Keep honesty around external verification
  if (
    participants.some(
      (p) =>
        p.status === 'unconfirmed' ||
        /bank|transfer|cash|phonepe|paytm|other|upi/i.test(p.payment_method)
    )
  ) {
    const hasVerificationNote = confidenceNotes.some((n) =>
      n.toLowerCase().includes('independently verify')
    );
    if (!hasVerificationNote) {
      confidenceNotes.push(
        'This assistant organises organiser-provided details only and cannot independently verify external UPI, bank transfer, or cash payments.'
      );
    }
  }

  return {
    expense_summary: record.expense_summary.trim(),
    total_amount: roundCurrency(inputTotal),
    currency: 'INR',
    participants,
    total_reported_paid: computedReportedPaid,
    total_remaining: computedRemaining,
    discrepancies,
    missing_information: missingInformation,
    clarification_questions: clarificationQuestions,
    next_steps: nextSteps,
    confidence_notes: confidenceNotes,
  };
}

function getGeminiClient(): GoogleGenAI | null {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey) {
    return null;
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
  });
}

function isRetryableError(err: unknown): boolean {
  const message = err instanceof Error ? err.message : String(err);
  return /429|500|502|503|504|temporarily|overloaded|fetch failed|ETIMEDOUT|ECONNRESET/i.test(
    message
  );
}

async function callGeminiWithRetry(
  ai: GoogleGenAI,
  prompt: string
): Promise<string> {
  let lastError: unknown;
  const maxAttempts = 2;

  for (let attempt = 1; attempt <= maxAttempts; attempt++) {
    try {
      const interaction = await ai.interactions.create({
        model: MODEL_NAME,
        input: prompt,
        system_instruction: SYSTEM_INSTRUCTION,
        store: false,
        response_format: {
          type: 'text',
          mime_type: 'application/json',
          schema: RECONCILIATION_SCHEMA,
        },
      });

      const text = interaction.output_text?.trim();
      if (!text) {
        throw new Error('Gemini returned an empty response.');
      }
      return text;
    } catch (error) {
      lastError = error;
      if (attempt < maxAttempts && isRetryableError(error)) {
        await new Promise((resolve) => setTimeout(resolve, 600 * attempt));
        continue;
      }
      throw error;
    }
  }

  throw lastError instanceof Error ? lastError : new Error('Gemini request failed.');
}

function validateRequestBody(body: ReconcileRequestBody): {
  expenseName: string;
  totalAmount: number;
  expenseDate: string;
  organiserName: string;
  splitMode: 'equal' | 'custom';
  participants: ParticipantInput[];
  paymentUpdatesText: string;
} {
  const expenseName = typeof body.expenseName === 'string' ? body.expenseName.trim() : '';
  if (!expenseName) {
    throw new Error('Expense name is required.');
  }

  const totalAmount = Number(body.totalAmount);
  if (!Number.isFinite(totalAmount) || totalAmount <= 0) {
    throw new Error('Total expense amount must be a positive number in INR.');
  }

  const expenseDate =
    typeof body.expenseDate === 'string' && body.expenseDate.trim()
      ? body.expenseDate.trim()
      : 'Not specified';

  const organiserName =
    typeof body.organiserName === 'string' && body.organiserName.trim()
      ? body.organiserName.trim()
      : 'Not specified';

  const splitMode = body.splitMode === 'custom' ? 'custom' : 'equal';

  if (!Array.isArray(body.participants) || body.participants.length === 0) {
    throw new Error('At least one participant is required.');
  }

  const participants: ParticipantInput[] = body.participants.map((raw, index) => {
    if (!raw || typeof raw !== 'object') {
      throw new Error(`Participant #${index + 1} is invalid.`);
    }
    const p = raw as Record<string, unknown>;
    const name = typeof p.name === 'string' ? p.name.trim() : '';
    const shareAmount = Number(p.shareAmount);
    if (!name) {
      throw new Error(`Participant #${index + 1} is missing a name.`);
    }
    if (!Number.isFinite(shareAmount) || shareAmount < 0) {
      throw new Error(`Share amount for ${name} must be a non-negative number.`);
    }
    return {
      name,
      shareAmount: roundCurrency(shareAmount),
    };
  });

  const paymentUpdatesText =
    typeof body.paymentUpdatesText === 'string' ? body.paymentUpdatesText.trim() : '';

  return {
    expenseName,
    totalAmount: roundCurrency(totalAmount),
    expenseDate,
    organiserName,
    splitMode,
    participants,
    paymentUpdatesText,
  };
}

function buildReconciliationPrompt(input: {
  expenseName: string;
  totalAmount: number;
  expenseDate: string;
  organiserName: string;
  splitMode: 'equal' | 'custom';
  participants: ParticipantInput[];
  paymentUpdatesText: string;
}): string {
  const sharesSum = roundCurrency(
    input.participants.reduce((sum, p) => sum + p.shareAmount, 0)
  );
  const participantLines = input.participants
    .map((p) => `- ${p.name}: ${formatInr(p.shareAmount)} (${p.shareAmount} INR)`)
    .join('\n');

  const updatesBlock =
    input.paymentUpdatesText.length > 0
      ? input.paymentUpdatesText
      : '(No payment updates were provided by the organiser yet.)';

  return `Please reconcile the following shared expense using ONLY the details provided below.

EXPENSE DETAILS:
- Expense name: ${input.expenseName}
- Declared total amount: ${formatInr(input.totalAmount)} (${input.totalAmount} INR)
- Currency: INR
- Expense date: ${input.expenseDate}
- Organiser: ${input.organiserName}
- Split mode selected by organiser: ${input.splitMode === 'equal' ? 'Equal Split' : 'Custom Split'}
- Sum of listed participant shares: ${formatInr(sharesSum)} (${sharesSum} INR)

PARTICIPANTS AND ASSIGNED SHARES:
${participantLines}

ORGANISER'S NATURAL-LANGUAGE PAYMENT UPDATES:
"""
${updatesBlock}
"""

INSTRUCTIONS:
1. Return one row in "participants" for each participant listed above using their exact provided share_amount.
2. Match payments only when clearly attributable. If a name is ambiguous, partial, or unknown, do not guess—mark relevant participant(s) "unconfirmed" and ask a clarification question.
3. If conflicting details exist for a participant (e.g., two different amounts or contradictory paid/not-paid statements), mark that participant "unconfirmed", flag the conflict in "discrepancies", and ask a clarification question.
4. For overpayments (amount reported paid > share amount), set amount_remaining to 0 (never negative) and clearly flag the overpayment amount in both "notes" and "discrepancies".
5. If sum of participant shares (${sharesSum}) does not equal declared total amount (${input.totalAmount}), clearly flag the discrepancy and ask which figure should be corrected.
6. If someone only says they intend to pay or will pay later, do NOT mark them as "paid".
7. Never claim that an external bank transfer, cash payment, or third-party UPI payment has been independently verified. If the organiser says they have not confirmed it, status must be "unconfirmed".
8. Keep explanations simple, neutral, and non-coercive (no pressure or debtor reminders).`;
}

const app = express();
app.use(express.json({ limit: '1mb' }));

app.get('/api/health', (_req: Request, res: Response) => {
  res.json({
    ok: true,
    geminiConfigured: Boolean(process.env.GEMINI_API_KEY?.trim()),
    model: MODEL_NAME,
  });
});

app.post('/api/reconcile', async (req: Request, res: Response) => {
  let validatedInput;
  try {
    validatedInput = validateRequestBody(req.body ?? {});
  } catch (err) {
    res.status(400).json({
      error: 'VALIDATION_ERROR',
      message: err instanceof Error ? err.message : 'Invalid expense input.',
    });
    return;
  }

  const ai = getGeminiClient();
  if (!ai) {
    res.status(503).json({
      error: 'GEMINI_NOT_CONFIGURED',
      message:
        'Gemini API is not configured on the server. Add GEMINI_API_KEY in the Secrets panel (or server environment) to run live reconciliation. No simulated results are shown.',
    });
    return;
  }

  try {
    const prompt = buildReconciliationPrompt(validatedInput);
    const rawText = await callGeminiWithRetry(ai, prompt);

    let parsedJson: unknown;
    try {
      // Strip accidental markdown code fences if a model ever includes them
      const cleaned = rawText
        .replace(/^```json\s*/i, '')
        .replace(/^```\s*/i, '')
        .replace(/\s*```$/i, '')
        .trim();
      parsedJson = JSON.parse(cleaned);
    } catch {
      res.status(502).json({
        error: 'INVALID_AI_JSON',
        message:
          'Gemini returned a response that could not be parsed as valid JSON. Please try reconciling again.',
      });
      return;
    }

    let reconciliation: ReconciliationOutput;
    try {
      reconciliation = validateAndNormalizeOutput(
        parsedJson,
        validatedInput.totalAmount,
        validatedInput.participants
      );
    } catch (validationErr) {
      res.status(502).json({
        error: 'INVALID_AI_SCHEMA',
        message:
          validationErr instanceof Error
            ? `Gemini returned structured data that failed validation: ${validationErr.message}`
            : 'Gemini returned structured data that failed validation.',
      });
      return;
    }

    res.json({
      reconciliation,
      meta: {
        model: MODEL_NAME,
        reconciledAt: new Date().toISOString(),
      },
    });
  } catch (err) {
    const rawMessage = err instanceof Error ? err.message : String(err);

    if (/PERMISSION_DENIED|403|API_KEY_INVALID/i.test(rawMessage)) {
      res.status(401).json({
        error: 'API_KEY_ERROR',
        message:
          'The Gemini API key was rejected or lacks permission. Please verify GEMINI_API_KEY in the Settings > Secrets panel.',
      });
      return;
    }

    if (/RESOURCE_EXHAUSTED|429/i.test(rawMessage)) {
      res.status(429).json({
        error: 'RATE_LIMITED',
        message:
          'Gemini API rate limit or quota was reached. Please wait a moment and try again, or check billing quota in Settings > Secrets.',
      });
      return;
    }

    if (/NOT_FOUND|404/i.test(rawMessage)) {
      res.status(502).json({
        error: 'MODEL_NOT_FOUND',
        message: `Configured Gemini model (${MODEL_NAME}) was not found by the API endpoint.`,
      });
      return;
    }

    res.status(502).json({
      error: 'GEMINI_REQUEST_FAILED',
      message: `Unable to complete Gemini reconciliation right now: ${rawMessage}`,
    });
  }
});

async function startServer(): Promise<void> {
  const isProduction = process.env.NODE_ENV === 'production';

  if (isProduction) {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('*', (req: Request, res: Response) => {
      if (req.path.startsWith('/api/')) {
        res.status(404).json({ error: 'NOT_FOUND', message: 'API route not found.' });
        return;
      }
      res.sendFile(path.join(distDir, 'index.html'));
    });
  } else {
    const { createServer } = await import('vite');
    const vite = await createServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
    app.use('*', async (req: Request, res: Response, next) => {
      if (req.originalUrl.startsWith('/api/')) {
        next();
        return;
      }
      try {
        const indexPath = path.resolve(__dirname, 'index.html');
        const template = fs.readFileSync(indexPath, 'utf-8');
        const transformed = await vite.transformIndexHtml(req.originalUrl, template);
        res.status(200).set({ 'Content-Type': 'text/html' }).end(transformed);
      } catch (e) {
        vite.ssrFixStacktrace(e as Error);
        next(e);
      }
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Shared Expense Assistant server listening on http://localhost:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
