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
| 3. Operations Research & Optimization | Working: the whole engine, 15 of its 17 modules | `or.js`, `app3.js` |
| 4. Automation & Integration | Working for the local rule engine, Limited for the rest | `auto.js` (its own bundle) |
| 5. Personal Life Operating System | Working for the core, Limited for the rest | `app.js` (Personal) |
| 6. Intelligence & Ecosystem | Limited: BI, twin, prediction, the nonlinear models; the rest needs a server | `twin.js`, `app4.js` |

## 4. Business Operating System

| § | Module | Status | Notes |
| --- | --- | --- | --- |
| 4.1 | Command Center | Working | Every figure computed in `domain.js` |
| 4.2 | Company Management | Working | Several companies on one device, each with its own dataset (customers, projects, tasks, invoices, expenses, inventory, notes) stored under its own key; add, rename, open and delete from the Companies screen, the open company drives the header and every screen, the last company cannot be deleted, and a backup carries every company and restores them. The personal space belongs to no company and stays with the user. Ceiling: these companies live on this device only; real accounts and a team sharing one company need a server |
| 4.3 | CRM | Working | Customers, leads, staged pipeline, Customer 360 |
| 4.4 | Project Management | Working | List, overview, Gantt, tasks, and a dependency schedule computed locally: forward and backward pass over task deps, earliest start and finish, slack per task, the critical path, and a reported loop instead of a silent one. Templates, multi-project planning and team sharing need a server | domain.js (scheduleProject), app.js (Schedule tab), 24-project-schedule.js |
| 4.5 | Tasks & Workflow | Working | Full CRUD, filters, inline status |
| 4.6 | Finance & Accounting | Working for the ledger | Invoices, expenses, cash flow, collection rate, and a real double-entry ledger: every invoice posts receivable against revenue, every payment posts cash against receivable, every expense posts operating cost against cash. The trial balance, profit and loss and balance sheet are all derived from those postings, an entry that does not balance is refused, and the ledger screen loads as its own bundle. An editable chart of accounts, a tax engine and payment collection need a server | `ledger.js`, `app5.js`, `26-ledger.js`, `tests/run.js` (ledger block) |
| 4.7 | HR | Working for the register | Employees, departments, salaries, performance, a daily attendance register (check-in, check-out, hours worked, late arrivals, and absence computed against the working days in the range), and leave requests with approve or reject and a pro-rata accrued balance counted in working days. Friday and Saturday are the weekend. A payroll run with tax and insurance, and approvals between real signed-in users, need a server | `domain.js` (attendanceStats, leaveBalance, checkIn, decideLeave), `app6.js` (viewHR, its own bundle), `27-hr.js` |
| 4.8 | Inventory | Working for purchasing | Items, reorder points, stock value, EOQ and reorder point per item, a reorder plan that raises the suggested quantity to EOQ when the cost inputs exist, purchase orders drafted from that plan, and receiving that is the only path that moves stock (a second receive is refused). Warehouse transfers and outside supplier integrations need a server | `domain.js` (reorderPlan, receivePurchase), `app2.js` (purchase card), `25-purchases.js` |
| 4.9 | Operations Management | Working | Its own screen and bundle: documented procedures with a standard time per step, recorded runs (date, units, minutes per step, and a quality check per step with the units found defective there), and every figure computed from those records — average minutes per step with its share of the time and the bottleneck named, time per unit, throughput, defect rate with a band, actual against standard per unit, hours consumed, and improvement suggestions that each print the number that fired them. A run recorded before the checklist existed still counts its single defect number. Ceiling: a live feed from machines or sensors, and supplier quality data (which needs supplier records), need a server | `opsx.js`, `app19.js` |
| 4.10 | Documents & Knowledge | Working | A notes module with tags, pinning and full-text search over note bodies, plus a documents screen in its own bundle: text files (txt, md, csv, json) are read on the device, kept in the business store with a size cap (200,000 characters each, 40 files), linked to a note, carried in the backup, and searched by a word inside the text from the screen and from the global search. PDF and Word files need a parser and are refused rather than faked; a shared knowledge base across devices needs a server, and the screen says so |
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
| 5.8 | AI Governance | Working | Two real parts on the device. Permissions: every write reaches storage through one point, so the acting role is enforced for every screen, including screens that change the data directly (a refused write is thrown away and the last saved document is put back). The change log: every create, update and remove on any record is recorded with its time, the collection, the record and the fields that changed, and the roles screen reads it — totals by kind, the busiest collection, and the newest 30 events with their times. The local engine's policy is stated on the screen: no model is called and no data leaves the device. Ceiling: a prompt and data-flow log for a model needs a model, a tamper-evident external audit trail and per-user attribution need accounts and a server, and none of that is mocked | `teamx.js` (TMGOV), `store.js`, `app13.js` |

## 6. Operations Research & Optimization

Every model has inputs, a method, a result and its assumptions on screen, and each one is a
pure function in `or.js` with node tests behind it.

| § | Module | Status | Notes |
| --- | --- | --- | --- |
| 6.1 | Optimization engine | Working | The solver library in `or.js`: pure functions, no page access, covered by the node tests |
| 6.2 | Linear programming | Working | Simplex, shadow prices by re-solve |
| 6.3 | Integer programming | Working | 0/1 knapsack, exact by dynamic programming |
| 6.4 | Nonlinear programming | Working | A real solver on the device in `nlpx.js`: central-difference gradient, projected gradient with an Armijo line search, a quadratic penalty outer loop, and a simplex projection for the budget simplex. Three built-in models, each checked against its closed form in the tests: the price that maximises revenue on a linear demand curve under a capacity ceiling, a budget spent across items with diminishing returns, and the least risky mix across assets (with a KKT check and a constraint violation reported). Plus the user's own model: an expression compiler for x1 to x8 with + - * / ^, parentheses and sqrt, exp, log, abs, min and max, minimised over a box with an optional ceiling on the sum, and an unreadable expression named as such instead of returning a number. Every result shows the solver's status, violation and iterations. Ceiling: small problems (up to 6 variables in your own model) with a numerical gradient, and only a box plus a sum ceiling as constraints; larger problems, higher precision or general constraints need a numerical library or a service on a server | `nlpx.js`, `app25.js` |
| 6.5 | Dynamic programming | Working | The knapsack solver |
| 6.6 | Game theory | Working | Zero-sum games, mixed strategies by LP |
| 6.7 | Queuing theory | Working | M/M/1 |
| 6.8 | Inventory optimization | Working | EOQ, reorder point, safety stock |
| 6.9 | Transportation models | Working | A cost table to an optimal plan |
| 6.10 | Assignment models | Working | Hungarian method |
| 6.11 | Network optimization | Working | Shortest path, maximum flow, minimum cut |
| 6.12 | Forecasting | Working | Trend and seasonality, with the error measured by MAPE |
| 6.13 | Simulation | Working | Monte Carlo, seeded so a run repeats |
| 6.14 | Decision theory | Working | EMV, EVPI, minimax regret |
| 6.15 | Project scheduling & critical path | Working | Forward and backward pass over task dependencies |
| 6.16 | AI + operations research | Needs a server | Needs a model |
| 6.17 | Optimization & decision centre | Working | The screen that runs every model and shows method and assumptions next to the result |

## 7. Automation & Integration

| § | Module | Status | Notes |
| --- | --- | --- | --- |
| 7.1 | No-code automation studio | Working | A rule builder over the real data model: 8 conditions and 3 actions, each rule showing how many records it matches right now, a run log with created / changed / skipped, and a marker so a second run never duplicates. Background runs, scheduling and webhooks need a server |
| 7.2 | Workflow engine | Working | Own screen and its own bundle: a workflow is an ordered list of steps over one record, each step with its own condition (equals, not equal, greater, less, has a value). Step kinds: create a task (the title fills from the record), assign an owner, notify, set a field, and an approval that holds the run and names who decides it. A run records every step with its outcome and the reason a step was skipped or failed, stops or carries on after a failure, retries a failed step (and the steps that were skipped only because of it), never runs a step that already succeeded twice, and an approval decided by the person running it finishes or rejects the run. The tasks a run produces are added to the real task list once, handed to the owner the run set. A workflow can carry a schedule (every day, or every N days at a time), checked when the app opens, so a due workflow runs by itself the first time the app is open after its time, and the screen shows the next run. An approvals inbox lists every run holding for a decision with who it names. Ceiling: the schedule is checked while the app is open, so nothing runs while the app is closed, an approval is decided on this device, nobody outside it is notified, and approvals between real signed-in people and webhooks need a server | `wfx.js`, `app23.js` |
| 7.3 | API platform | Needs a server | The seam is `API` in `api.js` |
| 7.4 | Webhooks & events | Needs a server | |
| 7.5 | Integrations | Needs a server | `API.listIntegrations()` returns an empty list on purpose |

## 8. Personal Life Operating System

A second store, separate from the business data: nothing here mixes with the company records,
and the backup carries both.

| § | Module | Status | Notes |
| --- | --- | --- | --- |
| 8.1 | Personal dashboard | Working | On the personal store |
| 8.2 | Personal tasks | Working | Same CRUD, filters and tests as the business task module |
| 8.3 | Goals & planning | Working | On the personal store |
| 8.4 | Habit management | Working | On the personal store |
| 8.5 | Personal calendar | Working | A month grid that starts on Saturday, events with a date and a start and end time, clash detection marked on the day and on the month, a day agenda that also lists the personal tasks due that day, and moving an event a day. Events live in the personal store and travel in the backup. A reminder that fires while the app is closed needs a server, and the screen says so |
| 8.6 | Personal finance | Working | On the personal store, separate from the business ledger |
| 8.7 | Learning & knowledge | Working | Own screen and bundle in the personal store: study plans made of topics with an estimated number of hours and a target date, learning notes with a topic and tags, resources with a type (book, course, video, article) and a link, and skills with a current level and a level being aimed at. Spaced repetition on every topic: a short SM-2 that takes a grade (forgot, hard, good, easy), grows the interval from 1 to 6 days and then by the topic's own ease factor (clamped 1.3 to 2.8), resets to today on a forgot, and writes the next review date back on the topic. The screen shows what is due today, what falls in the next seven days, how many are mastered (interval of 21 days or more) and how many are scheduled, and grades a due topic in one press. Computed from those records: plan progress, hours left, days to the target date, and suggestions. Ceiling: pulling courses from outside platforms, shared study groups and reminders that arrive on their own need a server | `learnx.js`, `app21.js` |
| 8.8 | Personal AI assistant | Limited | The same local engine as 5.1, on personal data; a model needs a server |

## 9. Intelligence & Ecosystem

| § | Module | Status | Notes |
| --- | --- | --- | --- |
| 9.1 | Business Intelligence | Working | Segments, aging, funnel, ABC, collection rate |
| 9.2 | Process mining | Working | A real event log on the device: the store writes one timestamped event for every record created, updated (with the changed fields) or removed, capped at 2000, carried in the backup. A log from another system is imported from a CSV (case, activity, time, optionally who did it; Arabic or English headers; a row with no readable time is skipped and counted, and a missing column is named instead of guessed) and becomes events in the same log. The screen reads all of it and reports the real paths as variants with their share and cycle time (average and median), the wait between consecutive activities with the slowest transitions first, rework (a step repeated on the same record), records that never moved again after 7 days, improvement opportunities computed from those numbers only, and a conformance check that compares every workflow run with the steps its definition lays out in order (a clean run finished every step as defined; a skipped, failed, waiting or rejected step is a deviation of its kind). Ceiling: a live feed from the source system instead of a file, and several people reading the same analysis at once, need a server | `minex.js`, `app24.js` |
| 9.3 | Predictive intelligence | Working | Forecast plus computed risk findings |
| 9.4 | Digital twin | Working | A monthly cash-flow model in its own bundle with the assumptions printed on the screen, not hidden. Levers: price, volume growth, expenses, the share of open receivables collected, plus the structure levers the specification names - new hires at a monthly cost that defaults to the average of the user's own salaries, a branch with its own monthly cost and revenue, a supplier cost change, and a one-month disruption with its own revenue loss and cost spike. Two things are estimated from the user's own months instead of assumed: the share of each expense category that moves with collected revenue (the slope of that category against monthly revenue, clipped 0..1, printed per category) and a seasonality index for each calendar month (flat, and said so, until there are twelve months of revenue). Every result is computed from those records; the model with the structure levers at zero and no seasonality gives exactly the plain four-lever result, which the tests check. Ceiling: no market data, taxes or competition, and the result is an estimate for a first decision rather than a forecast | `twin.js`, `twinx.js`, `app10.js` |
| 9.5 | Risk management | Working | A real register: likelihood x impact scoring, a 5x5 matrix, money exposure and computed bands, in its own bundle. Alerts when a risk changes need a server |
| 9.6 | Strategic planning | Working | Its own screen and bundle: the vision and the plan window, weighted objectives, KPIs with a baseline, a target, a direction and a current value that either is typed or is pulled from the platform's own records (collected revenue, invoiced, expenses, net, what customers owe, customer count, weighted pipeline, tasks done by due date, stock value at cost, each labelled on screen as live or as a reading of today), annual plans with a budget and a focus per year and what the year actually carries computed from the initiatives that end in it, annual KPI targets per year with the gap against the live value, initiatives with an owner, a budget, what was spent and a percent done. Computed from those records: each KPI's progress from baseline to target, its status against the pace the plan window implies, each objective's weighted progress, the plan's progress over the measurable objectives, the remaining gap in the KPI's own unit and as a share of the distance, budget used and overruns, annual gaps and years whose initiatives cost more than their budget, and a review that names behind, achieved, no-value, over-budget, late, unlinked and annual findings with the count behind each. Ceiling: values are pulled from this device's records, not from outside systems (accounting, a store, a CRM), and several people cannot plan together on one plan | `stratx.js`, `app20.js` |
| 9.7 | Customer intelligence | Working | RFM scores and segments from invoices, a churn risk score (silence vs own rhythm, falling spend, overdue share), concentration and HHI, in its own bundle. Customers with no invoices are labelled as having no history. Alerts when a customer goes quiet need a server |
| 9.8–9.12, 9.14, 9.16–9.18 | Competitive intelligence, quality, contracts, procurement, innovation, global BI, industry intelligence, marketplace, ESG | Needs a server | Outside data and accounts |
| 9.13 | Business continuity | Working | Own screen: data health check (row problems, duplicate ids), backup download with last-backup date, restore that inspects the file first, shows a per-collection change table and saves a safety copy before replacing anything, and rolling local snapshots kept in this browser - one taken automatically a day, four kept, each with its time, size and record count, restorable in place (a snapshot is taken of the current data first) or deletable. A dataset larger than the browser storage is refused with the reason instead of a quota error. A written recovery path is on the screen. Ceiling: a copy in the cloud or on a second device, and backups that run while the platform is closed, need a server | `contx.js`, `app11.js` |
| 9.15 | Multi-company & holding | Working | Own screen in its own bundle over every company on the device: collected revenue, expenses, net, receivables, overdue, customers, open tasks, projects, stock and headcount per company, the group totals, each company's share of collected revenue, a concentration index (HHI) over those shares, and findings (a company with no records, one that spends more than it collected, expenses with no revenue, money past due with its share of what is owed, a company carrying most of the group, a concentrated group, a loss at group level). A consolidated statement built from the same company datasets: one income statement with collected revenue, expenses by category with each category's share, net and margin, each company's contribution to the group net, receivables split into current and past due with the past-due share, and stock value at cost. Reading another company's dataset goes through the store, so the numbers come from the same records the company screens use. Ceiling: shared accounts with per-company permissions, inter-company closing with eliminations, and statements signed off by an outside accountant need a server | `holdx.js`, `app22.js` |

## 10–15. Platform systems

| § | System | Status | Notes |
| --- | --- | --- | --- |
| 10 | Users, companies, roles | Working | Roles owner/admin/member/viewer, each with the permissions it carries. Team & roles screen: the member list (labels, no login), an act-as role preview kept on the device, and the permission table. Enforcement is real and central: the store refuses a write from a role that cannot write, and every write reaches disk through one point, so a screen that changes the data directly is stopped there too and the last saved document is put back. Reads are filtered by company, and records are stamped with company, owner and the role that wrote them. Ceiling: no accounts, no login, no passwords and no real security, because those need a server; the act-as switch is a preview and anyone using this browser can switch it back | `tenancy.js`, `store.js`, `app4.js` |
| 11 | Security, privacy, trust | Limited | Data stays on the device, no secrets in the repo, full export/import; no encryption at rest and no authentication |
| 12 | Experience and design | Working | Design tokens from the spec, RTL/LTR, responsive, keyboard access, measured contrast |
| 13 | Search and knowledge | Working | A central search screen in its own bundle over customers, leads, projects, tasks, invoices, expenses, employees, inventory, knowledge notes, document text, purchases, risks, stories, team members and the personal side, grouped by category, with category filters and counts, a work/personal scope switch, type-ahead suggestions taken from real titles, Ctrl+K from any screen, and a hit that names its source module and links to it. Matching is local: Arabic/English normalisation, a synonym table that links the two languages, and prefix matching. Records are filtered by company and by the acting role's read permission, and the screen states the ceiling: no server index, no meaning-based (embedding) search, and contracts, suppliers and reports are real records with their own schemas registered from the search bundle, added through the platform form, listed on the search screen, saved in the same local store and change log, included in the backup, and searchable by both languages. The remaining ceiling is stated on screen: no server index and no meaning-based (embedding) search, so "semantic" means the same word or a known synonym. Tests: 19 unit + 24 UI |
| 14 | Notifications and alerts | Working | A notifications screen in its own bundle over the twelve kinds the specification names: overdue tasks, appointment reminders, late and at-risk projects, approvals needed, overdue invoices, stock below the reorder point, high risks (likelihood x impact), automation events and failed workflows work on the device; analytics results, AI recommendations and security alerts are named on screen as needing a server or a model. Every alert carries a kind and a priority, the list is grouped and sorted, and the reader chooses which kinds are on, the lowest priority worth showing, which channel (in-app only; email and push need a server) and can mute a single alert. Read state is stored, so it survives a reload; the shell bell keeps showing the core alerts unfiltered and the screen says so. Tests: 18 unit + 16 UI |
| 15 | Subscriptions and services | Working | A plans screen in its own bundle with the five plans the specification names (Starter, Professional, Growth, Business, Enterprise) and what each one sets: members, companies, included modules, storage, AI agents, optimisation depth, integrations, reports, support and security. The plan is stored with the data and the limits are enforced: adding a member or a company past the limit is refused with the reason, a module outside the plan is marked in the navigation and refuses to open, and the plans screen lists what is left out. A usage panel reads the real consumption from the data on the device - members, companies, the modules the plan includes and the size of the stored data - against the plan's own limits, with the meters that are full or over named. Ceiling: charging, subscription invoices and seat-based billing need a server and the screen says so instead of showing a fake checkout | `plansx.js`, `app18.js` |

## Totals

Counted over the 75 numbered modules in the specification (sections 4 to 9, then the platform
systems 10 to 15). `python3 docs/count_coverage.py` derives these numbers from the tables above,
`--check` fails if they drift from it, and the build runs that check.

- Working: 51 modules (68%).
- Limited: 4, each with its ceiling stated on screen and in `MODULE_STATE`.
- Needs a server: 20, each named as not built rather than mocked.

Separately, the app has 37 entries in `MODULE_STATE`, one per screen or area, and each one
states its own status on the screen itself: 25 complete and 12 limited. That is a per-screen
count, not the per-module count above.

The honest summary: the business core, the operations-research engine, the local intelligence
layer and the personal space are real and tested. Everything that needs accounts, outside data
or a language model is named as missing, and `docs/SEAMS.md` says what a backend has to
implement to close it.

## Added after the spec: Story Mode

Story Mode was requested after the numbered list, so it is counted on its own and not in the totals above. Status: **Limited**. Components, links, merge (drag and drop and automatic), branches, writing box, timeline with layers (draggable bars) and a drawn stage preview, images, audio and a drawing pad on components (freehand, line, rectangle, ellipse, typed text, fill inside a closed outline, layers that can be added, hidden and deleted), versions, export and import of a whole story or parts, search, a library of 32 templates and per-story roles all work and are tested. Not built: audio recording or editing, richer drawing tools, and real multi-user. See `docs/STORY.md`. Code: `storyx.js`, `app12.js`.
