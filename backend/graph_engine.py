"""
TemporalGraphEngine  (enhanced)
--------------------------------
* Builds time-windowed graph snapshots
* Computes triadic closure probabilities (weak-tie weighting)
* Calculates dynamic betweenness centrality with time decay
* Runs Louvain / greedy-modularity community detection
* NEW: Homophily analysis (same-dept vs cross-dept edge ratios)
* NEW: Simplified Cox Proportional Hazards model (career-mobility prediction)
* NEW: Per-node weak-tie profile
* NEW: Network density & modularity timeline
* NEW: Node neighbourhood detail
"""

import math
import random
from collections import defaultdict
from typing import Dict, List, Optional, Tuple

import networkx as nx
import numpy as np

try:
    import community as community_louvain  # python-louvain
    _HAS_LOUVAIN = True
except ImportError:
    _HAS_LOUVAIN = False


# ── deterministic layout helper ───────────────────────────────────────────────
def _spring_layout(G: nx.Graph, seed: int = 42) -> Dict[int, Tuple[float, float]]:
    return nx.spring_layout(G, seed=seed, k=1.5 / math.sqrt(max(len(G), 1)))


# ── Community detection ────────────────────────────────────────────────────────
def _detect_communities(G: nx.Graph) -> Dict[int, int]:
    """Return node → community_id mapping."""
    if len(G) == 0:
        return {}

    if _HAS_LOUVAIN:
        return community_louvain.best_partition(G)

    # Fallback: greedy modularity (networkx built-in)
    communities = nx.algorithms.community.greedy_modularity_communities(G)
    partition: Dict[int, int] = {}
    for cid, comm in enumerate(communities):
        for node in comm:
            partition[node] = cid
    return partition


# ── Simplified Cox Model ──────────────────────────────────────────────────────
class _SimpleCoxModel:
    """
    Regression-based approximation of Cox proportional hazards.
    Uses Pearson correlation to estimate feature-to-event coefficients,
    then applies concordance index as a proxy for model fit.
    """

    def __init__(self):
        self.betas: Dict[str, float] = {}
        self.concordance: float = 0.5
        self._feat_mean: np.ndarray = np.array([])
        self._feat_std: np.ndarray = np.array([])

    # -----------------------------------------------------------------
    def fit(self, rows: List[dict], feature_cols: List[str]):
        """
        rows  – list of dicts with keys: 'time', 'event', *feature_cols
        """
        if len(rows) < 4:
            return

        X = np.array([[r[c] for c in feature_cols] for r in rows], dtype=float)
        T = np.array([r["time"] for r in rows], dtype=float)
        E = np.array([r["event"] for r in rows], dtype=float)

        self._feat_mean = X.mean(axis=0)
        self._feat_std  = np.where(X.std(axis=0) == 0, 1.0, X.std(axis=0))
        Xs = (X - self._feat_mean) / self._feat_std

        self.betas = {}
        for i, col in enumerate(feature_cols):
            corr = np.corrcoef(Xs[:, i], E)[0, 1]
            self.betas[col] = float(corr) if not math.isnan(corr) else 0.0

        beta_vec = np.array([self.betas[c] for c in feature_cols])
        scores   = Xs @ beta_vec
        self.concordance = self._c_index(T, scores, E)

    # -----------------------------------------------------------------
    def predict_hazard(self, rows: List[dict], feature_cols: List[str]) -> List[float]:
        if not self.betas or len(rows) == 0:
            return [0.0] * len(rows)

        X = np.array([[r[c] for c in feature_cols] for r in rows], dtype=float)
        if self._feat_mean.size > 0:
            Xs = (X - self._feat_mean) / self._feat_std
        else:
            Xs = X

        beta_vec = np.array([self.betas.get(c, 0.0) for c in feature_cols])
        return list((Xs @ beta_vec).astype(float))

    # -----------------------------------------------------------------
    @staticmethod
    def _c_index(T, scores, E) -> float:
        concordant = total = 0
        for i in range(len(T)):
            if E[i] == 0:
                continue
            for j in range(len(T)):
                if T[j] > T[i]:
                    total += 1
                    if scores[j] < scores[i]:
                        concordant += 1
        return concordant / total if total > 0 else 0.5


# ── Main engine ────────────────────────────────────────────────────────────────
class TemporalGraphEngine:
    def __init__(
        self,
        contacts: List[Tuple[int, int, int]],
        departments: Dict[int, str],
        alpha: float = 0.9,
        num_snapshots: int = 20,
    ):
        self.contacts    = contacts
        self.departments = departments
        self.alpha       = alpha
        self.num_snapshots = num_snapshots

        # outputs
        self.all_nodes: List[int] = []
        self.snapshots: List[nx.Graph] = []
        self.aggregated: nx.Graph = nx.Graph()
        self.centrality: Dict[int, float] = {}
        self.communities: Dict[int, int] = {}
        self._positions: Dict[int, Tuple[float, float]] = {}
        self._snapshot_meta: List[dict] = []

        # NEW outputs
        self._homophily_stats: dict = {}
        self._cox_result: dict = {}
        self._timeline: List[dict] = []
        self._node_weak_profile: Dict[int, dict] = {}

    # ── Build pipeline ─────────────────────────────────────────────────────────
    def build(self):
        self._build_snapshots()
        self._build_aggregated()
        self._compute_edge_weights()
        self._compute_dynamic_centrality()
        self._compute_communities()
        self._compute_layout()
        # NEW
        self._compute_homophily()
        self._compute_node_weak_profiles()
        self._compute_timeline()
        self._fit_cox()

    # ── Step 1: time-windowed snapshots ───────────────────────────────────────
    def _build_snapshots(self):
        times = [t for t, _, _ in self.contacts]
        t_min, t_max = min(times), max(times)
        window = (t_max - t_min) / self.num_snapshots

        self.snapshots = []
        self._snapshot_meta = []

        for k in range(self.num_snapshots):
            t_lo = t_min + k * window
            t_hi = t_min + (k + 1) * window

            G = nx.Graph()
            edge_counts: Dict[Tuple[int, int], int] = defaultdict(int)

            for t, i, j in self.contacts:
                if t_lo <= t < t_hi or (k == self.num_snapshots - 1 and t == t_max):
                    u, v = min(i, j), max(i, j)
                    edge_counts[(u, v)] += 1

            for (u, v), cnt in edge_counts.items():
                G.add_edge(u, v, count=cnt)

            self.snapshots.append(G)
            self._snapshot_meta.append({
                "snapshot": k,
                "t_start": int(t_lo),
                "t_end":   int(t_hi),
                "nodes":   G.number_of_nodes(),
                "edges":   G.number_of_edges(),
            })

        # collect all nodes across all time
        node_set = set()
        for G in self.snapshots:
            node_set.update(G.nodes())
        self.all_nodes = sorted(node_set)

    # ── Step 2: aggregated graph ──────────────────────────────────────────────
    def _build_aggregated(self):
        self.aggregated = nx.Graph()
        edge_counts: Dict[Tuple[int, int], int] = defaultdict(int)

        for t, i, j in self.contacts:
            u, v = min(i, j), max(i, j)
            edge_counts[(u, v)] += 1

        for (u, v), cnt in edge_counts.items():
            self.aggregated.add_edge(u, v, count=cnt, weight=float(cnt))

    # ── Step 3: weak-tie edge weights via triadic closure probability ─────────
    def _triadic_closure_prob(self, G: nx.Graph, u: int, v: int) -> float:
        """P(i,j) = |common neighbours| / min(deg(i), deg(j))"""
        if not G.has_node(u) or not G.has_node(v):
            return 0.0
        common = len(list(nx.common_neighbors(G, u, v)))
        deg_u  = G.degree(u)
        deg_v  = G.degree(v)
        denom  = min(deg_u, deg_v)
        if denom == 0:
            return 0.0
        return common / denom

    def _compute_edge_weights(self):
        """
        Weak-tie weight: edges with LOW triadic-closure probability are
        structural bridges (weak ties) — we up-weight them to reflect their
        importance in information flow.
        weight = count * (1 + (1 - tcp))
        """
        for G in [self.aggregated] + self.snapshots:
            for u, v in G.edges():
                tcp  = self._triadic_closure_prob(G, u, v)
                base = G[u][v].get("count", 1)
                weak_tie_bonus  = 1 - tcp          # 1 for pure bridge, 0 for clique
                G[u][v]["weight"]  = base * (1 + weak_tie_bonus)
                G[u][v]["tcp"]     = round(tcp, 4)
                G[u][v]["is_weak"] = tcp < 0.3

    # ── Step 4: dynamic betweenness centrality with time decay ────────────────
    def _compute_dynamic_centrality(self):
        alpha     = self.alpha
        dynamic_bc: Dict[int, float] = defaultdict(float)

        for k, G in enumerate(self.snapshots):
            if G.number_of_nodes() < 2:
                continue
            bc    = nx.betweenness_centrality(G, normalized=True, weight="count")
            decay = alpha ** (self.num_snapshots - 1 - k)   # recent snapshots weighted more
            for node, score in bc.items():
                dynamic_bc[node] += decay * score

        # normalise to [0,1]
        if dynamic_bc:
            max_val = max(dynamic_bc.values()) or 1.0
            self.centrality = {n: round(v / max_val, 6) for n, v in dynamic_bc.items()}
        else:
            self.centrality = {}

    # ── Step 5: community detection ───────────────────────────────────────────
    def _compute_communities(self):
        self.communities = _detect_communities(self.aggregated)

    # ── Step 6: layout ────────────────────────────────────────────────────────
    def _compute_layout(self):
        pos = _spring_layout(self.aggregated)
        # scale to [-400, 400] viewport
        self._positions = {
            n: (round(x * 400, 2), round(y * 400, 2))
            for n, (x, y) in pos.items()
        }

    # ── NEW Step 7: Homophily analysis ────────────────────────────────────────
    def _compute_homophily(self):
        """
        For each department pair, count same-dept vs cross-dept edges.
        Also compute global homophily index H = (same-dept edges) / (total edges).
        """
        G = self.aggregated
        same_dept  = 0
        cross_dept = 0
        dept_pair_counts: Dict[Tuple[str, str], int] = defaultdict(int)
        dept_internal: Dict[str, int] = defaultdict(int)
        dept_external: Dict[str, int] = defaultdict(int)

        for u, v in G.edges():
            d_u = self.departments.get(u, "UNKNOWN")
            d_v = self.departments.get(v, "UNKNOWN")
            if d_u == d_v:
                same_dept += 1
                dept_internal[d_u] += 1
            else:
                cross_dept += 1
                pair = tuple(sorted([d_u, d_v]))
                dept_pair_counts[pair] += 1
                dept_external[d_u] += 1
                dept_external[d_v] += 1

        total = same_dept + cross_dept or 1
        h_index = same_dept / total

        dept_profiles = {}
        all_depts = set(self.departments.values())
        for d in all_depts:
            internal = dept_internal.get(d, 0)
            external = dept_external.get(d, 0)
            t = internal + external
            dept_profiles[d] = {
                "department":   d,
                "same_dept_edges":  internal,
                "cross_dept_edges": external,
                "homophily_index":  round(internal / t, 4) if t > 0 else 0.0,
            }

        # Top cross-dept bridges
        top_bridges = sorted(
            [{"depts": list(k), "count": v} for k, v in dept_pair_counts.items()],
            key=lambda x: x["count"],
            reverse=True,
        )[:10]

        self._homophily_stats = {
            "global_homophily_index": round(h_index, 4),
            "same_dept_edges":  same_dept,
            "cross_dept_edges": cross_dept,
            "total_edges":      total,
            "department_profiles": list(dept_profiles.values()),
            "top_cross_dept_bridges": top_bridges,
        }

    # ── NEW Step 8: Per-node weak-tie profile ─────────────────────────────────
    def _compute_node_weak_profiles(self):
        G = self.aggregated
        for n in G.nodes():
            neighbors = list(G.neighbors(n))
            degree    = len(neighbors)
            weak_nbrs = [v for v in neighbors if G[n][v].get("is_weak", False)]
            strong_nbrs = [v for v in neighbors if not G[n][v].get("is_weak", False)]

            # dept diversity of neighbours
            n_depts = {self.departments.get(v, "UNKNOWN") for v in neighbors}

            # avg tcp of all incident edges
            tcps = [G[n][v].get("tcp", 0.0) for v in neighbors]
            avg_tcp = round(sum(tcps) / len(tcps), 4) if tcps else 0.0

            self._node_weak_profile[n] = {
                "degree":           degree,
                "weak_tie_count":   len(weak_nbrs),
                "strong_tie_count": len(strong_nbrs),
                "weak_tie_ratio":   round(len(weak_nbrs) / degree, 4) if degree > 0 else 0.0,
                "avg_tcp":          avg_tcp,
                "dept_diversity":   len(n_depts),
                "neighbour_depts":  list(n_depts),
            }

    # ── NEW Step 9: per-snapshot timeline stats ───────────────────────────────
    def _compute_timeline(self):
        self._timeline = []
        for k, (G, meta) in enumerate(zip(self.snapshots, self._snapshot_meta)):
            n = G.number_of_nodes()
            e = G.number_of_edges()
            density = nx.density(G) if n > 1 else 0.0

            # cross-dept edge fraction in this snapshot
            cross = sum(
                1 for u, v in G.edges()
                if self.departments.get(u, "?") != self.departments.get(v, "?")
            )
            cross_ratio = round(cross / e, 4) if e > 0 else 0.0

            self._timeline.append({
                "snapshot":       k,
                "t_start":        meta["t_start"],
                "t_end":          meta["t_end"],
                "nodes":          n,
                "edges":          e,
                "density":        round(density, 6),
                "cross_dept_ratio": cross_ratio,
            })

    # ── NEW Step 10: Cox Proportional Hazards — career mobility ──────────────
    def _fit_cox(self):
        """
        Event: a node's FIRST cross-department interaction.
        Features: betweenness centrality, weak-tie ratio, dept diversity.
        """
        G   = self.aggregated
        times = [t for t, _, _ in self.contacts]
        t_min, t_max = min(times), max(times)

        # Find first cross-dept interaction timestamp per node
        first_cross: Dict[int, Optional[int]] = {n: None for n in self.all_nodes}
        for t, i, j in sorted(self.contacts, key=lambda x: x[0]):
            if self.departments.get(i) != self.departments.get(j):
                if first_cross[i] is None:
                    first_cross[i] = t
                if first_cross[j] is None:
                    first_cross[j] = t

        # Build survival rows
        feat_cols = ["betweenness", "weak_tie_ratio", "dept_diversity"]
        rows = []
        for n in self.all_nodes:
            if n not in self.centrality:
                continue
            profile = self._node_weak_profile.get(n, {})
            T       = (first_cross[n] - t_min) if first_cross[n] is not None else (t_max - t_min)
            event   = 1 if first_cross[n] is not None else 0
            rows.append({
                "node":         n,
                "time":         float(T),
                "event":        float(event),
                "betweenness":  self.centrality.get(n, 0.0),
                "weak_tie_ratio":  profile.get("weak_tie_ratio", 0.0),
                "dept_diversity":  float(profile.get("dept_diversity", 0)),
            })

        cox = _SimpleCoxModel()
        cox.fit(rows, feat_cols)
        hazard_scores = cox.predict_hazard(rows, feat_cols)

        node_hazard: Dict[int, float] = {}
        for row, score in zip(rows, hazard_scores):
            node_hazard[row["node"]] = round(score, 6)

        # Rank by hazard score
        ranked = sorted(node_hazard.items(), key=lambda x: x[1], reverse=True)

        self._cox_result = {
            "concordance_index": round(cox.concordance, 4),
            "coefficients":      cox.betas,
            "feature_cols":      feat_cols,
            "node_hazard_scores": [
                {
                    "rank":         i + 1,
                    "node":         n,
                    "hazard_score": s,
                    "department":   self.departments.get(n, "UNKNOWN"),
                    "betweenness":  self.centrality.get(n, 0.0),
                    "event":        next(r["event"] for r in rows if r["node"] == n),
                }
                for i, (n, s) in enumerate(ranked[:50])
            ],
        }

    # ── API serialisers ────────────────────────────────────────────────────────
    def get_graph(self, snapshot: int = -1) -> dict:
        G = self.aggregated if snapshot == -1 else self.snapshots[snapshot]

        nodes = []
        for n in G.nodes():
            x, y    = self._positions.get(n, (0.0, 0.0))
            profile = self._node_weak_profile.get(n, {})
            nodes.append({
                "id":         n,
                "department": self.departments.get(n, "UNKNOWN"),
                "centrality": self.centrality.get(n, 0.0),
                "community":  self.communities.get(n, -1),
                "x": x, "y": y,
                "degree":     G.degree(n),
                "weak_tie_ratio": profile.get("weak_tie_ratio", 0.0),
                "dept_diversity": profile.get("dept_diversity", 0),
                "hazard_score":   self._cox_result.get("node_hazard_scores", [{}])[0].get("hazard_score", 0.0)
                                  if self._cox_result else 0.0,
            })

        edges = []
        for u, v, data in G.edges(data=True):
            edges.append({
                "source":  u,
                "target":  v,
                "count":   data.get("count", 1),
                "weight":  round(data.get("weight", 1.0), 4),
                "tcp":     data.get("tcp", 0.0),
                "is_weak": data.get("is_weak", False),
            })

        return {
            "snapshot": snapshot,
            "nodes":    nodes,
            "edges":    edges,
            "stats": {
                "num_nodes": len(nodes),
                "num_edges": len(edges),
            },
        }

    def get_centrality(self) -> dict:
        ranked = sorted(self.centrality.items(), key=lambda x: x[1], reverse=True)
        return {
            "centrality": [
                {
                    "node":       n,
                    "score":      s,
                    "department": self.departments.get(n, "UNKNOWN"),
                    "rank":       i + 1,
                }
                for i, (n, s) in enumerate(ranked)
            ]
        }

    def get_communities(self) -> dict:
        community_map: Dict[int, List[int]] = defaultdict(list)
        for node, cid in self.communities.items():
            community_map[cid].append(node)

        return {
            "num_communities": len(community_map),
            "communities": [
                {
                    "id":          cid,
                    "nodes":       members,
                    "size":        len(members),
                    "departments": list({self.departments.get(n, "UNKNOWN") for n in members}),
                }
                for cid, members in sorted(community_map.items())
            ],
        }

    def get_snapshot_meta(self) -> dict:
        return {"snapshots": self._snapshot_meta}

    def get_dashboard(self) -> dict:
        ranked = sorted(self.centrality.items(), key=lambda x: x[1], reverse=True)
        top10 = [
            {
                "rank":       i + 1,
                "node":       n,
                "score":      s,
                "department": self.departments.get(n, "UNKNOWN"),
                "community":  self.communities.get(n, -1),
            }
            for i, (n, s) in enumerate(ranked[:10])
        ]

        community_map: Dict[int, List[int]] = defaultdict(list)
        for node, cid in self.communities.items():
            community_map[cid].append(node)

        return {
            "top_nodes":       top10,
            "total_nodes":     len(self.all_nodes),
            "total_edges":     self.aggregated.number_of_edges(),
            "num_communities": len(community_map),
            "num_departments": len(set(self.departments.values())),
            "alpha":           self.alpha,
            "num_snapshots":   self.num_snapshots,
        }

    # ── NEW API methods ────────────────────────────────────────────────────────
    def get_homophily(self) -> dict:
        """Return homophily statistics."""
        return self._homophily_stats

    def get_cox(self) -> dict:
        """Return Cox model results and hazard scores."""
        return self._cox_result

    def get_timeline(self) -> dict:
        """Return per-snapshot timeline statistics."""
        return {"timeline": self._timeline}

    def get_node_detail(self, node_id: int) -> dict:
        """Return full profile for a single node."""
        G = self.aggregated
        if node_id not in G:
            return {}

        profile = self._node_weak_profile.get(node_id, {})
        x, y    = self._positions.get(node_id, (0.0, 0.0))

        # neighbour details
        neighbours = []
        for v in G.neighbors(node_id):
            neighbours.append({
                "id":         v,
                "department": self.departments.get(v, "UNKNOWN"),
                "is_weak":    G[node_id][v].get("is_weak", False),
                "tcp":        G[node_id][v].get("tcp", 0.0),
                "weight":     round(G[node_id][v].get("weight", 1.0), 4),
                "centrality": self.centrality.get(v, 0.0),
            })
        neighbours.sort(key=lambda x: x["centrality"], reverse=True)

        # Cox hazard for this node
        hazard = 0.0
        for entry in self._cox_result.get("node_hazard_scores", []):
            if entry["node"] == node_id:
                hazard = entry["hazard_score"]
                break

        return {
            "id":           node_id,
            "department":   self.departments.get(node_id, "UNKNOWN"),
            "centrality":   self.centrality.get(node_id, 0.0),
            "community":    self.communities.get(node_id, -1),
            "x": x, "y": y,
            **profile,
            "hazard_score": hazard,
            "neighbours":   neighbours[:20],  # cap at 20
        }

    def get_stats(self) -> dict:
        """Aggregate network statistics."""
        G = self.aggregated
        degrees = [G.degree(n) for n in G.nodes()]
        return {
            "total_nodes":             len(self.all_nodes),
            "total_edges":             G.number_of_edges(),
            "density":                 round(nx.density(G), 6),
            "num_communities":         len(set(self.communities.values())),
            "num_departments":         len(set(self.departments.values())),
            "avg_degree":              round(sum(degrees) / len(degrees), 2) if degrees else 0,
            "max_degree":              max(degrees) if degrees else 0,
            "num_connected_components": nx.number_connected_components(G),
            "global_homophily_index":  self._homophily_stats.get("global_homophily_index", 0),
            "cox_concordance":         self._cox_result.get("concordance_index", 0),
            "alpha":                   self.alpha,
            "num_snapshots":           self.num_snapshots,
        }
