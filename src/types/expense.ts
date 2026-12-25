export type SplitMode = 'equal' | 'custom';

export type ApiPaymentStatus = 'paid' | 'pending' | 'unconfirmed';

export type DisplayPaymentStatus = 'paid' | 'pending' | 'unconfirmed' | 'needs_review';

export type AppView = 'dashboard' | 'workspace' | 'results' | 'scenarios' | 'guide';

export interface ParticipantDraft {
  id: string;
  name: string;
  shareAmount: string;
}

export interface ExpenseDraft {
  id: string;
  expenseName: string;
  totalAmount: string;
  expenseDate: string;
  organiserName: string;
  splitMode: SplitMode;
  participants: ParticipantDraft[];
  paymentUpdatesText: string;
  isIllustrative?: boolean;
}

export interface ReconciledParticipant {
  name: string;
  share_amount: number;
  amount_reported_paid: number;
  amount_remaining: number;
  status: ApiPaymentStatus;
  payment_method: string;
  notes: string;
}

export interface ReconciliationResult {
  expense_summary: string;
  total_amount: number;
  currency: string;
  participants: ReconciledParticipant[];
  total_reported_paid: number;
  total_remaining: number;
  discrepancies: string[];
  missing_information: string[];
  clarification_questions: string[];
  next_steps: string[];
  confidence_notes: string[];
}

export interface SavedExpenseRecord {
  id: string;
  expenseName: string;
  totalAmount: number;
  expenseDate: string;
  organiserName: string;
  splitMode: SplitMode;
  participants: Array<{
    id: string;
    name: string;
    shareAmount: number;
  }>;
  paymentUpdatesText: string;
  reconciliation: ReconciliationResult | null;
  reconciledAt: string | null;
  modelUsed: string | null;
  updatedAt: string;
  isIllustrative?: boolean;
}

export interface PaymentUpdateExample {
  id: string;
  label: string;
  description: string;
  buildText: (participants: ParticipantDraft[]) => string;
}

export interface TestScenarioDefinition {
  id: string;
  number: number;
  title: string;
  category: string;
  whatItTests: string;
  expectedBehavior: string;
  expenseName: string;
  totalAmount: number;
  expenseDate: string;
  organiserName: string;
  splitMode: SplitMode;
  participants: Array<{ name: string; shareAmount: number }>;
  paymentUpdatesText: string;
}

export interface ReconcileApiError {
  error: string;
  message: string;
}
