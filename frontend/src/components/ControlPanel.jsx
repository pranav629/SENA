export default function ControlPanel({
  snapshots, currentSnapshot, isPlaying,
  onPlay, onPause, onReset, onSnapshotChange,
  showWeakTies, onToggleWeakTies,
  highlightTop, onToggleHighlight,
  snapshotLabel,
}) {
  return (
    <div className="control-panel">
      <div className="panel-section">
        <h3 className="panel-title">Time Control</h3>
        <p className="snapshot-info">{snapshotLabel}</p>

        <div className="playback-row">
          <button className="ctrl-btn" onClick={onReset} title="Reset">⏮</button>
          {isPlaying
            ? <button className="ctrl-btn primary" onClick={onPause}>⏸ Pause</button>
            : <button className="ctrl-btn primary" onClick={onPlay}>▶ Play</button>
          }
          <button className="ctrl-btn" onClick={() => onSnapshotChange(-1)} title="Full view">⊞</button>
        </div>

        <input
          type="range"
          className="time-slider"
          min={-1}
          max={snapshots.length - 1}
          value={currentSnapshot}
          onChange={e => onSnapshotChange(Number(e.target.value))}
        />

        <div className="slider-labels">
          <span>All</span>
          <span>→</span>
          <span>Latest</span>
        </div>

        {snapshots[currentSnapshot] && (
          <div className="snapshot-stats">
            <div><span>Nodes</span><b>{snapshots[currentSnapshot].nodes}</b></div>
            <div><span>Edges</span><b>{snapshots[currentSnapshot].edges}</b></div>
          </div>
        )}
      </div>

      <div className="panel-section">
        <h3 className="panel-title">Display</h3>

        <label className="toggle-row">
          <span>Weak Ties</span>
          <div className={`toggle ${showWeakTies ? "on" : ""}`} onClick={onToggleWeakTies}>
            <div className="toggle-thumb" />
          </div>
        </label>

        <label className="toggle-row">
          <span>Highlight Top Nodes</span>
          <div className={`toggle ${highlightTop ? "on" : ""}`} onClick={onToggleHighlight}>
            <div className="toggle-thumb" />
          </div>
        </label>
      </div>

      <div className="panel-section">
        <h3 className="panel-title">Legend — Departments</h3>
        <div className="legend">
          {Object.entries(DEPT_COLORS).map(([dept, color]) => (
            <div key={dept} className="legend-item">
              <div className="legend-dot" style={{ background: color }} />
              <span>{dept}</span>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

const DEPT_COLORS = {
  DCAR: "#e74c3c", DG: "#e67e22", DISQ: "#f1c40f",
  DMCT: "#2ecc71", DMI: "#3498db", DSE: "#9b59b6",
  DST: "#1abc9c", SCOM: "#e91e63", SDOC: "#00bcd4",
  SFLE: "#ff6b6b", SRH: "#fd79a8", SSI: "#a29bfe",
};
