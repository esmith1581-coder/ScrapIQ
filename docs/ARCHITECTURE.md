# Architecture

Single-page React application with no backend. All logic runs in the browser.

```
src/
  types/domain.ts           Domain types (vehicle, component, rules, profiles, valuation, transaction…)
  domain/                   Pure helpers: units, component catalogue, parts-market lookup
  data/                     Default rules, LV/LT/EE country profiles, suppliers, fictional company,
                            simulated commodity base prices & scenarios, 8 demo vehicles, seed records
  services/
    valuation-engine/       runValuation(): materials, parts, strategies, financials, ceilings (pure)
    recommendation-engine/  recommend(), confidenceScore() (pure)
    market-simulation/      Deterministic seeded price feed (mulberry32), history, snapshots
    transactions/           Offer creation, supplier-document whitelist, baseline capture, variance
    copilot/                Intent detection (EN/LV/LT/ET), answers computed by re-running the engine
    persistence/            localStorage adapter with in-memory fallback, schema version, issue reporting
  integrations/             Provider interfaces + simulated implementations (recognition, VIN, market)
  i18n/                     translate(), formatters, en/lv/lt/et dictionaries (type-checked key parity)
  store/                    Zustand stores: prefs, settings, market, valuations, transactions, copilot, ui
  components/               UI kit, layout shell, vehicle illustration, charts, Copilot panel
  features/                 Screens: dashboard, identification, inspection, valuation, markets,
                            transactions, settings, demo
  app/                      Routes (HashRouter), error boundary, 404
  tests/                    Vitest: engine, workflow, i18n and persistence
```

## Key design decisions
- **One deterministic engine.** Every number on screen (inspection, decision, what-if, Copilot, offer guidance, country comparison) comes from `runValuation()` with a `ValuationInput`. Copilot answers re-run the engine on a copy of the input and never mutate the active valuation.
- **Drafts vs saved valuations.** Drafts are built from live settings and the live market. Saving freezes the rules, country profile, supplier and a market snapshot inside the valuation; later settings changes do not alter it. Reopening as draft is explicit and confirmed.
- **Frozen baselines.** Accepting a purchase stores a `FinancialBaseline` on the transaction. Reconciliation compares actuals against that baseline only.
- **Supplier confidentiality by construction.** The supplier document is built by a whitelist function (`buildSupplierOffer`); tests assert that no internal metric keys or values appear in it.
- **Simulation behind interfaces.** Recognition, VIN decoding and market data sit behind provider interfaces in `src/integrations`, so real services can replace them without UI changes.
- **Static hosting.** Hash routing and `base: './'` allow serving from any path without server rewrites.
- **Persistence safety.** Each store is versioned; invalid or outdated stored data is discarded and reported to the user with a toast, and the app falls back to seeded demo data.
