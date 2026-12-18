# Production roadmap

Proposed next steps; none are implemented. Sequence and effort need confirmation with the product owner.

1. **Validate the model with domain experts.** Review every default in `src/data` (realization factors, yields, labour hours, resale prices, sell-through, storage, reserve) against real recycler data; back-test on historical completed purchases.
2. **Backend and accounts.** Multi-user API, authentication, roles (buyer, manager, admin), company tenancy, audit log, server-side valuation to protect rules and supplier scores.
3. **Real integrations** behind the existing provider interfaces: vehicle recognition model, VIN decoding and registry checks (subject to each country's legal access rules), licensed commodity price feeds, used-parts marketplace data, FX rates.
4. **Converter data.** Licensed converter catalogue or assay results instead of illustrative PGM estimates.
5. **Compliance.** ELV depollution and certificate-of-destruction workflow per country, GDPR review of seller data, document retention.
6. **Translations.** Native-speaker review of LV/LT/ET; legal review of offer conditions per country.
7. **Hardening.** End-to-end and accessibility tests in real browsers, error monitoring, performance budgets, offline support for yard use, PDF generation server-side.
8. **Learning loop.** Use reconciliation data to propose (not auto-apply) rule updates with approval workflow.
