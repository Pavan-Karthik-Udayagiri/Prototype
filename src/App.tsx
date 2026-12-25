import { useEffect, useState } from 'react';
import { DashboardView } from './components/DashboardView';
import { ExpenseWorkspace } from './components/ExpenseWorkspace';
import { Footer } from './components/Footer';
import { GuideView } from './components/GuideView';
import { Header } from './components/Header';
import { SettlementResultsView } from './components/SettlementResultsView';
import { TestScenariosView } from './components/TestScenariosView';
import { SAMPLE_DINNER_RECORD } from './data/samples';
import { createEmptyDraft, recordToDraft, roundCurrency } from './lib/format';
import {
  deleteExpenseRecord,
  loadSavedExpenses,
  upsertExpenseRecord,
} from './lib/storage';
import type {
  AppView,
  ExpenseDraft,
  ReconcileApiError,
  ReconciliationResult,
  SavedExpenseRecord,
  TestScenarioDefinition,
} from './types/expense';

export default function App() {
  const [view, setView] = useState<AppView>('dashboard');
  const [expenses, setExpenses] = useState<SavedExpenseRecord[]>(() =>
    loadSavedExpenses()
  );
  const [draft, setDraft] = useState<ExpenseDraft>(() => createEmptyDraft());
  const [activeRecordId, setActiveRecordId] = useState<string | null>(null);
  const [isReconciling, setIsReconciling] = useState(false);
  const [apiError, setApiError] = useState<string | null>(null);
  const [focusUpdatesOnMount, setFocusUpdatesOnMount] = useState(false);
  const [geminiConfigured, setGeminiConfigured] = useState<boolean | null>(null);

  useEffect(() => {
    let active = true;
    fetch('/api/health')
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (active && data && typeof data.geminiConfigured === 'boolean') {
          setGeminiConfigured(data.geminiConfigured);
        }
      })
      .catch(() => {
        if (active) {
          setGeminiConfigured(null);
        }
      });
    return () => {
      active = false;
    };
  }, []);

  const activeRecord =
    expenses.find((item) => item.id === activeRecordId) ?? null;

  const draftToSavedRecord = (
    sourceDraft: ExpenseDraft,
    reconciliation: ReconciliationResult | null,
    meta?: { model?: string; reconciledAt?: string }
  ): SavedExpenseRecord => {
    const existing = expenses.find((item) => item.id === sourceDraft.id);
    return {
      id: sourceDraft.id,
      expenseName: sourceDraft.expenseName.trim(),
      totalAmount: roundCurrency(Number(sourceDraft.totalAmount) || 0),
      expenseDate: sourceDraft.expenseDate,
      organiserName: sourceDraft.organiserName.trim(),
      splitMode: sourceDraft.splitMode,
      participants: sourceDraft.participants.map((p) => ({
        id: p.id,
        name: p.name.trim(),
        shareAmount: roundCurrency(Number(p.shareAmount) || 0),
      })),
      paymentUpdatesText: sourceDraft.paymentUpdatesText.trim(),
      reconciliation,
      reconciledAt: meta?.reconciledAt ?? existing?.reconciledAt ?? null,
      modelUsed: meta?.model ?? existing?.modelUsed ?? null,
      updatedAt: new Date().toISOString(),
      isIllustrative: sourceDraft.isIllustrative,
    };
  };

  const runReconciliation = async (targetDraft: ExpenseDraft) => {
    setApiError(null);
    setIsReconciling(true);

    // Save current draft state first so nothing is lost on error
    const pendingRecord = draftToSavedRecord(targetDraft, null);
    const updatedPreList = upsertExpenseRecord(expenses, pendingRecord);
    setExpenses(updatedPreList);
    setActiveRecordId(pendingRecord.id);

    try {
      const response = await fetch('/api/reconcile', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          expenseName: targetDraft.expenseName.trim(),
          totalAmount: Number(targetDraft.totalAmount),
          expenseDate: targetDraft.expenseDate,
          organiserName: targetDraft.organiserName.trim(),
          splitMode: targetDraft.splitMode,
          participants: targetDraft.participants.map((p) => ({
            name: p.name.trim(),
            shareAmount: Number(p.shareAmount),
          })),
          paymentUpdatesText: targetDraft.paymentUpdatesText.trim(),
        }),
      });

      const payload = (await response.json().catch(() => null)) as
        | {
            reconciliation: ReconciliationResult;
            meta?: { model?: string; reconciledAt?: string };
          }
        | ReconcileApiError
        | null;

      if (!response.ok) {
        const message =
          payload && 'message' in payload && typeof payload.message === 'string'
            ? payload.message
            : `Server responded with status ${response.status}.`;
        if (payload && 'error' in payload && payload.error === 'GEMINI_NOT_CONFIGURED') {
          setGeminiConfigured(false);
        }
        setApiError(message);
        return;
      }

      if (!payload || !('reconciliation' in payload)) {
        setApiError('Received an unexpected response format from the reconciliation server.');
        return;
      }

      setGeminiConfigured(true);
      const completedRecord = draftToSavedRecord(
        targetDraft,
        payload.reconciliation,
        payload.meta
      );
      setExpenses((prev) => upsertExpenseRecord(prev, completedRecord));
      setActiveRecordId(completedRecord.id);
      setFocusUpdatesOnMount(false);
      setView('results');
      window.scrollTo({ top: 0, behavior: 'smooth' });
    } catch (err) {
      setApiError(
        err instanceof Error
          ? `Network error contacting reconciliation server: ${err.message}`
          : 'Network error contacting reconciliation server.'
      );
    } finally {
      setIsReconciling(false);
    }
  };

  const handleCreateNew = () => {
    setApiError(null);
    setFocusUpdatesOnMount(false);
    setDraft(createEmptyDraft());
    setActiveRecordId(null);
    setView('workspace');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleOpenExpense = (record: SavedExpenseRecord) => {
    setApiError(null);
    setFocusUpdatesOnMount(false);
    setDraft(recordToDraft(record));
    setActiveRecordId(record.id);
    if (record.reconciliation) {
      setView('results');
    } else {
      setView('workspace');
    }
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleLoadSample = () => {
    const existingSample = expenses.find((item) => item.isIllustrative);
    const target = existingSample ?? SAMPLE_DINNER_RECORD;
    setApiError(null);
    setFocusUpdatesOnMount(false);
    setDraft(recordToDraft(target));
    setActiveRecordId(target.id);
    if (target.reconciliation) {
      setView('results');
    } else {
      setView('workspace');
    }
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleLoadScenario = (scenario: TestScenarioDefinition) => {
    setApiError(null);
    setFocusUpdatesOnMount(false);
    const scenarioDraft: ExpenseDraft = {
      id: `scenario-${scenario.id}-${Date.now()}`,
      expenseName: scenario.expenseName,
      totalAmount: String(scenario.totalAmount),
      expenseDate: scenario.expenseDate,
      organiserName: scenario.organiserName,
      splitMode: scenario.splitMode,
      participants: scenario.participants.map((p) => ({
        id: crypto.randomUUID(),
        name: p.name,
        shareAmount: String(p.shareAmount),
      })),
      paymentUpdatesText: scenario.paymentUpdatesText,
      isIllustrative: true,
    };
    setDraft(scenarioDraft);
    setActiveRecordId(null);
    setView('workspace');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleSaveDraft = (currentDraft: ExpenseDraft) => {
    const existing = expenses.find((item) => item.id === currentDraft.id);
    const saved = draftToSavedRecord(
      currentDraft,
      existing?.reconciliation ?? null,
      existing?.reconciledAt
        ? {
            model: existing.modelUsed ?? undefined,
            reconciledAt: existing.reconciledAt,
          }
        : undefined
    );
    setExpenses((prev) => upsertExpenseRecord(prev, saved));
    setActiveRecordId(saved.id);
  };

  const handleDeleteExpense = (id: string) => {
    setExpenses((prev) => deleteExpenseRecord(prev, id));
    if (activeRecordId === id) {
      setActiveRecordId(null);
    }
  };

  const handleNavigate = (nextView: AppView) => {
    setApiError(null);
    setFocusUpdatesOnMount(false);
    if (nextView === 'workspace' && !draft.expenseName && draft.participants.length === 0) {
      setDraft(createEmptyDraft());
    }
    setView(nextView);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  return (
    <div className="flex min-h-screen flex-col bg-[#071120] text-[#F8FAFC]">
      <Header
        currentView={view}
        onNavigate={handleNavigate}
        onCreateNew={handleCreateNew}
      />

      <main className="flex-1">
        {view === 'dashboard' && (
          <DashboardView
            expenses={expenses}
            geminiConfigured={geminiConfigured}
            onCreateNew={handleCreateNew}
            onOpenExpense={handleOpenExpense}
            onDeleteExpense={handleDeleteExpense}
            onOpenScenarios={() => handleNavigate('scenarios')}
            onLoadSampleAndReconcile={handleLoadSample}
          />
        )}

        {view === 'workspace' && (
          <ExpenseWorkspace
            draft={draft}
            isReconciling={isReconciling}
            apiError={apiError}
            focusUpdatesOnMount={focusUpdatesOnMount}
            onChangeDraft={setDraft}
            onSaveDraft={handleSaveDraft}
            onReconcile={runReconciliation}
            onBack={() => handleNavigate('dashboard')}
            onClearError={() => setApiError(null)}
          />
        )}

        {view === 'results' && activeRecord && (
          <SettlementResultsView
            record={activeRecord}
            isReconciling={isReconciling}
            apiError={apiError}
            onEditExpense={() => {
              setApiError(null);
              setFocusUpdatesOnMount(false);
              setDraft(recordToDraft(activeRecord));
              setView('workspace');
              window.scrollTo({ top: 0, behavior: 'smooth' });
            }}
            onAddPaymentUpdate={() => {
              setApiError(null);
              setFocusUpdatesOnMount(true);
              setDraft(recordToDraft(activeRecord));
              setView('workspace');
              window.scrollTo({ top: 0, behavior: 'smooth' });
            }}
            onReconcileAgain={() => {
              const target = recordToDraft(activeRecord);
              setDraft(target);
              void runReconciliation(target);
            }}
            onStartNew={handleCreateNew}
            onBack={() => handleNavigate('dashboard')}
          />
        )}

        {view === 'results' && !activeRecord && (
          <DashboardView
            expenses={expenses}
            geminiConfigured={geminiConfigured}
            onCreateNew={handleCreateNew}
            onOpenExpense={handleOpenExpense}
            onDeleteExpense={handleDeleteExpense}
            onOpenScenarios={() => handleNavigate('scenarios')}
            onLoadSampleAndReconcile={handleLoadSample}
          />
        )}

        {view === 'scenarios' && (
          <TestScenariosView onLoadScenario={handleLoadScenario} />
        )}

        {view === 'guide' && <GuideView />}
      </main>

      <Footer onNavigate={handleNavigate} />
    </div>
  );
}
