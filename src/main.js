import { GameApp } from './core/GameApp.js';

const canvas = document.getElementById('game-canvas');
if (canvas) {
  window.__goingBallsApp = new GameApp(canvas);
}
