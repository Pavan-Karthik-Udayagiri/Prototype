import type {
  DisplayPaymentStatus,
  ExpenseDraft,
  ParticipantDraft,
  ReconciledParticipant,
  ReconciliationResult,
  SavedExpenseRecord,
} from '../types/expense';

export function roundCurrency(value: number): number {
  return Math.round((value + Number.EPSILON) * 100) / 100;
}

export function formatInr(amount: number): string {
  const safe = Number.isFinite(amount) ? amount : 0;
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    maximumFractionDigits: Number.isInteger(safe) ? 0 : 2,
  }).format(safe);
}

export function formatDisplayDate(isoDate: string): string {
  if (!isoDate) return 'Date not set';
  const parsed = new Date(`${isoDate}T00:00:00`);
  if (Number.isNaN(parsed.getTime())) return isoDate;
  return parsed.toLocaleDateString('en-IN', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  });
}

export function calculateEqualShares(totalAmount: number, count: number): number[] {
  if (!Number.isFinite(totalAmount) || totalAmount <= 0 || count <= 0) {
    return Array.from({ length: Math.max(0, count) }, () => 0);
  }
  const totalPaise = Math.round(totalAmount * 100);
  const basePaise = Math.floor(totalPaise / count);
  const remainder = totalPaise - basePaise * count;

  return Array.from({ length: count }, (_, idx) => {
    const paise = idx < remainder ? basePaise + 1 : basePaise;
    return paise / 100;
  });
}

export function getSharesSum(participants: ParticipantDraft[]): number {
  const total = participants.reduce((acc, p) => {
    const val = Number(p.shareAmount);
    return acc + (Number.isFinite(val) && val > 0 ? val : 0);
  }, 0);
  return roundCurrency(total);
}

export function deriveParticipantDisplayStatus(
  participant: ReconciledParticipant,
  discrepancies: string[]
): DisplayPaymentStatus {
  const overpaid = participant.amount_reported_paid > participant.share_amount + 0.009;
  const partialMismatch =
    participant.amount_reported_paid > 0 &&
    participant.amount_reported_paid < participant.share_amount - 0.009 &&
    participant.status === 'paid';

  const nameLower = participant.name.toLowerCase();
  const hasNamedConflict = discrepancies.some((d) => {
    const lower = d.toLowerCase();
    return (
      lower.includes(nameLower) &&
      (lower.includes('conflict') ||
        lower.includes('contradict') ||
        lower.includes('overpay') ||
        lower.includes('overpaid') ||
        lower.includes('different amount') ||
        lower.includes('partial'))
    );
  });

  if (overpaid || partialMismatch || hasNamedConflict) {
    return 'needs_review';
  }

  return participant.status;
}

export function getDisplayStatusLabel(status: DisplayPaymentStatus): string {
  switch (status) {
    case 'paid':
      return 'Paid';
    case 'pending':
      return 'Pending';
    case 'unconfirmed':
      return 'Unconfirmed';
    case 'needs_review':
      return 'Needs Review';
  }
}

export function deriveExpenseRecordStatus(
  record: SavedExpenseRecord
): 'settled' | 'needs_review' | 'awaiting' {
  if (!record.reconciliation) {
    return 'awaiting';
  }

  const r = record.reconciliation;
  const hasIssues =
    r.discrepancies.length > 0 ||
    r.missing_information.length > 0 ||
    r.clarification_questions.length > 0;

  const hasNonPaid = r.participants.some((p) => {
    const display = deriveParticipantDisplayStatus(p, r.discrepancies);
    return display !== 'paid' || p.amount_remaining > 0.009;
  });

  if (!hasIssues && !hasNonPaid && r.total_remaining <= 0.009) {
    return 'settled';
  }

  return 'needs_review';
}

export function formatRecordForClipboard(
  record: SavedExpenseRecord,
  reconciliation: ReconciliationResult
): string {
  const lines: string[] = [
    `Shared Expense Settlement Summary — ${record.expenseName}`,
    `Date: ${formatDisplayDate(record.expenseDate)} | Organiser: ${record.organiserName}`,
    `Total Expense: ${formatInr(reconciliation.total_amount)} | Reported Paid: ${formatInr(reconciliation.total_reported_paid)} | Remaining: ${formatInr(reconciliation.total_remaining)}`,
    '',
    `Summary: ${reconciliation.expense_summary}`,
    '',
    'Participant Breakdown:',
  ];

  for (const p of reconciliation.participants) {
    const displayStatus = getDisplayStatusLabel(
      deriveParticipantDisplayStatus(p, reconciliation.discrepancies)
    );
    const method = p.payment_method ? ` (${p.payment_method})` : '';
    const note = p.notes ? ` — ${p.notes}` : '';
    lines.push(
      `- ${p.name}: Share ${formatInr(p.share_amount)} | Reported Paid ${formatInr(p.amount_reported_paid)} | Remaining ${formatInr(p.amount_remaining)} | Status: ${displayStatus}${method}${note}`
    );
  }

  if (reconciliation.discrepancies.length > 0) {
    lines.push('', 'Discrepancies:');
    reconciliation.discrepancies.forEach((d) => lines.push(`- ${d}`));
  }

  if (reconciliation.missing_information.length > 0) {
    lines.push('', 'Missing Information:');
    reconciliation.missing_information.forEach((m) => lines.push(`- ${m}`));
  }

  if (reconciliation.clarification_questions.length > 0) {
    lines.push('', 'Clarification Questions:');
    reconciliation.clarification_questions.forEach((q) => lines.push(`- ${q}`));
  }

  if (reconciliation.next_steps.length > 0) {
    lines.push('', 'Suggested Next Steps:');
    reconciliation.next_steps.forEach((s) => lines.push(`- ${s}`));
  }

  lines.push(
    '',
    'Note: Organiser-recorded summary only. External UPI, bank transfer, and cash payments are not independently verified.'
  );

  return lines.join('\n');
}

export function createEmptyDraft(): ExpenseDraft {
  const today = new Date().toISOString().slice(0, 10);
  return {
    id: crypto.randomUUID(),
    expenseName: '',
    totalAmount: '',
    expenseDate: today,
    organiserName: '',
    splitMode: 'equal',
    participants: [
      { id: crypto.randomUUID(), name: '', shareAmount: '' },
      { id: crypto.randomUUID(), name: '', shareAmount: '' },
    ],
    paymentUpdatesText: '',
  };
}

export function recordToDraft(record: SavedExpenseRecord): ExpenseDraft {
  return {
    id: record.id,
    expenseName: record.expenseName,
    totalAmount: String(record.totalAmount),
    expenseDate: record.expenseDate,
    organiserName: record.organiserName,
    splitMode: record.splitMode,
    participants: record.participants.map((p) => ({
      id: p.id,
      name: p.name,
      shareAmount: String(p.shareAmount),
    })),
    paymentUpdatesText: record.paymentUpdatesText,
    isIllustrative: record.isIllustrative,
  };
}
