// The chart: a branching map of rooms across the flooded atlas. Rows run
// bottom to top; every route ends at the Atlas Warden, and the run ends
// there one way or the other.

export const NODE_KINDS = {
  battle: { label: 'Battle', glyph: '⚔', color: '#e4572e' },
  elite: { label: 'Elite', glyph: '☠', color: '#9d4edd' },
  event: { label: 'Strange Shore', glyph: '❓', color: '#4cc9f0' },
  rest: { label: 'Safe Harbour', glyph: '🔥', color: '#ffb703' },
  shop: { label: 'Tide Market', glyph: '🪙', color: '#ffd166' },
  treasure: { label: 'Sunken Cache', glyph: '💎', color: '#06d6a0' },
  boss: { label: 'The Atlas Warden', glyph: '🗿', color: '#ef476f' },
  start: { label: 'Home Port', glyph: '⚓', color: '#a8dadc' },
};

const ROW_PLAN = [
  ['battle', 'battle', 'battle'],
  ['battle', 'event', 'battle', 'battle'],
  ['event', 'battle', 'shop', 'battle'],
  ['battle', 'elite', 'battle', 'event'],
  ['rest', 'battle', 'treasure', 'battle'],
  ['battle', 'event', 'elite', 'battle'],
  ['shop', 'battle', 'battle', 'rest'],
  ['elite', 'battle', 'event', 'battle'],
  ['rest', 'rest', 'battle'],
];

export function generateMap(rng) {
  const rows = [];
  let id = 0;
  ROW_PLAN.forEach((kinds, rowIndex) => {
    const shuffled = rng.shuffle(kinds);
    const row = shuffled.map((kind, col) => ({
      id: id++,
      kind,
      row: rowIndex,
      col,
      cols: shuffled.length,
      // a little hand-drawn wobble, fixed by the seed
      wobbleX: (rng.next() - 0.5) * 52,
      wobbleY: (rng.next() - 0.5) * 10,
      next: [],
      visited: false,
    }));
    rows.push(row);
  });

  // Connect each room to one or two rooms in the row above, then make sure
  // every room above can actually be reached from somewhere below.
  for (let r = 0; r < rows.length - 1; r++) {
    const here = rows[r];
    const above = rows[r + 1];
    for (const node of here) {
      const center = (node.col / Math.max(1, here.length - 1)) * (above.length - 1);
      const sorted = above
        .map((n) => ({ n, d: Math.abs(n.col - center) }))
        .sort((a, b) => a.d - b.d);
      node.next.push(sorted[0].n.id);
      if (sorted[1] && rng.chance(0.55)) node.next.push(sorted[1].n.id);
      node.next = [...new Set(node.next)];
    }
    for (const target of above) {
      const reachable = here.some((n) => n.next.includes(target.id));
      if (!reachable) {
        const center = (target.col / Math.max(1, above.length - 1)) * (here.length - 1);
        const nearest = here.slice().sort((a, b) => Math.abs(a.col - center) - Math.abs(b.col - center))[0];
        nearest.next.push(target.id);
      }
    }
  }

  const boss = {
    id: id++, kind: 'boss', row: rows.length, col: 0, cols: 1,
    wobbleX: 0, wobbleY: 0, next: [], visited: false,
  };
  for (const node of rows[rows.length - 1]) node.next = [boss.id];
  rows.push([boss]);

  const nodes = rows.flat();
  return { rows, nodes, byId: Object.fromEntries(nodes.map((n) => [n.id, n])) };
}

export function reachableFrom(map, currentId) {
  if (currentId === null || currentId === undefined) {
    return map.rows[0].map((n) => n.id);
  }
  return map.byId[currentId].next.slice();
}

export function nodePosition(node, width, height) {
  // Rows climb from the bottom of the chart to the boss at the top.
  const top = 176;
  const bottom = height - 84;
  const rowsTotal = 10;
  const y = bottom - (node.row / (rowsTotal - 1)) * (bottom - top) + node.wobbleY;
  // Rooms sit on a shared four-lane grid (three-room rows use the middle
  // lanes), so routes run mostly upward instead of across the whole chart.
  const laneStep = node.cols === 3 ? 1.15 : 1;
  const lane = node.cols === 1 ? 1.5 : 1.5 + (node.col - (node.cols - 1) / 2) * laneStep;
  const x = width / 2 + (lane - 1.5) * 235 + node.wobbleX * 0.6;
  return { x, y };
}
