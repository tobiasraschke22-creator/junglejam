// Mouse preferences that the input layer reads on every mouse move. ui/options-store.js keeps them current (saved in 'js-settings').
// Default: not inverted (mouse up = look up).
let invertY = false;
/** True = mouse up looks down (options "Y-Achse umkehren"). */
export const mouseInvertY = () => invertY;
export const setMouseInvertY = (on) => { invertY = on === true; };
