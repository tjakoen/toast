// The browser and socket scripts start their own server on a fixed port. Whatever already answers there
// would be tested instead, possibly running other code, so they stop before that happens.

import { connect } from 'node:net';

export async function requireFreePort(port: number): Promise<void> {
  const taken = await new Promise<boolean>((resolve) => {
    const socket = connect({ port, host: '127.0.0.1' });
    socket.once('connect', () => { socket.destroy(); resolve(true); });
    socket.once('error', () => resolve(false));
  });
  if (taken) {
    throw new Error(`Port ${port} is already in use, so this run would test whatever server is there. Stop that server or set another port.`);
  }
}
