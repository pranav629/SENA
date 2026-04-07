/**
 * CoxPanel — Career Mobility Prediction (Cox Proportional Hazards)
 * Shows: concordance index, coefficients, ranked hazard scores
 */
import { useState } from "react";

const DEPT_COLORS = {
  DCAR: "#e74c3c", DG: "#e67e22", DISQ: "#f1c40f",
  DMCT: "#2ecc71", DMI: "#3498db", DSE: "#9b59b6",
  DST: "#1abc9c", SCOM: "#e91e63", SDOC: "#00bcd4",
  SFLE: "#ff6b6b", SRH: "#fd79a8", SSI: "#a29bfe",
  UNKNOWN: "#95a5a6",
};

export default function CoxPanel({ cox }) {
  const [filter, setFilter] = useState("");

  if (!cox) return <div className="cox-empty">Loading Cox model…</div>;

  const { concordance_index, coefficients, feature_cols, node_hazard_scores } = cox;

  const filtered = (node_hazard_scores || []).filter(n =>
    String(n.node).includes(filter) ||
    (n.department || "").toLowerCase().includes(filter.toLowerCase())
  );

  // Normalize hazard scores to [0,1] for bar width
  const scores = (node_hazard_scores || []).map(n => n.hazard_score);
  const minS = Math.min(...scores);
  const maxS = Math.max(...scores);
  const norm = (v) => maxS === minS ? 0.5 : (v - minS) / (maxS - minS);

  const FEAT_LABELS = {
    betweenness: "Betweenness Centrality",
    weak_tie_ratio: "Weak-Tie Ratio",
    dept_diversity: "Dept. Diversity",
  };

  return (
    <div className="cox-panel">
      {/* Header metrics */}
      <div className="cox-header">
        <div className="cox-metric-card accent">
          <span>Concordance Index</span>
          <b>{concordance_index?.toFixed(4)}</b>
          <small>C = {concordance_index >= 0.7 ? "Good" : concordance_index >= 0.6 ? "Fair" : "Weak"} fit</small>
        </div>
        {feature_cols?.map(f => (
          <div key={f} className="cox-metric-card">
            <span>{FEAT_LABELS[f] || f}</span>
            <b style={{ color: coefficients[f] >= 0 ? "#2ecc71" : "#e74c3c" }}>
              {coefficients[f] >= 0 ? "+" : ""}{coefficients[f]?.toFixed(4)}
            </b>
            <small>β coefficient</small>
          </div>
        ))}
      </div>

      {/* Explanation */}
      <div className="cox-info-box">
        <span className="info-icon">ℹ</span>
        <p>
          <strong>Career Mobility Model</strong> — predicts which employees are most likely
          to make their <em>first cross-department interaction</em> (a proxy for internal mobility).
          Higher hazard score = earlier expected cross-dept contact.
          Positive β means the feature <em>increases</em> mobility risk.
        </p>
      </div>

      {/* Search */}
      <input
        className="search-input"
        placeholder="Filter by node ID or department…"
        value={filter}
        onChange={e => setFilter(e.target.value)}
      />

      {/* Ranked table */}
      <div className="cox-table-wrap">
        <table className="cox-table">
          <thead>
            <tr>
              <th>Rank</th>
              <th>Node</th>
              <th>Dept</th>
              <th>Hazard ↑</th>
              <th>Bar</th>
              <th>BC</th>
              <th>Event</th>
            </tr>
          </thead>
          <tbody>
            {filtered.map(n => (
              <tr key={n.node}>
                <td className="rank-cell">#{n.rank}</td>
                <td>
                  <span className="node-badge">{n.node}</span>
                </td>
                <td>
                  <span
                    className="dept-tag"
                    style={{
                      background: (DEPT_COLORS[n.department] || "#95a5a6") + "22",
                      color: DEPT_COLORS[n.department] || "#95a5a6",
                      border: `1px solid ${DEPT_COLORS[n.department] || "#95a5a6"}44`,
                    }}
                  >{n.department}</span>
                </td>
                <td className="score-cell">{n.hazard_score?.toFixed(4)}</td>
                <td className="bar-cell">
                  <div className="table-bar-wrap">
                    <div
                      className="table-bar"
                      style={{
                        width: `${norm(n.hazard_score) * 100}%`,
                        background: n.hazard_score >= 0 ? "#2ecc71" : "#e74c3c",
                      }}
                    />
                  </div>
                </td>
                <td className="score-cell" style={{ color: "#818cf8" }}>
                  {n.betweenness?.toFixed(3)}
                </td>
                <td>
                  <span className={`event-badge ${n.event ? "event-yes" : "event-no"}`}>
                    {n.event ? "✓ crossed" : "–"}
                  </span>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
