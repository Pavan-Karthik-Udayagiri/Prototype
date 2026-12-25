import { useMemo, useState } from 'react';
import {
  AlertCircle,
  AlertTriangle,
  ArrowLeft,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Clock,
  Code2,
  Copy,
  HelpCircle,
  Loader2,
  MessageSquarePlus,
  Pencil,
  Plus,
  RefreshCw,
} from 'lucide-react';
import {
  deriveParticipantDisplayStatus,
  formatDisplayDate,
  formatInr,
  formatRecordForClipboard,
  getDisplayStatusLabel,
  roundCurrency,
} from '../lib/format';
import type {
  DisplayPaymentStatus,
  SavedExpenseRecord,
} from '../types/expense';

interface SettlementResultsViewProps {
  record: SavedExpenseRecord;
  isReconciling: boolean;
  apiError: string | null;
  onEditExpense: () => void;
  onAddPaymentUpdate: () => void;
  onReconcileAgain: () => void;
  onStartNew: () => void;
  onBack: () => void;
}

function StatusCell({ status }: { status: DisplayPaymentStatus }) {
  const label = getDisplayStatusLabel(status);
  switch (status) {
    case 'paid':
      return (
        <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-emerald-400 whitespace-nowrap">
          <CheckCircle2 className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
          {label}
        </span>
      );
    case 'pending':
      return (
        <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-amber-400 whitespace-nowrap">
          <Clock className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
          {label}
        </span>
      );
    case 'unconfirmed':
      return (
        <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-sky-300 whitespace-nowrap">
          <HelpCircle className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
          {label}
        </span>
      );
    case 'needs_review':
      return (
        <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-rose-400 whitespace-nowrap">
          <AlertCircle className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
          {label}
        </span>
      );
  }
}

export function SettlementResultsView({
  record,
  isReconciling,
  apiError,
  onEditExpense,
  onAddPaymentUpdate,
  onReconcileAgain,
  onStartNew,
  onBack,
}: SettlementResultsViewProps) {
  const [copied, setCopied] = useState(false);
  const [showJson, setShowJson] = useState(false);

  const reconciliation = record.reconciliation;

  const totalOverpayment = useMemo(() => {
    if (!reconciliation) return 0;
    return roundCurrency(
      reconciliation.participants.reduce((sum, p) => {
        const excess = p.amount_reported_paid - p.share_amount;
        return sum + (excess > 0 ? excess : 0);
      }, 0)
    );
  }, [reconciliation]);

  if (!reconciliation) {
    return (
      <div className="mx-auto max-w-4xl px-4 py-12 sm:px-6 lg:px-8">
        <button
          type="button"
          onClick={onBack}
          className="mb-4 inline-flex cursor-pointer items-center gap-1.5 text-sm text-[#9EB4D1] hover:text-[#F8FAFC]"
        >
          <ArrowLeft className="h-4 w-4" aria-hidden="true" />
          Back to overview
        </button>
        <div className="rounded-xl border border-[#20395C] bg-[#102038] p-8 text-center">
          <h1 className="font-display text-xl font-bold text-[#F8FAFC]">
            No reconciliation results yet
          </h1>
          <p className="mt-2 text-sm text-[#A8BEDB]">
            Run Gemini reconciliation on this expense to generate a structured settlement summary.
          </p>
          <button
            type="button"
            onClick={onEditExpense}
            className="mt-5 inline-flex cursor-pointer items-center gap-2 rounded-lg bg-[#FACC15] px-5 py-2.5 text-sm font-semibold text-[#071120] hover:bg-[#FDE047]"
          >
            Open in Workspace
          </button>
        </div>
      </div>
    );
  }

  const handleCopySummary = async () => {
    const text = formatRecordForClipboard(record, reconciliation);
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
      setTimeout(() => setCopied(false), 2400);
    } catch {
      // Fallback for clipboard restrictions inside sandboxed iframes
      const area = document.createElement('textarea');
      area.value = text;
      area.style.position = 'fixed';
      area.style.opacity = '0';
      document.body.appendChild(area);
      area.focus();
      area.select();
      try {
        document.execCommand('copy');
        setCopied(true);
        setTimeout(() => setCopied(false), 2400);
      } finally {
        document.body.removeChild(area);
      }
    }
  };

  const formattedReconciledTime = record.reconciledAt
    ? new Date(record.reconciledAt).toLocaleString('en-IN', {
        day: 'numeric',
        month: 'short',
        year: 'numeric',
        hour: '2-digit',
        minute: '2-digit',
      })
    : null;

  return (
    <div className="mx-auto max-w-6xl px-4 py-10 sm:px-6 lg:px-8">
      {/* Header & Actions */}
      <div className="border-b border-[#1E3557] pb-6">
        <button
          type="button"
          onClick={onBack}
          className="mb-3 inline-flex cursor-pointer items-center gap-1.5 text-sm font-medium text-[#9EB4D1] transition-colors hover:text-[#F8FAFC]"
        >
          <ArrowLeft className="h-4 w-4" aria-hidden="true" />
          Back to overview
        </button>

        <div className="flex flex-col justify-between gap-4 lg:flex-row lg:items-end">
          <div className="max-w-3xl">
            <p className="text-xs font-medium text-[#9EB4D1]">
              {formatDisplayDate(record.expenseDate)}
              <span aria-hidden="true"> · </span>
              Organiser: {record.organiserName}
              <span aria-hidden="true"> · </span>
              {record.splitMode === 'equal' ? 'Equal Split' : 'Custom Split'}
              {record.isIllustrative && (
                <>
                  <span aria-hidden="true"> · </span>
                  <span className="text-[#FACC15]">Illustrative sample</span>
                </>
              )}
            </p>
            <h1 className="mt-1.5 font-display text-3xl font-bold tracking-tight text-[#F8FAFC]">
              {record.expenseName} — Settlement Summary
            </h1>
            <p className="mt-2.5 text-sm leading-relaxed text-[#B6C9E2]">
              {reconciliation.expense_summary}
            </p>
          </div>
        </div>

        {/* 5 Required Action Buttons */}
        <div className="mt-6 flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={onEditExpense}
            disabled={isReconciling}
            className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-[#284773] bg-[#102038] px-3.5 py-2 text-xs font-semibold text-[#E2ECF9] transition-colors hover:border-[#FACC15] hover:text-[#FACC15] whitespace-nowrap disabled:opacity-50"
          >
            <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
            Edit Expense
          </button>

          <button
            type="button"
            onClick={onAddPaymentUpdate}
            disabled={isReconciling}
            className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-[#284773] bg-[#102038] px-3.5 py-2 text-xs font-semibold text-[#E2ECF9] transition-colors hover:border-[#FACC15] hover:text-[#FACC15] whitespace-nowrap disabled:opacity-50"
          >
            <MessageSquarePlus className="h-3.5 w-3.5" aria-hidden="true" />
            Add Payment Update
          </button>

          <button
            type="button"
            onClick={onReconcileAgain}
            disabled={isReconciling}
            className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg bg-[#FACC15] px-4 py-2 text-xs font-semibold text-[#071120] transition-colors hover:bg-[#FDE047] whitespace-nowrap disabled:cursor-wait disabled:opacity-75"
          >
            {isReconciling ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
            ) : (
              <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
            )}
            {isReconciling ? 'Reconciling…' : 'Reconcile Again'}
          </button>

          <button
            type="button"
            onClick={handleCopySummary}
            className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-[#284773] bg-[#102038] px-3.5 py-2 text-xs font-semibold text-[#E2ECF9] transition-colors hover:border-[#3D679E] hover:bg-[#152A4A] whitespace-nowrap"
          >
            {copied ? (
              <Check className="h-3.5 w-3.5 text-emerald-400" aria-hidden="true" />
            ) : (
              <Copy className="h-3.5 w-3.5" aria-hidden="true" />
            )}
            {copied ? 'Summary Copied' : 'Copy Summary'}
          </button>

          <button
            type="button"
            onClick={onStartNew}
            className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-[#284773] bg-transparent px-3.5 py-2 text-xs font-semibold text-[#B6C9E2] transition-colors hover:border-[#3D679E] hover:text-[#F8FAFC] whitespace-nowrap"
          >
            <Plus className="h-3.5 w-3.5" aria-hidden="true" />
            Start New Expense
          </button>
        </div>
      </div>

      {apiError && (
        <div
          role="alert"
          className="mt-6 rounded-xl border border-rose-500/40 bg-rose-950/35 p-4 text-sm text-rose-100"
        >
          <div className="flex items-start gap-2.5">
            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-rose-400" aria-hidden="true" />
            <p>{apiError}</p>
          </div>
        </div>
      )}

      {/* Key Financial Totals */}
      <section
        aria-label="Settlement totals"
        className={`mt-7 grid grid-cols-1 gap-4 ${
          totalOverpayment > 0 ? 'sm:grid-cols-2 lg:grid-cols-4' : 'sm:grid-cols-3'
        }`}
      >
        <div className="rounded-xl border border-[#20395C] bg-[#102038] p-5">
          <p className="text-xs font-medium text-[#9EB4D1]">Total expense</p>
          <p className="mt-2 font-mono text-2xl font-semibold tabular-nums text-[#F8FAFC]">
            {formatInr(reconciliation.total_amount)}
          </p>
          <p className="mt-1 text-xs text-[#89A2C2]">Currency: {reconciliation.currency}</p>
        </div>

        <div className="rounded-xl border border-[#20395C] bg-[#102038] p-5">
          <p className="text-xs font-medium text-[#9EB4D1]">Total reported paid</p>
          <p className="mt-2 font-mono text-2xl font-semibold tabular-nums text-emerald-400">
            {formatInr(reconciliation.total_reported_paid)}
          </p>
          <p className="mt-1 text-xs text-[#89A2C2]">Based on organiser updates</p>
        </div>

        <div className="rounded-xl border border-[#20395C] bg-[#102038] p-5">
          <p className="text-xs font-medium text-[#9EB4D1]">Total outstanding</p>
          <p className="mt-2 font-mono text-2xl font-semibold tabular-nums text-[#FACC15]">
            {formatInr(Math.max(0, reconciliation.total_remaining))}
          </p>
          <p className="mt-1 text-xs text-[#89A2C2]">Never negative per participant</p>
        </div>

        {totalOverpayment > 0 && (
          <div className="rounded-xl border border-rose-500/40 bg-rose-950/25 p-5">
            <p className="text-xs font-medium text-rose-200">Overpayment flagged</p>
            <p className="mt-2 font-mono text-2xl font-semibold tabular-nums text-rose-300">
              {formatInr(totalOverpayment)}
            </p>
            <p className="mt-1 text-xs text-rose-200/80">Review excess amount below</p>
          </div>
        )}
      </section>

      {/* Participant-wise Breakdown Table */}
      <section className="mt-8" aria-labelledby="participant-breakdown-heading">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <h2
            id="participant-breakdown-heading"
            className="font-display text-lg font-bold text-[#F8FAFC]"
          >
            Participant breakdown
          </h2>
          {formattedReconciledTime && (
            <p className="text-xs text-[#8FA8C8]">
              Reconciled {formattedReconciledTime}
              {record.modelUsed ? ` · ${record.modelUsed}` : ''}
            </p>
          )}
        </div>

        <div className="mt-4 overflow-hidden rounded-xl border border-[#20395C] bg-[#102038]">
          <div className="overflow-x-auto">
            <table className="w-full border-collapse text-left text-sm">
              <thead>
                <tr className="border-b border-[#1E3557] bg-[#0D1B30] text-xs font-medium text-[#8EA7C6]">
                  <th className="px-5 py-3.5">Participant</th>
                  <th className="px-4 py-3.5 text-right">Share amount</th>
                  <th className="px-4 py-3.5 text-right">Reported paid</th>
                  <th className="px-4 py-3.5 text-right">Remaining</th>
                  <th className="px-4 py-3.5">Payment method</th>
                  <th className="px-5 py-3.5">Payment status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#1A3050]">
                {reconciliation.participants.map((p, index) => {
                  const displayStatus = deriveParticipantDisplayStatus(
                    p,
                    reconciliation.discrepancies
                  );
                  const excess = roundCurrency(p.amount_reported_paid - p.share_amount);
                  const safeRemaining = Math.max(0, p.amount_remaining);

                  return (
                    <tr
                      key={`${p.name}-${index}`}
                      className="transition-colors hover:bg-[#142947]"
                    >
                      <td className="px-5 py-4 align-top">
                        <div className="font-semibold text-[#F8FAFC]">{p.name}</div>
                        {p.notes && (
                          <p className="mt-1 max-w-sm text-xs leading-relaxed text-[#9EB4D1]">
                            {p.notes}
                          </p>
                        )}
                      </td>
                      <td className="px-4 py-4 text-right align-top font-mono tabular-nums text-[#E2ECF9]">
                        {formatInr(p.share_amount)}
                      </td>
                      <td className="px-4 py-4 text-right align-top font-mono tabular-nums text-[#F8FAFC]">
                        <div>{formatInr(p.amount_reported_paid)}</div>
                        {excess > 0.009 && (
                          <div className="mt-0.5 text-[11px] text-rose-300">
                            +{formatInr(excess)} over
                          </div>
                        )}
                      </td>
                      <td className="px-4 py-4 text-right align-top font-mono tabular-nums text-[#F8FAFC]">
                        {formatInr(safeRemaining)}
                      </td>
                      <td className="px-4 py-4 align-top text-xs text-[#C6D5EA]">
                        {p.payment_method || 'Not specified'}
                      </td>
                      <td className="px-5 py-4 align-top">
                        <StatusCell status={displayStatus} />
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      </section>

      {/* Review & Clarification Grid */}
      <section className="mt-8 grid grid-cols-1 gap-5 lg:grid-cols-2">
        {/* Discrepancies */}
        <div className="rounded-xl border border-[#20395C] bg-[#102038] p-6">
          <h2 className="font-display text-base font-bold text-[#F8FAFC]">
            Discrepancies
          </h2>
          {reconciliation.discrepancies.length === 0 ? (
            <p className="mt-3 text-sm text-[#9EB4D1]">
              No discrepancies detected in the supplied information.
            </p>
          ) : (
            <ul className="mt-3 space-y-2.5 text-sm leading-relaxed text-[#E8C8CC]">
              {reconciliation.discrepancies.map((item, idx) => (
                <li key={`${item}-${idx}`} className="flex items-start gap-2.5">
                  <AlertTriangle
                    className="mt-1 h-4 w-4 shrink-0 text-rose-400"
                    aria-hidden="true"
                  />
                  <span>{item}</span>
                </li>
              ))}
            </ul>
          )}
        </div>

        {/* Missing Information */}
        <div className="rounded-xl border border-[#20395C] bg-[#102038] p-6">
          <h2 className="font-display text-base font-bold text-[#F8FAFC]">
            Missing information
          </h2>
          {reconciliation.missing_information.length === 0 ? (
            <p className="mt-3 text-sm text-[#9EB4D1]">
              No missing details flagged.
            </p>
          ) : (
            <ul className="mt-3 space-y-2.5 text-sm leading-relaxed text-[#E6DAB6]">
              {reconciliation.missing_information.map((item, idx) => (
                <li key={`${item}-${idx}`} className="flex items-start gap-2.5">
                  <Clock
                    className="mt-1 h-4 w-4 shrink-0 text-amber-400"
                    aria-hidden="true"
                  />
                  <span>{item}</span>
                </li>
              ))}
            </ul>
          )}
        </div>

        {/* Clarification Questions */}
        <div className="rounded-xl border border-[#20395C] bg-[#102038] p-6">
          <h2 className="font-display text-base font-bold text-[#F8FAFC]">
            Clarification questions
          </h2>
          {reconciliation.clarification_questions.length === 0 ? (
            <p className="mt-3 text-sm text-[#9EB4D1]">
              No clarification questions needed right now.
            </p>
          ) : (
            <ul className="mt-3 space-y-2.5 text-sm leading-relaxed text-[#D0E2F8]">
              {reconciliation.clarification_questions.map((item, idx) => (
                <li key={`${item}-${idx}`} className="flex items-start gap-2.5">
                  <HelpCircle
                    className="mt-1 h-4 w-4 shrink-0 text-[#FACC15]"
                    aria-hidden="true"
                  />
                  <span>{item}</span>
                </li>
              ))}
            </ul>
          )}
        </div>

        {/* Suggested Next Steps */}
        <div className="rounded-xl border border-[#20395C] bg-[#102038] p-6">
          <h2 className="font-display text-base font-bold text-[#F8FAFC]">
            Suggested next steps
          </h2>
          {reconciliation.next_steps.length === 0 ? (
            <p className="mt-3 text-sm text-[#9EB4D1]">
              All records look complete.
            </p>
          ) : (
            <ul className="mt-3 space-y-2.5 text-sm leading-relaxed text-[#C6D5EA]">
              {reconciliation.next_steps.map((item, idx) => (
                <li key={`${item}-${idx}`} className="flex items-start gap-2.5">
                  <CheckCircle2
                    className="mt-1 h-4 w-4 shrink-0 text-emerald-400"
                    aria-hidden="true"
                  />
                  <span>{item}</span>
                </li>
              ))}
            </ul>
          )}
        </div>
      </section>

      {/* Confidence & Source Notes */}
      <section className="mt-6 rounded-xl border border-[#1E3557] bg-[#0B182C] p-6">
        <h2 className="font-display text-sm font-bold text-[#F8FAFC]">
          Verification limits & supplied update
        </h2>
        <div className="mt-3 grid grid-cols-1 gap-6 md:grid-cols-2">
          <div>
            <p className="text-xs font-medium text-[#8FA8C8]">Confidence notes</p>
            {reconciliation.confidence_notes.length === 0 ? (
              <p className="mt-2 text-xs leading-relaxed text-[#9EB4D1]">
                Based solely on organiser-provided details. External UPI, bank transfer, and cash payments cannot be independently verified by this prototype.
              </p>
            ) : (
              <ul className="mt-2 space-y-1.5 text-xs leading-relaxed text-[#A8BEDB]">
                {reconciliation.confidence_notes.map((note, idx) => (
                  <li key={`${note}-${idx}`}>• {note}</li>
                ))}
              </ul>
            )}
          </div>
          <div>
            <p className="text-xs font-medium text-[#8FA8C8]">
              Organiser payment update text analyzed
            </p>
            <p className="mt-2 text-xs leading-relaxed text-[#C6D5EA]">
              {record.paymentUpdatesText || 'No payment update text was entered.'}
            </p>
          </div>
        </div>

        {/* Collapsible JSON Inspector */}
        <div className="mt-5 border-t border-[#1A3050] pt-4">
          <button
            type="button"
            onClick={() => setShowJson((prev) => !prev)}
            className="inline-flex cursor-pointer items-center gap-2 text-xs font-medium text-[#9EB4D1] transition-colors hover:text-[#FACC15]"
          >
            <Code2 className="h-3.5 w-3.5" aria-hidden="true" />
            {showJson ? 'Hide structured JSON output' : 'Inspect validated structured JSON'}
            {showJson ? (
              <ChevronUp className="h-3.5 w-3.5" aria-hidden="true" />
            ) : (
              <ChevronDown className="h-3.5 w-3.5" aria-hidden="true" />
            )}
          </button>
          {showJson && (
            <pre className="mt-3 max-h-96 overflow-auto rounded-lg border border-[#1E3557] bg-[#071120] p-4 font-mono text-xs leading-relaxed text-[#C6D5EA]">
              {JSON.stringify(reconciliation, null, 2)}
            </pre>
          )}
        </div>
      </section>
    </div>
  );
}
