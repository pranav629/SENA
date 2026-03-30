# 🌐 Dynamic Betweenness-Based Community Detection
### ⚡ Weak Tie Weighting for Temporal Workplace Networks

## 📖 Overview
A temporal network analysis tool that detects workplace community evolution using dynamic betweenness and weak tie weighting.

---

## 🚀 Quick Start

### 1. Clone & Setup
```bash
git clone <repository-url>
cd temporal-network
```

### 2. Run Backend (FastAPI)
```bash
cd backend
pip install -r requirements.txt
uvicorn main:app --reload --port 8000
```
*Live at: **http://localhost:8000/docs***

### 3. Run Frontend (React/Vite)
```bash
cd ../frontend
npm install
npm run dev
```
*Live at: **http://localhost:3000***

---

## ✨ Features
- **Dynamic Snapshots**: 20 temporal windows of network evolution.
- **Weak Tie Weighting**: Highlighting structural bridges ($P(i,j)$ triadic closure).
- **Interactive D3 Graph**: Real-time force-directed visualization.
- **Node Analysis**: Leaderboards for centrality and community memberships.

---
*Research & Visualization Tool*
