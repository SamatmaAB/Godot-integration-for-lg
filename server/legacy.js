import { randomUUID } from 'node:crypto';
import { performance } from 'node:perf_hooks';
import { attachCrossing } from './crossing/namespace.js';

// Opt-in at server bootstrap only. Nothing here participates in /lg.
export function attachLegacy(io, WORLD_WIDTH, WORLD_HEIGHT) {
  attachCrossing(io);
  const TICK_RATE = 60;
  // --- Game State ---
  // World dimensions are now defined dynamically above based on SCREENS config.

  let gameState = {
    settings: {
      speed: 5, // Movement speed multiplier
      color: '#00ff00',
      shape: 'circle',
      gravity: false,
      cameraZoom: 2.5 // Multiplier for camera distance
    },
    objects: [
      // Initial ball with 3D velocity (X, Y, Z)
      { x: WORLD_WIDTH / 2, y: WORLD_HEIGHT / 2, z: 0, vx: 5, vy: 5, vz: 5, radius: 50, id: 1 }
    ],
    camera: { x: 0, y: 0, z: 0 } // Synced camera look-at position
  };

  // --- Physics Loop (Server Side) ---
  // We run physics at a fixed rate (60 ticks/s) to ensure consistent simulation
  // regardless of server load or client frame rates.
  let serverFrame = 0;
  const aquariumSession = randomUUID();
  let aquariumEpoch = 0;
  let aquariumTick = 0;
  let aquariumTime = performance.now();
  const aquariumStamp = () => ({
    session: aquariumSession,
    epoch: aquariumEpoch,
    tick: aquariumTick,
    time: aquariumTime
  });

  setInterval(() => {
    updatePhysics();
    aquariumTick += 1;
    aquariumTime = performance.now();
    // Broadcast the "Authoritative State" to all connected clients

    // OPTIMIZATION: Bandwidth Saving
    // Clients only need to know WHERE things are (x,y,z), not their velocity vectors.
    // We create a sanitized view of the state to send over the wire.
    const publicState = {
      ...aquariumStamp(),
      settings: gameState.settings,
      camera: gameState.camera,
      objects: gameState.objects.map((obj) => ({
        id: obj.id,
        x: parseFloat(obj.x.toFixed(2)), // Round to 2 decimal places to save bytes
        y: parseFloat(obj.y.toFixed(2)),
        z: parseFloat(obj.z.toFixed(2)),
        radius: obj.radius,
        color: obj.color // Send the object's specific color
      }))
    };

    io.emit('state-update', publicState);
  }, 1000 / TICK_RATE);

  function updatePhysics() {
    // 1. Update Camera Position (Orbit)
    // We calculate the camera's path on the server so that all screens
    // view the scene from the EXACT same angle at the same time.
    serverFrame += 0.005;
    gameState.camera.x = Math.sin(serverFrame) * 1500; // Wider horizontal sway
    gameState.camera.y = Math.cos(serverFrame * 0.7) * 800; // Taller vertical sway

    // 2. Update Objects
    const { speed, gravity } = gameState.settings;

    gameState.objects.forEach((obj) => {
      // Calculate current speed magnitude in 3D space
      const currentMag = Math.sqrt(obj.vx * obj.vx + obj.vy * obj.vy + obj.vz * obj.vz) || 1;

      // Dynamic Velocity Handling:
      // If gravity is OFF, we normalize the velocity vector and scale it to the desired speed.
      // This ensures the ball always travels at exactly 'speed' units per tick.
      if (!gravity) {
        obj.vx = (obj.vx / currentMag) * speed;
        obj.vy = (obj.vy / currentMag) * speed;
        obj.vz = (obj.vz / currentMag) * speed;
      } else {
        // If gravity is ON, we simply add to the Y velocity (downwards)
        obj.vy += 0.5;
      }

      // Move object
      obj.x += obj.vx;
      obj.y += obj.vy;
      obj.z += obj.vz;

      // Collision Detection (Boundary Checking)
      // We simulate a glass box that matches the full world size.

      // X-Axis Bounce (Left/Right Walls)
      if (obj.x < obj.radius) {
        obj.x = obj.radius; // Reset position to avoid sticking
        obj.vx *= -1; // Invert velocity
      } else if (obj.x > WORLD_WIDTH - obj.radius) {
        obj.x = WORLD_WIDTH - obj.radius;
        obj.vx *= -1;
      }

      // Y-Axis Bounce (Floor/Ceiling)
      if (obj.y < obj.radius) {
        obj.y = obj.radius;
        obj.vy *= -1;
      } else if (obj.y > WORLD_HEIGHT - obj.radius) {
        obj.y = WORLD_HEIGHT - obj.radius;
        obj.vy *= -0.9; // Apply damping (energy loss) when hitting the floor with gravity
      }

      // Z-Axis Bounce (Front/Back Glass)
      // The box has a depth of 1000 units, centered at 0.
      // So the range is -500 to +500.
      const HALF_DEPTH = 500;
      if (obj.z < -HALF_DEPTH + obj.radius) {
        obj.z = -HALF_DEPTH + obj.radius;
        obj.vz *= -1;
      } else if (obj.z > HALF_DEPTH - obj.radius) {
        obj.z = HALF_DEPTH - obj.radius;
        obj.vz *= -1;
      }
    });
  }

  // --- Socket Events ---
  io.on('connection', (socket) => {
    console.log('Client connected:', socket.id);

    // Send initial state
    socket.emit('state-update', { ...gameState, ...aquariumStamp() });
    socket.on('clock', (reply) => {
      if (typeof reply === 'function') reply(performance.now());
    });

    socket.on('update-settings', (newSettings) => {
      // Merge settings
      gameState.settings = { ...gameState.settings, ...newSettings };

      // NOTE: We do NOT update existing objects' color here.
      // This allows the user to have multi-colored balls.
      // The "Settings Color" acts as a "Current Brush Color" for FUTURE balls.

      // Broadcast immediately to update UI on other controllers if any
      io.emit('settings-changed', gameState.settings);
      console.log('Settings updated:', gameState.settings);
    });

    socket.on('reset-ball', () => {
      // 3. Reset Simulation
      // When the user clicks "Reset", we clear all balls and spawn a single "Master Ball".
      // This ball is placed exactly in the center with a defined velocity.
      // We explicitly set z:0 to prevent any depth issues.
      gameState.objects = [
        {
          x: WORLD_WIDTH / 2,
          y: WORLD_HEIGHT / 2,
          z: 0,
          vx: 5,
          vy: 5,
          vz: 5,
          radius: 50,
          color: gameState.settings.color || '#00ff00', // Start with current global color
          id: 1
        }
      ];

      // Broadcast immediately so clients snap to the new state
      aquariumEpoch += 1;
      aquariumTime = performance.now();
      io.emit('state-update', { ...gameState, ...aquariumStamp() });
    });

    socket.on('spawn-ball', () => {
      // Create a new ball at the center with random outward velocity
      // Assign a RANDOM vibrant color for instant fun
      const randomColor =
        '#' +
        Math.floor(Math.random() * 16777215)
          .toString(16)
          .padStart(6, '0');

      const newBall = {
        x: WORLD_WIDTH / 2,
        y: WORLD_HEIGHT / 2,
        z: 0,
        vx: (Math.random() - 0.5) * 10 || 5,
        vy: (Math.random() - 0.5) * 10 || 5,
        vz: (Math.random() - 0.5) * 10 || 5,
        radius: 50,
        color: randomColor,
        id: Date.now() // Unique ID
      };

      gameState.objects.push(newBall);
      // No need to manual emit, the loop will catch it in <16ms
    });

    socket.on('disconnect', () => {
      console.log('Client disconnected:', socket.id);
    });
  });
}
