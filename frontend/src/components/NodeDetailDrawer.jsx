/**
 * NodeDetailDrawer — Slide-in panel for a clicked node's full profile
 * Triggered from GraphCanvas when user clicks a node
 */

const DEPT_COLORS = {
  DCAR: "#e74c3c", DG: "#e67e22", DISQ: "#f1c40f",
  DMCT: "#2ecc71", DMI: "#3498db", DSE: "#9b59b6",
  DST: "#1abc9c", SCOM: "#e91e63", SDOC: "#00bcd4",
  SFLE: "#ff6b6b", SRH: "#fd79a8", SSI: "#a29bfe",
  UNKNOWN: "#95a5a6",
};

function StatRow({ label, value, color }) {
  return (
    <div className="nd-stat-row">
      <span className="nd-stat-label">{label}</span>
      <b className="nd-stat-value" style={color ? { color } : {}}>{value}</b>
    </div>
  );
}

export default function NodeDetailDrawer({ nodeDetail, onClose }) {
  if (!nodeDetail) return null;

  const deptColor = DEPT_COLORS[nodeDetail.department] || "#95a5a6";
  const hazardPct = Math.min(100, Math.abs(nodeDetail.hazard_score || 0) * 100);

  return (
    <div className="node-drawer">
      <div className="nd-header">
        <div
          className="nd-avatar"
          style={{ background: `linear-gradient(135deg, ${deptColor}88, ${deptColor}22)`, borderColor: deptColor }}
        >
          <span style={{ color: deptColor }}>{nodeDetail.id}</span>
        </div>
        <div className="nd-title">
          <h2>Node {nodeDetail.id}</h2>
          <span className="dept-tag" style={{
            background: deptColor + "22", color: deptColor,
            border: `1px solid ${deptColor}44`,
          }}>{nodeDetail.department}</span>
          <span className="nd-community">Community {nodeDetail.community + 1}</span>
        </div>
        <button className="nd-close-btn" onClick={onClose}>✕</button>
      </div>

      <div className="nd-body">
        {/* Centrality & Network Role */}
        <section className="nd-section">
          <h4 className="nd-section-title">📡 Network Role</h4>
          <div className="nd-metrics-grid">
            <div className="nd-metric">
              <span>Betweenness</span>
              <b style={{ color: "#38bdf8" }}>{nodeDetail.centrality?.toFixed(4)}</b>
            </div>
            <div className="nd-metric">
              <span>Degree</span>
              <b style={{ color: "#818cf8" }}>{nodeDetail.degree}</b>
            </div>
            <div className="nd-metric">
              <span>Dept Diversity</span>
              <b style={{ color: "#f59e0b" }}>{nodeDetail.dept_diversity}</b>
            </div>
            <div className="nd-metric">
              <span>Avg TCP</span>
              <b style={{ color: "#2ecc71" }}>{nodeDetail.avg_tcp?.toFixed(3)}</b>
            </div>
          </div>
        </section>

        {/* Weak-Tie Profile */}
        <section className="nd-section">
          <h4 className="nd-section-title">🔗 Weak-Tie Profile</h4>
          <div className="nd-wt-row">
            <span>Weak Ties</span>
            <div className="nd-wt-bar-wrap">
              <div
                className="nd-wt-bar"
                style={{
                  width: `${(nodeDetail.weak_tie_ratio || 0) * 100}%`,
                  background: "#f59e0b",
                }}
              />
            </div>
            <b style={{ color: "#f59e0b" }}>
              {nodeDetail.weak_tie_count} / {nodeDetail.degree}
              {" "}({((nodeDetail.weak_tie_ratio || 0) * 100).toFixed(0)}%)
            </b>
          </div>
          <div className="nd-wt-row">
            <span>Strong Ties</span>
            <div className="nd-wt-bar-wrap">
              <div
                className="nd-wt-bar"
                style={{
                  width: `${(1 - (nodeDetail.weak_tie_ratio || 0)) * 100}%`,
                  background: "#38bdf8",
                }}
              />
            </div>
            <b style={{ color: "#38bdf8" }}>{nodeDetail.strong_tie_count}</b>
          </div>
        </section>

        {/* Cox Hazard Score */}
        <section className="nd-section">
          <h4 className="nd-section-title">🎯 Career Mobility Risk</h4>
          <div className="nd-hazard">
            <div className="nd-hazard-gauge">
              <div
                className="nd-hazard-fill"
                style={{
                  width: `${hazardPct}%`,
                  background: nodeDetail.hazard_score >= 0
                    ? "linear-gradient(90deg, #f59e0b, #e74c3c)"
                    : "linear-gradient(90deg, #3498db, #2ecc71)",
                }}
              />
            </div>
            <span className="nd-hazard-value" style={{
              color: nodeDetail.hazard_score >= 0 ? "#f59e0b" : "#2ecc71"
            }}>
              {nodeDetail.hazard_score >= 0 ? "▲" : "▼"} {nodeDetail.hazard_score?.toFixed(4)}
            </span>
          </div>
          <p className="nd-hazard-desc">
            {nodeDetail.hazard_score > 0.5
              ? "High mobility risk — likely to initiate cross-dept interactions soon."
              : nodeDetail.hazard_score > 0
              ? "Moderate mobility potential."
              : "Low mobility risk — tends to stay within department."}
          </p>
        </section>

        {/* Neighbour Depts */}
        <section className="nd-section">
          <h4 className="nd-section-title">🏢 Connected Departments</h4>
          <div className="nd-dept-chips">
            {(nodeDetail.neighbour_depts || []).map(d => (
              <span
                key={d}
                className="dept-chip"
                style={{ color: DEPT_COLORS[d] || "#95a5a6", borderColor: DEPT_COLORS[d] + "44" || "#95a5a644" }}
              >{d}</span>
            ))}
          </div>
        </section>

        {/* Neighbour list */}
        <section className="nd-section">
          <h4 className="nd-section-title">👥 Top Neighbours (by centrality)</h4>
          <div className="nd-neighbour-list">
            {(nodeDetail.neighbours || []).slice(0, 10).map(n => (
              <div key={n.id} className="nd-neighbour-row">
                <span className="node-badge">{n.id}</span>
                <span className="dept-tag" style={{
                  background: (DEPT_COLORS[n.department] || "#95a5a6") + "22",
                  color: DEPT_COLORS[n.department] || "#95a5a6",
                  border: `1px solid ${(DEPT_COLORS[n.department] || "#95a5a6")}44`,
                }}>{n.department}</span>
                <span className={`nd-tie-badge ${n.is_weak ? "weak" : "strong"}`}>
                  {n.is_weak ? "weak" : "strong"}
                </span>
                <span className="nd-tcp">TCP={n.tcp?.toFixed(2)}</span>
                <span className="nd-bc" style={{ color: "#38bdf8" }}>{n.centrality?.toFixed(3)}</span>
              </div>
            ))}
          </div>
        </section>
      </div>
    </div>
  );
}
