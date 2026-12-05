/* ============================================================================
   NEXORA API adapter — the seam for anything that will need a server.
   Today every method resolves locally and says so. Nothing in the UI calls a
   network service for business logic, so swapping this file for a real HTTP
   client (fetch to /api/...) is the whole migration for AI and integrations.
   ========================================================================== */
const API = {
  mode: "local",              // becomes "server" when a backend exists
  capabilities: {
    ai: false,                // no live model in a static build
    integrations: false,      // no OAuth / webhooks without a server
    multiUser: false,         // single-browser storage only
    sharedDatabase: false
  },
  /* Local search stands in for a future server-side /api/search. */
  search(query) {
    return typeof searchAll === "function" ? searchAll(query) : [];
  },
  /* Honest stub: the UI must show "not available", never a fake answer. */
  aiChat() {
    return Promise.reject(new Error("AI_NOT_AVAILABLE_IN_STATIC_BUILD"));
  },
  listIntegrations() {
    return [];
  },
  /* Honest stub: a rule can only run while the tab is open. Scheduled and
     background runs need a server scheduler calling this seam. */
  automationHook() {
    return Promise.reject(new Error("SCHEDULED_RUNS_NEED_A_SERVER"));
  }
};
