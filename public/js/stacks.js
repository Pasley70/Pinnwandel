// Stapel: Ein Zettel mit `in` gehört zum Stapel seines Wurzel-Zettels.
// Wurzel trägt Position, Feld und Punkte des Stapels; die anderen sind nur noch Text.

export function rootIdOf(byId, id) {
  let cur = byId.get(id);
  for (let i = 0; cur?.in && byId.has(cur.in) && i < 50; i++) cur = byId.get(cur.in);
  return cur?.id ?? id;
}

// [{ root, items: [root, ...rest] }] – Reihenfolge wie in `notes`, Stapel-Inhalt nach Einfüge-Reihenfolge.
export function stacks(notes) {
  const byId = new Map(notes.map((n) => [n.id, n]));
  const groups = new Map();
  for (const n of notes) {
    const r = rootIdOf(byId, n.id);
    if (!groups.has(r)) groups.set(r, []);
    groups.get(r).push(n);
  }
  return [...groups.entries()].map(([r, list]) => {
    const root = byId.get(r);
    const rest = list.filter((n) => n.id !== r).sort((a, b) => (a.si || 0) - (b.si || 0));
    return { root, items: [root, ...rest] };
  });
}

export const stackText = (items, sep = ' · ') => items.map((n) => n.text || '').filter(Boolean).join(sep);
