// Call lines of the bots (German). kind -> text, chance and own cool-down; used by radio.js and voice.js.
export const LINES = {
  cover:   { text: 'Deckung!', gap: 9, p: 0.8 },
  reload:  { text: 'Nachladen!', gap: 12, p: 0.8 },
  grenade: { text: 'Granate!', gap: 10, p: 0.9 },
  medic:   { text: 'Sanitäter!', gap: 25, p: 0.8 },
  spotted: { text: 'Feind gesichtet!', gap: 10, p: 0.9 },
  flag:    { text: 'Flagge eingenommen!', gap: 10, p: 1 },
  kill:    { text: 'Erwischt!', gap: 9, p: 0.8 },
};
/** Pitch of a bot's voice (Hz), stable per name. */
export function pitchOf(name) {
  let h = 0;
  for (const c of String(name || 'x')) h = (h * 31 + c.charCodeAt(0)) | 0;
  return 100 + (Math.abs(h) % 40);
}
