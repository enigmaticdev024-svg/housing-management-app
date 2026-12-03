# AHA! Housing Manager — Phase 1 Prototype

A clickable, frontend-only prototype of the housing management app described in [job-description.md](job-description.md).
It runs entirely in the browser with **sample data** stored in `localStorage`. There's no backend or database yet.

## Run it

```bash
npm install
npm run dev        # http://localhost:5173
npm run build      # type-check + production build into dist/
```

**Demo login:** `admin@aha.demo` / `demo1234` (tap the yellow box on the login screen to fill it in).
**Public application form (no login):** `/apply`

Use **Settings → Data & security → Reset demo data** at any time to restore the sample data.

## What's included (Phase 1 scope)

| Module | Where | Highlights |
|---|---|---|
| Intake | `/apply`, Intake & Applications | Public website form with document uploads and a typed signature. Staff intake form. Status pipeline from New to Reviewing to Approved/Denied. **Admit** creates the resident, assigns a bed, posts charges and copies documents. |
| Resident records | Residents | Table and card views, filters, profile tabs, uploads for ID, referral notes, discharge sheets and medication lists, with a missing-document checklist |
| Rooms & beds | Rooms & Beds | Bed board, occupancy %, assign/transfer/release, reserved and maintenance states, add/edit rooms and beds |
| House rules e-signature | House Rules, resident → House rules tab | Finger/stylus signature pad. Downloads a dated, signed PDF. Versioned rules (an edit means residents must re-sign). |
| Medications & appointments | Medications, Appointments | Daily med pass (Given/Refused/Held/Missed), PRN logging, med list, searchable log history. Appointments with reminder preferences and outcome history. |
| Reminders | Bell icon, Dashboard | Overdue/due/upcoming meds, appointments, incident follow-ups and balances. Text/email sending is **simulated** and saved in Settings → Reminders. |
| Incident reports | Incident Reports | Date/time, people involved, description, action taken, follow-up with due date, attachments, print view |
| Resident payments | Resident Payments, resident → Payments tab | Ledger with running balance, responsible party, funding source. **Simulated** online checkout (card, bank/ACH, Cash App Pay). Manual Zelle, money order, cash and check entries. PDF receipts. "Post monthly rent." |
| Accounting | Accounting | Resident payments counted as income automatically. Business income/expenses by category (food, utilities, transportation, tithe, payroll, misc.), resident expenses (can be billed back), payroll records for one employee, charts, period filters |
| Move-out | Resident → Move out, Move-outs | 4-step wizard (date & reason, checklist, final balance and refund, review). Releases the bed, archives the record, PDF summary. |
| Search & reporting | Header search, Search & Reports | Global search, an all-residents table with every column, Excel export per module or as one combined workbook |

Future-phase modules (food pantry, vendors, referral sources, multiple locations) appear in the sidebar as previews.

## Project structure

```
src/
  types.ts            data model; every record carries locationId (and locations carry divisionId) for multi-location growth
  data/seed.ts        sample data, generated relative to today's date
  store/              localStorage-backed store, auth (demo), toasts
  lib/                selectors (balances, occupancy, reminders), finance, PDF and Excel export, admit action
  components/         UI kit (Button, Modal, DataTable, FileDrop, SignaturePad…), layout (sidebar, bottom tabs, search, bell)
  pages/<module>/     one folder per module
```

## Prototype limitations (by design)

- Login, payments, and text/email reminders are simulated. No real card is charged and no message is sent.
- Files are stored in the browser (1.5 MB per file, about 5 MB total).
- Data lives in one browser. Clearing site data erases it.
- **Do not enter real resident information.** This build is not HIPAA-compliant. The production build would run on a platform that signs a BAA, with encrypted storage, MFA and audit logs.
