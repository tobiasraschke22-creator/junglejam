// Weapon attachments in the running game: reads the saved choice (settings.js attachmentChoice) and hands out the effective values
// of every weapon. Refreshed at every spawn (a change in the pause menu counts from the next respawn). Rules: attachments-stats.js.
import { WEAPONS } from '../config.js';
import { attachmentChoice } from '../settings.js';
import { effective, cleanChoice } from './attachments-stats.js';

export function createAttachments() {
  const eff = {}, choice = {};
  let version = 0;

  /** Re-read the saved choice and rebuild the cached effective values. */
  function refresh() {
    const saved = attachmentChoice();
    for (const id in WEAPONS) {
      choice[id] = cleanChoice(id, saved[id]);
      eff[id] = effective(id, choice[id]);
    }
    version++;
  }
  refresh();

  return {
    refresh,
    /** Effective values of a weapon (the original WEAPONS entry when nothing is attached). */
    stats: (id) => eff[id] || WEAPONS[id],
    /** Cleaned choice { sight, barrel, mag } of a weapon (null = none). */
    choice: (id) => choice[id] || cleanChoice(id, null),
    /** Counts up at every refresh (viewmodel redraws attachments when it changes). */
    get version() { return version; },
  };
}
