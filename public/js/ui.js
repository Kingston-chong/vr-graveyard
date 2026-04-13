/**
 * ui.js — All DOM interaction & HUD management
 */

const UI = (() => {

  let currentGraveId   = null;
  let currentGraveData = null;
  let graveStatuses    = {};  // local cache of grave states

  // ── Loading ───────────────────────────────────────────────────────────────
  function setLoadingProgress(pct, text) {
    const fill = document.getElementById('loading-fill');
    const label = document.getElementById('loading-text');
    if (fill)  fill.style.width = pct + '%';
    if (label && text) label.textContent = text;
  }

  function hideLoading() {
    const el = document.getElementById('loading-screen');
    if (!el) return;
    el.classList.add('fade-out');
    setTimeout(() => el.remove(), 900);
  }

  // ── Name Modal ────────────────────────────────────────────────────────────
  function showNameModal(callback) {
    const modal = document.getElementById('name-modal');
    const input = document.getElementById('player-name-input');
    const btn   = document.getElementById('enter-btn');
    modal.classList.remove('hidden');
    input.focus();

    const submit = () => {
      const name = input.value.trim() || `訪客${Math.floor(Math.random()*9000+1000)}`;
      modal.classList.add('hidden');
      callback(name);
    };

    btn.addEventListener('click', submit);
    input.addEventListener('keydown', e => { if (e.key === 'Enter') submit(); });
  }

  // ── HUD ───────────────────────────────────────────────────────────────────
  function showHUD() {
    document.getElementById('hud').classList.remove('hidden');
  }

  function setPlayerCount(n) {
    const el = document.getElementById('pc-num');
    if (el) el.textContent = n;
  }

  // ── Grave Panel ───────────────────────────────────────────────────────────
  function showGravePanel(graveId, graveData) {
    currentGraveId   = graveId;
    currentGraveData = graveData;

    document.getElementById('grave-name-display').textContent = graveData.name;
    document.getElementById('grave-dates-display').textContent =
      `${graveData.birth} 年 — ${graveData.death} 年`;

    const panel = document.getElementById('interaction-panel');
    panel.classList.remove('hidden');

    // Refresh status
    refreshStatus();
  }

  function hideGravePanel() {
    currentGraveId   = null;
    currentGraveData = null;
    document.getElementById('interaction-panel').classList.add('hidden');
  }

  function updateGraveStatus(graveId, grave) {
    graveStatuses[graveId] = grave;
    if (currentGraveId === graveId) refreshStatus();
  }

  function refreshStatus() {
    const statusEl = document.getElementById('grave-status');
    if (!statusEl || !currentGraveId) return;
    const g = graveStatuses[currentGraveId];
    if (!g) { statusEl.textContent = ''; return; }

    const parts = [];
    if (g.incenseBurning) parts.push(`🕯️ 香火燃燒中 (${g.incenseCount} 支)`);
    if (g.cleaned)        parts.push('🧹 已清掃');
    if (g.offerings && g.offerings.length > 0) {
      parts.push(`🙏 供品: ${g.offerings.join(' · ')}`);
    }
    statusEl.textContent = parts.join('  ·  ') || '尚未祭拜';
  }

  function triggerNearestGraveAction(action) {
    const nearest = World.getNearestGrave();
    if (!nearest) return;
    handleAction(action, nearest.id);
  }

  function handleAction(action, graveId) {
    const id = graveId || currentGraveId;
    if (!id) return;

    // Animate button
    const btn = document.querySelector(`.action-btn[data-action="${action}"]`);
    if (btn) {
      btn.classList.add('active');
      setTimeout(() => btn.classList.remove('active'), 600);
    }

    switch (action) {
      case 'incense':    Network.emitIncense(id); showFloatingText('🕯️ 上香中…'); break;
      case 'clean':      Network.emitClean(id);   showFloatingText('🧹 清掃中…'); break;
      case 'bow':        Network.emitBow(id);      showFloatingText('🙏 祭拜中…'); break;
      case 'fruit':      Network.emitOffering(id, 'fruit');       showFloatingText('🍊 供奉水果'); break;
      case 'paper_money':Network.emitOffering(id, 'paper_money'); showFloatingText('💴 燒紙錢'); break;
      case 'flower':     Network.emitOffering(id, 'flower');      showFloatingText('🌸 獻花'); break;
      case 'roast_pork': Network.emitOffering(id, 'roast_pork');  showFloatingText('🥩 供奉燒肉'); break;
    }
  }

  // ── Floating Text ──────────────────────────────────────────────────────────
  function showFloatingText(text) {
    const el = document.createElement('div');
    el.style.cssText = `
      position: fixed; top: 40%; left: 50%; transform: translate(-50%, -50%);
      font-family: 'Noto Serif TC', serif; font-size: 1.2rem;
      color: #d4a017; text-shadow: 0 0 12px rgba(212,160,23,0.8);
      pointer-events: none; z-index: 500;
      animation: floatUp 1.8s ease forwards;
    `;
    el.textContent = text;

    const style = document.createElement('style');
    style.textContent = `@keyframes floatUp {
      0%   { opacity:1; transform: translate(-50%, -50%); }
      80%  { opacity:1; transform: translate(-50%, -80%); }
      100% { opacity:0; transform: translate(-50%, -90%); }
    }`;
    document.head.appendChild(style);
    document.body.appendChild(el);
    setTimeout(() => { el.remove(); style.remove(); }, 1900);
  }

  // ── Chat ──────────────────────────────────────────────────────────────────
  function addChatMessage(msg) {
    const container = document.getElementById('chat-messages');
    if (!container) return;

    const div = document.createElement('div');
    div.className = 'chat-msg';
    div.style.borderLeftColor = msg.playerColor || '#d4a017';
    div.innerHTML = `<span class="chat-author" style="color:${msg.playerColor}">${esc(msg.playerName)}</span><span class="chat-text">${esc(msg.text)}</span>`;
    container.appendChild(div);
    container.scrollTop = container.scrollHeight;

    // Limit messages in DOM
    while (container.children.length > 40) container.removeChild(container.firstChild);
  }

  // ── Activity Feed ──────────────────────────────────────────────────────────
  function addActivity(text) {
    const feed = document.getElementById('activity-feed');
    if (!feed) return;
    const item = document.createElement('div');
    item.className = 'activity-item';
    item.textContent = text;
    feed.insertBefore(item, feed.firstChild);
    setTimeout(() => item.remove(), 6000);
    while (feed.children.length > 5) feed.removeChild(feed.lastChild);
  }

  // ── Utilities ──────────────────────────────────────────────────────────────
  function esc(str) {
    return str.replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;');
  }

  // ── Bind action buttons ───────────────────────────────────────────────────
  function bindButtons() {
    document.querySelectorAll('.action-btn').forEach(btn => {
      btn.addEventListener('click', () => handleAction(btn.dataset.action));
    });

    // Chat
    const chatInput = document.getElementById('chat-input');
    const chatSend  = document.getElementById('chat-send');

    const sendMsg = () => {
      const text = chatInput.value.trim();
      if (text) {
        Network.emitChat(text);
        chatInput.value = '';
      }
    };
    chatSend.addEventListener('click', sendMsg);
    chatInput.addEventListener('keydown', e => {
      if (e.key === 'Enter') { e.preventDefault(); sendMsg(); }
      e.stopPropagation(); // don't fire movement keys
    });

    // Prevent movement keys while typing in any input
    chatInput.addEventListener('focus', () => {
      document.dispatchEvent(new CustomEvent('input:focus'));
    });
  }

  return {
    setLoadingProgress,
    hideLoading,
    showNameModal,
    showHUD,
    setPlayerCount,
    showGravePanel,
    hideGravePanel,
    updateGraveStatus,
    triggerNearestGraveAction,
    addChatMessage,
    addActivity,
    bindButtons,
  };

})();
