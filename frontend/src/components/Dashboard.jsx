const DEPT_COLORS = {
  DCAR: "#e74c3c", DG: "#e67e22", DISQ: "#f1c40f",
  DMCT: "#2ecc71", DMI: "#3498db", DSE: "#9b59b6",
  DST: "#1abc9c", SCOM: "#e91e63", SDOC: "#00bcd4",
  SFLE: "#ff6b6b", SRH: "#fd79a8", SSI: "#a29bfe",
  UNKNOWN: "#95a5a6",
};

export default function Dashboard({ data }) {
  if (!data) return null;

  return (
    <div className="dashboard">
      <h3 className="panel-title">Top 10 Central Nodes</h3>
      <div className="top-nodes-list">
        {data.top_nodes.map(n => (
          <div key={n.node} className="top-node-row">
            <span className="rank">#{n.rank}</span>
            <div className="node-dept-dot"
              style={{ background: DEPT_COLORS[n.department] || "#95a5a6" }} />
            <span className="node-id">{n.node}</span>
            <span className="node-dept">{n.department}</span>
            <div className="score-bar-wrap">
              <div className="score-bar" style={{ width: `${n.score * 100}%` }} />
            </div>
            <span className="node-score">{n.score.toFixed(3)}</span>
          </div>
        ))}
      </div>

      <div className="summary-grid">
        <div className="summary-card">
          <span>α (decay)</span>
          <b>{data.alpha}</b>
        </div>
        <div className="summary-card">
          <span>Snapshots</span>
          <b>{data.num_snapshots}</b>
        </div>
        <div className="summary-card">
          <span>Depts</span>
          <b>{data.num_departments}</b>
        </div>
      </div>
    </div>
  );
}
