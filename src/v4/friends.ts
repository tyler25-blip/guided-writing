// Who is a friend, and in which order (plain code, no AI). At most four; the order is the order of the faces in the side rail.
export const MAX_FRIENDS = 4

export const isFull = (f: string[]) => f.length >= MAX_FRIENDS
export const add = (f: string[], id: string) => (f.includes(id) || isFull(f) ? f : [...f, id])

// put `id` in the place of `out`; the others stay where they are
export const swap = (f: string[], out: string, id: string) => (f.includes(id) ? f : f.map((x) => (x === out ? id : x)))

// move a friend to the place of another one
export function move(f: string[], id: string, to: number): string[] {
  if (!f.includes(id)) return f
  const rest = f.filter((x) => x !== id)
  rest.splice(Math.max(0, Math.min(to, rest.length)), 0, id)
  return rest
}

// what a drag in the overview does. `over` = the friend place (0–3) or the other person it was let go on
export function drop(f: string[], id: string, over: { slot: number } | { person: string } | null): string[] {
  if (!over) return f
  const mine = f.includes(id)
  if ('slot' in over) {
    const there = f[over.slot]
    if (mine) return move(f, id, over.slot)
    return there ? swap(f, there, id) : add(f, id)
  }
  return mine && !f.includes(over.person) ? swap(f, id, over.person) : f
}
