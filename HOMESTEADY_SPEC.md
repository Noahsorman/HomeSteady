# Homesteady: Product & Technical Spec

A shared home-management app for two people, called Homesteady. It covers upkeep (maintenance), money (loans, payments, income, savings), projects with budgets, shopping lists, and equipment. Mobile first, with a desktop layout.

Status: **design agreed, Phase 1 scaffold built with dummy data. Storage and sync are next.**

For what the app is for, the Lexicon (equipment) and the terms used in the app, see [HOMESTEADY_LEXICON.md](HOMESTEADY_LEXICON.md).

---

## 1. Goals

- Keep the house in good shape without forgetting recurring tasks (smoke alarms, gutters, heat pump service).
- See the household's finances at a glance: loans, recurring bills, debt ratios, savings.
- Plan and track projects with budgets and shopping lists.
- Keep track of appliances, vehicles and tools, with their manuals, warranties and service schedules.
- Work for two people sharing one "home" (household).

Non-goals (for now): bank integrations, invoice OCR, multi-household support, image hosting (images are links), cloud accounts and any hosted backend.

---

## 2. Platform & tech

- **Frontend:** PWA built with plain HTML, CSS and TypeScript. No framework. One external library allowed for charts.
- **Storage:** local-first. Each device keeps its own copy of the data in IndexedDB, so the app works with no server and no internet.
- **Sync:** devices on the home WiFi keep each other up to date through Home Assistant (planned for a Home Assistant Green). Until then, data moves by JSON export and import.
- **No cloud:** no sign-up, no hosted backend and no push service. The household is the people who use the app.
- **Languages:** English (`en`) and Swedish (`sv`), switchable in settings. Default to device language.
- **Currency:** SEK by default. Number and date formats follow the selected language.
- **Responsive:** mobile-first. Desktop (≥ 768 px) uses a left sidebar and two-column layouts. Same routes on both.
- **Images:** pasted as links, so no file storage is needed. Show a placeholder if the link is broken.

### Storage and sync
- **Local records:** IndexedDB, one store per collection (see section 5). The app asks the browser for persistent storage so the data isn't cleared under pressure.
- **Record metadata:** every record has `id` (UUID), `updatedAt` (ISO timestamp), `updatedBy` (device id) and `deleted` (tombstone). Deletes are soft so they can sync.
- **Conflict rule:** last write wins per record, compared by `updatedAt`. If both partners edit the same record at the same moment, the earlier edit is lost. That's rare and we accept it.
- **Sync flow (later):** each device sends the records changed since its last sync, then fetches changes made on the other device.
- **Access:** the sync endpoint accepts requests only with a household token, entered once on each device.
- **Backup:** JSON export from More. Later, Home Assistant keeps a daily copy.

### Constraints to resolve before sync
- **HTTPS:** service workers and home-screen install need HTTPS (or localhost). Browsers also block an HTTPS page from calling a plain-HTTP address on the LAN. Home Assistant therefore needs HTTPS on the home network, or the app needs another route. See section 11.
- **Browser storage:** Safari can clear storage for sites that haven't been used for a long time. Installed home-screen apps are much less affected, but regular JSON backups are still worth keeping.

---

## 3. Navigation

Bottom bar on mobile (five items):

```
Home · Upkeep · Money · Projects · House
```

| Tab | Contents |
|---|---|
| **Home** | Progress card, tiles (Upkeep, Projects, Lists, Money, House), "Priorities right now" list |
| **Upkeep** | Maintenance tasks, grouped Overdue / This week / This month / Later |
| **Money** | Overview, debt progress, debt ratios, loans, payments, income, savings |
| **Projects** | Projects, with a segmented control for **Projects / Lists** |
| **House** | Equipment, house facts (e.g. built 1968), documents later |
| **More** | Household members, categories, language, theme, notifications, export |

Desktop: the same five items become a left sidebar, with More at the bottom.

---

## 4. Screens

### 4.1 Home
- **Progress card** ("All on track" / "2 due soon" / "3 overdue") with a bar showing the score:
  - Score = maintenance tasks completed on time ÷ tasks that were due in the last 30 days.
  - Tap → Upkeep filtered to what needs attention.
- **Tiles** (2 × 2 grid): Upkeep (count within 6 months), Projects (count in progress), Lists (count of open lists), Money (net worth or next payment), House (year built or equipment count). Each shows one large number and a caption.
- **Priorities right now:** the next 5 items across tasks and payments, with circular checkboxes. Tasks can be completed inline.

### 4.2 Upkeep (maintenance)
- Grouped list: Overdue, This week, This month, Later.
- Filters: person, category, recurrence, equipment.
- **Task fields:** title, category, due date, recurrence, responsible person, linked equipment (optional), notes.
- **Recurrence:** every N days / weeks / months / years, or a fixed date (e.g. "every 1 Oct"). Next due is computed from the schedule date, or from the completion date if set to "from completion".
- **Complete:** logs who completed it and when, then schedules the next occurrence.
- **Starter library:** pre-filled common tasks (test smoke alarms, replace smoke alarms, test residual current device, clean gutters, service heat pump, check boiler). The user enables and adjusts them.

### 4.3 Money
Sections, top to bottom:

1. **Overview**
   - Net worth = savings − total debt.
   - Total monthly payments.
   - Two debt ratio gauges (see below).
2. **Debt progress**
   - One bar for all loans combined: share of the original total already paid off.
   - Shows total remaining balance and projected debt-free date.
3. **Debt ratios**
   - **Debt-to-income (skuldkvot):** total loan balance ÷ gross annual income.
   - **Payment-to-income:** monthly loan payments ÷ gross monthly income.
   - Needs gross income on income items. Show a short explanation in both languages.
4. **Loans** (each loan lists its own monthly payment underneath)
5. **Monthly costs:** payments without a loan, such as electricity, water, insurance, streaming subscriptions and an approximate food budget. Each row shows category (bill, subscription, food, other), frequency, optional due day, and an "Estimate" tag when `estimated` is true. A total per month row closes the list.
6. **Income**
7. **Savings pots:** see the Savings data type below. Shows each pot, its balance, and any "idea" it can now pay for.
8. **Forecast:** upcoming costs, heavy months, and when each project becomes affordable (section 4.8).

#### Data types (kept separate on purpose)

**Loan**: the debt itself.
- Name (e.g. "Mortgage", "Car loan"), type (mortgage, car, student, other)
- Original amount, current balance, interest rate, start date, end date
- Balance can be updated manually, or estimated from the schedule
- Balance as of a date, and optional monthly amortization. With an amortization, the current balance is the entered balance minus one repayment per month since that date, so it doesn't need updating every month. Debt, loan progress and net worth use the current balance.
- With a monthly amortization, the monthly payment is calculated: interest on the current balance (rate ÷ 12) plus the amortization. It replaces any amount typed in for that loan's payment.
- Amortization: the monthly payment split into interest and repayment for the next month, with months left and interest left if the payment stays the same. A payment that doesn't cover the interest is flagged.
- Optional extra amortization entries that shorten the projected payoff

**Payment**: the recurring outflow (bills, subscriptions, food estimate, loan payments). Owner: you, partner, or shared. For a shared cost, your share in percent (50 % by default); the part that's yours is what the owner view adds up.
- Name (e.g. "Electricity", "Water", "Insurance", "Netflix", "Car inspection")
- Category: bill, subscription, food, other
- Amount, frequency (monthly / quarterly / yearly)
- Timing: monthly items use a due day. Quarterly and yearly items use the next due date (e.g. car inspection in March), which rolls forward after each payment, the same way upkeep tasks do.
- Estimate flag for approximations (e.g. food budget), shown as an "Estimate" tag.
- Optional link to a loan. A loan's payment is shown on the loan card as well.
- Mark as paid for the current period (optional)

**Income**: money coming in.
- Name, gross amount, net amount, frequency, owner (you / partner / shared)

**Savings pot**: money set aside for a purpose. It's part of the total balance, not extra money on top of it.
- Name (e.g. "Pension", "Travel", "Hobby", "Emergency fund"), kind (account, fund, stock, other)
- Current balance, updated with the monthly balance check
- Monthly contribution (optional). No deadlines: a pot just grows each month.
- Optional "idea" with a cost (e.g. "Thailand: 35 000 kr"). When the pot reaches it, the app shows: "We can travel to Thailand now."
- Pots are reserved. Projects are never financed from them.
- Owner: you or partner. Savings are never shared between you.

### 4.4 Projects
- List of projects with a progress bar, status (planned / in progress / done), and a cover.
- Priority (1 = first, optional): sets the order on the Projects page only. It doesn't change affordability.
- ROI (optional): expected return in percent per year, shown as a chip on the project.
- **Project detail:**
  - **Cover:** photo link if set, otherwise a tinted gradient with a category icon.
  - **Budget:** target, spent (sum of bought items plus manual expenses), remaining.
  - **Shopping list:** linked list, or the project's own items. Each item: checkbox, name, quantity, estimated price, actual price, optional image link.
  - **Goals / milestones:** optional sub-goals with dates.
  - **Notes.**
- A project can link to a standalone list, or have its own items.

### 4.5 Lists (in Projects tab)
- Standalone shopping or to-do lists, not tied to a project. Examples: Grocery, Christmas gifts, Hardware store run.
- Items: checkbox, name, quantity, note, optional price, optional image link.
- Shareable between both partners.
- Archive or reset (e.g. after a grocery shop).
- Items marked bought can feed a project's spent amount.

### 4.6 House
- **Equipment:** fridge, lawnmower, heat pump, car, tools, etc.
  - Name, category (appliance, heating, vehicle, tool, other), brand, model, serial number
  - Purchase date and price, warranty end date
  - Manual link, photo link, notes
  - Linked maintenance tasks (e.g. heat pump annual service, car inspection). Upkeep shows them too.
- **House facts:** year built, area, address, other facts. Free-form key/value pairs.
- **Documents** (later): links to contracts, insurance, manuals.

### 4.7 More
- Household: members, invite partner.
- Language (English / Svenska).
- Theme (dark default, light later).
- Categories.
- Notifications settings.
- Export data (JSON/CSV).

### 4.8 Forecast and project planning

**Balance and money types**
- **Total balance:** what's in all accounts today, entered by hand. It includes the savings pots, stocks, funds and pension.
- **Reserved:** savings pots, stocks, funds and pension. Not available for projects.
- **Free balance:** total balance − reserved. This is what projects can draw on.
- **Free cash flow per month:** net income (both partners) − monthly costs − loan payments − yearly costs spread across 12 months − pot contributions.
- **Safety margin:** a fixed amount in kronor, set by hand under Money. It's held back from the free balance. Not set means 0 kr.

**Forecast view (next 24 months, default)**
- A line chart of the free balance and each pot over time, with each project marked where it becomes affordable.
- The monthly steps are used for cash gaps and heavy months only. Dates and colours come from the simple formula below.
- Each month shows scheduled costs. Yearly and quarterly items are listed by name in their due month, next to the spread amount.
- **Heavy months:** when scheduled costs in a month are larger than the spread-out monthly amount plus surplus, the month is flagged. Example: "December: 14 200 kr of yearly costs. Your surplus is 6 000 kr, so you're 8 200 kr short unless you set aside about 700 kr a month from October."
- **Cash gap:** when the forecast balance would go negative in a month, that month is red and names what causes it.

**Project affordability**
- Months until affordable = (remaining budget + safety margin − free balance) ÷ monthly free cash flow. Pots are excluded.
- If the free balance already covers budget plus margin, the project is affordable now.
- The date shown is the current month plus the rounded-up number of months.
- Colours (status only, not order):
  - **Green:** affordable now.
  - **Amber:** affordable within about 3 months.
  - **Red:** affordable later than 3 months.
  - **Grey:** no surplus, so no date can be given.
- Projects can run in parallel. Each project's financing is calculated on its own, from the same money. Priority is a display order only and doesn't change the calculation.

**Monthly balance check**
- The Upkeep page gets a recurring to-do: "Update balance." Completing it asks for the total balance and each pot's balance.
- The app shows last month's forecast against the actual balance, so the user can see how accurate the plan is.

**Assumptions:** net income only. Partner income is added together, with each person's share shown separately. Figures are estimates, not guarantees.

---

## 5. Data model (local IndexedDB)

One store per collection. Child records point to their parent with an id, so the structure stays flat and easy to sync.

```
members          → id, name, color
maintenance      → title, category, nextDue, recurrence, assignee, equipmentId?, startDate
maintenanceLog   → taskId, doneBy, doneAt, note
equipment        → name, category, brand, model, serial, purchaseDate, price,
                   warrantyUntil, manualUrl, photoUrl, notes
loans            → name, kind, originalOre, balanceOre, balanceDate, rate,
                   startDate, endDate, extraPayments[]
payments         → name, category, amountOre, frequency, dueDay?, nextDueDate?, loanId?, estimated?, lastPaidOn
income           → name, owner, grossOre, netOre, frequency
savings          → name, kind, balanceOre, balanceDate, monthlyOre?, ideaName?, ideaOre?
balance          → totalOre, date (monthly balance checks, kept for comparing forecast vs actual)
settings         → safetyMarginPercent or safetyMarginOre, horizonMonths (forecast length)
projects         → name, status, coverUrl?, budgetOre, startDate, targetDate, notes
projectItems     → projectId, name, quantity, estimateOre, actualOre, bought, imageUrl?
projectGoals     → projectId, name, dueDate, done
lists            → name, archived, shared
listItems        → listId, name, quantity, note, priceOre?, bought, imageUrl?
houseFacts       → key, value
```

Every record also carries the sync metadata from section 2: `id`, `updatedAt`, `updatedBy`, `deleted`.

Monetary amounts are stored as integers in öre (1/100 kr) to avoid rounding errors.

---

## 6. Calculations

- **Upkeep score:** on-time completions ÷ due items in the last 30 days.
- **Loan progress:** `(originalAmount − balance) ÷ originalAmount`, combined across all loans for the total bar.
- **Debt-to-income:** `sum(loan balances) ÷ (sum(grossAmount of income, yearly))`.
- **Payment-to-income:** `sum(monthly loan payments) ÷ (sum(grossAmount of income, monthly))`.
- **Net worth:** `sum(savings balances) − sum(loan balances)`.
- **Yearly cost spread:** `sum(yearly payment amounts) ÷ 12` per month. Quarterly: `× 4 ÷ 12`.
- **Free balance:** `total balance − sum(savings pot balances) − sum(stock, fund and pension balances)`.
- **Free cash flow:** `net income − monthly costs − loan payments − yearly spread − pot contributions`.
- **Months until a project is affordable:** `(remaining budget + safety margin − free balance) ÷ monthly free cash flow`, rounded up. Zero if already covered. Undefined (grey) if free cash flow ≤ 0.
- **Heavy month:** scheduled costs in a month exceed `monthly spread + surplus`.
- **Project spent:** sum of `actualPrice` for bought items + manual expenses.
- **Projected payoff:** from balance, rate and payment, with extra payments applied.

---

## 7. Notifications

A web app can't reliably send reminders on its own. A service worker can't schedule them, and there's no server to push them without a cloud service. We avoid cloud push, so reminders come from Home Assistant.

**Now:** in-app "due" badges when the app opens (Home tiles, Upkeep groups).

**Later, with Home Assistant:**
1. The Home Assistant add-on exposes upcoming maintenance and payment due dates.
2. A daily automation (time and window to be decided) finds what's due.
3. Home Assistant sends the message to each partner's phone through the Companion app.

Dependencies: Home Assistant with the Companion app on both phones, and the sync from section 2.

---

## 8. Design

### Theme (dark by default)

| Token | Value | Use |
|---|---|---|
| `--bg` | `#0B0E13` | page background |
| `--surface` | `#151A22` | cards |
| `--surface-2` | `#1D2430` | sheets, inputs |
| `--text` | `#E8EDF3` | primary text |
| `--text-muted` | `#8A94A6` | captions |
| `--ok` | teal (e.g. `#4FD1B5`) | on track, progress |
| `--money` | warm amber (e.g. `#F0B957`) | money, savings |
| `--alert` | coral (e.g. `#FF7A6B`) | overdue |

Status colours mean the same thing everywhere. Light theme comes later.

### Style
- Rounded cards with generous spacing.
- Large numbers with small uppercase captions.
- Circular checkboxes for tasks, rounded square for list items.
- Pill-shaped bottom navigation.
- Inspiration only: an energy-app dashboard for the dark mood, and a calm light home app for the progress card and tile grid. Don't copy either.

### Images are optional
- Projects: gradient cover with category icon when no image link.
- List and project items: compact rows. A thumbnail appears only if an image link exists.
- Broken links fall back to the placeholder.

---

## 9. Localization

- Every visible string lives in `src/i18n/en.ts` and `src/i18n/sv.ts`. No hard-coded text in components.
- Swedish copy should be reviewed by a native speaker before release.
- Dates: `2026-11-27` (ISO) in both languages, or locale-formatted month names.
- Numbers: Swedish uses a space as thousands separator and comma as decimal separator. English uses comma and point.

---

## 10. Build phases

**Phase 1: foundation**
- Project scaffold (TypeScript, build, PWA manifest, service worker shell). Done.
- Theme tokens, bottom nav, language switch. Done.
- Local storage layer (IndexedDB) with record metadata, behind one repository module so sync can be added later.
- JSON export and import (manual backup and interim sync).

**Phase 2: upkeep**
- Maintenance tasks, recurrence logic, completion log.
- Starter library.
- Home progress card and priorities.

**Phase 3: money**
- Loans, payments, income, savings.
- Overview, debt progress, debt ratios.
- Charts library integration.

**Phase 4: projects & lists**
- Projects with budgets, shopping lists, goals.
- Standalone lists, sharing, archiving.

**Phase 5: house**
- Equipment with linked maintenance tasks.
- House facts.

**Phase 6: sync and Home Assistant**
- HTTPS on the home network and the Home Assistant add-on with the sync API.
- Device sync with the household token, plus a daily backup into Home Assistant.

**Phase 7: reminders**
- Home Assistant automations send due-date reminders through the Companion app.

**Phase 8: polish**
- Desktop layout, export, light theme, documents.

---

## 11. Open decisions

- [ ] Multiple loans: confirmed separate loan records (mortgage, car).
- [ ] Payment-to-loan link: payment optionally linked to a loan (yes).
- [ ] Gross vs. net income for debt ratios: needs gross on income items (yes).
- [ ] Lists placement: inside Projects tab (current decision).
- [ ] HTTPS for Home Assistant on the home network: a domain with a Let's Encrypt certificate, or another route.
- [ ] Where the app is hosted: on Home Assistant, or on a static host such as GitHub Pages (the app itself holds no data, so either works).
- [x] Sync until the Green arrives: no interim device sync. Data moves by JSON backup for now, and all API sync is step 2 of Phase 6.
- [ ] Reminder time and window, decided when the Home Assistant automation is built.
- [ ] Whether Upkeep score counts only tasks the user is assigned to, or the whole household.
- [x] Pots: no deadlines. Monthly contribution plus an optional "idea" cost.
- [x] Total balance includes savings pots. Free balance = total − pots.
- [x] Projects: colours by affordability only; priority is display order only; projects run in parallel.
- [x] Net income only in the forecast; partner income combined, with shares shown.
- [x] Yearly and quarterly costs spread across months, with heavy months flagged.
- [x] Monthly "Update balance" to-do, with forecast vs actual comparison.
- [x] Safety margin: a fixed amount in kronor, set by hand. Not set means 0 kr.
- [x] Project dates: simple formula (budget + margin − free balance) ÷ monthly free cash flow. Monthly steps only for cash gaps and heavy months.
- [x] Forecast horizon: 24 months (default).

---

## 12. Working conventions (for Claude Code / future work)

- Keep this spec in the repo root as `HOMESTEADY_SPEC.md` and update it when decisions change.
- Small, separate commits per feature.
- No framework; use TypeScript modules and plain CSS with custom properties (theme tokens).
- Every new string goes into both translation files in the same change.
- Tests for calculations (upkeep score, loan progress, debt ratios, recurrence) before UI.
