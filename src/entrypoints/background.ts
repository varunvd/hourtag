// Background service worker. In later milestones it fetches exchange rates (data only, never code)
// and manages per-site permissions. It sends nothing about the user anywhere.
export default defineBackground(() => {
  browser.runtime.onInstalled.addListener(() => {
    // Onboarding page is added in milestone 3.
  });
});
