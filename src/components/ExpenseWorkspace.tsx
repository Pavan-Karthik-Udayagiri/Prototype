import { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  ArrowLeft,
  CheckCircle2,
  Loader2,
  Plus,
  RotateCcw,
  Save,
  Trash2,
} from 'lucide-react';
import {
  PAYMENT_UPDATE_EXAMPLES,
  PAYMENT_UPDATE_PLACEHOLDER,
} from '../data/samples';
import {
  calculateEqualShares,
  formatInr,
  getSharesSum,
  roundCurrency,
} from '../lib/format';
import type { ExpenseDraft, SplitMode } from '../types/expense';

interface ExpenseWorkspaceProps {
  draft: ExpenseDraft;
  isReconciling: boolean;
  apiError: string | null;
  focusUpdatesOnMount?: boolean;
  onChangeDraft: (next: ExpenseDraft) => void;
  onSaveDraft: (draft: ExpenseDraft) => void;
  onReconcile: (draft: ExpenseDraft) => void;
  onBack: () => void;
  onClearError: () => void;
}

export function ExpenseWorkspace({
  draft,
  isReconciling,
  apiError,
  focusUpdatesOnMount = false,
  onChangeDraft,
  onSaveDraft,
  onReconcile,
  onBack,
  onClearError,
}: ExpenseWorkspaceProps) {
  const [formErrors, setFormErrors] = useState<string[]>([]);
  const [allowMismatchSubmit, setAllowMismatchSubmit] = useState(false);
  const [draftSavedNotice, setDraftSavedNotice] = useState(false);
  const updatesRef = useRef<HTMLTextAreaElement | null>(null);

  useEffect(() => {
    if (focusUpdatesOnMount && updatesRef.current) {
      updatesRef.current.scrollIntoView({ behavior: 'smooth', block: 'center' });
      updatesRef.current.focus();
    }
  }, [focusUpdatesOnMount]);

  const numericTotal = Number(draft.totalAmount);
  const validTotal = Number.isFinite(numericTotal) && numericTotal > 0 ? numericTotal : 0;
  const sharesSum = useMemo(
    () => getSharesSum(draft.participants),
    [draft.participants]
  );
  const shareDiff = roundCurrency(sharesSum - validTotal);
  const hasShareMismatch = validTotal > 0 && Math.abs(shareDiff) > 0.01;

  // Automatically reset mismatch acknowledgement when shares match again
  useEffect(() => {
    if (!hasShareMismatch && allowMismatchSubmit) {
      setAllowMismatchSubmit(false);
    }
  }, [hasShareMismatch, allowMismatchSubmit]);

  const applyEqualSplit = (totalStr: string, participants = draft.participants) => {
    const parsed = Number(totalStr);
    const total = Number.isFinite(parsed) && parsed > 0 ? parsed : 0;
    const shares = calculateEqualShares(total, participants.length);
    return participants.map((p, idx) => ({
      ...p,
      shareAmount: total > 0 ? String(shares[idx]) : '',
    }));
  };

  const handleTotalChange = (value: string) => {
    onClearError();
    if (draft.splitMode === 'equal') {
      onChangeDraft({
        ...draft,
        totalAmount: value,
        participants: applyEqualSplit(value, draft.participants),
      });
    } else {
      onChangeDraft({
        ...draft,
        totalAmount: value,
      });
    }
  };

  const handleSplitModeChange = (mode: SplitMode) => {
    if (mode === draft.splitMode) return;
    onClearError();
    if (mode === 'equal') {
      onChangeDraft({
        ...draft,
        splitMode: 'equal',
        participants: applyEqualSplit(draft.totalAmount, draft.participants),
      });
    } else {
      onChangeDraft({
        ...draft,
        splitMode: 'custom',
      });
    }
  };

  const handleAddParticipant = () => {
    const nextList = [
      ...draft.participants,
      { id: crypto.randomUUID(), name: '', shareAmount: '' },
    ];
    onChangeDraft({
      ...draft,
      participants:
        draft.splitMode === 'equal'
          ? applyEqualSplit(draft.totalAmount, nextList)
          : nextList,
    });
  };

  const handleRemoveParticipant = (id: string) => {
    if (draft.participants.length <= 1) return;
    const nextList = draft.participants.filter((p) => p.id !== id);
    onChangeDraft({
      ...draft,
      participants:
        draft.splitMode === 'equal'
          ? applyEqualSplit(draft.totalAmount, nextList)
          : nextList,
    });
  };

  const handleParticipantChange = (
    id: string,
    field: 'name' | 'shareAmount',
    value: string
  ) => {
    onClearError();
    const nextList = draft.participants.map((p) =>
      p.id === id ? { ...p, [field]: value } : p
    );
    onChangeDraft({
      ...draft,
      participants: nextList,
    });
  };

  const validateForSubmit = (forReconcile: boolean): string[] => {
    const errors: string[] = [];
    if (!draft.expenseName.trim()) {
      errors.push('Enter an expense name (for example, Dinner or Flat Rent).');
    }
    if (!validTotal) {
      errors.push('Enter a valid total expense amount greater than ₹0.');
    }
    if (!draft.expenseDate.trim()) {
      errors.push('Select the expense date.');
    }
    if (!draft.organiserName.trim()) {
      errors.push('Enter the organiser name.');
    }

    const namedParticipants = draft.participants.filter((p) => p.name.trim().length > 0);
    if (namedParticipants.length === 0) {
      errors.push('Add at least one participant with a name.');
    }

    draft.participants.forEach((p, idx) => {
      if (!p.name.trim()) {
        errors.push(`Participant #${idx + 1} needs a name.`);
      }
      const share = Number(p.shareAmount);
      if (p.shareAmount.trim() === '' || !Number.isFinite(share) || share < 0) {
        const label = p.name.trim() || `Participant #${idx + 1}`;
        errors.push(`Enter a valid non-negative INR share for ${label}.`);
      }
    });

    if (forReconcile && hasShareMismatch && !allowMismatchSubmit) {
      const direction = shareDiff > 0 ? 'exceed' : 'are short of';
      errors.push(
        `Participant shares (${formatInr(sharesSum)}) ${direction} the total amount (${formatInr(validTotal)}) by ${formatInr(Math.abs(shareDiff))}. Adjust the shares to match, or tick "Flag this mismatch during reconciliation" below to test discrepancy detection.`
      );
    }

    return errors;
  };

  const handleSaveClick = () => {
    const errors = validateForSubmit(false);
    setFormErrors(errors);
    if (errors.length > 0) return;
    onSaveDraft(draft);
    setDraftSavedNotice(true);
    setTimeout(() => setDraftSavedNotice(false), 2600);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const errors = validateForSubmit(true);
    setFormErrors(errors);
    if (errors.length > 0) return;
    onReconcile(draft);
  };

  return (
    <div className="mx-auto max-w-4xl px-4 py-10 sm:px-6 lg:px-8">
      {/* Top breadcrumb / back row */}
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-[#1E3557] pb-6">
        <div>
          <button
            type="button"
            onClick={onBack}
            className="mb-3 inline-flex cursor-pointer items-center gap-1.5 text-sm font-medium text-[#9EB4D1] transition-colors hover:text-[#F8FAFC]"
          >
            <ArrowLeft className="h-4 w-4" aria-hidden="true" />
            Back to overview
          </button>
          <h1 className="font-display text-2xl font-bold tracking-tight text-[#F8FAFC] sm:text-3xl">
            Expense & Payment Reconciliation
          </h1>
          <p className="mt-1.5 text-sm text-[#A8BEDB]">
            Define who owes what, then enter payment updates in plain English for structured Gemini reconciliation.
            {draft.isIllustrative && (
              <span className="ml-2 text-[#FACC15]">· Illustrative sample</span>
            )}
          </p>
        </div>
      </div>

      <form onSubmit={handleSubmit} noValidate className="mt-8 space-y-8">
        {/* Step 1: Expense Details & Split */}
        <section
          aria-labelledby="step-expense-details"
          className="rounded-xl border border-[#20395C] bg-[#102038] p-6 sm:p-7"
        >
          <div className="flex flex-wrap items-baseline justify-between gap-2 border-b border-[#1E3557] pb-4">
            <h2
              id="step-expense-details"
              className="font-display text-lg font-bold text-[#F8FAFC]"
            >
              01. Expense details & participants
            </h2>
            <p className="text-xs text-[#8FA8C8]">All amounts in INR (₹)</p>
          </div>

          <div className="mt-6 grid grid-cols-1 gap-5 sm:grid-cols-2">
            <div>
              <label
                htmlFor="expense-name"
                className="block text-sm font-medium text-[#D7E3F3]"
              >
                Expense name
              </label>
              <input
                id="expense-name"
                type="text"
                value={draft.expenseName}
                onChange={(e) => {
                  onClearError();
                  onChangeDraft({ ...draft, expenseName: e.target.value });
                }}
                placeholder="e.g., Dinner, Flat Rent, Weekend Trip"
                className="mt-2 w-full rounded-lg border border-[#24426D] bg-[#0B182C] px-3.5 py-2.5 text-sm text-[#F8FAFC] placeholder:text-[#6B86A8] focus:border-[#FACC15] focus:outline-none"
              />
            </div>

            <div>
              <label
                htmlFor="expense-total"
                className="block text-sm font-medium text-[#D7E3F3]"
              >
                Total amount (INR)
              </label>
              <div className="relative mt-2">
                <span className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 font-mono text-sm text-[#8FA8C8]">
                  ₹
                </span>
                <input
                  id="expense-total"
                  type="number"
                  min="1"
                  step="0.01"
                  inputMode="decimal"
                  value={draft.totalAmount}
                  onChange={(e) => handleTotalChange(e.target.value)}
                  placeholder="4000"
                  className="w-full rounded-lg border border-[#24426D] bg-[#0B182C] py-2.5 pl-8 pr-3.5 font-mono text-sm tabular-nums text-[#F8FAFC] placeholder:text-[#6B86A8] focus:border-[#FACC15] focus:outline-none"
                />
              </div>
            </div>

            <div>
              <label
                htmlFor="expense-date"
                className="block text-sm font-medium text-[#D7E3F3]"
              >
                Expense date
              </label>
              <input
                id="expense-date"
                type="date"
                value={draft.expenseDate}
                onChange={(e) => {
                  onClearError();
                  onChangeDraft({ ...draft, expenseDate: e.target.value });
                }}
                className="mt-2 w-full rounded-lg border border-[#24426D] bg-[#0B182C] px-3.5 py-2.5 text-sm text-[#F8FAFC] focus:border-[#FACC15] focus:outline-none [color-scheme:dark]"
              />
            </div>

            <div>
              <label
                htmlFor="organiser-name"
                className="block text-sm font-medium text-[#D7E3F3]"
              >
                Organiser name
              </label>
              <input
                id="organiser-name"
                type="text"
                value={draft.organiserName}
                onChange={(e) => {
                  onClearError();
                  onChangeDraft({ ...draft, organiserName: e.target.value });
                }}
                placeholder="e.g., Ananya"
                className="mt-2 w-full rounded-lg border border-[#24426D] bg-[#0B182C] px-3.5 py-2.5 text-sm text-[#F8FAFC] placeholder:text-[#6B86A8] focus:border-[#FACC15] focus:outline-none"
              />
            </div>
          </div>

          {/* Split Mode Switch */}
          <div className="mt-7 flex flex-col justify-between gap-4 border-t border-[#1E3557] pt-6 sm:flex-row sm:items-center">
            <div>
              <h3 className="text-sm font-semibold text-[#F8FAFC]">
                Split method
              </h3>
              <p className="mt-0.5 text-xs text-[#8FA8C8]">
                Equal split calculates shares automatically; custom split lets you edit each share.
              </p>
            </div>

            <div
              role="group"
              aria-label="Split mode"
              className="inline-flex w-fit items-center gap-1 rounded-lg border border-[#23426E] bg-[#0B182C] p-1"
            >
              <button
                type="button"
                onClick={() => handleSplitModeChange('equal')}
                className={`cursor-pointer rounded-md px-3.5 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap ${
                  draft.splitMode === 'equal'
                    ? 'bg-[#FACC15] text-[#071120]'
                    : 'text-[#A8BEDB] hover:text-[#F8FAFC]'
                }`}
              >
                Equal Split
              </button>
              <button
                type="button"
                onClick={() => handleSplitModeChange('custom')}
                className={`cursor-pointer rounded-md px-3.5 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap ${
                  draft.splitMode === 'custom'
                    ? 'bg-[#FACC15] text-[#071120]'
                    : 'text-[#A8BEDB] hover:text-[#F8FAFC]'
                }`}
              >
                Custom Split
              </button>
            </div>
          </div>

          {/* Participants Rows */}
          <div className="mt-5 space-y-3">
            <div className="hidden grid-cols-[1fr_170px_40px] gap-3 px-1 text-xs font-medium text-[#8FA8C8] sm:grid">
              <span>Participant name</span>
              <span>Share amount (INR)</span>
              <span className="sr-only">Remove</span>
            </div>

            {draft.participants.map((participant, idx) => (
              <div
                key={participant.id}
                className="grid grid-cols-1 gap-2.5 sm:grid-cols-[1fr_170px_40px] sm:items-center sm:gap-3"
              >
                <div>
                  <label htmlFor={`p-name-${participant.id}`} className="sr-only">
                    Participant {idx + 1} name
                  </label>
                  <input
                    id={`p-name-${participant.id}`}
                    type="text"
                    value={participant.name}
                    onChange={(e) =>
                      handleParticipantChange(participant.id, 'name', e.target.value)
                    }
                    placeholder={`Participant ${idx + 1} name`}
                    className="w-full rounded-lg border border-[#24426D] bg-[#0B182C] px-3.5 py-2.5 text-sm text-[#F8FAFC] placeholder:text-[#6B86A8] focus:border-[#FACC15] focus:outline-none"
                  />
                </div>

                <div className="relative">
                  <label htmlFor={`p-share-${participant.id}`} className="sr-only">
                    Share amount for {participant.name || `participant ${idx + 1}`}
                  </label>
                  <span className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 font-mono text-sm text-[#8FA8C8]">
                    ₹
                  </span>
                  <input
                    id={`p-share-${participant.id}`}
                    type="number"
                    min="0"
                    step="0.01"
                    inputMode="decimal"
                    readOnly={draft.splitMode === 'equal'}
                    value={participant.shareAmount}
                    onChange={(e) =>
                      handleParticipantChange(
                        participant.id,
                        'shareAmount',
                        e.target.value
                      )
                    }
                    placeholder="0"
                    className={`w-full rounded-lg border py-2.5 pl-8 pr-3.5 font-mono text-sm tabular-nums focus:outline-none ${
                      draft.splitMode === 'equal'
                        ? 'cursor-not-allowed border-[#1E3557] bg-[#0D1A2E] text-[#B6C9E2]'
                        : 'border-[#24426D] bg-[#0B182C] text-[#F8FAFC] focus:border-[#FACC15]'
                    }`}
                  />
                </div>

                <button
                  type="button"
                  onClick={() => handleRemoveParticipant(participant.id)}
                  disabled={draft.participants.length <= 1}
                  aria-label={`Remove ${participant.name || `participant ${idx + 1}`}`}
                  className="inline-flex h-10 w-10 cursor-pointer items-center justify-center rounded-lg border border-transparent text-[#809AB9] transition-colors hover:border-rose-500/30 hover:bg-rose-950/40 hover:text-rose-400 disabled:cursor-not-allowed disabled:opacity-30"
                >
                  <Trash2 className="h-4 w-4" />
                </button>
              </div>
            ))}
          </div>

          <div className="mt-4 flex flex-wrap items-center justify-between gap-4 border-t border-[#1E3557] pt-4">
            <button
              type="button"
              onClick={handleAddParticipant}
              className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-[#284773] bg-[#0D1B30] px-3.5 py-2 text-xs font-medium text-[#E2ECF9] transition-colors hover:border-[#FACC15] hover:text-[#FACC15]"
            >
              <Plus className="h-3.5 w-3.5" aria-hidden="true" />
              Add participant
            </button>

            <div className="text-sm tabular-nums">
              <span className="text-[#9EB4D1]">Sum of shares: </span>
              <span
                className={`font-mono font-semibold ${
                  hasShareMismatch
                    ? 'text-amber-400'
                    : validTotal > 0
                    ? 'text-emerald-400'
                    : 'text-[#F8FAFC]'
                }`}
              >
                {formatInr(sharesSum)}
              </span>
              {validTotal > 0 && (
                <span className="text-[#8FA8C8]">
                  {' '}
                  / {formatInr(validTotal)}
                </span>
              )}
            </div>
          </div>

          {/* Share Validation Feedback */}
          {validTotal > 0 && !hasShareMismatch && (
            <p className="mt-4 flex items-center gap-2 text-xs text-emerald-400">
              <CheckCircle2 className="h-4 w-4 shrink-0" aria-hidden="true" />
              Participant shares match the total expense amount ({formatInr(validTotal)}).
            </p>
          )}

          {hasShareMismatch && (
            <div className="mt-4 rounded-lg border border-amber-500/40 bg-amber-950/25 p-4 text-sm text-amber-100">
              <div className="flex items-start gap-2.5">
                <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-400" aria-hidden="true" />
                <div className="space-y-2">
                  <p className="font-medium text-amber-200">
                    Share mismatch: {formatInr(Math.abs(shareDiff))}{' '}
                    {shareDiff > 0 ? 'over' : 'under'} total expense
                  </p>
                  <p className="text-xs leading-relaxed text-amber-100/90">
                    Individual shares add up to {formatInr(sharesSum)}, while the total expense is {formatInr(validTotal)}. Fix the shares to match before reconciling, or opt in below to have Gemini flag this discrepancy during reconciliation.
                  </p>
                  <label className="flex cursor-pointer items-center gap-2 pt-1 text-xs font-medium text-amber-200">
                    <input
                      type="checkbox"
                      checked={allowMismatchSubmit}
                      onChange={(e) => setAllowMismatchSubmit(e.target.checked)}
                      className="h-4 w-4 rounded border-amber-400 bg-[#0B182C] accent-[#FACC15]"
                    />
                    Keep this mismatch and flag it as a discrepancy in Gemini reconciliation
                  </label>
                </div>
              </div>
            </div>
          )}
        </section>

        {/* Step 2: Natural-Language Payment Updates */}
        <section
          aria-labelledby="step-payment-updates"
          className="rounded-xl border border-[#20395C] bg-[#102038] p-6 sm:p-7"
        >
          <div className="flex flex-wrap items-baseline justify-between gap-2 border-b border-[#1E3557] pb-4">
            <h2
              id="step-payment-updates"
              className="font-display text-lg font-bold text-[#F8FAFC]"
            >
              02. Payment updates
            </h2>
            <button
              type="button"
              onClick={() => onChangeDraft({ ...draft, paymentUpdatesText: '' })}
              className="inline-flex cursor-pointer items-center gap-1 text-xs font-medium text-[#9EB4D1] transition-colors hover:text-[#F8FAFC]"
            >
              <RotateCcw className="h-3 w-3" aria-hidden="true" />
              Clear text
            </button>
          </div>

          <p className="mt-4 text-sm text-[#A8BEDB]">
            Describe what you know about payments in everyday English — including Google Pay, PhonePe, Paytm, bank transfers, cash, or unclear/conflicting notes.
          </p>

          <div className="mt-4 flex flex-wrap gap-2">
            {PAYMENT_UPDATE_EXAMPLES.map((example) => (
              <button
                key={example.id}
                type="button"
                title={example.description}
                onClick={() => {
                  onClearError();
                  onChangeDraft({
                    ...draft,
                    paymentUpdatesText: example.buildText(draft.participants),
                  });
                }}
                className="cursor-pointer rounded-lg border border-[#284773] bg-[#0B182C] px-3 py-1.5 text-xs font-medium text-[#C6D5EA] transition-colors hover:border-[#FACC15] hover:text-[#FACC15] whitespace-nowrap"
              >
                {example.label}
              </button>
            ))}
          </div>

          <label htmlFor="payment-updates-textarea" className="sr-only">
            Natural-language payment updates
          </label>
          <textarea
            ref={updatesRef}
            id="payment-updates-textarea"
            rows={6}
            value={draft.paymentUpdatesText}
            onChange={(e) => {
              onClearError();
              onChangeDraft({ ...draft, paymentUpdatesText: e.target.value });
            }}
            placeholder={PAYMENT_UPDATE_PLACEHOLDER}
            className="mt-4 w-full resize-y rounded-lg border border-[#24426D] bg-[#0B182C] p-4 text-sm leading-relaxed text-[#F8FAFC] placeholder:text-[#6B86A8] focus:border-[#FACC15] focus:outline-none"
          />

          <p className="mt-3 text-xs leading-relaxed text-[#89A2C2]">
            Safety note: Do not paste bank account numbers, UPI PINs, OTPs, or payment credentials. This assistant organises text notes only and cannot verify external bank or UPI transactions.
          </p>
        </section>

        {/* Client-side Validation Errors */}
        {formErrors.length > 0 && (
          <div
            role="alert"
            className="rounded-xl border border-amber-500/40 bg-amber-950/30 p-5 text-sm text-amber-100"
          >
            <p className="font-semibold text-amber-200">
              Please review before continuing:
            </p>
            <ul className="mt-2 list-disc space-y-1 pl-5 text-xs leading-relaxed">
              {formErrors.map((err) => (
                <li key={err}>{err}</li>
              ))}
            </ul>
          </div>
        )}

        {/* Server / Gemini API Errors */}
        {apiError && (
          <div
            role="alert"
            className="rounded-xl border border-rose-500/40 bg-rose-950/35 p-5 text-sm text-rose-100"
          >
            <div className="flex items-start gap-3">
              <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-rose-400" aria-hidden="true" />
              <div>
                <p className="font-semibold text-rose-200">Reconciliation could not be completed</p>
                <p className="mt-1 text-xs leading-relaxed text-rose-100/90">
                  {apiError}
                </p>
              </div>
            </div>
          </div>
        )}

        {/* Bottom Actions */}
        <div className="flex flex-col-reverse items-stretch justify-between gap-3 border-t border-[#1E3557] pt-6 sm:flex-row sm:items-center">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={handleSaveClick}
              disabled={isReconciling}
              className="inline-flex cursor-pointer items-center justify-center gap-2 rounded-lg border border-[#284773] bg-[#102038] px-4 py-2.5 text-sm font-medium text-[#E2ECF9] transition-colors hover:border-[#3D679E] hover:bg-[#152A4A] disabled:opacity-50"
            >
              <Save className="h-4 w-4" aria-hidden="true" />
              Save Draft
            </button>
            {draftSavedNotice && (
              <span className="text-xs text-emerald-400">Saved locally</span>
            )}
          </div>

          <button
            type="submit"
            disabled={isReconciling}
            className="inline-flex cursor-pointer items-center justify-center gap-2 rounded-lg bg-[#FACC15] px-6 py-3 text-sm font-semibold text-[#071120] transition-colors hover:bg-[#FDE047] disabled:cursor-wait disabled:opacity-75 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#FACC15]"
          >
            {isReconciling ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                Reconciling with Gemini…
              </>
            ) : (
              'Reconcile with Gemini'
            )}
          </button>
        </div>
      </form>
    </div>
  );
}
