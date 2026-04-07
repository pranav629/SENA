/**
 * TimelinePanel — Network Evolution Over Time
 * Shows D3 line charts for edges, density, and cross-dept ratio
 */
import { useEffect, useRef, useState } from "react";
import * as d3 from "d3";

const METRICS = [
  { key: "edges",           label: "Edges",               color: "#38bdf8" },
  { key: "density",         label: "Density",             color: "#818cf8" },
  { key: "cross_dept_ratio",label: "Cross-Dept Ratio",    color: "#f59e0b" },
  { key: "nodes",           label: "Active Nodes",        color: "#2ecc71" },
];

function LineChart({ data, metricKey, color, label }) {
  const svgRef = useRef(null);

  useEffect(() => {
    if (!data?.length || !svgRef.current) return;
    const W = 340, H = 100;
    const m = { top: 8, right: 12, bottom: 22, left: 42 };
    const iW = W - m.left - m.right;
    const iH = H - m.top - m.bottom;

    const svg = d3.select(svgRef.current);
    svg.selectAll("*").remove();
    svg.attr("viewBox", `0 0 ${W} ${H}`).attr("width", "100%");

    const g = svg.append("g").attr("transform", `translate(${m.left},${m.top})`);

    const x = d3.scaleLinear().domain([0, data.length - 1]).range([0, iW]);
    const y = d3.scaleLinear()
      .domain([0, d3.max(data, d => d[metricKey]) * 1.1 || 1])
      .range([iH, 0]);

    // Grid lines
    g.selectAll(".grid-line").data(y.ticks(3)).join("line")
      .attr("class", "grid-line")
      .attr("x1", 0).attr("x2", iW)
      .attr("y1", d => y(d)).attr("y2", d => y(d))
      .attr("stroke", "#1e2d3d").attr("stroke-dasharray", "2,3");

    // Area
    const area = d3.area()
      .x((d, i) => x(i))
      .y0(iH)
      .y1(d => y(d[metricKey]))
      .curve(d3.curveCatmullRom);

    g.append("path")
      .datum(data)
      .attr("d", area)
      .attr("fill", color)
      .attr("opacity", 0.12);

    // Line
    const line = d3.line()
      .x((d, i) => x(i))
      .y(d => y(d[metricKey]))
      .curve(d3.curveCatmullRom);

    g.append("path")
      .datum(data)
      .attr("d", line)
      .attr("fill", "none")
      .attr("stroke", color)
      .attr("stroke-width", 2);

    // Dots
    g.selectAll(".dot").data(data).join("circle")
      .attr("class", "dot")
      .attr("cx", (d, i) => x(i))
      .attr("cy", d => y(d[metricKey]))
      .attr("r", 2.5)
      .attr("fill", color);

    // Axes
    g.append("g").attr("transform", `translate(0,${iH})`).call(
      d3.axisBottom(x).ticks(5).tickFormat(i => `W${i + 1}`)
    ).selectAll("text").attr("fill", "#64748b").attr("font-size", "9px");

    g.append("g").call(
      d3.axisLeft(y).ticks(3).tickFormat(v => v < 0.01 ? v.toExponential(1) : v.toFixed(2))
    ).selectAll("text").attr("fill", "#64748b").attr("font-size", "9px");

    svg.selectAll(".domain, .tick line").attr("stroke", "#1e2d3d");
  }, [data, metricKey, color]);

  return (
    <div className="timeline-chart-card">
      <div className="timeline-chart-label" style={{ color }}>{label}</div>
      <svg ref={svgRef} />
    </div>
  );
}

export default function TimelinePanel({ timeline }) {
  if (!timeline?.length) return <div className="timeline-empty">Loading timeline…</div>;

  const last = timeline[timeline.length - 1];
  const first = timeline[0];

  return (
    <div className="timeline-panel">
      <div className="timeline-summary">
        <div className="tl-stat">
          <span>Time Windows</span><b>{timeline.length}</b>
        </div>
        <div className="tl-stat">
          <span>t_start</span><b>{first?.t_start}</b>
        </div>
        <div className="tl-stat">
          <span>t_end</span><b>{last?.t_end}</b>
        </div>
        <div className="tl-stat">
          <span>Max Density</span>
          <b style={{ color: "#818cf8" }}>{d3max(timeline, "density").toFixed(4)}</b>
        </div>
        <div className="tl-stat">
          <span>Max Cross-Dept</span>
          <b style={{ color: "#f59e0b" }}>{(d3max(timeline, "cross_dept_ratio") * 100).toFixed(1)}%</b>
        </div>
      </div>

      <div className="timeline-charts-grid">
        {METRICS.map(m => (
          <LineChart
            key={m.key}
            data={timeline}
            metricKey={m.key}
            color={m.color}
            label={m.label}
          />
        ))}
      </div>

      {/* Snapshot table */}
      <div className="timeline-table-wrap">
        <table className="centrality-table">
          <thead>
            <tr>
              <th>Window</th><th>t_start</th><th>t_end</th>
              <th>Nodes</th><th>Edges</th>
              <th>Density</th><th>Cross-Dept %</th>
            </tr>
          </thead>
          <tbody>
            {timeline.map(row => (
              <tr key={row.snapshot}>
                <td className="rank-cell">W{row.snapshot + 1}</td>
                <td className="score-cell">{row.t_start}</td>
                <td className="score-cell">{row.t_end}</td>
                <td><span className="node-badge">{row.nodes}</span></td>
                <td className="score-cell">{row.edges}</td>
                <td className="score-cell" style={{ color: "#818cf8" }}>{row.density.toFixed(5)}</td>
                <td className="score-cell" style={{ color: "#f59e0b" }}>
                  {(row.cross_dept_ratio * 100).toFixed(1)}%
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

function d3max(arr, key) {
  return arr.reduce((m, d) => Math.max(m, d[key] || 0), 0);
}
