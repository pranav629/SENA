"""Load and parse contact + department datasets."""

from typing import List, Tuple, Dict


def load_contacts(path: str) -> List[Tuple[int, int, int]]:
    """
    Parse contact file with format: t i j (space-separated).
    Returns list of (t, i, j) tuples sorted by time.
    """
    contacts: List[Tuple[int, int, int]] = []
    with open(path, "r") as fh:
        for line in fh:
            line = line.strip()
            if not line:
                continue
            parts = line.split()
            if len(parts) < 3:
                continue
            t, i, j = int(parts[0]), int(parts[1]), int(parts[2])
            contacts.append((t, i, j))
    contacts.sort(key=lambda x: x[0])
    return contacts


def load_departments(path: str) -> Dict[int, str]:
    """
    Parse department file with format: i  Di (tab/space-separated).
    Returns dict mapping node id → department code.
    """
    depts: Dict[int, str] = {}
    with open(path, "r") as fh:
        for line in fh:
            line = line.strip()
            if not line:
                continue
            parts = line.split()
            if len(parts) < 2:
                continue
            node_id = int(parts[0])
            dept = parts[1]
            depts[node_id] = dept
    return depts
