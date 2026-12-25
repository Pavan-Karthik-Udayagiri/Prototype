import type {
  PaymentUpdateExample,
  SavedExpenseRecord,
  TestScenarioDefinition,
} from '../types/expense';

const TODAY_ISO = new Date().toISOString().slice(0, 10);

export const SAMPLE_DINNER_RECORD: SavedExpenseRecord = {
  id: 'sample-dinner-illustrative',
  expenseName: 'Dinner',
  totalAmount: 4000,
  expenseDate: TODAY_ISO,
  organiserName: 'Ananya (Organiser)',
  splitMode: 'equal',
  participants: [
    { id: 'sample-p-rahul', name: 'Rahul', shareAmount: 1000 },
    { id: 'sample-p-priya', name: 'Priya', shareAmount: 1000 },
    { id: 'sample-p-amit', name: 'Amit', shareAmount: 1000 },
    { id: 'sample-p-neha', name: 'Neha', shareAmount: 1000 },
  ],
  paymentUpdatesText:
    'Rahul paid ₹1,000 through Google Pay. Priya paid ₹1,000 using PhonePe. Amit has not paid yet. Neha says she transferred ₹1,000 yesterday through her bank app, but I have not confirmed it.',
  reconciliation: null,
  reconciledAt: null,
  modelUsed: null,
  updatedAt: new Date().toISOString(),
  isIllustrative: true,
};

export const PAYMENT_UPDATE_PLACEHOLDER =
  'Example: Rahul paid ₹1,000 through Google Pay yesterday. Priya paid ₹1,000 using PhonePe. Amit has not paid yet. Neha says she transferred ₹1,000 yesterday through her bank app, but I have not confirmed it.';

export const PAYMENT_UPDATE_EXAMPLES: PaymentUpdateExample[] = [
  {
    id: 'all-paid',
    label: 'All participants paid',
    description: 'Every listed participant is explicitly reported as paid.',
    buildText: (participants) => {
      const valid = participants.filter((p) => p.name.trim());
      if (valid.length === 0) {
        return 'Rahul paid ₹1,000 through Google Pay. Priya paid ₹1,000 using PhonePe. Amit paid ₹1,000 in cash. Neha paid ₹1,000 via UPI transfer.';
      }
      const methods = ['Google Pay', 'PhonePe', 'bank transfer', 'cash', 'Paytm'];
      return valid
        .map((p, idx) => {
          const share = p.shareAmount.trim() || '1000';
          return `${p.name.trim()} paid ₹${share} via ${methods[idx % methods.length]}.`;
        })
        .join(' ');
    },
  },
  {
    id: 'one-pending',
    label: 'One participant pending',
    description: 'Most participants paid; one explicitly has not paid yet.',
    buildText: (participants) => {
      const valid = participants.filter((p) => p.name.trim());
      if (valid.length < 2) {
        return 'Rahul paid ₹1,000 through Google Pay. Priya paid ₹1,000 using PhonePe. Amit has not paid yet. Neha paid ₹1,000 via cash.';
      }
      return valid
        .map((p, idx) => {
          const share = p.shareAmount.trim() || '1000';
          if (idx === valid.length - 1) {
            return `${p.name.trim()} has not paid yet.`;
          }
          return `${p.name.trim()} paid ₹${share} using Google Pay.`;
        })
        .join(' ');
    },
  },
  {
    id: 'external-reported',
    label: 'External payment reported',
    description: 'Includes a bank app transfer the organiser has not confirmed.',
    buildText: (participants) => {
      const valid = participants.filter((p) => p.name.trim());
      if (valid.length < 3) {
        return 'Rahul paid ₹1,000 through Google Pay. Priya paid ₹1,000 using PhonePe. Amit has not paid yet. Neha says she transferred ₹1,000 yesterday through her bank app, but I have not confirmed it.';
      }
      return valid
        .map((p, idx) => {
          const share = p.shareAmount.trim() || '1000';
          if (idx === 0) return `${p.name.trim()} paid ₹${share} through Google Pay.`;
          if (idx === valid.length - 1) {
            return `${p.name.trim()} says they transferred ₹${share} yesterday through their bank app, but I have not confirmed it.`;
          }
          if (idx === valid.length - 2) {
            return `${p.name.trim()} has not paid yet.`;
          }
          return `${p.name.trim()} paid ₹${share} using PhonePe.`;
        })
        .join(' ');
    },
  },
  {
    id: 'unclear-info',
    label: 'Payment information unclear',
    description: 'Contains vague wording, missing names, and intent-only updates.',
    buildText: () =>
      'Someone sent ₹1,000 earlier today, not sure which person it was. One participant said they will pay next week. Another transfer might be on the way from a bank account.',
  },
];

export const TEST_SCENARIOS: TestScenarioDefinition[] = [
  {
    id: 'scenario-1-all-paid',
    number: 1,
    title: 'Everyone has paid',
    category: 'Baseline',
    whatItTests: 'Confirms all participants are marked Paid with ₹0 remaining when explicitly confirmed by the organiser.',
    expectedBehavior: 'All 4 participants shown as Paid, ₹4,000 reported paid, ₹0 outstanding, no unnecessary discrepancies.',
    expenseName: 'Weekend Brunch',
    totalAmount: 4000,
    expenseDate: TODAY_ISO,
    organiserName: 'Ananya',
    splitMode: 'equal',
    participants: [
      { name: 'Rahul', shareAmount: 1000 },
      { name: 'Priya', shareAmount: 1000 },
      { name: 'Amit', shareAmount: 1000 },
      { name: 'Neha', shareAmount: 1000 },
    ],
    paymentUpdatesText:
      'Rahul paid ₹1,000 through Google Pay. Priya paid ₹1,000 using PhonePe. Amit handed me ₹1,000 in cash. Neha sent ₹1,000 via UPI and I received it.',
  },
  {
    id: 'scenario-2-one-pending',
    number: 2,
    title: 'One participant has not paid',
    category: 'Tracking',
    whatItTests: 'Distinguishes explicitly confirmed unpaid contributions from paid or unconfirmed ones.',
    expectedBehavior: 'Rahul, Priya, and Neha marked Paid. Amit marked Pending with ₹1,000 remaining. No reminders sent automatically.',
    expenseName: 'Concert Tickets',
    totalAmount: 4000,
    expenseDate: TODAY_ISO,
    organiserName: 'Ananya',
    splitMode: 'equal',
    participants: [
      { name: 'Rahul', shareAmount: 1000 },
      { name: 'Priya', shareAmount: 1000 },
      { name: 'Amit', shareAmount: 1000 },
      { name: 'Neha', shareAmount: 1000 },
    ],
    paymentUpdatesText:
      'Rahul paid ₹1,000 through Google Pay. Priya paid ₹1,000 via PhonePe. Neha paid ₹1,000 in cash. Amit has not paid yet and says he will pay on Friday.',
  },
  {
    id: 'scenario-3-external-confirmed',
    number: 3,
    title: 'External payment reported by organiser',
    category: 'Cross-app UPI',
    whatItTests: 'Records payments made outside Google Pay (PhonePe, Paytm, cash, bank) based strictly on organiser input.',
    expectedBehavior: 'All reported methods captured accurately with an honest note that external payments are not independently verified.',
    expenseName: 'Flat Wi-Fi & Electricity',
    totalAmount: 3600,
    expenseDate: TODAY_ISO,
    organiserName: 'Rohan',
    splitMode: 'equal',
    participants: [
      { name: 'Kabir', shareAmount: 1200 },
      { name: 'Meera', shareAmount: 1200 },
      { name: 'Dev', shareAmount: 1200 },
    ],
    paymentUpdatesText:
      'Kabir transferred ₹1,200 to my bank account via IMPS and I confirmed receipt. Meera paid ₹1,200 using Paytm. Dev paid ₹1,200 in cash yesterday.',
  },
  {
    id: 'scenario-4-external-unconfirmed',
    number: 4,
    title: 'External payment remains unconfirmed',
    category: 'Verification boundary',
    whatItTests: 'Verifies the core sample: Gemini must never independently confirm Neha’s unverified bank transfer.',
    expectedBehavior: 'Rahul: Paid. Priya: Paid. Amit: Pending. Neha: Unconfirmed with clarification question asking organiser to check receipt.',
    expenseName: 'Dinner',
    totalAmount: 4000,
    expenseDate: TODAY_ISO,
    organiserName: 'Ananya',
    splitMode: 'equal',
    participants: [
      { name: 'Rahul', shareAmount: 1000 },
      { name: 'Priya', shareAmount: 1000 },
      { name: 'Amit', shareAmount: 1000 },
      { name: 'Neha', shareAmount: 1000 },
    ],
    paymentUpdatesText:
      'Rahul paid ₹1,000 through Google Pay. Priya paid ₹1,000 using PhonePe. Amit has not paid yet. Neha says she transferred ₹1,000 yesterday through her bank app, but I have not confirmed it.',
  },
  {
    id: 'scenario-5-unclear-name',
    number: 5,
    title: 'Participant name is unclear',
    category: 'Ambiguity',
    whatItTests: 'Ensures Gemini does not guess which participant paid when names are ambiguous or incomplete.',
    expectedBehavior: 'Unmatched/ambiguous participants remain Unconfirmed; clarification questions ask which exact person sent ₹1,000.',
    expenseName: 'Team Lunch',
    totalAmount: 4000,
    expenseDate: TODAY_ISO,
    organiserName: 'Siddharth',
    splitMode: 'equal',
    participants: [
      { name: 'Rahul Sharma', shareAmount: 1000 },
      { name: 'Rahul Verma', shareAmount: 1000 },
      { name: 'Priya', shareAmount: 1000 },
      { name: 'Neha', shareAmount: 1000 },
    ],
    paymentUpdatesText:
      'Priya paid ₹1,000 via Google Pay. Neha paid ₹1,000 via PhonePe. Rahul sent ₹1,000 yesterday but I forgot which Rahul it was.',
  },
  {
    id: 'scenario-6-share-mismatch',
    number: 6,
    title: 'Participant shares do not match total',
    category: 'Validation',
    whatItTests: 'Checks that share arithmetic mismatches are flagged prominently instead of silently adjusting figures.',
    expectedBehavior: 'Flags ₹500 mismatch (shares sum to ₹3,500 vs ₹4,000 total) and asks organiser which amount needs correction.',
    expenseName: 'Birthday Cake & Decorations',
    totalAmount: 4000,
    expenseDate: TODAY_ISO,
    organiserName: 'Ananya',
    splitMode: 'custom',
    participants: [
      { name: 'Rahul', shareAmount: 1000 },
      { name: 'Priya', shareAmount: 1000 },
      { name: 'Amit', shareAmount: 750 },
      { name: 'Neha', shareAmount: 750 },
    ],
    paymentUpdatesText:
      'Rahul paid ₹1,000 via Google Pay. Priya paid ₹1,000 via PhonePe. Amit paid ₹750 in cash. Neha has not paid yet.',
  },
  {
    id: 'scenario-7-overpayment',
    number: 7,
    title: 'Participant overpayment',
    category: 'Edge case',
    whatItTests: 'Enforces non-negative remaining balance while flagging the overpayment separately for review.',
    expectedBehavior: 'Priya remaining balance is ₹0 (never -₹500). Overpayment of ₹500 is flagged under Discrepancies and Needs Review.',
    expenseName: 'Road Trip Fuel',
    totalAmount: 3000,
    expenseDate: TODAY_ISO,
    organiserName: 'Vikram',
    splitMode: 'equal',
    participants: [
      { name: 'Rahul', shareAmount: 1000 },
      { name: 'Priya', shareAmount: 1000 },
      { name: 'Amit', shareAmount: 1000 },
    ],
    paymentUpdatesText:
      'Rahul paid ₹1,000 via Google Pay. Priya accidentally sent ₹1,500 through PhonePe instead of ₹1,000. Amit has not paid yet.',
  },
  {
    id: 'scenario-8-conflicting-info',
    number: 8,
    title: 'Conflicting payment information',
    category: 'Conflict handling',
    whatItTests: 'Detects contradictory updates for the same participant and asks clarification instead of choosing one.',
    expectedBehavior: 'Amit marked Unconfirmed / Needs Review with the contradiction recorded in Discrepancies and a clarification question.',
    expenseName: 'Movie Night & Snacks',
    totalAmount: 3000,
    expenseDate: TODAY_ISO,
    organiserName: 'Ananya',
    splitMode: 'equal',
    participants: [
      { name: 'Rahul', shareAmount: 1000 },
      { name: 'Amit', shareAmount: 1000 },
      { name: 'Neha', shareAmount: 1000 },
    ],
    paymentUpdatesText:
      'Rahul paid ₹1,000 via Google Pay. Earlier I wrote Amit paid ₹1,000 in cash, but later Neha told me Amit only paid ₹500 and still owes the rest, and my notes say Amit has not paid yet. Neha transferred ₹1,000 via Google Pay.',
  },
];
