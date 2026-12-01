# Homesteady

Shared home management for two people: upkeep, money, projects, shopping lists and equipment.
See `HOMESTEADY_SPEC.md` for the full spec.

## Commands

```bash
npm install
npm run dev        # Vite, for development and debugging only
npm run typecheck  # TypeScript check without emitting files
npm run build      # Compiles with tsc into dist/ (static files, no bundler)
```

## Status

Phase 1 is done: theme, navigation, English/Swedish switching, and local storage in IndexedDB.
Data is written to the browser on each device. Backups are JSON files from More → Export backup, and imports merge by last change.
Marking an upkeep task as done logs it and moves the task to its next due date.
API sync through Home Assistant is step 2 of Phase 6. There is no cloud backend.

## Notes

- On first launch the database is filled with sample data from `src/data/dummy.ts`. Dates are relative to that day.
- Storage code lives in `src/storage/`. Screens read from an in-memory snapshot, which reloads after every write.
- Amounts are stored as integers in öre.
- Savings and loan balances are stored as they are now. On the 1st of each month (`src/storage/monthly.ts`, run at startup and when the app comes back into view) each pot gets its monthly saving and each loan its amortization taken off; `updatedThrough` on each record says which month it's current for. Each applied month is logged and shown at the bottom of the More page.
- Projects are paid from a savings pot (`potId`). Raising a project's "spent" takes the difference from the pot.
- The safety margin (Money page, stored in the `settings` store) has two hand-entered amounts, what you want and what you have, kept apart from the savings pots. Home shows a red card only while you have less than you want.
- For now the app covers the household budget only: net worth, assets, stocks and pension are hidden (commented out in `src/pages/money.ts`, `src/pages/home.ts` and the savings editor), not deleted.
- The service worker is only registered outside localhost.
- App icons live in `public/icons/`. The PNGs are rendered from `logo.svg`; regenerate them if the logo changes.
