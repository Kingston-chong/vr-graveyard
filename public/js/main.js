/**
 * main.js — Bootstrap
 * World.init() now takes a callback that fires after textures are loaded.
 */

(async function () {

  // Show loading progress while textures download
  const steps = [
    [10,  '載入場景資源…'],
    [25,  '初始化 3D 引擎…'],
    [45,  '下載地面材質…'],
    [60,  '下載天空材質…'],
    [75,  '建立墓地場景…'],
  ];

  for (const [pct, text] of steps) {
    UI.setLoadingProgress(pct, text);
    await sleep(260 + Math.random() * 180);
  }

  // Init 3D world — textures load async; onReady fires when scene is built
  World.init(document.body, function onReady() {
    UI.setLoadingProgress(100, '就緒！');

    setTimeout(function () {
      UI.hideLoading();

      // Show name modal
      UI.showNameModal(function (playerName) {
        UI.showHUD();
        UI.bindButtons();

        Network.connect(playerName, function (self) {
          console.log('[Main] Joined as', self.name, self.id);
          UI.addActivity('歡迎來到虛擬墓園！靠近墓碑以進行祭拜，按 H 查看操作說明');
          UI.addChatMessage({
            playerName: '系統',
            playerColor: '#d4a017',
            text: playerName + ' 進入了墓園',
          });
        });
      });
    }, 400);
  });

})();

function sleep(ms) {
  return new Promise(function(r) { setTimeout(r, ms); });
}

// ── Help overlay (press H) ──────────────────────────────────────────────────
var helpVisible = false;
document.addEventListener('keydown', function(e) {
  if (e.code === 'KeyH' && document.activeElement.tagName !== 'INPUT') toggleHelp();
});

function toggleHelp() {
  if (helpVisible) {
    var ex = document.getElementById('help-overlay');
    if (ex) ex.remove();
    helpVisible = false;
    return;
  }
  helpVisible = true;
  var el = document.createElement('div');
  el.id = 'help-overlay';
  el.style.cssText = [
    'position:fixed;top:50%;left:50%;transform:translate(-50%,-50%);',
    'background:rgba(10,5,2,0.95);border:1px solid rgba(212,160,23,0.35);',
    'border-radius:6px;padding:2rem 2.5rem;z-index:800;',
    'font-family:"Noto Serif TC",serif;color:#f5ede0;min-width:320px;line-height:2;',
    'cursor:pointer;'
  ].join('');
  el.innerHTML = [
    '<h3 style="color:#d4a017;letter-spacing:.2em;margin-bottom:.8rem">操作說明</h3>',
    '<table style="font-size:.85rem;border-collapse:collapse;width:100%">',
    '<tr><td style="padding-right:1.5rem;color:#d4a017">W / S</td><td>前進 / 後退</td></tr>',
    '<tr><td style="color:#d4a017">A / D</td><td>向左 / 向右</td></tr>',
    '<tr><td style="color:#d4a017">滑鼠拖曳</td><td>視角旋轉（點擊畫面鎖定）</td></tr>',
    '<tr><td style="color:#d4a017">E</td><td>快速上香（靠近墓碑時）</td></tr>',
    '<tr><td style="color:#d4a017">點擊畫面</td><td>互動（距離 3m 以內）</td></tr>',
    '<tr><td style="color:#d4a017">Enter</td><td>發送聊天訊息</td></tr>',
    '<tr><td style="color:#d4a017">H</td><td>開啟 / 關閉此說明</td></tr>',
    '</table>',
    '<p style="font-size:.75rem;color:rgba(245,237,224,.3);margin-top:1rem;text-align:center">點擊任意處關閉</p>',
  ].join('');
  el.addEventListener('click', function() { toggleHelp(); });
  document.body.appendChild(el);
}
