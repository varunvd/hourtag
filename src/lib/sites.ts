/**
 * The stores HourTag runs on out of the box. These become the extension's host permissions,
 * so keep the list short and explain any addition in the PR.
 */
export const STORE_MATCHES = [
  '*://*.amazon.com/*',
  '*://*.amazon.ae/*',
  '*://*.amazon.co.uk/*',
  '*://*.amazon.de/*',
  '*://*.amazon.in/*',
  '*://*.noon.com/*',
  '*://*.ebay.com/*',
  '*://*.ebay.co.uk/*',
  '*://*.ebay.de/*',
  '*://*.etsy.com/*',
];

/** Extra matches for local fixture pages, only in end-to-end test builds (HOURTAG_E2E=1). */
export const E2E_MATCHES = ['http://localhost/*', 'http://127.0.0.1/*'];
