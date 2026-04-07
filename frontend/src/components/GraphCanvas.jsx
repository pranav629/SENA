import { useEffect, useRef, useMemo } from "react";
import * as d3 from "d3";

const DEPT_COLORS = {
  DCAR: "#e74c3c", DG: "#e67e22", DISQ: "#f1c40f",
  DMCT: "#2ecc71", DMI: "#3498db", DSE: "#9b59b6",
  DST: "#1abc9c", SCOM: "#e91e63", SDOC: "#00bcd4",
  SFLE: "#ff6b6b", SRH: "#fd79a8", SSI: "#a29bfe",
  UNKNOWN: "#95a5a6",
};

const COMM_COLORS = [
  "#e74c3c","#3498db","#2ecc71","#f39c12","#9b59b6",
  "#1abc9c","#e67e22","#34495e","#e91e63","#00bcd4",
];

export default function GraphCanvas({ data, communities, showWeakTies, highlightTop, topNodes, onNodeClick }) {
  const svgRef = useRef(null);
  const simRef = useRef(null);

  const commMap = useMemo(() => {
    const m = {};
    communities?.communities?.forEach(c => c.nodes.forEach(n => { m[n] = c.id; }));
    return m;
  }, [communities]);

  useEffect(() => {
    if (!data || !svgRef.current) return;

    const container = svgRef.current.parentElement;
    const W = container.clientWidth || 900;
    const H = container.clientHeight || 700;

    const svg = d3.select(svgRef.current);
    svg.selectAll("*").remove();
    svg.attr("viewBox", `0 0 ${W} ${H}`);

    // Defs — arrow markers and glow filter
    const defs = svg.append("defs");
    defs.append("filter").attr("id", "glow")
      .append("feGaussianBlur").attr("stdDeviation", "4").attr("result", "blur");
    const feMerge = defs.select("filter").append("feMerge");
    feMerge.append("feMergeNode").attr("in", "blur");
    feMerge.append("feMergeNode").attr("in", "SourceGraphic");

    // Zoom layer
    const g = svg.append("g");
    svg.call(d3.zoom().scaleExtent([0.1, 4])
      .on("zoom", e => g.attr("transform", e.transform)));

    // Filter edges
    const edges = showWeakTies ? data.edges : data.edges.filter(e => !e.is_weak);
    const nodeIds = new Set();
    edges.forEach(e => { nodeIds.add(e.source); nodeIds.add(e.target); });
    data.nodes.forEach(n => nodeIds.add(n.id));

    const nodes = data.nodes.filter(n => nodeIds.has(n.id)).map(n => ({
      ...n,
      community: commMap[n.id] ?? -1,
    }));

    const nodeMap = {};
    nodes.forEach(n => { nodeMap[n.id] = n; });

    const links = edges.map(e => ({
      ...e,
      source: nodeMap[e.source],
      target: nodeMap[e.target],
    })).filter(e => e.source && e.target);

    // ── Force simulation ───────────────────────────────────────────────────
    if (simRef.current) simRef.current.stop();

    const sim = d3.forceSimulation(nodes)
      .force("link", d3.forceLink(links)
        .id(d => d.id)
        .distance(d => 60 / (d.weight || 1) + 20)
        .strength(0.4))
      .force("charge", d3.forceManyBody().strength(-120))
      .force("center", d3.forceCenter(W / 2, H / 2))
      .force("collision", d3.forceCollide().radius(d => nodeRadius(d) + 4));

    simRef.current = sim;

    const tooltip = d3.select("body").select(".graph-tooltip");

    // ── Edges ──────────────────────────────────────────────────────────────
    const linkGroup = g.append("g").attr("class", "links")
      .selectAll("g").data(links).join("g");

    const linkPath = linkGroup.append("line")
      .attr("class", "link-path")
      .attr("stroke", d => d.is_weak ? "#64748b" : "#94a3b8")
      .attr("stroke-width", d => d.is_weak ? 1 : Math.min(Math.sqrt(d.weight || 1), 4))
      .attr("stroke-opacity", d => d.is_weak ? 0.35 : 0.6)
      .attr("stroke-dasharray", d => d.is_weak ? "4,3" : null)
      .attr("pointer-events", "none");

    const linkHitbox = linkGroup.append("line")
      .attr("stroke", "transparent")
      .attr("stroke-width", 8)
      .style("cursor", "crosshair");

    linkHitbox.on("mouseover", (e, d) => {
      d3.select(e.target.parentNode).select(".link-path").attr("stroke", "#38bdf8").attr("stroke-opacity", 1);
      tooltip.style("opacity", 1)
        .html(`
          <strong>Edge Details</strong><br/>
          Source: <b>${d.source.id}</b> → Target: <b>${d.target.id}</b><br/>
          Interactions: <b>${d.count}</b><br/>
          Closure (TCP): <b style="color: ${d.is_weak ? '#f59e0b' : '#2ecc71'}">${(d.tcp * 100).toFixed(1)}%</b><br/>
          Type: <b>${d.is_weak ? "Weak Tie (Bridge)" : "Strong Tie"}</b>
        `);
    })
    .on("mousemove", e => {
      tooltip.style("left", e.pageX + 12 + "px").style("top", e.pageY - 10 + "px");
    })
    .on("mouseout", (e, d) => {
      d3.select(e.target.parentNode).select(".link-path")
        .attr("stroke", d.is_weak ? "#64748b" : "#94a3b8")
        .attr("stroke-opacity", d.is_weak ? 0.35 : 0.6);
      tooltip.style("opacity", 0);
    });

    // ── Nodes ──────────────────────────────────────────────────────────────
    const node = g.append("g").attr("class", "nodes")
      .selectAll("g").data(nodes).join("g")
      .attr("class", "node-group")
      .call(d3.drag()
        .on("start", (e, d) => { if (!e.active) sim.alphaTarget(0.3).restart(); d.fx = d.x; d.fy = d.y; })
        .on("drag", (e, d) => { d.fx = e.x; d.fy = e.y; })
        .on("end", (e, d) => { if (!e.active) sim.alphaTarget(0); d.fx = null; d.fy = null; }));

    // Glow ring for top nodes
    node.filter(d => highlightTop && topNodes.includes(d.id))
      .append("circle")
      .attr("r", d => nodeRadius(d) + 6)
      .attr("fill", "none")
      .attr("stroke", "#f59e0b")
      .attr("stroke-width", 2)
      .attr("stroke-opacity", 0.8)
      .attr("filter", "url(#glow)");

    // Main circle
    node.append("circle")
      .attr("r", d => nodeRadius(d))
      .attr("fill", d => nodeColor(d))
      .attr("stroke", "#1e293b")
      .attr("stroke-width", 1.5);

    // Label for high-degree or top nodes
    node.filter(d => d.degree > 8 || (highlightTop && topNodes.includes(d.id)))
      .append("text")
      .text(d => d.id)
      .attr("text-anchor", "middle")
      .attr("dy", d => -nodeRadius(d) - 4)
      .attr("fill", "#e2e8f0")
      .attr("font-size", "9px")
      .attr("font-family", "monospace")
      .attr("pointer-events", "none");

    node.on("mouseover", (e, d) => {
      tooltip.style("opacity", 1)
        .html(`
          <strong>Node ${d.id}</strong><br/>
          Dept: <b>${d.department}</b><br/>
          Centrality: <b>${d.centrality.toFixed(4)}</b><br/>
          Community: <b>${d.community === -1 ? "—" : d.community + 1}</b><br/>
          Degree: <b>${d.degree}</b>
        `);
    })
    .on("mousemove", e => {
      tooltip.style("left", e.pageX + 12 + "px").style("top", e.pageY - 10 + "px");
    })
    .on("mouseout", () => tooltip.style("opacity", 0))
    .on("click", (e, d) => {
      e.stopPropagation();
      if (onNodeClick) onNodeClick(d.id);
    });

    sim.on("tick", () => {
      linkGroup.selectAll("line")
        .attr("x1", d => d.source.x).attr("y1", d => d.source.y)
        .attr("x2", d => d.target.x).attr("y2", d => d.target.y);
      node.attr("transform", d => `translate(${d.x},${d.y})`);
    });

    return () => sim.stop();
  }, [data, showWeakTies, highlightTop, topNodes, commMap]);

  function nodeRadius(d) {
    return Math.max(4, Math.min(18, 4 + d.centrality * 18));
  }

  function nodeColor(d) {
    if (d.community !== undefined && d.community >= 0) {
      return COMM_COLORS[d.community % COMM_COLORS.length];
    }
    return DEPT_COLORS[d.department] || DEPT_COLORS.UNKNOWN;
  }

  return (
    <div className="graph-container">
      <svg ref={svgRef} className="graph-svg" />
    </div>
  );
}
