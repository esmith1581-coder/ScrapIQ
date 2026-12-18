# Valuation model

All parameters are **illustrative defaults** (src/data) and editable in Settings. They need validation by recycling, metals-trading and finance experts.

## 1. Material value
For each material line of a component:

`value = quantity × yield × presence × localPrice`, with `localPrice = referencePricePerUnit × realizationFactor(country, material)`.

Reference prices come from the (simulated) market snapshot, converted from the quoted unit (USD/troy oz, USD/t, EUR/kWh…) to the line's unit. Presence = 1 if present, 0 if missing, `unverifiedPresenceProbability` (0.85) if unverified.

## 2. Part economics (resale-eligible components)
- `adjustedResale = baseResale × conditionPriceFactor × marketPriceFactor × partsPriceIndex × resaleMultiplier`
- `p = clamp(baseSellThrough × conditionSellFactor × marketSellFactor × sellThroughIndex × sellThroughMultiplier, 0, 0.95)`
- `marketPriceFactor` and `marketSellFactor` come from the country's parts-market profile, combining category demand and vehicle popularity into a demand score.
- `netFallback = materialValue − fallbackHandlingCost` (an unsold part is scrapped)
- `expectedPartRevenue = presence × (p × adjustedResale + (1 − p) × netFallback)`
- Part costs: removal labour (hours × country rate), processing, storage (units × rate × days-to-sale), sales handling (`p × (adjustedResale × 6 % + €4)`).
- `incremental = (expectedPartRevenue − partCosts) − (materialValue − scrapCosts)`

A component never counts both as a part and as scrap: parted components are removed from the residual hulk weight.

## 3. Strategies
- **Scrap:** all components recovered as material; hulk stored 5 days.
- **Hybrid:** components with `incremental ≥ €15` are parted; if the summed increment does not exceed the €25 set-up cost, nothing is parted (equivalent to scrap). Hulk stored 12 days.
- **Part-out:** every resale-eligible component is parted, labour × 0.8 (full dismantling efficiency), stripped-shell steel grade × 1.12, set-up €60, hulk stored 30 days.
- HV batteries with unverified condition are blocked from resale for safety.
- Strategies are ranked by risk-adjusted contribution; ties go to the simpler strategy (scrap, then hybrid, then part-out).

## 4. Financials (exact)
- `contribution = R − C − P`
- `margin = contribution / R` (null when R = 0)
- `riskAdjusted = contribution − U`
- `riskAdjustedMargin = riskAdjusted / R`
- `economicCeiling = max(0, R × (1 − m) − C − U)`

Fixture (tested): R 1500, C 300, P 600, m 20 %, U 50 → contribution 600, margin 40 %, risk-adjusted 550, risk-adjusted margin 36.67 %, max price 850.

## 5. Uncertainty
`spread = Σ(componentValue × componentUncertainty) + residual × 0.08 + costs × 0.08`; reserve `U = spread × 0.5`. The range is contribution ± spread. It is a planning allowance from configured assumptions, not a statistical interval.

## 6. Policy ceiling
`policyCeiling = clamp(economicCeiling × (1 − countryDeduction) × (1 + supplierAdjustment) − supplierFixedDiscount, 0, countryCap)`

## 7. Confidence (indicative, 0–100)
`100 × (0.20 × recognition + 0.40 × verification + 0.15 × completeness + 0.25 × valueCertainty)`. Not a calibrated probability.

## 8. Decision status
1. Best strategy not viable → **not recommended**
2. Confidence < 40 → **insufficient information**
3. Asking > policy ceiling → **negotiate** if within 25 % above the ceiling, otherwise **not recommended**
4. HV battery unverified, unverified components worth more than €150, or asking price above the country inspection threshold → **inspection**
5. Otherwise → **recommended**
