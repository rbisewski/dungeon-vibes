import '@fontsource/press-start-2p/400.css';
import '@fontsource/cinzel/700.css';
import '@fontsource/cinzel-decorative/700.css';
import './style.css';
import { render, h } from 'preact';
import { Hud } from './ui/Hud';
import { Snd } from './audio/sound';
import { Music, trackForDepth } from './audio/music';
import { menuStep } from './game/classSelect';
import { G } from './game/state';
import { createHero } from './actors/hero';
import { buildLevel } from './world/level';
import { spawnMonster } from './actors/monsters';
import { simulate, startLoop } from './game/loop';
import { openTitle, titleOpen } from './game/title';
import { saveGame } from './game/save';
import { camera, renderer } from './render/renderer';
import { camTarget } from './render/cameraRig';
import { POST, postMat } from './render/post';
import { circleBlocked, clearLine } from './world/nav';

render(h(Hud, null), document.getElementById('ui')!);

// Browsers only let audio start from a user gesture, so sound starts with the first click, tap or key that allows it
// (iOS: the end of a touch; Esc is not a gesture) and the listeners go once it plays.
const unlock = (): void => {
  Snd.init();
  if (Snd.running) for (const t of ['pointerdown', 'pointerup', 'keydown']) removeEventListener(t, unlock, true);
};
for (const t of ['pointerdown', 'pointerup', 'keydown']) addEventListener(t, unlock, true);

// The town's music plays over the title screen and class select too; in play, the track follows the depth.
Music.start(() => (titleOpen.value || menuStep.value ? 'town' : trackForDepth(G.depth)));

// A placeholder hero lets depth 1 build behind the title screen and class select, which replace it.
G.hero = createHero('warrior', '');
buildLevel(G.depth);
startLoop();
openTitle();
// Reloading or closing the tab keeps the run exactly where it was (SPEC §12.2).
addEventListener('pagehide', saveGame);
addEventListener('visibilitychange', () => { if (document.visibilityState === 'hidden') saveGame(); });

// Dev-only handle for inspecting live state from the browser console.
if (import.meta.env.DEV) Object.assign(window, { G, renderer, simulate, buildLevel, spawnMonster, camTarget, camera, postMat, POST, nav: { circleBlocked, clearLine } });
