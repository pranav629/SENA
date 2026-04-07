import { useState, useEffect, useCallback, useRef } from "react";
import GraphCanvas from "./components/GraphCanvas";
import ControlPanel from "./components/ControlPanel";
import Dashboard from "./components/Dashboard";
import CentralityPanel from "./components/CentralityPanel";
import CoxPanel from "./components/CoxPanel";
import HomophilyPanel from "./components/HomophilyPanel";
import TimelinePanel from "./components/TimelinePanel";
import NodeDetailDrawer from "./components/NodeDetailDrawer";
import EdgesPanel from "./components/EdgesPanel";
import {
  fetchGraph, fetchCentrality, fetchCommunities, fetchDashboard, fetchSnapshots,
  fetchHomophily, fetchCox, fetchTimeline, fetchNodeDetail,
} from "./utils/api";
import "./App.css";

const VIEWS = [
  { key: "graph",      label: "Graph",      icon: "⬡" },
  { key: "edges",      label: "Edges",      icon: "🔗" },
  { key: "communities",label: "Communities",icon: "◎" },
  { key: "centrality", label: "Centrality", icon: "◈" },
  { key: "cox",        label: "Mobility",   icon: "🎯" },
  { key: "homophily",  label: "Homophily",  icon: "⇌" },
  { key: "timeline",   label: "Timeline",   icon: "📈" },
];

export default function App() {
  const [graphData,       setGraphData]       = useState(null);
  const [centrality,      setCentrality]      = useState([]);
  const [communities,     setCommunities]     = useState(null);
  const [dashboard,       setDashboard]       = useState(null);
  const [snapshots,       setSnapshots]       = useState([]);
  const [homophily,       setHomophily]       = useState(null);
  const [cox,             setCox]             = useState(null);
  const [timeline,        setTimeline]        = useState(null);
  const [nodeDetail,      setNodeDetail]      = useState(null);
  const [selectedNode,    setSelectedNode]    = useState(null);

  const [currentSnapshot, setCurrentSnapshot] = useState(-1);
  const [isPlaying,        setIsPlaying]       = useState(false);
  const [loading,          setLoading]         = useState(true);
  const [error,            setError]           = useState(null);
  const [view,             setView]            = useState("graph");
  const [showWeakTies,     setShowWeakTies]    = useState(true);
  const [highlightTop,     setHighlightTop]    = useState(true);
  const playRef = useRef(null);

  // Initial load
  useEffect(() => {
    async function init() {
      try {
        setLoading(true);
        const [g, c, comm, d, s, h, cox_, tl] = await Promise.all([
          fetchGraph(-1),
          fetchCentrality(),
          fetchCommunities(),
          fetchDashboard(),
          fetchSnapshots(),
          fetchHomophily(),
          fetchCox(),
          fetchTimeline(),
        ]);
        setGraphData(g);
        setCentrality(c.centrality);
        setCommunities(comm);
        setDashboard(d);
        setSnapshots(s.snapshots);
        setHomophily(h);
        setCox(cox_);
        setTimeline(tl.timeline);
      } catch (e) {
        setError(e.message);
      } finally {
        setLoading(false);
      }
    }
    init();
  }, []);

  // Load snapshot on change
  useEffect(() => {
    if (loading) return;
    fetchGraph(currentSnapshot).then(setGraphData).catch(console.error);
  }, [currentSnapshot]);

  // Node detail fetch
  const handleNodeClick = useCallback(async (nodeId) => {
    setSelectedNode(nodeId);
    try {
      const detail = await fetchNodeDetail(nodeId);
      setNodeDetail(detail);
    } catch (e) {
      console.error("Node detail fetch failed:", e);
    }
  }, []);

  const closeDrawer = () => { setNodeDetail(null); setSelectedNode(null); };

  // Playback
  useEffect(() => {
    if (isPlaying) {
      playRef.current = setInterval(() => {
        setCurrentSnapshot((prev) => {
          const next = prev + 1;
          if (next >= snapshots.length) {
            setIsPlaying(false);
            return -1;
          }
          return next;
        });
      }, 800);
    } else {
      clearInterval(playRef.current);
    }
    return () => clearInterval(playRef.current);
  }, [isPlaying, snapshots.length]);

  const handlePlay  = useCallback(() => {
    if (currentSnapshot === -1 || currentSnapshot >= snapshots.length - 1) {
      setCurrentSnapshot(0);
    }
    setIsPlaying(true);
  }, [currentSnapshot, snapshots.length]);

  const handlePause = () => setIsPlaying(false);
  const handleReset = () => { setIsPlaying(false); setCurrentSnapshot(-1); };

  if (loading) return (
    <div className="loading-screen">
      <div className="loading-orb" />
      <p>Building temporal graph…</p>
      <span>Computing centrality, communities & Cox model</span>
    </div>
  );

  if (error) return (
    <div className="error-screen">
      <h2>Connection Error</h2>
      <p>{error}</p>
      <small>Make sure the FastAPI backend is running on <code>http://localhost:8000</code></small>
    </div>
  );

  const snapshotLabel = currentSnapshot === -1
    ? "Aggregated (All Time)"
    : `Window ${currentSnapshot + 1} / ${snapshots.length}  [t=${snapshots[currentSnapshot]?.t_start}–${snapshots[currentSnapshot]?.t_end}]`;

  return (
    <div className="app" onClick={nodeDetail ? closeDrawer : undefined}>
      {/* Header */}
      <header className="app-header">
        <div className="header-left">
          <div className="logo-mark">TN</div>
          <div>
            <h1>Temporal Network</h1>
            <p>Betweenness · Weak Ties · Homophily · Cox Model</p>
          </div>
        </div>
        <nav className="header-nav">
          {VIEWS.map(v => (
            <button key={v.key} className={`nav-btn ${view === v.key ? "active" : ""}`}
              onClick={() => setView(v.key)}>
              <span className="nav-icon">{v.icon}</span>{v.label}
            </button>
          ))}
        </nav>
        <div className="header-stats">
          {dashboard && <>
            <span><b>{dashboard.total_nodes}</b> nodes</span>
            <span><b>{dashboard.total_edges}</b> edges</span>
            <span><b>{dashboard.num_communities}</b> communities</span>
            {cox && <span><b>C={cox.concordance_index?.toFixed(3)}</b> Cox</span>}
          </>}
        </div>
      </header>

      <div className="app-body">
        {/* Left sidebar */}
        <aside className="sidebar">
          <ControlPanel
            snapshots={snapshots}
            currentSnapshot={currentSnapshot}
            isPlaying={isPlaying}
            onPlay={handlePlay}
            onPause={handlePause}
            onReset={handleReset}
            onSnapshotChange={setCurrentSnapshot}
            showWeakTies={showWeakTies}
            onToggleWeakTies={() => setShowWeakTies(v => !v)}
            highlightTop={highlightTop}
            onToggleHighlight={() => setHighlightTop(v => !v)}
            snapshotLabel={snapshotLabel}
          />
          {dashboard && <Dashboard data={dashboard} />}
        </aside>

        {/* Main area */}
        <main className="main-area" style={{ position: "relative" }}>
          {view === "graph" && graphData && (
            <GraphCanvas
              data={graphData}
              communities={communities}
              showWeakTies={showWeakTies}
              highlightTop={highlightTop}
              topNodes={dashboard?.top_nodes?.map(n => n.node) || []}
              onNodeClick={handleNodeClick}
            />
          )}

          {view === "edges" && graphData && (
            <EdgesPanel data={graphData} />
          )}

          {view === "communities" && communities && (
            <CommunitiesView communities={communities} departments={graphData?.nodes} />
          )}

          {view === "centrality" && (
            <CentralityPanel centrality={centrality} />
          )}

          {view === "cox" && (
            <CoxPanel cox={cox} />
          )}

          {view === "homophily" && (
            <HomophilyPanel homophily={homophily} />
          )}

          {view === "timeline" && (
            <TimelinePanel timeline={timeline} />
          )}

          {/* Node detail drawer */}
          {nodeDetail && (
            <div
              className="node-drawer-overlay"
              onClick={e => e.stopPropagation()}
            >
              <NodeDetailDrawer nodeDetail={nodeDetail} onClose={closeDrawer} />
            </div>
          )}
        </main>
      </div>

      <footer className="snapshot-bar">
        <span className="snapshot-label">{snapshotLabel}</span>
        {graphData && <span>{graphData.stats.num_nodes} nodes · {graphData.stats.num_edges} edges</span>}
        {selectedNode && <span style={{ color: "#f59e0b" }}>Selected: Node {selectedNode}</span>}
      </footer>
    </div>
  );
}

// ── Inline Communities View ────────────────────────────────────────────────────
const COMM_COLORS = [
  "#e74c3c","#3498db","#2ecc71","#f39c12","#9b59b6",
  "#1abc9c","#e67e22","#34495e","#e91e63","#00bcd4",
];

function CommunitiesView({ communities, departments }) {
  if (!communities) return null;
  const deptMap = {};
  (departments || []).forEach(n => { deptMap[n.id] = n.department; });

  return (
    <div className="communities-view">
      <div className="communities-grid">
        {communities.communities.map(comm => (
          <div key={comm.id} className="community-card"
            style={{ borderColor: COMM_COLORS[comm.id % COMM_COLORS.length] }}>
            <div className="community-header"
              style={{ background: COMM_COLORS[comm.id % COMM_COLORS.length] + "22" }}>
              <span className="community-dot"
                style={{ background: COMM_COLORS[comm.id % COMM_COLORS.length] }} />
              <h3>Community {comm.id + 1}</h3>
              <span className="community-size">{comm.size} members</span>
            </div>
            <div className="community-depts">
              {comm.departments.map(d => <span key={d} className="dept-chip">{d}</span>)}
            </div>
            <div className="community-nodes">
              {comm.nodes.slice(0, 12).map(n => (
                <span key={n} className="node-chip">
                  {n}<small>{deptMap[n] ? ` · ${deptMap[n]}` : ""}</small>
                </span>
              ))}
              {comm.nodes.length > 12 && <span className="more-chip">+{comm.nodes.length - 12} more</span>}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
