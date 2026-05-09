export type TeamColor = "green" | "blue" | "red";

const FREE_INDICES = new Set([0, 9, 90, 99]);

function squareBelongsToTeam(
  index: number,
  chips: Record<number, TeamColor>,
  team: TeamColor
): boolean {
  if (FREE_INDICES.has(index)) return true;
  return chips[index] === team;
}

function getLine(
  index: number,
  direction: "row" | "col" | "diag1" | "diag2"
): number[] {
  const row = Math.floor(index / 10);
  const col = index % 10;

  if (direction === "row") {
    return Array.from({ length: 10 }, (_, c) => row * 10 + c);
  }
  if (direction === "col") {
    return Array.from({ length: 10 }, (_, r) => r * 10 + col);
  }
  if (direction === "diag1") {
    // top-left → bottom-right
    const offset = Math.min(row, col);
    const line: number[] = [];
    let r = row - offset;
    let c = col - offset;
    while (r < 10 && c < 10) { line.push(r * 10 + c); r++; c++; }
    return line;
  }
  // diag2: top-right → bottom-left
  const offset = Math.min(row, 9 - col);
  const line: number[] = [];
  let r = row - offset;
  let c = col + offset;
  while (r < 10 && c >= 0) { line.push(r * 10 + c); r++; c--; }
  return line;
}

// Returns arrays of 5 indices for each new sequence completed through `index`.
// A sequence is "new" if at least one of its squares wasn't already locked.
export function findNewSequences(
  index: number,
  team: TeamColor,
  chips: Record<number, TeamColor>,
  locked: Set<number>
): number[][] {
  const directions = ["row", "col", "diag1", "diag2"] as const;
  const found: number[][] = [];
  const seen = new Set<string>();

  for (const dir of directions) {
    const line = getLine(index, dir);
    for (let start = 0; start <= line.length - 5; start++) {
      const window = line.slice(start, start + 5);
      if (!window.includes(index)) continue;
      if (!window.every((idx) => squareBelongsToTeam(idx, chips, team))) continue;
      if (window.every((idx) => locked.has(idx))) continue; // already counted
      const key = window.join(",");
      if (!seen.has(key)) { seen.add(key); found.push(window); }
    }
  }

  return found;
}

export function getRequiredSequences(teamCount: number): number {
  return teamCount >= 3 ? 1 : 2;
}
