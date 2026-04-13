/**
 * VR Chinese Graveyard - Multiplayer Server
 * Compatible with IIS via iisnode
 * 
 * Handles:
 *  - Static file serving
 *  - Real-time multiplayer via Socket.io
 *  - Grave interaction state (incense, cleaning, offerings)
 *  - Player position/camera sync
 */

const express = require('express');
const http    = require('http');
const { Server } = require('socket.io');
const path    = require('path');
const { v4: uuidv4 } = require('uuid');

const app    = express();
const server = http.createServer(app);

// Socket.io with IISNode-compatible transport
const io = new Server(server, {
  cors: { origin: '*' },
  transports: ['websocket', 'polling'],   // polling fallback for IIS
  path: '/socket.io'
});

// ─── Static Files ────────────────────────────────────────────────────────────
app.use(express.static(path.join(__dirname, 'public')));
app.use(express.json());

app.get('/', (req, res) => {
  res.sendFile(path.join(__dirname, 'public', 'index.html'));
});

// ─── World State ─────────────────────────────────────────────────────────────
// Graves: keyed by graveId
// Each grave tracks: incenseCount, cleaningDone, offerings[], visitors[]
const worldState = {
  graves: {}
};

// Initialize 6 graves with Chinese names
const GRAVE_DEFAULTS = [
  { id: 'g1', name: '陳大明', birth: '1920', death: '1998', position: { x: -6, z: -4 } },
  { id: 'g2', name: '李秀英', birth: '1925', death: '2003', position: { x: 0,  z: -4 } },
  { id: 'g3', name: '王志強', birth: '1918', death: '1995', position: { x:  6, z: -4 } },
  { id: 'g4', name: '張美玲', birth: '1930', death: '2010', position: { x: -6, z: -10 } },
  { id: 'g5', name: '劉偉明', birth: '1922', death: '2001', position: { x:  0, z: -10 } },
  { id: 'g6', name: '黃淑芬', birth: '1935', death: '2015', position: { x:  6, z: -10 } },
];

GRAVE_DEFAULTS.forEach(g => {
  worldState.graves[g.id] = {
    ...g,
    incenseBurning: false,
    incenseCount: 0,
    cleaned: false,
    offerings: [],        // 'fruit', 'paper_money', 'flower'
    prayerActive: false,
    lastInteraction: null,
  };
});

// ─── Connected Players ────────────────────────────────────────────────────────
const players = {};   // socketId -> { id, name, position, rotation, color, action }

// Assign distinct avatar colors
const AVATAR_COLORS = [
  '#e74c3c','#3498db','#2ecc71','#f39c12',
  '#9b59b6','#1abc9c','#e67e22','#e91e63'
];
let colorIndex = 0;

// ─── Socket.io Events ─────────────────────────────────────────────────────────
io.on('connection', (socket) => {
  console.log(`[+] Player connected: ${socket.id}`);

  // Assign player
  const player = {
    id: socket.id,
    name: `訪客${Math.floor(Math.random() * 9000) + 1000}`,
    position: { x: 0, y: 0, z: 4 },
    rotation: { y: 0 },
    color: AVATAR_COLORS[colorIndex % AVATAR_COLORS.length],
    action: 'idle',
  };
  colorIndex++;
  players[socket.id] = player;

  // Send this player their own info + full world state
  socket.emit('init', {
    self: player,
    players: Object.values(players).filter(p => p.id !== socket.id),
    worldState,
  });

  // Broadcast new player to others
  socket.broadcast.emit('player:join', player);

  // ── Player Movement ──────────────────────────────────────────────────────
  socket.on('player:move', (data) => {
    if (!players[socket.id]) return;
    players[socket.id].position = data.position;
    players[socket.id].rotation = data.rotation;
    socket.broadcast.emit('player:move', {
      id: socket.id,
      position: data.position,
      rotation: data.rotation,
    });
  });

  // ── Grave Interactions ───────────────────────────────────────────────────

  // Light incense sticks 上香
  socket.on('grave:incense', ({ graveId }) => {
    const grave = worldState.graves[graveId];
    if (!grave) return;
    grave.incenseBurning = true;
    grave.incenseCount   = Math.min(grave.incenseCount + 3, 15); // max 15 sticks
    grave.lastInteraction = { type: 'incense', player: players[socket.id]?.name, time: Date.now() };
    players[socket.id].action = 'praying';

    io.emit('grave:update', { graveId, grave });
    io.emit('player:action', { id: socket.id, action: 'praying' });

    // Reset action after animation
    setTimeout(() => {
      if (players[socket.id]) {
        players[socket.id].action = 'idle';
        io.emit('player:action', { id: socket.id, action: 'idle' });
      }
    }, 4000);
  });

  // Clean the grave 清明掃墓
  socket.on('grave:clean', ({ graveId }) => {
    const grave = worldState.graves[graveId];
    if (!grave) return;
    grave.cleaned = true;
    grave.lastInteraction = { type: 'clean', player: players[socket.id]?.name, time: Date.now() };
    players[socket.id].action = 'cleaning';

    io.emit('grave:update', { graveId, grave });
    io.emit('player:action', { id: socket.id, action: 'cleaning' });

    setTimeout(() => {
      if (players[socket.id]) {
        players[socket.id].action = 'idle';
        io.emit('player:action', { id: socket.id, action: 'idle' });
      }
    }, 3000);
  });

  // Place offering 供品
  socket.on('grave:offering', ({ graveId, offeringType }) => {
    const grave = worldState.graves[graveId];
    if (!grave) return;
    const valid = ['fruit', 'paper_money', 'flower', 'roast_pork'];
    if (!valid.includes(offeringType)) return;
    if (!grave.offerings.includes(offeringType)) {
      grave.offerings.push(offeringType);
    }
    grave.lastInteraction = { type: 'offering', player: players[socket.id]?.name, item: offeringType, time: Date.now() };

    io.emit('grave:update', { graveId, grave });
  });

  // Bow / pray gesture
  socket.on('grave:bow', ({ graveId }) => {
    players[socket.id].action = 'bowing';
    io.emit('player:action', { id: socket.id, action: 'bowing' });
    setTimeout(() => {
      if (players[socket.id]) {
        players[socket.id].action = 'idle';
        io.emit('player:action', { id: socket.id, action: 'idle' });
      }
    }, 2500);
  });

  // Chat message
  socket.on('chat:message', ({ text }) => {
    const player = players[socket.id];
    if (!player || !text || text.trim().length === 0) return;
    const msg = {
      id: uuidv4(),
      playerId: socket.id,
      playerName: player.name,
      playerColor: player.color,
      text: text.trim().substring(0, 120),
      time: Date.now(),
    };
    io.emit('chat:message', msg);
  });

  // ── Disconnect ──────────────────────────────────────────────────────────
  socket.on('disconnect', () => {
    console.log(`[-] Player disconnected: ${socket.id}`);
    delete players[socket.id];
    io.emit('player:leave', { id: socket.id });
  });
});

// ─── Incense burn-out timer (30 min) ─────────────────────────────────────────
setInterval(() => {
  Object.values(worldState.graves).forEach(grave => {
    if (grave.incenseBurning && grave.lastInteraction) {
      const age = Date.now() - grave.lastInteraction.time;
      if (age > 30 * 60 * 1000) {
        grave.incenseBurning = false;
        io.emit('grave:update', { graveId: grave.id, grave });
      }
    }
  });
}, 60 * 1000);

// ─── Start ────────────────────────────────────────────────────────────────────
const PORT = process.env.PORT || 3000;
server.listen(PORT, () => {
  console.log(`🏮 VR Graveyard server running on port ${PORT}`);
});

module.exports = app; // Required for iisnode
