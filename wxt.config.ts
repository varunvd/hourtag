import { defineConfig } from 'wxt';

// One codebase, three stores: Chrome and Edge (MV3) and Firefox (MV3).
// Permissions are kept to the minimum; store host access is added per adapter in later milestones.
export default defineConfig({
  srcDir: 'src',
  outDir: 'dist',
  manifestVersion: 3,
  manifest: ({ browser }) => ({
    name: 'HourTag',
    description: 'See every price in hours of your life.',
    // storage: pay and prefs, locally. activeTab: lets the popup read the current site's name.
    permissions: ['storage', 'activeTab'],
    action: { default_title: 'HourTag' },
    ...(browser === 'firefox'
      ? {
          browser_specific_settings: {
            gecko: {
              id: 'hourtag@varunvd.github.io',
              strict_min_version: '140.0',
              // HourTag collects nothing; AMO requires this to be declared.
              data_collection_permissions: { required: ['none'] },
            },
          },
        }
      : {}),
  }),
  zip: {
    artifactTemplate: 'hourtag-{{version}}-{{browser}}.zip',
    sourcesTemplate: 'hourtag-{{version}}-sources.zip',
  },
});
