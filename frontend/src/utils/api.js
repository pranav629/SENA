const BASE = "http://localhost:8000";

async function get(path) {
  const res = await fetch(BASE + path);
  if (!res.ok) throw new Error(`API error: ${res.status} ${path}`);
  return res.json();
}

// ── Existing ──────────────────────────────────────────────────────────────────
export const fetchGraph      = (snapshot = -1) => get(`/graph?snapshot=${snapshot}`);
export const fetchCentrality = ()              => get("/centrality");
export const fetchCommunities= ()              => get("/communities");
export const fetchDashboard  = ()              => get("/dashboard");
export const fetchSnapshots  = ()              => get("/snapshots");

// ── New ───────────────────────────────────────────────────────────────────────
export const fetchHomophily  = ()              => get("/homophily");
export const fetchCox        = ()              => get("/cox");
export const fetchTimeline   = ()              => get("/timeline");
export const fetchNodeDetail = (id)            => get(`/node/${id}`);
export const fetchStats      = ()              => get("/stats");
