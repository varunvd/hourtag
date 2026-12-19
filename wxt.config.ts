import { defineConfig } from 'wxt';
import { E2E_MATCHES } from './src/lib/sites';

// End-to-end test builds also run on local fixture pages; they go to a separate folder
// so they can never end up in a store zip.
const e2e = process.env.HOURTAG_E2E === '1';

// One codebase, three stores: Chrome and Edge (MV3) and Firefox (MV3).
export default defineConfig({
  srcDir: 'src',
  outDir: e2e ? 'dist-e2e' : 'dist',
  manifestVersion: 3,
  manifest: ({ browser }) => ({
    name: 'HourTag',
    // Same text as the short description in launch/store-listings.md (checked by a test).
    description:
      "See every price in hours of your life: how long you'd work to pay for things on shopping sites. No account, no tracking.",
    // storage: pay and prefs, locally. activeTab: lets the popup read the current site's name.
    // scripting: runs HourTag on shops the user switches on, one site at a time.
    permissions: ['storage', 'activeTab', 'scripting'],
    // Asked for only when the user clicks "Enable on this site", and only for that site.
    optional_host_permissions: ['https://*/*', 'http://*/*'],
    action: { default_title: 'HourTag' },
    ...(browser === 'firefox'
      ? {
          browser_specific_settings: {
            gecko: {
              id: 'hourtag@varunvd.github.io',
              strict_min_version: '142.0',
              // HourTag collects nothing; AMO requires this to be declared.
              data_collection_permissions: { required: ['none'] },
            },
          },
        }
      : {}),
  }),
  hooks: {
    'build:manifestGenerated': (_wxt, manifest) => {
      if (!e2e) return;
      for (const cs of manifest.content_scripts ?? []) cs.matches?.push(...E2E_MATCHES);
      manifest.host_permissions = [...(manifest.host_permissions ?? []), ...E2E_MATCHES];
    },
  },
  zip: {
    artifactTemplate: 'hourtag-{{version}}-{{browser}}.zip',
    sourcesTemplate: 'hourtag-{{version}}-sources.zip',
    // The sources zip is for store reviewers: extension code only, no site or launch images.
    excludeSources: [
      'marketing/**',
      'site/**',
      'launch/**',
      'dist-site/**',
      'dist-e2e/**',
      'test-results/**',
    ],
  },
});
