// Bauplan 19 E8: Persönlichkeit der Bots. Reine Daten + Zuweisung; wirkt nur als Faktoren auf vorhandene Werte
// (brain.js Kampfabstand/Deckung/Rückzug/Zielfehler, perception.js Reaktion, orders*.js Gehorsam/Folgen, brain-cover.js Granaten,
// audio/radio.js Funkstil). Keine zweite KI. Baut auf companions.js `identity` auf (Stil-Name, Initiative, Geduld werden überschrieben).
// Eigenschaften (0..1): Mut, Vorsicht, Disziplin, Teamgeist, Initiative. Zuweisung deterministisch nach (Startwert, Team, Platz):
// gleicher Rundenstart = gleiche Persönlichkeit. Startwert 19, URL ?pseed=N ändert ihn, ?pers=0 schaltet alles ab (Vergleichsmessung).
import { mulberry32 } from '../core/noise.js';
import { params } from '../settings.js';

export const PERSONALITY_ON = params.get('pers') !== '0';
const SEED = Number.isFinite(Number(params.get('pseed'))) && params.has('pseed') ? Number(params.get('pseed')) : 19;

/** Faktoren je Typ. engage = Faktor auf den Wunsch-Gefechtsabstand, keep = Mindestabstand (m), cover = Deckungs-Faktor,
 *  pre = Chance je Prüfung (0,4 s), schon vor einem Treffer Deckung zu suchen, retreatHp = Lebenspunkte für den Rückzug,
 *  react = Reaktionszeit-Faktor, sigma = Zielfehler-Faktor, outlier = Chance je Zielwurf für Ausreißer (schlechter oder Glückstreffer),
 *  grenade = Granaten-Faktor, obey = Chance, einem Befehl zu folgen, follow = Faktor „beim Truppführer bleiben“, flank = Flankenchance,
 *  rush = Tempo, mit dem er sich zu weit entfernten Gegnern vorarbeitet (>= 1,3 Sprint, < 1 zögerlich), patience = Haltezeit-Faktor, chatter = Funkfreude, voice = Funkstil (audio/voice-styles.js). */
export const TYPES = [
  { id: 'daredevil', label: 'Draufgänger', w: 0.16, courage: 0.92, caution: 0.15, discipline: 0.45, teamwork: 0.45, initiative: 0.85,
    rush: 1.6, engage: 0.55, keep: 3, cover: 0.35, pre: 0, retreatHp: 15, react: 0.9, sigma: 1.15, outlier: 0.14, grenade: 1.3, obey: 0.75, follow: 0.7, flank: 1.2, patience: 0.6, chatter: 1.3, voice: 'bold' },
  { id: 'cautious', label: 'Vorsichtiger', w: 0.16, courage: 0.3, caution: 0.9, discipline: 0.75, teamwork: 0.6, initiative: 0.3,
    rush: 0.25, engage: 1.45, keep: 30, cover: 1.9, pre: 0.07, retreatHp: 55, react: 1.15, sigma: 0.9, outlier: 0.05, grenade: 0.9, obey: 0.95, follow: 1.2, flank: 0.6, patience: 1.4, chatter: 0.8, voice: 'careful' },
  { id: 'tactician', label: 'Taktiker', w: 0.14, courage: 0.6, caution: 0.6, discipline: 0.95, teamwork: 0.75, initiative: 0.6,
    rush: 0.9, engage: 1.0, keep: 14, cover: 1.3, pre: 0.04, retreatHp: 38, react: 0.85, sigma: 0.85, outlier: 0.04, grenade: 1.2, obey: 1.0, follow: 1.0, flank: 1.4, patience: 1.0, chatter: 0.7, voice: 'terse' },
  { id: 'veteran', label: 'Veteran', w: 0.1, courage: 0.7, caution: 0.55, discipline: 0.9, teamwork: 0.6, initiative: 0.55,
    rush: 0.9, engage: 1.1, keep: 13, cover: 1.2, pre: 0.03, retreatHp: 30, react: 0.7, sigma: 0.7, outlier: 0.03, grenade: 1.1, obey: 1.0, follow: 0.9, flank: 1.0, patience: 1.1, chatter: 0.5, voice: 'terse' },
  { id: 'rookie', label: 'Nervöser Rekrut', w: 0.16, courage: 0.25, caution: 0.7, discipline: 0.5, teamwork: 0.7, initiative: 0.35,
    rush: 0.5, engage: 1.2, keep: 22, cover: 1.6, pre: 0.05, retreatHp: 50, react: 1.4, sigma: 1.4, outlier: 0.22, grenade: 0.7, obey: 0.85, follow: 1.5, flank: 0.5, patience: 1.2, chatter: 1.6, voice: 'nervous' },
  { id: 'buddy', label: 'Kumpel', w: 0.16, courage: 0.55, caution: 0.45, discipline: 0.7, teamwork: 0.95, initiative: 0.5,
    rush: 1.0, engage: 0.95, keep: 7, cover: 1.0, pre: 0.02, retreatHp: 32, react: 1.0, sigma: 1.0, outlier: 0.08, grenade: 1.0, obey: 0.95, follow: 1.9, flank: 0.8, patience: 1.0, chatter: 1.4, voice: 'friendly' },
  { id: 'loner', label: 'Einzelgänger', w: 0.12, courage: 0.65, caution: 0.4, discipline: 0.4, teamwork: 0.1, initiative: 0.8,
    rush: 1.2, engage: 0.9, keep: 8, cover: 0.9, pre: 0, retreatHp: 28, react: 0.9, sigma: 0.95, outlier: 0.1, grenade: 1.0, obey: 0.6, follow: 0.1, flank: 1.5, patience: 0.8, chatter: 0.4, voice: 'dry' },
];
const BY_ID = Object.fromEntries(TYPES.map((t) => [t.id, t]));
const TOTAL_W = TYPES.reduce((s, t) => s + t.w, 0);

/** Neutrale Persönlichkeit (alle Faktoren 1): Bots ohne Zuweisung, Netz-Avatare, ?pers=0. */
export const DEFAULT_PERSONA = Object.freeze({
  id: 'default', label: '', courage: 0.5, caution: 0.5, discipline: 0.8, teamwork: 0.6, initiative: 0.5,
  rush: 1, engage: 1, keep: 6, cover: 1, pre: 0, retreatHp: 32, react: 1, sigma: 1, outlier: 0, grenade: 1, obey: 1, follow: 1, flank: 1, patience: 1, chatter: 1, voice: 'plain',
});

const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

/** Persönlichkeit für Team + Platz (deterministisch). `forced` = Typ-Kennung (Tests), sonst gewichtete Wahl. */
export function makePersona(team, slot, forced) {
  const rnd = mulberry32((SEED * 7919 + (team === 'B' ? 104729 : 15485863) + slot * 2654435761) >>> 0);
  let type = forced ? BY_ID[forced] : null;
  if (!type) {
    let r = rnd() * TOTAL_W;
    type = TYPES[TYPES.length - 1];
    for (const t of TYPES) { r -= t.w; if (r <= 0) { type = t; break; } }
  } else rnd();
  const j = () => 1 + (rnd() - 0.5) * 0.16;           // ±8 % Streuung je Bot
  const k = () => (rnd() - 0.5) * 0.16;
  const p = { ...type };
  delete p.w;
  p.engage = type.engage * j(); p.keep = type.keep * j(); p.cover = type.cover * j(); p.retreatHp = clamp(type.retreatHp * j(), 8, 70);
  p.react = type.react * j(); p.sigma = type.sigma * j(); p.grenade = type.grenade * j(); p.patience = type.patience * j();
  p.courage = clamp(type.courage + k(), 0, 1); p.caution = clamp(type.caution + k(), 0, 1); p.discipline = clamp(type.discipline + k(), 0, 1);
  p.teamwork = clamp(type.teamwork + k(), 0, 1); p.initiative = clamp(type.initiative + k(), 0, 1);
  p.obey = clamp(type.obey + k() * 0.5, 0.3, 1);
  return p;
}

/** Persönlichkeit an einen Bot hängen und die Begleiter-Werte (companions.js profile) daraus ableiten. */
export function assignPersona(bot, team, slot, forced) {
  if (!PERSONALITY_ON) { bot.persona = DEFAULT_PERSONA; return DEFAULT_PERSONA; }
  const p = makePersona(team, slot, forced || params.get('persona') || undefined);
  bot.persona = p;
  if (bot.profile) {                                    // vorhandene Begleiter-Werte weiterverwenden (Truppbericht, Geduld, Initiative)
    bot.profile.style = p.label; bot.profile.initiative = p.initiative; bot.profile.patience = p.patience;
  }
  return p;
}

/** Beschriftung für Anzeigetafel / Abschussliste: Typ eines Bots oder ''. */
export const typeLabel = (a) => (a && a.persona && a.persona !== DEFAULT_PERSONA ? a.persona.label : '');

/** Zielfehler-Faktor für diesen Zielwurf (Ausreißer: selten sehr schlecht, selten ein Glückstreffer). */
export function aimFactor(P) {
  if (P.outlier > 0 && Math.random() < P.outlier) return Math.random() < 0.7 ? 2.3 : 0.4;
  return P.sigma;
}
