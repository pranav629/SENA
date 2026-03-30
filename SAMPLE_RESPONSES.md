# Sample API Responses

## GET /graph?snapshot=-1
```json
{
  "snapshot": -1,
  "nodes": [
    {
      "id": 197,
      "department": "SFLE",
      "centrality": 1.0,
      "community": 0,
      "x": 142.3,
      "y": -88.7,
      "degree": 47
    },
    {
      "id": 147,
      "department": "DST",
      "centrality": 0.71796,
      "community": 1,
      "x": -201.1,
      "y": 55.2,
      "degree": 38
    }
  ],
  "edges": [
    {
      "source": 197,
      "target": 147,
      "count": 12,
      "weight": 13.44,
      "tcp": 0.4167,
      "is_weak": false
    },
    {
      "source": 74,
      "target": 426,
      "count": 3,
      "weight": 5.82,
      "tcp": 0.0,
      "is_weak": true
    }
  ],
  "stats": {
    "num_nodes": 217,
    "num_edges": 4274
  }
}
```

## GET /centrality
```json
{
  "centrality": [
    { "node": 197, "score": 1.0,     "department": "SFLE", "rank": 1 },
    { "node": 147, "score": 0.71796, "department": "DST",  "rank": 2 },
    { "node": 741, "score": 0.69082, "department": "DCAR", "rank": 3 }
  ]
}
```

## GET /communities
```json
{
  "num_communities": 3,
  "communities": [
    {
      "id": 0,
      "nodes": [197, 251, 413, 432, 461],
      "size": 72,
      "departments": ["SFLE", "DMI", "DSE", "DST"]
    },
    {
      "id": 1,
      "nodes": [147, 77, 215, 290],
      "size": 89,
      "departments": ["DST", "DMCT", "DMI"]
    }
  ]
}
```

## GET /dashboard
```json
{
  "top_nodes": [
    { "rank": 1, "node": 197, "score": 1.0,     "department": "SFLE", "community": 0 },
    { "rank": 2, "node": 147, "score": 0.71796,  "department": "DST",  "community": 1 },
    { "rank": 3, "node": 741, "score": 0.69082,  "department": "DCAR", "community": 0 }
  ],
  "total_nodes": 217,
  "total_edges": 4274,
  "num_communities": 3,
  "num_departments": 12,
  "alpha": 0.9,
  "num_snapshots": 20
}
```

## GET /snapshots
```json
{
  "snapshots": [
    { "snapshot": 0,  "t_start": 28840,  "t_end": 77584,  "nodes": 94,  "edges": 124 },
    { "snapshot": 1,  "t_start": 77584,  "t_end": 126328, "nodes": 112, "edges": 203 },
    { "snapshot": 19, "t_start": 974392, "t_end": 1022380,"nodes": 38,  "edges": 76  }
  ]
}
```
