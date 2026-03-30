"""
TemporalGraphEngine
-------------------
* Builds time-windowed graph snapshots
* Computes triadic closure probabilities (weak-tie weighting)
* Calculates dynamic betweenness centrality with time decay
* Runs Louvain community detection (via python-louvain / networkx fallback)
"""

import math
import random
from collections import defaultdict
from typing import Dict, List, Optional, Tuple

import networkx as nx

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


# ── Main engine ────────────────────────────────────────────────────────────────
class TemporalGraphEngine:
    def __init__(
        self,
        contacts: List[Tuple[int, int, int]],
        departments: Dict[int, str],
        alpha: float = 0.9,
        num_snapshots: int = 20,
    ):
        self.contacts = contacts
        self.departments = departments
        self.alpha = alpha
        self.num_snapshots = num_snapshots

        # outputs
        self.all_nodes: List[int] = []
        self.snapshots: List[nx.Graph] = []
        self.aggregated: nx.Graph = nx.Graph()
        self.centrality: Dict[int, float] = {}
        self.communities: Dict[int, int] = {}
        self._positions: Dict[int, Tuple[float, float]] = {}
        self._snapshot_meta: List[dict] = []

    # ── Build pipeline ─────────────────────────────────────────────────────────
    def build(self):
        self._build_snapshots()
        self._build_aggregated()
        self._compute_edge_weights()
        self._compute_dynamic_centrality()
        self._compute_communities()
        self._compute_layout()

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
                "t_end": int(t_hi),
                "nodes": G.number_of_nodes(),
                "edges": G.number_of_edges(),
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
        deg_u = G.degree(u)
        deg_v = G.degree(v)
        denom = min(deg_u, deg_v)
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
        G = self.aggregated
        for u, v in G.edges():
            tcp = self._triadic_closure_prob(G, u, v)
            base = G[u][v].get("count", 1)
            weak_tie_bonus = 1 - tcp          # 1 for pure bridge, 0 for clique
            G[u][v]["weight"] = base * (1 + weak_tie_bonus)
            G[u][v]["tcp"] = round(tcp, 4)
            G[u][v]["is_weak"] = tcp < 0.3

    # ── Step 4: dynamic betweenness centrality with time decay ────────────────
    def _compute_dynamic_centrality(self):
        alpha = self.alpha
        dynamic_bc: Dict[int, float] = defaultdict(float)

        for k, G in enumerate(self.snapshots):
            if G.number_of_nodes() < 2:
                continue
            bc = nx.betweenness_centrality(G, normalized=True, weight="count")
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

    # ── API serialisers ────────────────────────────────────────────────────────
    def get_graph(self, snapshot: int = -1) -> dict:
        G = self.aggregated if snapshot == -1 else self.snapshots[snapshot]

        nodes = []
        for n in G.nodes():
            x, y = self._positions.get(n, (0.0, 0.0))
            nodes.append({
                "id": n,
                "department": self.departments.get(n, "UNKNOWN"),
                "centrality": self.centrality.get(n, 0.0),
                "community": self.communities.get(n, -1),
                "x": x,
                "y": y,
                "degree": G.degree(n),
            })

        edges = []
        for u, v, data in G.edges(data=True):
            edges.append({
                "source": u,
                "target": v,
                "count": data.get("count", 1),
                "weight": round(data.get("weight", 1.0), 4),
                "tcp": data.get("tcp", 0.0),
                "is_weak": data.get("is_weak", False),
            })

        return {
            "snapshot": snapshot,
            "nodes": nodes,
            "edges": edges,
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
                    "node": n,
                    "score": s,
                    "department": self.departments.get(n, "UNKNOWN"),
                    "rank": i + 1,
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
                    "id": cid,
                    "nodes": members,
                    "size": len(members),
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
                "rank": i + 1,
                "node": n,
                "score": s,
                "department": self.departments.get(n, "UNKNOWN"),
                "community": self.communities.get(n, -1),
            }
            for i, (n, s) in enumerate(ranked[:10])
        ]

        community_map: Dict[int, List[int]] = defaultdict(list)
        for node, cid in self.communities.items():
            community_map[cid].append(node)

        return {
            "top_nodes": top10,
            "total_nodes": len(self.all_nodes),
            "total_edges": self.aggregated.number_of_edges(),
            "num_communities": len(community_map),
            "num_departments": len(set(self.departments.values())),
            "alpha": self.alpha,
            "num_snapshots": self.num_snapshots,
        }
