# Homesteady: Product Overview and Lexicon

Homesteady is a home-management app for two adults who share a household. It keeps track of costs, shared savings for the house, maintenance, projects and travel, and it keeps one place to look up the equipment in the house.

This file describes what the app is for and defines its terms. The technical spec (data model, storage, screens) lives in HOMESTEADY_SPEC.md.

## Who it is for

- Two adults sharing one household.
- Children are not modelled. A child's cost is entered as a normal cost, with the child's name in the cost name (for example "Emma's football"). There are no child profiles, allowances or per-child views.

## What it does

1. **Costs and income.** Monthly and yearly costs, loans, and income sources. The economy page shows the month at a glance: net income, costs, result and result after savings.
2. **Savings pots.** Shared money set aside for the house, maintenance, projects and travel. Stocks and pension are kept apart from bank pots.
3. **Maintenance.** Recurring and one-time tasks for the house (for example testing the smoke alarms, clearing drains, cleaning the garage), with due dates and an optional person responsible.
4. **Projects.** Larger jobs, split into part goals. Each part goal has a shopping list. Items can have prices, and the project's cost is the total of those prices.
5. **Lexicon.** One place to look up the equipment in the house: its brand, model, serial number, manual, warranty and expected life.
6. **House facts.** A short list of facts about the house, each with a title and a description.

## Lexicon (equipment)

Each equipment record holds:

- Name and category (for example "Boiler", "Dishwasher")
- Brand and model
- Serial number
- Manual or link (a web address, not an uploaded file)
- Photos of the model or the label
- Warranty until (date)
- Installed (year)
- Expected life (years). With the installed year, the app shows "Replace by {year}" and marks it red once that year has passed.
- Notes

Equipment can be linked to a maintenance task, so a service reminder shows the model it's for.

## Terms

- **Net income:** Income after tax, spread to a monthly figure. Yearly and quarterly income is divided over the months.
- **Costs:** What's due in the current month. Monthly costs, plus quarterly and yearly costs in the month they fall due. Loan payments are included. Savings are not.
- **Result:** Net income minus costs for the month.
- **Result after savings:** Result minus the monthly amounts going into savings. Pension is not counted.
- **Typical month:** The median of the costs due over the next 12 months. Used to colour the month figures.
- **Savings pot:** A named amount of shared money with an optional monthly top-up. Bank pots can pay for projects. Stocks and pension are kept apart and never pay for projects.
- **Free balance:** Total money in all accounts, minus bank pots and growth (stocks and pension). It is the money free to spend.
- **Safety margin:** A fixed amount kept aside from the savings pots, entered by hand. It is shown in red when there is less than the target.
- **Loan:** A debt with a balance on a given date, an interest rate, and an optional monthly amortisation. The current balance rolls forward from that date.
- **Part goal:** A milestone inside a project. It holds shopping-list items.
- **Planned budget:** The amount the project is meant to cost, entered by hand.
- **Cost (project):** The total of the prices of the project's items.
- **Priority:** The order projects are shown in. It doesn't affect any calculation.
- **Return (ROI):** The expected return on a project, as a percentage. Shown for information only.
- **Maintenance task:** A house task with a recurrence: once, every 2nd month, monthly, quarterly, half-yearly, yearly, or every 2, 3, 5, 6 or 10 years.
- **Owner:** The person a cost, saving or task belongs to: you, your partner, or shared. A shared cost has a percentage that is yours.

## Language

- The app is available in English and Swedish, and the user chooses in the app.
- This document is in English. Swedish text lives only in the app's translation files.

## Open questions

- Whether equipment photos are stored in the app or only as links.
- Whether the Lexicon should suggest a replacement model when an item is due.
