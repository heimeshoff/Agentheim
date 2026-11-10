/* ============================================================
   Agentheim — pure selection-eligibility rules for multi-select actions.

   The terminal board lets the builder select several cards and act on the
   eligible subset. `/agentheim:work` refuses the whole invocation if any named
   id is not ready (ADR-0071), so the board filters before building a command.

   isReady is a SECOND EXPRESSION of the lifecycle's readiness rule
   (lib/task-lifecycle.mjs, ADR-0038): a dependency is satisfied iff it exists
   in a done/ folder; a dangling depends_on id is therefore UNMET. A pinning
   test (dashboard/test/selection-actions.test.mjs) keeps the two from drifting.

   No node: imports, no DOM — loadable from Node and the browser bundle.
   ============================================================ */

/**
 * A ticket is ready iff it sits in todo and every depends_on id resolves (in
 * `byId`) to a done ticket. A missing (dangling) dependency is unmet.
 * @param {{status?:string, dependsOn?:string[]}} ticket
 * @param {Map<string,object>|Record<string,object>} byId
 */
export function isReady(ticket, byId) {
  if (!ticket || ticket.status !== 'todo') return false;
  const deps = Array.isArray(ticket.dependsOn) ? ticket.dependsOn : [];
  return deps.every((dep) => {
    const t = byId instanceof Map ? byId.get(dep) : byId && byId[dep];
    return !!t && t.status === 'done';
  });
}

/**
 * Split a selection into the ids an action can act on and the rest.
 * @param {'refine'|'promote'|'work'|'dismiss'} action
 * @param {string[]} selection — selected ticket ids
 * @param {Array<{id:string,status?:string,dependsOn?:string[]}>} tickets — all tickets
 * @returns {{eligible:string[], ineligible:string[], hint:string}}
 *   hint is `"<action> <n> of <total>"`.
 */
export function eligibleFor(action, selection, tickets) {
  const byId = new Map((Array.isArray(tickets) ? tickets : []).map((t) => [t.id, t]));
  const ids = Array.isArray(selection) ? selection : [];
  const ok = (t) => {
    if (!t) return false;
    switch (action) {
      case 'refine':
      case 'promote':
        return t.status === 'backlog';
      case 'work':
        return isReady(t, byId);
      case 'dismiss':
        return t.status === 'backlog' || t.status === 'todo';
      default:
        return false;
    }
  };
  const eligible = [];
  const ineligible = [];
  for (const id of ids) (ok(byId.get(id)) ? eligible : ineligible).push(id);
  return { eligible, ineligible, hint: `${action} ${eligible.length} of ${ids.length}` };
}
