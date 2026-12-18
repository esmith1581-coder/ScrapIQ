# ScrapIQ: Vehicle Recovery Intelligence

*Powered by DevSlate.* Functional prototype of a purchasing and valuation tool for end-of-life vehicle recyclers in the Baltic market (Latvia, Lithuania, Estonia, EUR).

> **Prototype.** Vehicle recognition, VIN lookup, commodity prices, used-parts demand and the Copilot are **simulated**. All vehicles, VINs, companies and suppliers are fictional. Financial assumptions are illustrative and need validation by recycling and finance experts before any real use. This is not production software.

## What it does

1. **Identify** a vehicle by simulated photo recognition, simulated VIN scan, or manual VIN entry, and confirm or correct its identity.
2. **Inspect** 15 components on an interactive vehicle diagram (hotspots) and set presence and condition (7 conditions).
3. **Decide**: compare scrap recovery, hybrid recovery and full part-out; get the maximum purchase price, the policy-adjusted ceiling, a decision status, warnings, a low/base/high range and an indicative confidence score.
4. **What-if**: change price, margin, labour, commodity prices, battery value, resale prices, sell-through, storage, transport and reserve; save scenarios.
5. **Markets**: simulated commodity feed with scenarios, pause/refresh/reset and history ranges; used-parts demand table; LV/LT/EE country profiles.
6. **Transactions**: create a supplier offer (no confidential internal figures), print it or save it as PDF, move it through offered / negotiating / accepted / rejected / expired / cancelled, record actual recovery results, and reconcile against the frozen baseline.
7. **Copilot** (simulated, local): answers 12 kinds of questions using the valuation engine; hypothetical scenarios can be sent to What-if.
8. **Settings**: company, financial rules, country policies, suppliers, valuation assumptions, demo mode with confirmed resets and a 12-step guided demo.

Interface languages: English, Latvian, Lithuanian, Estonian. The LV/LT/ET texts are machine-assisted drafts and **need review by native speakers**. Dark and light themes. Mobile-first layout with a bottom navigation bar on phones and a sidebar on desktop.

## Run it

Requires Node.js 18+ (developed with Node 22).

```bash
npm install
npm run dev        # development server
npm test           # unit and workflow tests (vitest)
npm run typecheck  # TypeScript, strict
npm run build      # typecheck + production build into dist/
npm run preview    # serve the production build
```

The build is fully static (hash routing, relative asset paths) and can be served from any static host or opened from a sub-path. Data is stored in the browser's `localStorage` only; Settings → Demo → *Reset demo data* restores the seeded records.

## Stack

React 18, TypeScript (strict), Vite 5, Tailwind CSS 3, Lucide icons, Recharts, React Router 6 (HashRouter), Zustand (with versioned, validated persistence), Vitest. No backend, no external API calls, no secrets.

## Documentation

- [Product specification](docs/PRODUCT_SPECIFICATION.md)
- [Architecture](docs/ARCHITECTURE.md)
- [Valuation model](docs/VALUATION_MODEL.md)
- [Demo script](docs/DEMO_SCRIPT.md)
- [Production roadmap](docs/PRODUCTION_ROADMAP.md)
- [Assumptions and limitations](docs/ASSUMPTIONS_AND_LIMITATIONS.md)
