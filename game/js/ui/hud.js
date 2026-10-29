// HUD (placeholder – full version in step 7).
export function createHUD(ctx) {
  const root = document.getElementById('hud');
  return {
    show() { root.classList.remove('hidden'); },
    hide() { root.classList.add('hidden'); },
    update(dt) {},
  };
}
