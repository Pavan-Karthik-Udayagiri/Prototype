import type { AppView } from '../types/expense';

interface FooterProps {
  onNavigate: (view: AppView) => void;
}

export function Footer({ onNavigate }: FooterProps) {
  return (
    <footer className="mt-auto border-t border-[#1A3050] bg-[#071120]">
      <div className="mx-auto flex max-w-6xl flex-col gap-4 px-4 py-8 text-xs text-[#9EB4D1] sm:flex-row sm:items-center sm:justify-between sm:px-6 lg:px-8">
        <p className="max-w-2xl leading-relaxed">
          Independent product prototype created for a Product Management assignment, inspired by shared-expense reconciliation workflows. Not an official Google Pay product and not connected to any bank, UPI, or payment infrastructure.
        </p>
        <div className="flex items-center gap-5 shrink-0">
          <button
            type="button"
            onClick={() => onNavigate('scenarios')}
            className="cursor-pointer whitespace-nowrap transition-colors hover:text-[#F8FAFC]"
          >
            Test Scenarios
          </button>
          <button
            type="button"
            onClick={() => onNavigate('guide')}
            className="cursor-pointer whitespace-nowrap transition-colors hover:text-[#F8FAFC]"
          >
            Safety & Guide
          </button>
        </div>
      </div>
    </footer>
  );
}
