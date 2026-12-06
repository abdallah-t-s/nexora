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
    sharedDatabase: false,
    webhookSend: true,        // a page can POST to an endpoint the user configures
    webhookReceive: false     // an outside system cannot call into a static page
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
  },
  /* A real POST to the endpoint the user configured, signed with the endpoint's
     secret. No server of ours is in the path: the browser calls the endpoint
     directly, so the receiver has to allow this origin (CORS) and the page can
     only reach https. Whatever comes back is the real outcome, and a blocked
     request is reported as the error it is rather than counted as delivered. */
  deliverWebhook(ep, body, sig) {
    if (typeof fetch !== "function") return Promise.reject(new Error("NO_FETCH_IN_THIS_BROWSER"));
    return fetch(ep.url, { method: "POST", headers: { "content-type": "application/json", "x-nexora-signature": "sha256=" + sig }, body: body })
      .then((r) => ({ ok: r.ok, status: r.status, error: r.ok ? "" : "HTTP " + r.status }))
      .catch((e) => { throw new Error("NETWORK_OR_CORS: " + String((e && e.message) || e)); });
  }
};
