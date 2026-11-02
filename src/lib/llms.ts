// Shared by /llms.txt and /llms-full.txt (plain-text guides for AI assistants).
import { model, type List } from './model';

export const listTitle = (l: List) => {
  const where = `${l.city.name}, ${l.state.abbr}`;
  if (l.kind === 'spec') return `Top 10 ${l.spec!.title} in ${where}`;
  if (l.kind === 'h24') return `Top 10 24-Hour ${l.svc.title} in ${where}`;
  return l.hood ? `Top 10 ${l.svc.title} near ${l.hood.name}, ${where}` : `Top 10 ${l.svc.title} in ${where}`;
};
export const allLive = () => {
  const m = model();
  return [...m.live, ...m.h24].sort((a, b) => a.key.localeCompare(b.key));
};

