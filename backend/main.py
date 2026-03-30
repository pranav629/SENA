"""
Dynamic Betweenness-Based Community Detection with Weak Tie Weighting
for Temporal Workplace Networks — FastAPI Backend
"""

from fastapi import FastAPI, HTTPException, Query
from fastapi.middleware.cors import CORSMiddleware
from typing import Optional
import math
import os

from data_loader import load_contacts, load_departments
from graph_engine import TemporalGraphEngine

app = FastAPI(title="Temporal Workplace Network API", version="1.0.0")

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# ── Global engine ──────────────────────────────────────────────────────────────
engine: Optional[TemporalGraphEngine] = None


@app.on_event("startup")
async def startup():
    global engine
    base = os.path.dirname(__file__)
    contacts_path = os.path.join(base, "data", "contact_dat.txt")
    dept_path = os.path.join(base, "data", "dept_csv.txt")

    contacts = load_contacts(contacts_path)
    departments = load_departments(dept_path)

    engine = TemporalGraphEngine(contacts, departments, alpha=0.9, num_snapshots=20)
    engine.build()
    print(f"Engine ready — {len(engine.all_nodes)} nodes, "
          f"{engine.num_snapshots} snapshots")


# ── Helpers ────────────────────────────────────────────────────────────────────
def _check_engine():
    if engine is None:
        raise HTTPException(503, "Engine not initialised")


# ── Routes ─────────────────────────────────────────────────────────────────────
@app.get("/")
def root():
    return {"status": "ok", "message": "Temporal Network API"}


@app.get("/graph")
def get_graph(snapshot: int = Query(default=-1,
                                    description="-1 = aggregated; 0..N-1 = specific snapshot")):
    """
    Return nodes and edges.
    snapshot=-1  → full aggregated graph
    snapshot=k   → graph at time window k
    """
    _check_engine()
    return engine.get_graph(snapshot)


@app.get("/centrality")
def get_centrality():
    """Return dynamic betweenness centrality for every node."""
    _check_engine()
    return engine.get_centrality()


@app.get("/communities")
def get_communities():
    """Return community assignments detected on the aggregated graph."""
    _check_engine()
    return engine.get_communities()


@app.get("/snapshots")
def get_snapshots():
    """Return metadata about available time snapshots."""
    _check_engine()
    return engine.get_snapshot_meta()


@app.get("/dashboard")
def get_dashboard():
    """Return top-10 central nodes + community summary."""
    _check_engine()
    return engine.get_dashboard()
