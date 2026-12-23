// Tabs have a bounded set of panels. Score every nonempty split, counting a gap
// per panel (the extra trailing gap cancels between the two columns).
export function balancedRight(
  order: string[],
  preferred: string[],
  heights: ReadonlyMap<string, number>,
  gap: number,
  held?: string,
) {
  if (order.length < 2) return preferred
  const choices: { right: string[]; difference: number; moves: number }[] = []
  function split(index: number, right: string[], delta: number, moves: number) {
    if (index === order.length) {
      if (right.length && right.length < order.length)
        choices.push({ right, difference: Math.abs(delta), moves })
      return
    }
    const name = order[index]
    const size = heights.get(name)! + gap
    const wasRight = preferred.includes(name)
    if (name !== held || !wasRight) split(index + 1, right, delta - size, moves + Number(wasRight))
    if (name !== held || wasRight)
      split(index + 1, [...right, name], delta + size, moves + Number(!wasRight))
  }
  split(0, [], 0, 0)
  const best = Math.min(...choices.map((c) => c.difference))
  return choices
    .filter((c) => c.difference <= best + gap)
    .sort((a, b) => a.moves - b.moves || a.difference - b.difference)[0].right
}
