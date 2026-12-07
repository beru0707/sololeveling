import { Game } from './core/Game.js';
import { MenuScene } from './scenes/MenuScene.js';
import { TowerScene } from './scenes/TowerScene.js';
import { BattleScene } from './scenes/BattleScene.js';
import { ResultScene } from './scenes/ResultScene.js';

const canvas = document.getElementById('game-canvas');
const uiLayer = document.getElementById('ui-layer');

const game = new Game(canvas, uiLayer);
game.scenes.register('menu', (g) => new MenuScene(g));
game.scenes.register('tower', (g) => new TowerScene(g));
game.scenes.register('battle', (g) => new BattleScene(g));
game.scenes.register('result', (g) => new ResultScene(g));

game.scenes.change('menu');
game.start();
