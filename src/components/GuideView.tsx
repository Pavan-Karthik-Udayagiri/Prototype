import { ShieldCheck } from 'lucide-react';

export function GuideView() {
  return (
    <div className="mx-auto max-w-4xl px-4 py-10 sm:px-6 lg:px-8">
      <div className="border-b border-[#1E3557] pb-6">
        <h1 className="font-display text-3xl font-bold tracking-tight text-[#F8FAFC]">
          Safety boundaries & product guide
        </h1>
        <p className="mt-2.5 text-sm leading-relaxed text-[#A8BEDB]">
          Overview of the product problem, reconciliation status definitions, and safety guardrails built into this prototype.
        </p>
      </div>

      <div className="mt-8 space-y-6">
        <section className="rounded-xl border border-[#20395C] bg-[#102038] p-6 sm:p-7">
          <h2 className="font-display text-lg font-bold text-[#F8FAFC]">
            Product objective
          </h2>
          <p className="mt-2.5 text-sm leading-relaxed text-[#B6C9E2]">
            Frequent shared-expense organisers often pay the full amount upfront and collect contributions across Google Pay, PhonePe, Paytm, bank transfers, and cash. This prototype converts informal natural-language payment updates into a structured, participant-wise settlement summary so organisers can see who has paid, who is pending, and what needs clarification — supporting faster, more accurate settlement within seven days.
          </p>
        </section>

        <section className="rounded-xl border border-[#20395C] bg-[#102038] p-6 sm:p-7">
          <h2 className="font-display text-lg font-bold text-[#F8FAFC]">
            Status definitions
          </h2>
          <div className="mt-4 divide-y divide-[#1E3557] text-sm">
            <div className="py-3 first:pt-0">
              <p className="font-semibold text-emerald-400">Paid</p>
              <p className="mt-1 text-[#B6C9E2]">
                Explicitly reported by the organiser as paid. Never assigned merely because a participant intends to pay later.
              </p>
            </div>
            <div className="py-3">
              <p className="font-semibold text-amber-400">Pending</p>
              <p className="mt-1 text-[#B6C9E2]">
                Explicitly confirmed by the organiser that the contribution has not yet been paid.
              </p>
            </div>
            <div className="py-3">
              <p className="font-semibold text-sky-300">Unconfirmed</p>
              <p className="mt-1 text-[#B6C9E2]">
                Payment information is missing, unclear, ambiguous, conflicting, or reported by someone else without organiser confirmation.
              </p>
            </div>
            <div className="py-3 last:pb-0">
              <p className="font-semibold text-rose-400">Needs Review</p>
              <p className="mt-1 text-[#B6C9E2]">
                Highlighted in the UI when a participant has an overpayment (remaining balance is clamped to ₹0 and excess is flagged separately), partial mismatch, or conflicting payment details.
              </p>
            </div>
          </div>
        </section>

        <section className="rounded-xl border border-[#20395C] bg-[#102038] p-6 sm:p-7">
          <div className="flex items-center gap-2.5">
            <ShieldCheck className="h-5 w-5 text-[#FACC15]" aria-hidden="true" />
            <h2 className="font-display text-lg font-bold text-[#F8FAFC]">
              Strict safety constraints
            </h2>
          </div>
          <ul className="mt-4 grid grid-cols-1 gap-2.5 text-sm text-[#B6C9E2] sm:grid-cols-2">
            <li>• No money transfers or payment initiation</li>
            <li>• No bank or UPI account access</li>
            <li>• No collection of payment credentials or PINs</li>
            <li>• No automatic messages to participants</li>
            <li>• No automated debtor reminders or pressure</li>
            <li>• No monetary incentives or cashback mechanics</li>
            <li>• No invented payment confirmations</li>
            <li>• No claims of independently verified payments</li>
          </ul>
        </section>

        <section className="rounded-xl border border-[#1E3557] bg-[#0B182C] p-6 text-xs leading-relaxed text-[#9EB4D1]">
          <p className="font-semibold text-[#E2ECF9]">Independent prototype disclaimer</p>
          <p className="mt-1.5">
            This application is an independent prototype built for a Product Management assignment. It is inspired by Google Pay’s shared-expense use case, is not an official Google Pay product, and has no integration with Google’s payment infrastructure or any banking/UPI network. All Gemini API requests run securely on the backend server; API keys are never sent to the browser.
          </p>
        </section>
      </div>
    </div>
  );
}
