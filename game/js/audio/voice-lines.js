// Call lines of the bots (German). kind -> variants, chance and own cool-down; used by radio.js and voice.js.
// `p` = chance, `gap` = pause per kind and side (s), `pri` 1 = may skip the global pause (death, hit).
export const LINES = {
  cover:   { text: ['Deckung!', 'In Deckung!', 'Feuer! Deckung!'], gap: 9, p: 0.8 },
  reload:  { text: ['Nachladen!', 'Ich lade nach!', 'Deckt mich, ich lade!'], gap: 12, p: 0.8 },
  grenade: { text: ['Granate!', 'Granate raus!', 'Achtung, Granate!'], gap: 10, p: 0.9 },
  medic:   { text: ['Sanitäter!', 'Ich brauche Hilfe!', 'Sani, schnell!'], gap: 25, p: 0.8 },
  spotted: { text: ['Feind gesichtet!', 'Kontakt!', 'Da sind sie!', 'Gegner voraus!'], gap: 10, p: 0.9 },
  flag:    { text: ['Flagge eingenommen!', 'Punkt gehalten!', 'Flagge gehört uns!'], gap: 10, p: 1 },
  kill:    { text: ['Erwischt!', 'Ziel ausgeschaltet!', 'Einer weniger!', 'Der ist erledigt!'], gap: 9, p: 0.8 },
  hit:     { text: ['Bin getroffen!', 'Mich hat es erwischt!', 'Treffer!'], gap: 8, p: 0.7, pri: 1 },
  death:   { text: ['Argh!', 'Ich bin hin!', 'Mist, getroffen!'], gap: 5, p: 0.7, pri: 1 },
  retreat: { text: ['Rückzug!', 'Zurückfallen!', 'Ich ziehe mich zurück!'], gap: 18, p: 0.8 },
  ammo:    { text: ['Nachschub!', 'Munition!', 'Ich brauche Munition!'], gap: 20, p: 0.8 },
  follow:  { text: ['Mir nach!', 'Folgt mir!', 'Los, weiter!'], gap: 22, p: 0.5 },
  order:   { text: ['Vorwärts!'], gap: 4, p: 1 },   // Befehl eines KI-Trupp-Kommandanten (Text kommt aus gameplay/squad-commander.js)
  plant:   { text: ['Sprengladung gelegt!', 'Ladung scharf!', 'Ladung liegt!'], gap: 15, p: 1 },
};
export const pickText = (L) => (Array.isArray(L.text) ? L.text[Math.floor(Math.random() * L.text.length)] : L.text);
const hashOf = (name) => {
  let h = 0;
  for (const c of String(name || 'x')) h = (h * 31 + c.charCodeAt(0)) | 0;
  return Math.abs(h);
};
/** Pitch of a bot's voice (Hz, 90-199), stable per name. */
export const pitchOf = (name) => 90 + (hashOf(name) % 110);
/** Voice colour 0..2 (formant variant), stable per name and independent of the pitch. */
export const colorOf = (name) => Math.floor(hashOf(name) / 110) % 3;
