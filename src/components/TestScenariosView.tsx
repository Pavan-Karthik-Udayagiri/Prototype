import { ArrowRight } from 'lucide-react';
import { TEST_SCENARIOS } from '../data/samples';
import { formatInr } from '../lib/format';
import type { TestScenarioDefinition } from '../types/expense';

interface TestScenariosViewProps {
  onLoadScenario: (scenario: TestScenarioDefinition) => void;
}

export function TestScenariosView({ onLoadScenario }: TestScenariosViewProps) {
  return (
    <div className="mx-auto max-w-6xl px-4 py-10 sm:px-6 lg:px-8">
      <div className="border-b border-[#1E3557] pb-6">
        <h1 className="font-display text-3xl font-bold tracking-tight text-[#F8FAFC]">
          Reconciliation test scenarios
        </h1>
        <p className="mt-2.5 max-w-3xl text-sm leading-relaxed text-[#A8BEDB]">
          Evaluate all eight required cases against live Gemini reconciliation. Clicking any scenario loads its expense setup and payment notes into the workspace so you can inspect and run it directly — no predefined mock results are substituted.
        </p>
      </div>

      <div className="mt-8 grid grid-cols-1 gap-5 md:grid-cols-2">
        {TEST_SCENARIOS.map((scenario) => {
          const shareSum = scenario.participants.reduce(
            (sum, p) => sum + p.shareAmount,
            0
          );
          const isMismatch = Math.abs(shareSum - scenario.totalAmount) > 0.01;

          return (
            <article
              key={scenario.id}
              className="flex flex-col justify-between rounded-xl border border-[#20395C] bg-[#102038] p-6 transition-colors hover:border-[#33588C]"
            >
              <div>
                <div className="text-xs font-medium text-[#8FA8C8]">
                  <span>Scenario {scenario.number}</span>
                  <span aria-hidden="true"> · </span>
                  <span>{scenario.category}</span>
                  <span aria-hidden="true"> · </span>
                  <span className="font-mono tabular-nums text-[#C6D5EA]">
                    {formatInr(scenario.totalAmount)}
                  </span>
                </div>

                <h2 className="mt-2 font-display text-lg font-bold text-[#F8FAFC]">
                  {scenario.title}
                </h2>

                <p className="mt-2 text-sm leading-relaxed text-[#B6C9E2]">
                  {scenario.whatItTests}
                </p>

                <div className="mt-4 border-t border-[#1E3557] pt-3 text-xs leading-relaxed text-[#9EB4D1]">
                  <p>
                    <span className="font-semibold text-[#D7E3F3]">Input update: </span>
                    “{scenario.paymentUpdatesText}”
                  </p>
                  <p className="mt-2">
                    <span className="font-semibold text-[#D7E3F3]">Expected outcome: </span>
                    {scenario.expectedBehavior}
                  </p>
                  {isMismatch && (
                    <p className="mt-2 font-medium text-amber-300">
                      Note: Participant shares sum to {formatInr(shareSum)} vs declared total {formatInr(scenario.totalAmount)} — tick the mismatch checkbox in the workspace to run Gemini detection.
                    </p>
                  )}
                </div>
              </div>

              <div className="mt-5 flex items-center justify-between border-t border-[#1A3050] pt-4">
                <span className="text-xs text-[#89A2C2]">
                  {scenario.participants.length} participants ·{' '}
                  {scenario.splitMode === 'equal' ? 'Equal Split' : 'Custom Split'}
                </span>
                <button
                  type="button"
                  onClick={() => onLoadScenario(scenario)}
                  className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg bg-[#FACC15] px-3.5 py-2 text-xs font-semibold text-[#071120] transition-colors hover:bg-[#FDE047] whitespace-nowrap"
                >
                  Load Scenario
                  <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                </button>
              </div>
            </article>
          );
        })}
      </div>
    </div>
  );
}
