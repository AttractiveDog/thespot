import { createServer } from 'http';
import { init } from './app.js';
import { env } from './config/env.js';
import { setupSocket } from './socket.js';

init()
  .then((app) => {
    const httpServer = createServer(app);
    
    // Setup Socket.IO
    setupSocket(httpServer);
    
    httpServer.listen(env.port, () => {
      // eslint-disable-next-line no-console
      console.log(`API listening on http://localhost:${env.port}`);
      console.log(`Socket.IO ready for real-time connections`);
    });
  })
  .catch((err) => {
    // eslint-disable-next-line no-console
    console.error('Failed to start server', err);
    process.exit(1);
  });
