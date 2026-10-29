// Touch controls (virtual stick + buttons). Placeholder – full version built in step 2.
export function attachTouch(state, root, getSensitivity, ctx) {
  return {
    setVisible(v) { root.classList.toggle('hidden', !v); },
  };
}
