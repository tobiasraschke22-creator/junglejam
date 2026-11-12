// Central game flow: one small state machine for menu / loading / intro / playing / paused / roundEnd.
// Allowed transitions are defined in ONE place (ALLOWED); every accepted or refused change is written to the
// event log (ctx.events 'flow' / 'flowDenied', visible in events.log()). Side effects live in onEnter hooks.
//
//   menu      main menu is shown, nothing is built yet
//   loading   world is being built (also: page reload after "Nochmal" / "Hauptmenü" is announced as loading / menu)
//   intro     loading finished, intro text + class choice before the first spawn
//   playing   match runs
//   paused    pause menu open
//   roundEnd  match over, end screen
//
// Note: ctx.paused (a plain flag) is set by the 'paused' hook; the commander map (ui/cmd-map.js) additionally
// freezes the game by setting ctx.paused itself while the state stays 'playing' – this is intentional.

export const STATES = ['menu', 'loading', 'intro', 'playing', 'paused', 'roundEnd'];

/** from -> allowed targets. The only place that defines legal transitions. */
export const ALLOWED = {
  menu: ['loading'],
  loading: ['intro', 'menu'],
  intro: ['playing', 'menu'],
  playing: ['paused', 'roundEnd', 'menu'],
  paused: ['playing', 'roundEnd', 'menu', 'loading'],
  roundEnd: ['loading', 'menu'],
};

export function createFlow(initial = 'menu') {
  let state = initial;
  let events = null;            // set by attach(); transitions before that are buffered
  const pending = [];
  const hooks = new Map();      // state -> [fn(from, why)]

  function record(name, payload) {
    if (events) events.emit(name, payload);
    else pending.push([name, payload]);
  }

  const flow = {
    get state() { return state; },
    is(...names) { return names.includes(state); },
    can(to) { return !!ALLOWED[state] && ALLOWED[state].includes(to); },

    /** Switch state. Returns false (and logs 'flowDenied') when the transition is not allowed. */
    go(to, why = '') {
      if (to === state) return false;
      if (!STATES.includes(to) || !flow.can(to)) {
        record('flowDenied', { from: state, to, why });
        return false;
      }
      const from = state;
      state = to;
      record('flow', { from, to, why });
      for (const fn of hooks.get(to) || []) {
        try { fn(from, why); } catch (e) { console.error(`[flow] ${from} -> ${to}`, e); }
      }
      return true;
    },

    /** Register a side effect that runs after entering `st`. */
    onEnter(st, fn) {
      if (!hooks.has(st)) hooks.set(st, []);
      hooks.get(st).push(fn);
      return flow;
    },

    /** Connect the event bus (created later, when the match is built) and flush buffered log entries. */
    attach(bus) {
      events = bus;
      for (const [name, payload] of pending.splice(0)) events.emit(name, payload);
    },
  };
  return flow;
}
