import { Game } from './core/Game.js';
import { MenuScene } from './scenes/MenuScene.js';
import { BattleScene } from './scenes/BattleScene.js';

const canvas = document.getElementById('game-canvas');
const uiLayer = document.getElementById('ui-layer');

const game = new Game(canvas, uiLayer);
game.scenes.register('menu', (g) => new MenuScene(g));
game.scenes.register('battle', (g) => new BattleScene(g));

game.scenes.change('menu');
game.start();
