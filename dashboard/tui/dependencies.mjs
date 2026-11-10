// Dependency cues for the terminal board (infrastructure-a79w7). Pure. The
// blocker/dependent resolution is IMPORTED from the web board's
// app/board-dependencies.js (ADR-0086 §1), never re-implemented here; the
// blocked rule mirrors the fail-closed lifecycle readiness (ADR-0038): a
// depends_on id is satisfied only if it resolves to a done ticket, so a
// dangling id keeps the card blocked.
import { resolveHoverDependencies } from '../app/board-dependencies.js';

export const CUE = { blocked: '!', blocker: '<', dependent: '>' };

/** True when the ticket is not done and some depends_on is not a done ticket (dangling => true). */
export function isBlocked(ticket, byId) {
  if (!ticket || ticket.status === 'done') return false;
  const deps = Array.isArray(ticket.dependsOn) ? ticket.dependsOn : [];
  return deps.some((d) => {
    const t = byId.get(d);
    return !t || t.status !== 'done';
  });
}

/**
 * Compute cues for every ticket id given all tickets and the highlighted one.
 * @returns {{ cueFor(ticket): string, kindOf(ticket): 'blocker'|'dependent'|'blocked'|null, related: Set<string> }}
 */
export function dependencyCues(allTickets, highlighted) {
  const byId = new Map(allTickets.map((t) => [t.id, t]));
  const { waitingOn, holdingUp } = resolveHoverDependencies(highlighted, allTickets);
  const dependents = new Set(holdingUp);
  if (highlighted) {
    for (const t of allTickets) {
      if (t.id !== highlighted.id && !waitingOn.has(t.id) && Array.isArray(t.dependsOn) && t.dependsOn.includes(highlighted.id)) dependents.add(t.id);
    }
  }
  const cueFor = (t) => {
    if (waitingOn.has(t.id)) return CUE.blocker;
    if (dependents.has(t.id)) return CUE.dependent;
    if (isBlocked(t, byId)) return CUE.blocked;
    return ' ';
  };
  const kindOf = (t) => (waitingOn.has(t.id) ? 'blocker' : dependents.has(t.id) ? 'dependent' : isBlocked(t, byId) ? 'blocked' : null);
  return { cueFor, kindOf, related: new Set([...waitingOn, ...dependents]) };
}

/** The highlighted card's dependencies as footer text: "▲ needs: ✓ done-id  open-id  ? gone-id (missing)". Empty when none. */
export function needsText(ticket, allTickets) {
  const deps = ticket && Array.isArray(ticket.dependsOn) ? ticket.dependsOn : [];
  if (deps.length === 0) return '';
  const byId = new Map(allTickets.map((t) => [t.id, t]));
  const parts = deps.map((d) => {
    const t = byId.get(d);
    if (!t) return `? ${d} (missing)`;
    return t.status === 'done' ? `✓ ${d}` : d;
  });
  return `▲ needs: ${parts.join('  ')}`;
}
