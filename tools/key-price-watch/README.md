# Keywatch game price desk

Private dashboard with game-name search and aggregated Eneba, Gamivo, Kinguin, K4G, and Instant Gaming offers. Existing manual URL watchlists remain available.

## Run and verify

Requires Node 22 or later, with no dependencies.

- `npm run dev`: local dashboard at http://localhost:4319
- `npm test`: dedicated parser, URL validation, and API validation tests
- `npm run build && npm run validate`: deployable Worker at `dist/server/index.js`

## Data flow

The browser requests `/api/search?q=…` to find titles, then `/api/offers?slug=…` to load an explicit selection. Exact name matches open automatically. The Worker reads KrakenKeys' public search response and public game-page data, filters to the five requested stores, and validates outbound product links against the store's host. No account, API key, subscription, or purchase is required.

This is aggregation through KrakenKeys, not five direct retailer API integrations. The public data format is not a versioned API and may change. Failed upstream requests produce explicit errors. Zero offers means no available listing in this source, not proof of no retailer stock. Data is cached for five minutes with upstream requests spaced by at least 1.1 seconds per Worker isolate. Source prices default to GBP and Europe. Each offer retains its own source update timestamp, currency, edition, region, and product type. We perform no exchange-rate conversion.

The displayed estimated total is the source's `final_price` (or its base price when absent). The base price and supplied coupon code are shown separately. Fees, coupon eligibility, subscriptions, checkout totals, and activation restrictions must be verified at the retailer. Retailer URLs may retain KrakenKeys affiliate tags. Product metadata and prices are not independently certified by Keywatch.

Saved offers use browser local storage (`keywatch-v1`); there is no shared database or background scheduler. Save visible offers to the watchlist, refresh on demand, and export CSV. Previously saved manual entries remain available. Aggregated saved offers refresh via the source instead of retailer HTML scraping.
