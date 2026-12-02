// Moondew Garden: boot, frame loop and the screenshot scenes.
// ?shot=start|cover|water|harvest|end stages a deterministic scene of the
// real game (no shot= means a fresh season to play). Sounds are tiny
// WebAudio blips, generated in code — no audio files, no network.

import { VIEW_H, VIEW_W, render } from './render.js';
import { demoWorld, newWorld } from './world.js';
import { bindInput } from './input.js';
import { stageShot } from './shots.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const status = document.getElementById('status');

function fitCanvas() {
  const dpr = Math.min(2, window.devicePixelRatio || 1);
  canvas.width = VIEW_W * dpr;
  canvas.height = VIEW_H * dpr;
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
}
fitCanvas();
window.addEventListener('resize', fitCanvas);

const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
const seedParam = Number(params.get('seed') || '7');

let world = shot ? demoWorld(shot === 'play' ? 'cover' : shot, seedParam) : newWorld(seedParam);
if (shot) stageShot(shot, world);

const ui = {
  mouse: { x: -100, y: -100 },
  hoverPlot: -1,
};
if (typeof world.hoverPlot === 'number') ui.hoverPlot = world.hoverPlot;
if (world.cursorCan) { ui.mouse.x = world.cursorCan.x; ui.mouse.y = world.cursorCan.y; }

function restart() {
  world = newWorld((Math.random() * 100000) | 0);
}

bindInput(canvas, world, ui, restart);

function blip(freq, ms) {
  try {
    const audio = new (window.AudioContext || window.webkitAudioContext)();
    const osc = audio.createOscillator();
    const gain = audio.createGain();
    osc.frequency.value = freq;
    osc.type = 'sine';
    gain.gain.setValueAtTime(0.08, audio.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, audio.currentTime + ms / 1000);
    osc.connect(gain);
    gain.connect(audio.destination);
    osc.start();
    osc.stop(audio.currentTime + ms / 1000);
  } catch {
    // Sound is garnish; a silent browser still plays the game.
  }
}
canvas.addEventListener('mousedown', () => blip(world.tool === 'can' ? 520 : 660, 90));

let lastMessage = '';
function frame(time) {
  render(ctx, world, ui, time);
  if (world.message !== lastMessage) {
    lastMessage = world.message;
    status.textContent = world.message;
  }
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
