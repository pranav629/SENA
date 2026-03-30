import { useState } from "react";

const DEPT_COLORS = {
  DCAR: "#e74c3c", DG: "#e67e22", DISQ: "#f1c40f",
  DMCT: "#2ecc71", DMI: "#3498db", DSE: "#9b59b6",
  DST: "#1abc9c", SCOM: "#e91e63", SDOC: "#00bcd4",
  SFLE: "#ff6b6b", SRH: "#fd79a8", SSI: "#a29bfe",
  UNKNOWN: "#95a5a6",
};

export default function CentralityPanel({ centrality }) {
  const [search, setSearch] = useState("");
  const [filterDept, setFilterDept] = useState("ALL");

  const depts = ["ALL", ...new Set(centrality.map(n => n.department))].sort();

  const filtered = centrality.filter(n =>
    (filterDept === "ALL" || n.department === filterDept) &&
    (search === "" || String(n.node).includes(search) || n.department.includes(search.toUpperCase()))
  );

  return (
    <div className="centrality-panel">
      <div className="centrality-controls">
        <input
          className="search-input"
          placeholder="Search node / dept…"
          value={search}
          onChange={e => setSearch(e.target.value)}
        />
        <select className="dept-filter" value={filterDept} onChange={e => setFilterDept(e.target.value)}>
          {depts.map(d => <option key={d}>{d}</option>)}
        </select>
      </div>

      <div className="centrality-table-wrap">
        <table className="centrality-table">
          <thead>
            <tr>
              <th>Rank</th>
              <th>Node</th>
              <th>Dept</th>
              <th>Dynamic BC Score</th>
              <th>Bar</th>
            </tr>
          </thead>
          <tbody>
            {filtered.slice(0, 100).map(n => (
              <tr key={n.node}>
                <td className="rank-cell">#{n.rank}</td>
                <td className="node-cell">
                  <span className="node-badge">{n.node}</span>
                </td>
                <td>
                  <span className="dept-tag"
                    style={{ background: (DEPT_COLORS[n.department] || "#95a5a6") + "33",
                             color: DEPT_COLORS[n.department] || "#95a5a6",
                             border: `1px solid ${DEPT_COLORS[n.department] || "#95a5a6"}55` }}>
                    {n.department}
                  </span>
                </td>
                <td className="score-cell">{n.score.toFixed(6)}</td>
                <td className="bar-cell">
                  <div className="table-bar-wrap">
                    <div className="table-bar"
                      style={{ width: `${n.score * 100}%`,
                               background: DEPT_COLORS[n.department] || "#64748b" }} />
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        {filtered.length > 100 && <p className="more-note">Showing top 100 of {filtered.length}</p>}
      </div>
    </div>
  );
}
