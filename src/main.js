import { Game } from './core/Game.js';
import { ASSET_MANIFEST } from './data/assetManifest.js';
import { MenuScene } from './scenes/MenuScene.js';
import { HubScene } from './scenes/HubScene.js';
import { TowerScene } from './scenes/TowerScene.js';
import { BattleScene } from './scenes/BattleScene.js';
import { ResultScene } from './scenes/ResultScene.js';
import { InventoryScene } from './scenes/InventoryScene.js';
import { ShadowScene } from './scenes/ShadowScene.js';
import { ChallengeScene } from './scenes/ChallengeScene.js';
import { ModeBattleScene } from './scenes/ModeBattleScene.js';
import { TouchControls } from './ui/TouchControls.js';

const root = document.getElementById('game-root');
const canvas = document.getElementById('game-canvas');
const uiLayer = document.getElementById('ui-layer');

const game = new Game(canvas, uiLayer);
const touchControls = new TouchControls(game, root);
game.scenes.onChange = (name) => touchControls.setScene(name);

game.scenes.register('menu', (g) => new MenuScene(g));
game.scenes.register('hub', (g) => new HubScene(g));
game.scenes.register('tower', (g) => new TowerScene(g));
game.scenes.register('battle', (g) => new BattleScene(g));
game.scenes.register('result', (g) => new ResultScene(g));
game.scenes.register('inventory', (g) => new InventoryScene(g));
game.scenes.register('shadows', (g) => new ShadowScene(g));
game.scenes.register('challenge', (g) => new ChallengeScene(g));
game.scenes.register('challenge_battle', (g) => new ModeBattleScene(g));

// Tải ảnh trước; ảnh lỗi không chặn game (đã có hình dự phòng)
game.assets.loadImages(ASSET_MANIFEST).then(() => {
  game.scenes.change('menu');
  game.start();
});
