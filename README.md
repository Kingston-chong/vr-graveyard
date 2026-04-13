# 清明追思 — 虛擬墓園 (VR Chinese Graveyard)

Multi-user 3D Chinese traditional graveyard. Built with **Three.js + Socket.io + Node.js**, deployable on **IIS via iisnode**.

---

## Features

| Feature | Details |
|---|---|
| 3D Chinese graveyard | Grave mounds, headstones, lanterns, pine trees, stone path, pavilion |
| Multiplayer | Real-time position sync, player avatars with nametags |
| 上香 (Light Incense) | Click grave → incense sticks appear in burner, visible to all |
| 掃墓 (Clean Grave) | Clears grave visually, synced to all users |
| 祭拜 (Bow/Pray) | Gesture broadcast to other players |
| 供品 (Offerings) | Fruit 🍊, Paper Money 💴, Flowers 🌸, Roast Pork |
| Real-time chat | In-world chat panel |
| Activity feed | Top-left feed shows actions |

---

## Project Structure

```
vr-graveyard/
├── server.js          ← Main Node.js server (Express + Socket.io)
├── web.config         ← IIS / iisnode configuration
├── package.json
└── public/
    ├── index.html
    ├── css/style.css
    └── js/
        ├── world.js   ← Three.js 3D scene
        ├── network.js ← Socket.io client
        ├── ui.js      ← DOM / HUD management
        └── main.js    ← Bootstrap
```

---

## Local Development

```bash
npm install
npm start
# Open http://localhost:3000
```

For auto-reload during development:
```bash
npm run dev
```

---

## IIS Deployment (Windows Server)

### Prerequisites

1. **Node.js** — Install from https://nodejs.org (LTS recommended)
2. **iisnode** — Download from https://github.com/Azure/iisnode/releases  
   Install the `.msi` matching your architecture (x64 recommended)
3. **URL Rewrite Module** for IIS — https://www.iis.net/downloads/microsoft/url-rewrite
4. **WebSockets feature** enabled in IIS:  
   `Server Manager → Add Roles → Web Server → Application Development → WebSocket Protocol`

### Deployment Steps

1. **Copy project files** to your IIS site directory, e.g.:
   ```
   C:\inetpub\wwwroot\graveyard\
   ```

2. **Install dependencies** (run in the site directory):
   ```cmd
   npm install --production
   ```

3. **IIS Application Pool settings:**
   - .NET CLR Version: **No Managed Code**
   - Identity: `ApplicationPoolIdentity` or a service account with read/write access

4. **Set application in IIS Manager:**
   - Right-click site folder → Convert to Application
   - Point to the application pool above

5. **Verify web.config** is present and iisnode handler is registered.  
   The `web.config` in this project handles routing automatically.

6. **Test:** Navigate to your site URL. You should see the loading screen.

### Firewall / Port
If hosting on a custom port, open the port in Windows Firewall:
```cmd
netsh advfirewall firewall add rule name="VR Graveyard" dir=in action=allow protocol=TCP localport=3000
```

### Environment Variable (optional)
Set `PORT` in IIS environment variables or `.env` file to change the listening port.

---

## Socket.io & WebSocket on IIS

The `web.config` enables WebSockets (`<webSocket enabled="true" />`).  
Socket.io is configured with both `websocket` and `polling` transports so it gracefully falls back if WebSockets are blocked by a proxy.

---

## Customisation

### Adding more graves
Edit `GRAVE_DEFS` in both `server.js` and `public/js/world.js`:
```js
{ id: 'g7', name: '新的名字', birth: '1940', death: '2020', pos: new THREE.Vector3(x, 0, z) }
```

### Incense burn duration
In `server.js`, find the `setInterval` near the bottom and change `30 * 60 * 1000` (30 minutes).

### Adding music / ambient sounds
Add an `<audio>` tag in `index.html` or use the Web Audio API in `main.js`.

---

## Browser Support
Modern browsers with WebGL support: Chrome, Edge, Firefox, Safari 15+.  
Mobile: touch controls are basic (drag to look, forward/back).
