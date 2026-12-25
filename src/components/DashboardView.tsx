import { useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  Clock,
  FileSearch,
  Plus,
  Search,
  Trash2,
} from 'lucide-react';
import {
  deriveExpenseRecordStatus,
  formatDisplayDate,
  formatInr,
} from '../lib/format';
import type { SavedExpenseRecord } from '../types/expense';

interface DashboardViewProps {
  expenses: SavedExpenseRecord[];
  geminiConfigured: boolean | null;
  onCreateNew: () => void;
  onOpenExpense: (record: SavedExpenseRecord) => void;
  onDeleteExpense: (id: string) => void;
  onOpenScenarios: () => void;
  onLoadSampleAndReconcile: () => void;
}

type StatusFilter = 'all' | 'settled' | 'needs_review' | 'awaiting';

export function DashboardView({
  expenses,
  geminiConfigured,
  onCreateNew,
  onOpenExpense,
  onDeleteExpense,
  onOpenScenarios,
  onLoadSampleAndReconcile,
}: DashboardViewProps) {
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('all');

  const stats = useMemo(() => {
    let settled = 0;
    let needsReview = 0;
    let awaiting = 0;

    for (const record of expenses) {
      const status = deriveExpenseRecordStatus(record);
      if (status === 'settled') settled += 1;
      else if (status === 'needs_review') needsReview += 1;
      else awaiting += 1;
    }

    return {
      total: expenses.length,
      settled,
      needsReview,
      awaiting,
    };
  }, [expenses]);

  const sampleRecord = useMemo(
    () => expenses.find((item) => item.isIllustrative) ?? null,
    [expenses]
  );

  const filteredExpenses = useMemo(() => {
    const query = searchQuery.trim().toLowerCase();
    return expenses.filter((record) => {
      const status = deriveExpenseRecordStatus(record);
      if (statusFilter !== 'all' && status !== statusFilter) {
        return false;
      }
      if (!query) return true;
      const matchesName = record.expenseName.toLowerCase().includes(query);
      const matchesOrganiser = record.organiserName.toLowerCase().includes(query);
      const matchesParticipant = record.participants.some((p) =>
        p.name.toLowerCase().includes(query)
      );
      return matchesName || matchesOrganiser || matchesParticipant;
    });
  }, [expenses, searchQuery, statusFilter]);

  return (
    <div className="mx-auto max-w-6xl px-4 py-10 sm:px-6 sm:py-12 lg:px-8">
      {/* Hero / Page Header */}
      <section className="flex flex-col justify-between gap-6 border-b border-[#1E3557] pb-8 md:flex-row md:items-end">
        <div className="max-w-2xl">
          <h1 className="font-display text-3xl font-bold tracking-tight text-[#F8FAFC] sm:text-4xl">
            Shared Expense Assistant
          </h1>
          <p className="mt-3 text-base leading-relaxed text-[#A8BEDB]">
            Understand outstanding contributions and keep expense records accurate.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3 shrink-0">
          <button
            type="button"
            onClick={onOpenScenarios}
            className="inline-flex cursor-pointer items-center gap-2 rounded-lg border border-[#284773] bg-[#102038] px-4 py-2.5 text-sm font-medium text-[#E2ECF9] transition-colors hover:border-[#3D679E] hover:bg-[#152A4A] whitespace-nowrap focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#FACC15]"
          >
            <FileSearch className="h-4 w-4 text-[#FACC15]" aria-hidden="true" />
            Explore 8 Test Scenarios
          </button>
          <button
            type="button"
            onClick={onCreateNew}
            className="inline-flex cursor-pointer items-center gap-2 rounded-lg bg-[#FACC15] px-5 py-2.5 text-sm font-semibold text-[#071120] transition-colors hover:bg-[#FDE047] whitespace-nowrap focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#FACC15]"
          >
            <Plus className="h-4 w-4" aria-hidden="true" />
            Create New Expense
          </button>
        </div>
      </section>

      {/* Configuration error banner if server reports Gemini is missing */}
      {geminiConfigured === false && (
        <section
          role="alert"
          className="mt-6 rounded-xl border border-rose-500/40 bg-rose-950/35 px-5 py-4 text-sm text-rose-100"
        >
          <div className="flex items-start gap-3">
            <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-rose-400" aria-hidden="true" />
            <div>
              <p className="font-semibold text-rose-200">
                Gemini reconciliation is not configured on the server
              </p>
              <p className="mt-1 text-rose-100/90">
                Add <code className="rounded bg-rose-900/50 px-1.5 py-0.5 font-mono text-xs">GEMINI_API_KEY</code> in the environment Secrets panel to enable live structured reconciliation. The app will never simulate AI output.
              </p>
            </div>
          </div>
        </section>
      )}

      {/* Workspace Summary Metrics (Strictly derived from user records in this browser) */}
      <section aria-label="Workspace summary" className="mt-8 grid grid-cols-1 gap-4 sm:grid-cols-3">
        <div className="rounded-xl border border-[#20395C] bg-[#102038] p-5">
          <p className="text-sm font-medium text-[#9EB4D1]">Total expenses</p>
          <p className="mt-2 font-mono text-3xl font-semibold tabular-nums text-[#F8FAFC]">
            {stats.total}
          </p>
          <p className="mt-1.5 text-xs text-[#89A2C2]">
            {stats.awaiting > 0
              ? `${stats.awaiting} awaiting reconciliation`
              : 'All saved records reconciled'}
          </p>
        </div>

        <div className="rounded-xl border border-[#20395C] bg-[#102038] p-5">
          <p className="text-sm font-medium text-[#9EB4D1]">Fully settled expenses</p>
          <p className="mt-2 font-mono text-3xl font-semibold tabular-nums text-emerald-400">
            {stats.settled}
          </p>
          <p className="mt-1.5 text-xs text-[#89A2C2]">
            No remaining balance or open flags
          </p>
        </div>

        <div className="rounded-xl border border-[#20395C] bg-[#102038] p-5">
          <p className="text-sm font-medium text-[#9EB4D1]">Expenses needing review</p>
          <p className="mt-2 font-mono text-3xl font-semibold tabular-nums text-[#FACC15]">
            {stats.needsReview}
          </p>
          <p className="mt-1.5 text-xs text-[#89A2C2]">
            Pending, unconfirmed, or flagged items
          </p>
        </div>
      </section>

      {/* Featured Illustrative Sample */}
      <section className="mt-10 rounded-xl border border-[#26456F] bg-[#132642] p-6 sm:p-7">
        <div className="flex flex-col justify-between gap-6 lg:flex-row lg:items-center">
          <div className="max-w-2xl">
            <p className="text-xs font-medium text-[#FACC15]">
              Illustrative sample · Not a live payment record
            </p>
            <h2 className="mt-2 font-display text-2xl font-bold text-[#F8FAFC]">
              Dinner — {formatInr(4000)} across 4 participants
            </h2>
            <p className="mt-2 text-sm leading-relaxed text-[#B6C9E2]">
              Rahul paid ₹1,000 through Google Pay. Priya paid ₹1,000 using PhonePe. Amit has not paid yet. Neha says she transferred ₹1,000 yesterday through her bank app, but I have not confirmed it.
            </p>
            <p className="mt-3 text-xs text-[#8FA8C8]">
              Rahul · Priya · Amit · Neha
              <span aria-hidden="true"> · </span>
              Equal Split (₹1,000 each)
              <span aria-hidden="true"> · </span>
              {sampleRecord?.reconciliation
                ? 'Reconciled with Gemini'
                : 'Ready for live Gemini reconciliation'}
            </p>
          </div>

          <div className="flex flex-col gap-2.5 sm:flex-row sm:items-center shrink-0">
            <button
              type="button"
              onClick={onLoadSampleAndReconcile}
              className="inline-flex cursor-pointer items-center justify-center gap-2 rounded-lg bg-[#FACC15] px-5 py-2.5 text-sm font-semibold text-[#071120] transition-colors hover:bg-[#FDE047] whitespace-nowrap focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#FACC15]"
            >
              Open Sample in Workspace
              <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>
        </div>
      </section>

      {/* Recent Expenses */}
      <section className="mt-10" aria-labelledby="recent-expenses-heading">
        <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
          <div>
            <h2
              id="recent-expenses-heading"
              className="font-display text-xl font-bold text-[#F8FAFC]"
            >
              Recent expenses
            </h2>
            <p className="mt-1 text-sm text-[#9EB4D1]">
              Stored locally in your browser so you can edit, review, and re-reconcile at any time.
            </p>
          </div>

          <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
            <div className="relative">
              <Search
                className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#809AB9]"
                aria-hidden="true"
              />
              <input
                type="search"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search expense or person"
                className="w-full rounded-lg border border-[#23426E] bg-[#0B182C] py-2 pl-9 pr-3 text-sm text-[#F8FAFC] placeholder:text-[#6E89AA] focus:border-[#FACC15] focus:outline-none sm:w-56"
              />
            </div>

            <div
              role="group"
              aria-label="Filter expenses by status"
              className="flex items-center gap-1 rounded-lg border border-[#20395C] bg-[#0B182C] p-1"
            >
              {(
                [
                  { id: 'all', label: 'All' },
                  { id: 'settled', label: 'Settled' },
                  { id: 'needs_review', label: 'Review' },
                  { id: 'awaiting', label: 'Draft' },
                ] as const
              ).map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setStatusFilter(tab.id)}
                  className={`cursor-pointer rounded-md px-2.5 py-1.5 text-xs font-medium transition-colors whitespace-nowrap ${
                    statusFilter === tab.id
                      ? 'bg-[#183054] text-[#F8FAFC]'
                      : 'text-[#8EA7C6] hover:text-[#F8FAFC]'
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>
          </div>
        </div>

        <div className="mt-5 overflow-hidden rounded-xl border border-[#20395C] bg-[#102038]">
          {filteredExpenses.length === 0 ? (
            <div className="px-6 py-14 text-center">
              <p className="font-display text-base font-semibold text-[#F8FAFC]">
                {expenses.length === 0
                  ? 'No expenses saved yet'
                  : 'No matching expenses found'}
              </p>
              <p className="mx-auto mt-1.5 max-w-md text-sm text-[#9EB4D1]">
                {expenses.length === 0
                  ? 'Create a shared expense to enter participant shares and natural-language payment updates.'
                  : 'Try clearing the search query or changing the status filter.'}
              </p>
              {expenses.length === 0 && (
                <button
                  type="button"
                  onClick={onCreateNew}
                  className="mt-5 inline-flex cursor-pointer items-center gap-2 rounded-lg bg-[#FACC15] px-4 py-2 text-sm font-semibold text-[#071120] transition-colors hover:bg-[#FDE047]"
                >
                  <Plus className="h-4 w-4" aria-hidden="true" />
                  Create First Expense
                </button>
              )}
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full border-collapse text-left text-sm">
                <thead>
                  <tr className="border-b border-[#1E3557] bg-[#0D1B30] text-xs font-medium text-[#8EA7C6]">
                    <th className="px-5 py-3.5">Expense</th>
                    <th className="px-4 py-3.5">Organiser</th>
                    <th className="px-4 py-3.5 text-right">Total</th>
                    <th className="px-4 py-3.5 text-right">Remaining</th>
                    <th className="px-4 py-3.5">Status</th>
                    <th className="px-5 py-3.5 text-right">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#1A3050]">
                  {filteredExpenses.map((record) => {
                    const status = deriveExpenseRecordStatus(record);
                    const remaining = record.reconciliation
                      ? record.reconciliation.total_remaining
                      : null;

                    return (
                      <tr
                        key={record.id}
                        className="transition-colors hover:bg-[#142947]"
                      >
                        <td className="px-5 py-4">
                          <div className="font-medium text-[#F8FAFC]">
                            {record.expenseName}
                          </div>
                          <div className="mt-0.5 text-xs text-[#8DA6C5]">
                            {formatDisplayDate(record.expenseDate)}
                            <span aria-hidden="true"> · </span>
                            {record.participants.length} participants
                            {record.isIllustrative && (
                              <>
                                <span aria-hidden="true"> · </span>
                                <span className="text-[#FACC15]">Illustrative sample</span>
                              </>
                            )}
                          </div>
                        </td>
                        <td className="px-4 py-4 text-[#C6D5EA]">
                          {record.organiserName}
                        </td>
                        <td className="px-4 py-4 text-right font-mono tabular-nums text-[#F8FAFC]">
                          {formatInr(record.totalAmount)}
                        </td>
                        <td className="px-4 py-4 text-right font-mono tabular-nums text-[#C6D5EA]">
                          {remaining === null ? '—' : formatInr(remaining)}
                        </td>
                        <td className="px-4 py-4">
                          {status === 'settled' && (
                            <span className="inline-flex items-center gap-1.5 text-xs font-medium text-emerald-400 whitespace-nowrap">
                              <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                              Fully Settled
                            </span>
                          )}
                          {status === 'needs_review' && (
                            <span className="inline-flex items-center gap-1.5 text-xs font-medium text-[#FACC15] whitespace-nowrap">
                              <AlertTriangle className="h-3.5 w-3.5" aria-hidden="true" />
                              Needs Review
                            </span>
                          )}
                          {status === 'awaiting' && (
                            <span className="inline-flex items-center gap-1.5 text-xs font-medium text-[#9EB4D1] whitespace-nowrap">
                              <Clock className="h-3.5 w-3.5" aria-hidden="true" />
                              Not Reconciled
                            </span>
                          )}
                        </td>
                        <td className="px-5 py-4 text-right">
                          <div className="inline-flex items-center gap-2">
                            <button
                              type="button"
                              onClick={() => onOpenExpense(record)}
                              className="cursor-pointer rounded-md border border-[#284773] bg-[#0D1B30] px-3 py-1.5 text-xs font-medium text-[#F8FAFC] transition-colors hover:border-[#FACC15] hover:text-[#FACC15] whitespace-nowrap"
                            >
                              {record.reconciliation ? 'View Results' : 'Reconcile'}
                            </button>
                            <button
                              type="button"
                              onClick={() => onDeleteExpense(record.id)}
                              aria-label={`Delete ${record.expenseName}`}
                              className="inline-flex h-8 w-8 cursor-pointer items-center justify-center rounded-md text-[#809AB9] transition-colors hover:bg-rose-950/50 hover:text-rose-400"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </section>

      {/* Main Journey Overview (Compact, scannable) */}
      <section className="mt-10 border-t border-[#1E3557] pt-8">
        <h2 className="font-display text-lg font-bold text-[#F8FAFC]">
          How reconciliation works
        </h2>
        <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {[
            {
              step: '01. Set up expense',
              body: 'Enter total INR amount, date, organiser, and equal or custom participant shares with live validation.',
            },
            {
              step: '02. Add updates',
              body: 'Paste informal updates about Google Pay, PhonePe, Paytm, bank transfers, cash, or pending dues.',
            },
            {
              step: '03. Reconcile with AI',
              body: 'Gemini extracts amounts, methods, and uncertainty into a validated participant-wise summary.',
            },
            {
              step: '04. Review & refine',
              body: 'Resolve discrepancies, answer clarification questions, update notes, and re-reconcile any time.',
            },
          ].map((item) => (
            <div
              key={item.step}
              className="rounded-xl border border-[#1E3557] bg-[#0B182C] p-5"
            >
              <p className="font-display text-sm font-semibold text-[#FACC15]">
                {item.step}
              </p>
              <p className="mt-2 text-sm leading-relaxed text-[#A8BEDB]">
                {item.body}
              </p>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}
