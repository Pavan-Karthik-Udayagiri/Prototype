# Shared Expense Assistant

An independent, AI-native shared-expense reconciliation prototype built with React, TypeScript, Tailwind CSS, Express, and Gemini (`@google/genai` Interactions API).

> **Disclaimer:** This prototype was created for a Product Management assignment and is inspired by Google Pay's shared-expense use case. It is **not** an official Google Pay product and has **no** integration with Google's payment infrastructure, banks, or UPI networks.

## Product Objective

Organisers who pay upfront for shared expenses often collect contributions across Google Pay, PhonePe, Paytm, bank transfers, and cash. This assistant converts natural-language payment updates into a structured, participant-wise settlement summary — helping organisers spot pending dues, unconfirmed external transfers, discrepancies, and overpayments so more shared expenses settle within seven days.

## Key Features

- **Dashboard (`Shared Expense Assistant`)**: Live workspace counts (total, settled, needing review), search and status filtering, saved expense list, and a clearly marked illustrative `Dinner` (₹4,000) sample.
- **Create & Edit Expense**: INR amounts, organiser and date fields, Equal Split (auto-calculated with paise-safe rounding) and Custom Split, dynamic participant management, and share-sum validation with an explicit opt-in to flag mismatched splits.
- **Natural-Language Payment Updates**: Large input box with quick example buttons (`All participants paid`, `One participant pending`, `External payment reported`, `Payment information unclear`).
- **Secure Server-Side Gemini Engine (`/api/reconcile`)**:
  - Uses `@google/genai` `ai.interactions.create()` with `model: "gemini-helium"` and `store: false`.
  - Uses structured JSON output (`response_format` with JSON Schema).
  - Applies server-side validation, clamps `amount_remaining` to non-negative values, flags overpayments separately, checks share-sum mismatches, and adds verification-limit notes.
  - Never falls back to simulated AI output when `GEMINI_API_KEY` is missing or invalid.
- **Settlement Results**: Participant-wise table with accessible status labels (`Paid`, `Pending`, `Unconfirmed`, `Needs Review`), summary totals, discrepancies, missing information, clarification questions, suggested next steps, confidence notes, collapsible raw JSON inspector, and actions (`Edit Expense`, `Add Payment Update`, `Reconcile Again`, `Copy Summary`, `Start New Expense`).
- **8 Built-in Test Scenarios**: One-click loading for all eight verification scenarios to run live against Gemini.

## Safety Constraints

- No money transfers or payment initiation.
- No bank or UPI account access or credential storage.
- No automated participant messages or debtor reminders.
- No invented payment confirmations or claims of independent verification.
- API keys remain exclusively on the server via `GEMINI_API_KEY`.

## Local Setup

1. **Install dependencies**
   ```bash
   npm install
   ```

2. **Configure environment variables**
   Copy `.env.example` to `.env` and set your Gemini API key:
   ```bash
   cp .env.example .env
   ```
   ```env
   GEMINI_API_KEY="your-gemini-api-key"
   APP_URL="http://localhost:3000"
   ```

3. **Run in development**
   ```bash
   npm run dev
   ```
   Express serves both the API (`/api/health`, `/api/reconcile`) and the Vite frontend on `http://localhost:3000`.

4. **Type-check and build for production**
   ```bash
   npm run lint
   npm run build
   NODE_ENV=production npm start
   ```

## Deployment

- Ensure `GEMINI_API_KEY` is configured as a server-side secret in your hosting platform (e.g., Google AI Studio Secrets / Cloud Run environment variables).
- Run `npm run build` during the build step to generate `/dist`.
- Start with `NODE_ENV=production npm start` (`node server.ts` on Node 22+).
- Confirm `GET /api/health` returns `{ "ok": true, "geminiConfigured": true }`.
- Note: Expense records are stored locally in the reviewer's browser (`localStorage`), so reviewers can test immediately without account creation.

## Test Scenarios Included

1. Everyone has paid
2. One participant has not paid
3. External payment reported by the organiser
4. External payment remains unconfirmed (`Dinner` sample: Rahul Paid, Priya Paid, Amit Pending, Neha Unconfirmed)
5. Participant name is unclear
6. Participant shares do not match total expense
7. Participant overpayment (non-negative remaining balance; excess flagged)
8. Conflicting payment information
