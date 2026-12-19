// Bauplan 19 E8: Funk-Spruch-Stil je Persönlichkeit (ai/personality.js `voice`). Pro Stil eigene Varianten für die häufigsten Rufe,
// dazu Sprechtempo/Tonlage. Fehlt eine Art, gilt der Standardtext aus voice-lines.js. `chatter` (Persönlichkeit) steuert die Rufhäufigkeit.
const S = {
  bold: {
    kill: ['Der nächste, bitte!', 'Wer noch?', 'Das war leicht!'], spotted: ['Da sind sie, drauf!', 'Ich nehm sie auseinander!', 'Kontakt, ich gehe rein!'],
    hit: ['Kratzer!', 'Nur ein Streifschuss!'], follow: ['Los, nach vorn!', 'Mir nach, wird Zeit!'], grenade: ['Fressen Sie das!', 'Granate, aus dem Weg!'],
    cover: ['Pah, Deckung!'], reload: ['Moment, lade!'], retreat: ['Verdammt, zurück!'], death: ['Nicht schon wieder!'],
  },
  careful: {
    kill: ['Ziel unten.', 'Einer weniger, bleibt wachsam.'], spotted: ['Vorsicht, Kontakt!', 'Bewegung voraus, Deckung halten!', 'Ich sehe etwas, langsam!'],
    hit: ['Getroffen, ich gehe in Deckung!'], follow: ['Zusammenbleiben!', 'Nicht zu weit vor!'], cover: ['Deckung, Deckung!', 'Runter!'],
    reload: ['Ich lade, gebt mir Deckung!'], retreat: ['Rückzug, das wird zu heiß!', 'Zurück, zurück!'], medic: ['Sani, bitte schnell!'],
  },
  terse: {
    kill: ['Down.', 'Erledigt.'], spotted: ['Kontakt.', 'Feind, zwölf Uhr.', 'Gegner voraus.'], hit: ['Getroffen.'], follow: ['Folgen.'],
    cover: ['Deckung.'], reload: ['Lade.'], retreat: ['Ziehe mich zurück.'], grenade: ['Granate.'], death: ['Ugh.'],
  },
  nervous: {
    kill: ['Ich hab ihn! Ich hab ihn echt getroffen!', 'Oh Mann, der ist runter!'], spotted: ['Da! Da sind welche!', 'Feind, Feind, Feind!', 'Hilfe, Kontakt!'],
    hit: ['Ich bin getroffen, ich bin getroffen!', 'Aua, Hilfe!'], follow: ['Wartet auf mich!', 'Geht nicht ohne mich!'], cover: ['Deckung, Deckung, Deckung!'],
    reload: ['Ich muss nachladen, deckt mich!'], retreat: ['Ich will hier raus!', 'Rückzug, bitte!'], medic: ['Sanitäter, hilf mir!'], death: ['Mama!', 'Nein, nein!'],
  },
  friendly: {
    kill: ['Das geht auf uns, Jungs!', 'Weiter so, Team!'], spotted: ['Jungs, Kontakt vorn!', 'Achtung, Freunde, da kommen sie!'], hit: ['Alles gut, nur ein Treffer!'],
    follow: ['Kommt, wir bleiben zusammen!', 'Ich bin bei euch!'], cover: ['Deckt euch, Jungs!'], reload: ['Ich lade, halte jemand die Stellung?'],
    medic: ['Kann mal jemand helfen?'], flag: ['Das war Teamarbeit!', 'Punkt ist unser, super!'],
  },
  dry: {
    kill: ['Mhm.', 'Passt.'], spotted: ['Da.', 'Ach, da ist wer.'], hit: ['Autsch. Ernsthaft?'], follow: ['Ich geh allein.'],
    cover: ['Ja ja, Deckung.'], reload: ['Nachladen. Wie immer.'], retreat: ['Das lohnt nicht.'], death: ['Na toll.'],
  },
};
/** Eigene Zeilen für Stil `style` und Art `kind`, sonst null. */
export const styleLines = (style, kind) => (S[style] && S[style][kind]) || null;
/** Sprech-Änderungen je Stil: Tempo, Tonlage (Systemstimme: pitch addiert, Formanten: f0 Faktor). */
const MOD = { bold: { rate: 1.05, pitch: -0.1, f0: 0.95 }, careful: { rate: 0.95, pitch: 0, f0: 1 }, terse: { rate: 1.1, pitch: -0.05, f0: 0.97 }, nervous: { rate: 1.3, pitch: 0.25, f0: 1.12 }, friendly: { rate: 1.05, pitch: 0.05, f0: 1.02 }, dry: { rate: 0.95, pitch: -0.1, f0: 0.95 } };
const PLAIN = { rate: 1, pitch: 0, f0: 1 };
export const voiceMod = (bot) => (bot && bot.persona && MOD[bot.persona.voice]) || PLAIN;
