const BASE = "http://localhost:8000";

async function get(path) {
  const res = await fetch(BASE + path);
  if (!res.ok) throw new Error(`API error: ${res.status} ${path}`);
  return res.json();
}

export const fetchGraph = (snapshot = -1) => get(`/graph?snapshot=${snapshot}`);
export const fetchCentrality = () => get("/centrality");
export const fetchCommunities = () => get("/communities");
export const fetchDashboard = () => get("/dashboard");
export const fetchSnapshots = () => get("/snapshots");
