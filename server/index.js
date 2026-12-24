import express from 'express';
import { createServer } from 'http';
import { Server } from 'socket.io';
import path from 'path';
import { fileURLToPath } from 'url';
import { randomUUID } from 'node:crypto';
import { attachRelay } from './lg/relay.js';

// --- Configuration ---
const PORT = process.argv[2] || 3000;

// --- Path resolution (ESM) ---
const __dirname = path.dirname(fileURLToPath(import.meta.url));
const PUBLIC_PATH = path.join(__dirname, '../public');

// --- Configuration ---
// Allow 'SCREENS' environment variable to define the rig size (Default: 3)
const SCREENS = Number(process.env.SCREENS ?? 3);
const SCREEN_WIDTH = Number(process.env.SCREEN_WIDTH ?? 1080);
const SCREEN_HEIGHT = Number(process.env.SCREEN_HEIGHT ?? 1920);
const delay = Number(process.env.LG_DELAY ?? 85);
if (
  ![SCREENS, SCREEN_WIDTH, SCREEN_HEIGHT].every((n) => Number.isSafeInteger(n) && n > 0) ||
  !Number.isFinite(delay) ||
  delay < 0 ||
  delay > 500
)
  throw Error('Invalid rig dimensions or delay');
const WORLD_WIDTH = SCREEN_WIDTH * SCREENS;
const WORLD_HEIGHT = SCREEN_HEIGHT;

console.log(`LG Web Starter Kit starting...`);
console.log(`- Screens: ${SCREENS}`);
console.log(`- Resolution: ${SCREEN_WIDTH}x${SCREEN_HEIGHT} (Portrait)`);
console.log(`- World Size: ${WORLD_WIDTH}x${WORLD_HEIGHT}`);

// --- Express & Socket Setup ---
const app = express();
const httpServer = createServer(app);
const io = new Server(httpServer, {
  cors: { origin: '*' }
});
const legacy = process.env.LG_ONLY !== '1';
if (legacy) {
  const { attachLegacy } = await import('./legacy.js');
  attachLegacy(io, WORLD_WIDTH, WORLD_HEIGHT);
}
const masterKey = process.env.LG_MASTER_KEY || randomUUID();
const controllerKey = process.env.LG_CONTROLLER_KEY || randomUUID();
if (masterKey === controllerKey) throw Error('Use separate master and controller keys');
attachRelay(io, { masterKey, controllerKey, delay });
if (!process.env.LG_MASTER_KEY)
  console.log(`Master: http://localhost:${PORT}/lg/?role=master#key=${masterKey}`);
if (!process.env.LG_CONTROLLER_KEY)
  console.log(`Controller: http://localhost:${PORT}/lg/controller.html#key=${controllerKey}`);

// serve Dynamic Config to Clients
// This allows the frontend to automatically adjust to the number of screens
app.get('/common/config.js', (req, res) => {
  res.setHeader('Content-Type', 'application/javascript');
  res.send(`
export const CONFIG = {
    // 1080x1920 (Portrait)
    SCREEN_WIDTH: ${SCREEN_WIDTH},
    SCREEN_HEIGHT: ${SCREEN_HEIGHT},
    
    // Dynamic World Width based on Server Config (${SCREENS} screens)
    WORLD_WIDTH: ${WORLD_WIDTH}, 
    WORLD_HEIGHT: ${WORLD_HEIGHT},
    
    // Auto-detect server URL
    SERVER_URL: window.location.hostname === 'localhost' ? '' : \`http://\${window.location.hostname}:3000\`
};

export function getScreenId() {
    const urlParams = new URLSearchParams(window.location.search);
    return parseInt(urlParams.get('screen')) || 1; 
}
    `);
});

// Serve static files
app.use(express.static(PUBLIC_PATH));

// Routes for convenience
app.get('/', (req, res) => res.redirect(legacy ? '/controller' : '/lg/')); // Default to controller if no path
app.get('/2d', (req, res) => res.sendFile(path.join(PUBLIC_PATH, '2d/index.html')));
app.get('/3d', (req, res) => res.sendFile(path.join(PUBLIC_PATH, '3d/index.html')));
app.get('/controller', (req, res) => res.sendFile(path.join(PUBLIC_PATH, 'controller/index.html')));

httpServer.listen(PORT, () => {
  console.log(`LG Starter Kit running on http://localhost:${PORT}`);
  console.log(`- Stone Pass: http://localhost:${PORT}/lg/`);
  if (!legacy) return;
  console.log(`- 2D View: http://localhost:${PORT}/2d?screen=1`);
  console.log(`- 3D View: http://localhost:${PORT}/3d?screen=1`);
  console.log(`- Controller: http://localhost:${PORT}/controller`);
  console.log(
    `- The Last Crossing: http://localhost:${PORT}/crossing/?screen=${Math.ceil(SCREENS / 2)}&play=1`
  );
});
