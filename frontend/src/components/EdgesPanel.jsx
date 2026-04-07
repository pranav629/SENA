import { useState, useMemo } from "react";

export default function EdgesPanel({ data }) {
  const [filter, setFilter] = useState("");
  const [sortConfig, setSortConfig] = useState({ key: "tcp", direction: "ascending" });

  if (!data || !data.edges) return <div className="edges-empty">Loading edges…</div>;

  const getSourceId = (e) => (typeof e.source === "object" ? e.source.id : e.source);
  const getTargetId = (e) => (typeof e.target === "object" ? e.target.id : e.target);

  const edges = useMemo(() => {
    let sortableEdges = [...data.edges];
    if (filter) {
      sortableEdges = sortableEdges.filter(e => 
        String(getSourceId(e)).includes(filter) || 
        String(getTargetId(e)).includes(filter)
      );
    }
    sortableEdges.sort((a, b) => {
      let aVal = a[sortConfig.key];
      let bVal = b[sortConfig.key];
      
      if (sortConfig.key === "source") aVal = getSourceId(a);
      if (sortConfig.key === "target") aVal = getTargetId(a);
      if (sortConfig.key === "source") bVal = getSourceId(b);
      if (sortConfig.key === "target") bVal = getTargetId(b);

      if (aVal < bVal) return sortConfig.direction === "ascending" ? -1 : 1;
      if (aVal > bVal) return sortConfig.direction === "ascending" ? 1 : -1;
      return 0;
    });
    return sortableEdges;
  }, [data.edges, filter, sortConfig]);

  const requestSort = (key) => {
    let direction = "ascending";
    if (sortConfig.key === key && sortConfig.direction === "ascending") {
      direction = "descending";
    }
    setSortConfig({ key, direction });
  };

  return (
    <div className="centrality-panel" style={{ height: "100%", display: "flex", flexDirection: "column" }}>
      <div className="centrality-controls">
        <input
          className="search-input"
          placeholder="Filter by Node ID…"
          value={filter}
          onChange={e => setFilter(e.target.value)}
        />
        <div className="edges-stats-badge">
          {edges.length} edges shown
        </div>
      </div>
      
      <div className="centrality-table-wrap">
        <table className="centrality-table edges-table">
          <thead>
            <tr>
              <th onClick={() => requestSort("source")} style={{cursor:"pointer"}} title="Sort by Source">Source ↕</th>
              <th onClick={() => requestSort("target")} style={{cursor:"pointer"}} title="Sort by Target">Target ↕</th>
              <th onClick={() => requestSort("count")} style={{cursor:"pointer"}} title="Sort by Interaction Count">Interactions ↕</th>
              <th onClick={() => requestSort("weight")} style={{cursor:"pointer"}} title="Sort by Edge Weight">Weight ↕</th>
              <th onClick={() => requestSort("tcp")} style={{cursor:"pointer"}} title="Sort by Triadic Closure Probability">Triadic Closure (TCP) ↕</th>
              <th onClick={() => requestSort("is_weak")} style={{cursor:"pointer"}} title="Sort by Strong vs Weak">Tie Strength ↕</th>
            </tr>
          </thead>
          <tbody>
            {edges.map((e, idx) => {
              const src = getSourceId(e);
              const tgt = getTargetId(e);
              return (
                <tr key={`${src}-${tgt}-${idx}`}>
                  <td><span className="node-badge">{src}</span></td>
                  <td><span className="node-badge">{tgt}</span></td>
                  <td className="score-cell">{e.count}</td>
                  <td className="score-cell">{e.weight?.toFixed(4)}</td>
                  <td>
                    <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
                      <span className="score-cell" style={{ color: e.is_weak ? '#f59e0b' : '#2ecc71', width: "45px" }}>
                        {(e.tcp * 100).toFixed(1)}%
                      </span>
                      <div className="table-bar-wrap" style={{ flex: 1, maxWidth: "100px", height: "6px", background: "var(--surface2)" }}>
                        <div 
                          className="table-bar" 
                          style={{ 
                            width: `${Math.min(100, e.tcp * 100)}%`, 
                            background: e.is_weak ? '#f59e0b' : '#2ecc71' 
                          }} 
                        />
                      </div>
                    </div>
                  </td>
                  <td>
                    <span className={`event-badge ${e.is_weak ? "event-weak" : "event-strong"}`}>
                      {e.is_weak ? "Weak (Bridge)" : "Strong Tie"}
                    </span>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}
