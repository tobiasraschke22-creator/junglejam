// Karten, auf denen der Modus Frontlinie spielbar ist (Menü, Teamgrößen-Grenze). Die Stützpunkte selbst stehen je Karte in
// maps/<id>/frontline.js (Export FRONTLINE im Kartenobjekt); frontline-nord nutzt seine Flaggen (kein eigener Eintrag).
// maxTeam = größte Teamgröße (Spieler + Bots je Team); kleinere Karten sind enger.
export const FRONTLINE_MAPS = {
  'frontline-nord': { maxTeam: 32 },
  eisenwald:{maxTeam:16},
  kiefernbruch:{maxTeam:16}, 'kiefernbruch-herbst':{maxTeam:16},
  gebirge: { maxTeam: 32 },
  berlin: { maxTeam: 16 },
};
export const FRONTLINE_DEFAULT_MAP = 'frontline-nord';
