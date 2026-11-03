// Styles of the class UI (injected by ui.js, so index.html stays untouched).
export const CSS = `
#cls-start { position: fixed; inset: 0; z-index: 90; display: none; flex-direction: column; align-items: center; justify-content: center; gap: 10px;
  padding: calc(env(safe-area-inset-top, 0px) + 10px) calc(env(safe-area-inset-right, 0px) + 14px) calc(env(safe-area-inset-bottom, 0px) + 10px) calc(env(safe-area-inset-left, 0px) + 14px);
  background: radial-gradient(ellipse at center, rgba(14, 26, 18, 0.93), rgba(4, 8, 5, 0.97)); overflow: auto; color: #fff; font-family: system-ui, sans-serif; }
#cls-start.on { display: flex; }
#cls-start h2 { margin: 0; font-weight: 900; font-size: clamp(18px, 4.4vh, 30px); letter-spacing: 4px; }
.cls-cards { display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); gap: 10px; width: min(1000px, 100%); }
.cls-card { display: flex; flex-direction: column; gap: 5px; text-align: left; min-height: 64px; padding: 12px; border-radius: 12px; cursor: pointer;
  color: #fff; font-family: inherit; text-transform: none; letter-spacing: normal; font-weight: 400; background: rgba(14, 24, 16, 0.88); border: 2px solid rgba(255, 255, 255, 0.2); touch-action: manipulation; -webkit-tap-highlight-color: transparent; }
.cls-card.sel { border-color: #ffd45e; background: rgba(66, 54, 10, 0.78); box-shadow: 0 0 16px rgba(255, 212, 94, 0.4); }
.cls-card svg { width: 40px; height: 40px; color: #ffd45e; }
.cls-n { font-weight: 900; font-size: 17px; letter-spacing: 1px; text-transform: uppercase; }
.cls-w { font-weight: 700; font-size: 11.5px; line-height: 1.3; color: #9fd8ff; }
.cls-d { font-size: 12px; line-height: 1.35; color: rgba(255, 255, 255, 0.78); }
#cls-go { min-height: 54px; min-width: 240px; padding: 12px 40px; border: 0; border-radius: 10px; cursor: pointer; font: 900 19px system-ui, sans-serif; letter-spacing: 3px;
  background: #ffd45e; color: #1a1400; touch-action: manipulation; }
#cls-go:active { transform: scale(0.97); }
@media (max-width: 700px) and (orientation: portrait) { .cls-cards { grid-template-columns: 1fr 1fr; } }
@media (max-height: 440px) {
  #cls-start { gap: 6px; }
  .cls-card { min-height: 0; padding: 7px 9px; gap: 2px; }
  .cls-card svg { width: 26px; height: 26px; }
  .cls-n { font-size: 14px; }
  .cls-w { font-size: 10px; }
  .cls-d { font-size: 10.5px; }
  #cls-go { min-height: 46px; padding: 8px 30px; font-size: 16px; }
}
#cls-death { position: fixed; left: 50%; transform: translateX(-50%); bottom: calc(env(safe-area-inset-bottom, 0px) + 10px); z-index: 70; display: none;
  flex-direction: column; align-items: center; gap: 5px; width: min(620px, calc(100vw - 20px)); color: #fff; font-family: system-ui, sans-serif; }
#cls-death.on { display: flex; }
.cd-title { font-weight: 900; font-size: 12px; letter-spacing: 3px; color: #ffd45e; text-shadow: 0 1px 4px #000; }
.cd-row { display: flex; gap: 6px; width: 100%; }
.cd-btn { text-transform: none; flex: 1; min-height: 52px; display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 1px; border-radius: 10px; cursor: pointer;
  color: #fff; font: 800 11px system-ui, sans-serif; letter-spacing: 0.5px; background: rgba(8, 14, 10, 0.92); border: 2px solid rgba(255, 255, 255, 0.25); touch-action: manipulation; }
.cd-btn svg { width: 22px; height: 22px; color: #ffd45e; }
.cd-btn.sel { border-color: #ffd45e; background: rgba(66, 54, 10, 0.85); }
.cd-btn small { font-weight: 600; opacity: 0.7; font-size: 9px; }
.cd-note { font-size: 11px; color: rgba(255, 255, 255, 0.8); text-shadow: 0 1px 3px #000; }
.cd-now { min-height: 40px; padding: 6px 18px; border: 2px solid #7be39b; border-radius: 10px; background: rgba(20, 70, 36, 0.85); color: #fff; font: 800 12px system-ui, sans-serif; letter-spacing: 1px; cursor: pointer; display: none; }
.cd-now.on { display: block; }
body.cls-dead #touch .t-btn:not(.b-pause) { opacity: 0; pointer-events: none; }
#cls-chip { position: fixed; z-index: 12; pointer-events: none; display: none; align-items: center; gap: 7px; padding: 4px 8px 4px 6px; border-radius: 10px;
  left: calc(env(safe-area-inset-left, 0px) + 148px); top: calc(env(safe-area-inset-top, 0px) + 10px);
  background: rgba(8, 14, 10, 0.55); border: 1px solid rgba(255, 255, 255, 0.16); color: #fff; font-family: system-ui, sans-serif; }
#cls-chip.on { display: flex; }
#cls-chip svg { width: 20px; height: 20px; color: #ffd45e; flex: none; }
.cc-n { font-weight: 900; font-size: 10px; letter-spacing: 1.5px; text-transform: uppercase; }
.cc-a { font-weight: 700; font-size: 9.5px; color: rgba(255, 255, 255, 0.75); }
.cc-a.ready { color: #7be39b; }
#cls-prompt { position: fixed; z-index: 13; left: 50%; top: 60%; transform: translateX(-50%); display: none; flex-direction: column; align-items: center; gap: 4px; pointer-events: none;
  padding: 6px 16px; border-radius: 8px; background: rgba(8, 14, 10, 0.6); border: 1px solid #7be39b; color: #fff; font: 800 13px system-ui, sans-serif; letter-spacing: 1.5px; white-space: nowrap; }
#cls-prompt.on { display: flex; }
#cls-prompt i { display: block; width: 170px; height: 7px; border-radius: 4px; background: rgba(255, 255, 255, 0.2); overflow: hidden; }
#cls-prompt b { display: block; height: 100%; width: 0; background: #7be39b; }
#cls-toast { position: fixed; z-index: 14; left: 50%; top: 24%; transform: translateX(-50%); opacity: 0; pointer-events: none; padding: 5px 14px; border-radius: 6px;
  background: rgba(8, 14, 10, 0.7); border: 1px solid #7be39b; color: #fff; font: 900 15px system-ui, sans-serif; letter-spacing: 1.5px; white-space: nowrap; }
#cls-toast.go { animation: clsToast 2.4s ease-out; }
@keyframes clsToast { 0% { opacity: 0; } 8% { opacity: 1; } 75% { opacity: 1; } 100% { opacity: 0; } }
#cls-marks { position: fixed; inset: 0; z-index: 9; pointer-events: none; overflow: hidden; }
.cm { position: absolute; left: 0; top: 0; display: none; }
.cm.spot { width: 15px; height: 15px; margin: -8px 0 0 -8px; background: #ff3b2f; border: 2px solid #fff; transform-origin: center; box-shadow: 0 0 6px rgba(0, 0, 0, 0.8); }
.cm.down { width: 28px; height: 28px; margin: -14px 0 0 -14px; border-radius: 50%; background: rgba(20, 90, 44, 0.75); border: 2px solid #7be39b; color: #fff;
  font: 900 18px/24px system-ui, sans-serif; text-align: center; }
.cm.down::before { content: '+'; }
.cm.down small { position: absolute; left: 50%; top: 100%; transform: translateX(-50%); font: 700 10px system-ui, sans-serif; text-shadow: 0 1px 3px #000; white-space: nowrap; }
`;
