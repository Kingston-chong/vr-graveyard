/**
 * network.js — Socket.io client wrapper
 * Handles all real-time multiplayer communication
 */

const Network = (() => {

  let socket = null;
  let selfId  = null;

  function connect(playerName, onReady) {
    socket = io({ transports: ['websocket', 'polling'] });

    socket.on('connect', () => {
      console.log('[Network] Connected:', socket.id);
    });

    // ── Server sends us our identity + current world ──────────────────────
    socket.on('init', (data) => {
      selfId = data.self.id;

      // Rename self to chosen name
      socket.emit('player:setName', { name: playerName });

      // Add existing players to scene
      data.players.forEach(p => World.addOtherPlayer(p));

      // Apply world state (incense, cleaned, offerings)
      Object.entries(data.worldState.graves).forEach(([graveId, grave]) => {
        if (grave.incenseBurning && grave.incenseCount > 0) {
          World.spawnIncenseSticks(graveId, grave.incenseCount);
        }
        if (grave.cleaned) {
          World.markGraveCleaned(graveId);
        }
        grave.offerings.forEach(type => World.addOffering(graveId, type));
      });

      UI.setPlayerCount(data.players.length + 1);
      if (onReady) onReady(data.self);
    });

    // ── Other players ─────────────────────────────────────────────────────
    socket.on('player:join', (playerData) => {
      World.addOtherPlayer(playerData);
      UI.addActivity(`${playerData.name} 進入墓園`);
      UI.setPlayerCount(getPlayerCount());
    });

    socket.on('player:leave', ({ id }) => {
      World.removeOtherPlayer(id);
      UI.setPlayerCount(getPlayerCount());
    });

    socket.on('player:move', ({ id, position, rotation }) => {
      World.updateOtherPlayer(id, position, rotation);
    });

    socket.on('player:action', ({ id, action }) => {
      // Visual feedback for other players' actions (could animate their avatar)
      console.log(`[Action] ${id}: ${action}`);
    });

    // ── Grave updates ─────────────────────────────────────────────────────
    socket.on('grave:update', ({ graveId, grave }) => {
      if (grave.incenseBurning && grave.incenseCount > 0) {
        World.spawnIncenseSticks(graveId, grave.incenseCount);
      }
      if (grave.cleaned) {
        World.markGraveCleaned(graveId);
      }
      grave.offerings.forEach(type => World.addOffering(graveId, type));

      // Update interaction panel if this grave is open
      UI.updateGraveStatus(graveId, grave);

      // Activity feed
      if (grave.lastInteraction) {
        const li = grave.lastInteraction;
        const actor = li.player || '訪客';
        const actions = {
          incense: `${actor} 為 ${grave.name} 上香`,
          clean:   `${actor} 清掃了 ${grave.name} 的墓地`,
          offering:`${actor} 供奉了供品`,
        };
        UI.addActivity(actions[li.type] || `${actor} 祭拜了 ${grave.name}`);
      }
    });

    // ── Chat ──────────────────────────────────────────────────────────────
    socket.on('chat:message', (msg) => {
      UI.addChatMessage(msg);
    });
  }

  function getPlayerCount() {
    // Count remote players in World + self
    return Object.keys(World.getOtherPlayers ? World.getOtherPlayers() : {}).length + 1;
  }

  // ── Emit helpers ──────────────────────────────────────────────────────────
  function emitMove(data) {
    if (socket) socket.emit('player:move', data);
  }

  function emitIncense(graveId) {
    if (socket) socket.emit('grave:incense', { graveId });
  }

  function emitClean(graveId) {
    if (socket) socket.emit('grave:clean', { graveId });
  }

  function emitOffering(graveId, offeringType) {
    if (socket) socket.emit('grave:offering', { graveId, offeringType });
  }

  function emitBow(graveId) {
    if (socket) socket.emit('grave:bow', { graveId });
  }

  function emitChat(text) {
    if (socket) socket.emit('chat:message', { text });
  }

  return {
    connect,
    emitMove,
    emitIncense,
    emitClean,
    emitOffering,
    emitBow,
    emitChat,
    getSelfId: () => selfId,
  };

})();
