# Coverage against the NEXORA specification

Every section of the specification, with what is actually built and where it lives. Three
statuses only:

- **Working** — real, computed from the user's own data, and covered by tests.
- **Limited** — it works, with a ceiling that is stated on the screen itself.
- **Needs a server** — not built, and shown as not built. No fake version exists.

## The six systems

| System | Status | Where |
| --- | --- | --- |
| 1. Business Operating System | Working for the core modules, Limited for the rest | `app.js`, `app2.js` |
| 2. AI Intelligence System | Limited: a local engine, no model | `insights.js`, `app4.js` (AI screen) |
| 3. Operations Research & Optimization | Working: 12 models | `or.js`, `app3.js` |
| 4. Automation & Integration | Working for the local rule engine, Limited for the rest | `auto.js` (its own bundle) |
| 5. Personal Life Operating System | Working for the core, Limited for the rest | `app.js` (Personal) |
| 6. Intelligence & Ecosystem | Limited: BI, twin, prediction; the rest needs a server | `twin.js`, `app4.js` |

## 4. Business Operating System

| § | Module | Status | Notes |
| --- | --- | --- | --- |
| 4.1 | Command Center | Working | Every figure computed in `domain.js` |
| 4.2 | Company Management | Limited | One company record with owner/role fields; multi-company needs a server |
| 4.3 | CRM | Working | Customers, leads, staged pipeline, Customer 360 |
| 4.4 | Project Management | Working | List, overview, Gantt, tasks, and a dependency schedule computed locally: forward and backward pass over task deps, earliest start and finish, slack per task, the critical path, and a reported loop instead of a silent one. Templates, multi-project planning and team sharing need a server | domain.js (scheduleProject), app.js (Schedule tab), 24-project-schedule.js |
| 4.5 | Tasks & Workflow | Working | Full CRUD, filters, inline status |
| 4.6 | Finance & Accounting | Working for the ledger | Invoices, expenses, cash flow, collection rate, and a real double-entry ledger: every invoice posts receivable against revenue, every payment posts cash against receivable, every expense posts operating cost against cash. The trial balance, profit and loss and balance sheet are all derived from those postings, an entry that does not balance is refused, and the ledger screen loads as its own bundle. An editable chart of accounts, a tax engine and payment collection need a server | `ledger.js`, `app5.js`, `26-ledger.js`, `tests/run.js` (ledger block) |
| 4.7 | HR | Working for the register | Employees, departments, salaries, performance, a daily attendance register (check-in, check-out, hours worked, late arrivals, and absence computed against the working days in the range), and leave requests with approve or reject and a pro-rata accrued balance counted in working days. Friday and Saturday are the weekend. A payroll run with tax and insurance, and approvals between real signed-in users, need a server | `domain.js` (attendanceStats, leaveBalance, checkIn, decideLeave), `app6.js` (viewHR, its own bundle), `27-hr.js` |
| 4.8 | Inventory | Working for purchasing | Items, reorder points, stock value, EOQ and reorder point per item, a reorder plan that raises the suggested quantity to EOQ when the cost inputs exist, purchase orders drafted from that plan, and receiving that is the only path that moves stock (a second receive is refused). Warehouse transfers and outside supplier integrations need a server | `domain.js` (reorderPlan, receivePurchase), `app2.js` (purchase card), `25-purchases.js` |
| 4.9 | Operations Management | Needs a server | Process data comes from outside systems; the optimisation side is the OR centre |
| 4.10 | Documents & Knowledge | Limited | Working locally: a notes module with tags, pinning and full-text search over note bodies, kept in this browser, plus the global search over every record. The same limits as 13: no document upload, no file storage, no shared or indexed knowledge base - those need a server | `app4.js` (viewKnowledge), `app.js` (topbar search) |
| 4.11 | Communication & Collaboration | Needs a server | Needs accounts and messaging |
| 4.12 | Calendar & Scheduling | Working for local scheduling | A month view of task, invoice and project dates plus real appointments with a date, a start and an end. Two appointments on the same day may not overlap: the form refuses a clash instead of saving it, and the rule is one function shared by the screen and the tests. A shared calendar and Google Calendar sync need a server and accounts | `domain.js` (appointmentConflicts), `app7.js` (viewCalendar), `28-calendar.js` |
| 4.13 | Customer Portal | Needs a server | Needs accounts and access control |

## 5. AI Intelligence System

| § | Module | Status | Notes |
| --- | --- | --- | --- |
| 5.1 | AI Assistant | Limited | The question bar answers eleven real local queries; a model needs a key and a server |
| 5.2 | AI Analyst | Limited | Ten computed finding types with the numbers behind each |
| 5.3 | AI Planner | Needs a server | Needs a model |
| 5.4–5.7 | Sales, Operations, Knowledge agents, Agent workforce | Needs a server | Needs a model and background execution |
| 5.8 | AI Governance | Limited | Permissions gate every write locally; a server audit trail is not built |

## 6. Operations Research & Optimization

Working, each with inputs, method, result and assumptions on screen:

6.2 Linear programming (simplex, shadow prices by re-solve) · 6.3 Integer programming (0/1
knapsack, exact by dynamic programming) · 6.5 Dynamic programming (the knapsack solver) · 6.6
Game theory (zero-sum, mixed strategies by LP) · 6.7 Queuing (M/M/1) · 6.8 Inventory
optimisation (EOQ, reorder point, safety stock) · 6.9 Transportation · 6.10 Assignment
(Hungarian) · 6.11 Network optimisation (shortest path, maximum flow, minimum cut) · 6.12
Forecasting (trend, seasonality, MAPE) · 6.13 Simulation (Monte Carlo, seeded) · 6.14 Decision
theory (EMV, EVPI, minimax regret) · 6.15 Critical path · 6.17 Optimisation centre.

Not built: 6.4 non-linear programming, 6.16 the AI-plus-optimisation hybrid (needs a model).

## 7. Automation & Integration

| § | Module | Status | Notes |
| --- | --- | --- | --- |
| 7.1 | No-code automation studio | Working | A rule builder over the real data model: 8 conditions and 3 actions, each rule showing how many records it matches right now, a run log with created / changed / skipped, and a marker so a second run never duplicates. Background runs, scheduling and webhooks need a server |
| 7.2 | Workflow engine | Needs a server | Needs background execution |
| 7.3 | API platform | Needs a server | The seam is `API` in `api.js` |
| 7.4 | Webhooks & events | Needs a server | |
| 7.5 | Integrations | Needs a server | `API.listIntegrations()` returns an empty list on purpose |

## 8. Personal Life Operating System

Working: 8.1 dashboard, 8.2 tasks, 8.3 goals, 8.4 habits, 8.6 personal finance — on a store
separate from business data. Limited: 8.5 personal calendar (dates only), 8.8 personal
assistant (the same local engine). Not built: 8.7 learning and knowledge (needs storage).

## 9. Intelligence & Ecosystem

| § | Module | Status | Notes |
| --- | --- | --- | --- |
| 9.1 | Business Intelligence | Working | Segments, aging, funnel, ABC, collection rate |
| 9.2 | Process mining | Needs a server | Needs event logs |
| 9.3 | Predictive intelligence | Working | Forecast plus computed risk findings |
| 9.4 | Digital twin | Limited | A monthly cash-flow model with levers and printed assumptions, a lever-impact table and saved scenarios compared side by side. Stays Limited: the cost split is an assumption, with no seasonality or market data |
| 9.5 | Risk management | Working | A real register: likelihood x impact scoring, a 5x5 matrix, money exposure and computed bands, in its own bundle. Alerts when a risk changes need a server |
| 9.6 | Strategic planning | Needs a server | |
| 9.7 | Customer intelligence | Working | RFM scores and segments from invoices, a churn risk score (silence vs own rhythm, falling spend, overdue share), concentration and HHI, in its own bundle. Customers with no invoices are labelled as having no history. Alerts when a customer goes quiet need a server |
| 9.8–9.12, 9.14, 9.16–9.18 | Competitive intelligence, quality, contracts, procurement, innovation, global BI, industry intelligence, marketplace, ESG | Needs a server | Outside data and accounts |
| 9.13 | Business continuity | Limited | Own screen: data health check (row problems, duplicate ids), backup download with last-backup date, restore that inspects the file first, shows a per-collection change table and saves a safety copy before replacing anything; written recovery path. Stays Limited: no cloud or second-device copy, no scheduled backups (needs a server) | `contx.js`, `app11.js` |
| 9.15 | Multi-company & holding | Needs a server | The data model carries company and owner fields |

## 10–15. Platform systems

| § | System | Status | Notes |
| --- | --- | --- | --- |
| 10 | Users, companies, roles | Limited | Roles owner/admin/member/viewer. Team & roles screen: member list (labels, no login), act-as role preview kept on the device, permission table. The store enforces the role for form records, status changes, reset, import and restore; other screens are not checked yet (see docs/TEAM.md). Accounts, login and real security need a server |
| 11 | Security, privacy, trust | Limited | Data stays on the device, no secrets in the repo, full export/import; no encryption at rest and no authentication |
| 12 | Experience and design | Working | Design tokens from the spec, RTL/LTR, responsive, keyboard access, measured contrast |
| 13 | Search and knowledge | Limited | Global search over every record, plus a notes module with tags, pinning and full-text search over note bodies. Search inside uploaded documents and a shared knowledge base need a server |
| 14 | Notifications and alerts | Working | Computed alerts plus a notification store with read state |
| 15 | Subscriptions and services | Needs a server | Needs billing |

## Totals

- Working: 20 modules or systems.
- Limited: 8, each with its ceiling stated on screen and in `MODULE_STATE`.
- Needs a server: 16, each named as not built rather than mocked.

The honest summary: the business core, the operations-research engine, the local intelligence
layer and the personal space are real and tested. Everything that needs accounts, outside data
or a language model is named as missing, and `docs/SEAMS.md` says what a backend has to
implement to close it.

## Added after the spec: Story Mode

Story Mode was requested after the numbered list, so it is counted on its own and not in the totals above. Status: **Limited**. Components, links, merge (drag and drop and automatic), branches, writing box, timeline with layers (draggable bars) and a drawn stage preview, images, audio and a drawing pad on components (freehand, line, rectangle, ellipse, typed text, fill inside a closed outline, layers that can be added, hidden and deleted), versions, export and import of a whole story or parts, search, a library of 32 templates and per-story roles all work and are tested. Not built: audio recording or editing, richer drawing tools, and real multi-user. See `docs/STORY.md`. Code: `storyx.js`, `app12.js`.
