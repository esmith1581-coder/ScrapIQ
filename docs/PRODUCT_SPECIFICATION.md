# Product specification (as implemented)

This document records what the prototype implements against the ScrapIQ product brief. Items the brief requires that are simulated are marked *(simulated)*.

## Users and goal
Purchasing staff and managers at vehicle recycling companies in LV/LT/EE who must decide quickly whether to buy an end-of-life vehicle, at what maximum price, and how to recover value from it.

## Core workflow
| Step | Screen | Notes |
|---|---|---|
| Identify | New valuation | Photo flow with 5 analysis stages *(simulated)*, demo photo sets, VIN camera *(simulated read; real camera preview if permitted)*, demo VIN plates, manual VIN with format validation (17 chars, no I/O/Q). |
| Confirm | New valuation | Editable identity fields, identification method and confidence *(simulated)*, list of unverified fields, seller asking price. |
| Inspect | Valuation → Inspection | SVG vehicle diagram per body style with hotspots, damage overlays and missing-part markers; component list; per-component presence, condition, material lines, resale, sell-through, time to sale, removal labour, hybrid route and reason; converter PGM override. |
| Decide | Valuation → Decision | Decision status and description, max purchase price, economic and policy ceilings, headroom, five decision checks, warnings, three-strategy comparison and charts, hybrid component table, range, confidence breakdown, break-even, country comparison, formula breakdown. |
| What-if | Valuation → What-if | 14 sliders in 4 groups, best/worst presets, modified-count, recommendation-change flag, save/load scenarios, apply to valuation (confirmed). |
| Offer | Create purchase offer | Supplier, price, validity, standard and custom conditions; internal guidance shown only to the user; supplier document whitelist; print/PDF. |
| Transact | Transactions | Lifecycle with timeline; accepting freezes a financial baseline. |
| Recover | Transaction detail | Stage, per-component recovered/sold/actual revenue, actual costs, variance reasons, lessons. |
| Reconcile | Transaction detail | Estimated vs actual revenue, costs, contribution, margin; component errors; model feedback suggestions (never applied automatically). |

## Decision statuses
`recommended`, `inspection`, `negotiate`, `insufficient_info`, `not_recommended`. Rules are in [VALUATION_MODEL.md](VALUATION_MODEL.md).

## Demo content
Eight fictional vehicles, each reaching its intended outcome through the engine (checked by tests):

| Vehicle | Intended outcome |
|---|---|
| VW Passat B7 2.0 TDI estate | Hybrid, recommended |
| Toyota Prius 1.8 hybrid | Scrap, recommended |
| BMW 320d F30 | Part-out, recommended |
| VW Golf VI 1.4 TSI (engine fault) | Scrap, recommended |
| Tesla Model 3 SR+ | Hybrid, inspection (HV battery unverified) |
| Mercedes-Benz Sprinter 316 CDI | Hybrid, recommended |
| Škoda Octavia III (front impact) | Scrap, inspection |
| Opel Astra J (stripped) | Scrap, negotiate |

Seeded records: six transactions (two completed: one positive, one negative variance; one accepted in processing; one offered; one negotiating; one rejected), one saved valuation and one draft.

## Non-functional
Mobile-first responsive layout, dark/light themes, four languages, keyboard focus states, focus-trapped dialogs, skip link, reduced-motion support, print stylesheet for offers, persisted state with schema versioning and validation, confirmation for every destructive reset.
