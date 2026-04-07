/**
 * HomophilyPanel — Department Homophily Analysis
 * Shows: global index, per-dept breakdown, top cross-dept bridges
 */
import { useEffect, useRef } from "react";
import * as d3 from "d3";

const DEPT_COLORS = {
  DCAR: "#e74c3c", DG: "#e67e22", DISQ: "#f1c40f",
  DMCT: "#2ecc71", DMI: "#3498db", DSE: "#9b59b6",
  DST: "#1abc9c", SCOM: "#e91e63", SDOC: "#00bcd4",
  SFLE: "#ff6b6b", SRH: "#fd79a8", SSI: "#a29bfe",
  UNKNOWN: "#95a5a6",
};

function HomophilyBar({ value, label, color }) {
  return (
    <div className="h-bar-row">
      <span className="h-bar-label">{label}</span>
      <div className="h-bar-track">
        <div
          className="h-bar-fill"
          style={{ width: `${value * 100}%`, background: color }}
        />
      </div>
      <span className="h-bar-value" style={{ color }}>{(value * 100).toFixed(1)}%</span>
    </div>
  );
}

export default function HomophilyPanel({ homophily }) {
  const svgRef = useRef(null);

  useEffect(() => {
    if (!homophily || !svgRef.current) return;
    const profiles = homophily.department_profiles || [];
    if (!profiles.length) return;

    const sorted = [...profiles].sort((a, b) => b.homophily_index - a.homophily_index);
    const W = 420, H = Math.max(200, sorted.length * 28 + 40);
    const margin = { top: 10, right: 60, bottom: 20, left: 60 };
    const innerW  = W - margin.left - margin.right;
    const innerH  = H - margin.top - margin.bottom;

    const svg = d3.select(svgRef.current);
    svg.selectAll("*").remove();
    svg.attr("viewBox", `0 0 ${W} ${H}`).attr("width", "100%");

    const g = svg.append("g").attr("transform", `translate(${margin.left},${margin.top})`);

    const y = d3.scaleBand().domain(sorted.map(d => d.department)).range([0, innerH]).padding(0.3);
    const x = d3.scaleLinear().domain([0, 1]).range([0, innerW]);

    // Background track
    g.selectAll(".bg-bar").data(sorted).join("rect")
      .attr("class", "bg-bar")
      .attr("y", d => y(d.department))
      .attr("x", 0).attr("height", y.bandwidth()).attr("width", innerW)
      .attr("fill", "#1a2235").attr("rx", 3);

    // Fill
    g.selectAll(".fill-bar").data(sorted).join("rect")
      .attr("class", "fill-bar")
      .attr("y", d => y(d.department))
      .attr("x", 0)
      .attr("height", y.bandwidth())
      .attr("width", d => x(d.homophily_index))
      .attr("fill", d => DEPT_COLORS[d.department] || "#95a5a6")
      .attr("rx", 3)
      .attr("opacity", 0.8);

    // Labels - right
    g.selectAll(".val-label").data(sorted).join("text")
      .attr("class", "val-label")
      .attr("y", d => y(d.department) + y.bandwidth() / 2 + 4)
      .attr("x", d => x(d.homophily_index) + 6)
      .attr("fill", "#e2e8f0")
      .attr("font-size", "10px")
      .text(d => `${(d.homophily_index * 100).toFixed(0)}%`);

    // Y axis labels
    g.selectAll(".dept-label").data(sorted).join("text")
      .attr("class", "dept-label")
      .attr("y", d => y(d.department) + y.bandwidth() / 2 + 4)
      .attr("x", -6)
      .attr("text-anchor", "end")
      .attr("fill", d => DEPT_COLORS[d.department] || "#95a5a6")
      .attr("font-size", "10px")
      .attr("font-family", "monospace")
      .text(d => d.department);
  }, [homophily]);

  if (!homophily) return <div className="homophily-empty">Loading homophily data…</div>;

  const g = homophily.global_homophily_index;

  return (
    <div className="homophily-panel">
      {/* Global metric */}
      <div className="hom-header">
        <div className="hom-index-ring">
          <svg viewBox="0 0 100 100" width="110" height="110">
            <circle cx="50" cy="50" r="42" fill="none" stroke="#1a2235" strokeWidth="10" />
            <circle
              cx="50" cy="50" r="42"
              fill="none"
              stroke="#38bdf8"
              strokeWidth="10"
              strokeDasharray={`${g * 263.9} 263.9`}
              strokeLinecap="round"
              transform="rotate(-90 50 50)"
            />
            <text x="50" y="47" textAnchor="middle" fill="#e2e8f0" fontSize="16" fontWeight="700" fontFamily="monospace">
              {(g * 100).toFixed(1)}%
            </text>
            <text x="50" y="63" textAnchor="middle" fill="#64748b" fontSize="8">
              Homophily
            </text>
          </svg>
        </div>
        <div className="hom-summary">
          <div className="hom-stat">
            <span>Same-Dept Edges</span>
            <b style={{ color: "#2ecc71" }}>{homophily.same_dept_edges}</b>
          </div>
          <div className="hom-stat">
            <span>Cross-Dept Edges</span>
            <b style={{ color: "#e74c3c" }}>{homophily.cross_dept_edges}</b>
          </div>
          <div className="hom-stat">
            <span>Total Edges</span>
            <b style={{ color: "#38bdf8" }}>{homophily.total_edges}</b>
          </div>
        </div>
      </div>

      <div className="hom-body">
        {/* Department breakdown chart */}
        <div className="hom-section">
          <h3 className="panel-title">Homophily by Department</h3>
          <svg ref={svgRef} />
        </div>

        {/* Top cross-dept bridges */}
        <div className="hom-section">
          <h3 className="panel-title">Top Cross-Dept Bridges</h3>
          <div className="bridge-list">
            {(homophily.top_cross_dept_bridges || []).map((b, i) => {
              const [d1, d2] = b.depts;
              const maxBridge = homophily.top_cross_dept_bridges[0]?.count || 1;
              return (
                <div key={i} className="bridge-row">
                  <span className="bridge-rank">#{i + 1}</span>
                  <span className="bridge-dept" style={{ color: DEPT_COLORS[d1] || "#95a5a6" }}>{d1}</span>
                  <span className="bridge-arrow">↔</span>
                  <span className="bridge-dept" style={{ color: DEPT_COLORS[d2] || "#95a5a6" }}>{d2}</span>
                  <div className="bridge-bar-wrap">
                    <div
                      className="bridge-bar"
                      style={{ width: `${(b.count / maxBridge) * 100}%` }}
                    />
                  </div>
                  <span className="bridge-count">{b.count}</span>
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
}
