import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import { URL } from 'node:url';
import * as encoding from 'lib0/encoding';
import * as decoding from 'lib0/decoding';
import { WebSocketServer, type WebSocket } from 'ws';
import * as awarenessProtocol from 'y-protocols/awareness';
import * as syncProtocol from 'y-protocols/sync';
import * as Y from 'yjs';

const MIME_TYPES: Record<string, string> = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.mjs': 'application/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.json': 'application/json; charset=utf-8',
  '.webmanifest': 'application/manifest+json; charset=utf-8',
  '.woff2': 'font/woff2',
  '.map': 'application/json',
};

const MESSAGE_SYNC = 0;
const MESSAGE_AWARENESS = 1;

type Role = 'owner' | 'editor' | 'commenter' | 'viewer';

interface RoomEntry {
  doc: Y.Doc;
  awareness: awarenessProtocol.Awareness;
  passwordHash?: string;
  conns: Map<WebSocket, { controlledIds: Set<number>; role: Role }>;
}

export function createCollabServer(
  port = Number(process.env.PORT || 1234),
  options?: { staticDir?: string },
) {
  const staticDir = options?.staticDir;
  const rooms = new Map<string, RoomEntry>();

  const getOrCreateRoom = (roomId: string, passwordHash?: string): RoomEntry => {
    let room = rooms.get(roomId);
    if (!room) {
      const doc = new Y.Doc();
      const awareness = new awarenessProtocol.Awareness(doc);
      room = {
        doc,
        awareness,
        passwordHash: passwordHash || undefined,
        conns: new Map(),
      };

      awareness.on(
        'update',
        (
          { added, updated, removed }: { added: number[]; updated: number[]; removed: number[] },
          origin: unknown,
        ) => {
          const changed = added.concat(updated, removed);
          const connInfo = origin && typeof origin === 'object' ? (origin as { ws?: WebSocket }) : null;
          if (connInfo?.ws) {
            const meta = room!.conns.get(connInfo.ws);
            if (meta) {
              for (const id of added) meta.controlledIds.add(id);
              for (const id of removed) meta.controlledIds.delete(id);
            }
          }
          const enc = encoding.createEncoder();
          encoding.writeVarUint(enc, MESSAGE_AWARENESS);
          encoding.writeVarUint8Array(
            enc,
            awarenessProtocol.encodeAwarenessUpdate(awareness, changed),
          );
          const payload = encoding.toUint8Array(enc);
          for (const ws of room!.conns.keys()) {
            if (ws.readyState === ws.OPEN) {
              ws.send(payload);
            }
          }
        },
      );

      doc.on('update', (update: Uint8Array, origin: unknown) => {
        const enc = encoding.createEncoder();
        encoding.writeVarUint(enc, MESSAGE_SYNC);
        syncProtocol.writeUpdate(enc, update);
        const payload = encoding.toUint8Array(enc);
        for (const ws of room!.conns.keys()) {
          if (ws !== origin && ws.readyState === ws.OPEN) {
            ws.send(payload);
          }
        }
      });

      rooms.set(roomId, room);
    }
    return room;
  };

  const server = http.createServer((req, res) => {
    res.setHeader('Access-Control-Allow-Origin', '*');
    if (req.url === '/health') {
      res.writeHead(200, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ ok: true, service: 'sketchy-collab', rooms: rooms.size }));
      return;
    }
    if (staticDir && fs.existsSync(path.join(staticDir, 'index.html'))) {
      const reqPath = decodeURIComponent((req.url || '/').split('?')[0]);
      const safeRel = path.normalize(reqPath === '/' ? 'index.html' : reqPath.replace(/^\/+/, ''));
      const candidate = path.resolve(staticDir, safeRel);
      const insideStatic = candidate.startsWith(path.resolve(staticDir));
      const target =
        insideStatic && fs.existsSync(candidate) && fs.statSync(candidate).isFile()
          ? candidate
          : path.join(staticDir, 'index.html');
      const ext = path.extname(target).toLowerCase();
      res.writeHead(200, {
        'Content-Type': MIME_TYPES[ext] || 'application/octet-stream',
        'Cache-Control':
          path.basename(target) === 'sw.js' || ext === '.html'
            ? 'no-cache'
            : 'public, max-age=31536000, immutable',
      });
      fs.createReadStream(target).pipe(res);
      return;
    }
    res.writeHead(200, { 'Content-Type': 'text/plain' });
    res.end('Sketchy Yjs Collaboration Server');
  });

  const wss = new WebSocketServer({ noServer: true });

  server.on('upgrade', (request, socket, head) => {
    const parsedUrl = new URL(request.url || '/', `http://${request.headers.host || 'localhost'}`);
    const roomId = decodeURIComponent(parsedUrl.pathname.replace(/^\/+/, '') || 'default-room');
    const roleParam = parsedUrl.searchParams.get('role') as Role | null;
    const role: Role =
      roleParam && ['owner', 'editor', 'commenter', 'viewer'].includes(roleParam)
        ? roleParam
        : 'editor';
    const pw = parsedUrl.searchParams.get('pw') || '';

    const existing = rooms.get(roomId);
    if (existing?.passwordHash && existing.passwordHash !== pw) {
      socket.write('HTTP/1.1 401 Unauthorized\r\n\r\n');
      socket.destroy();
      return;
    }

    wss.handleUpgrade(request, socket, head, (ws) => {
      const room = getOrCreateRoom(roomId, role === 'owner' && pw ? pw : undefined);
      if (role === 'owner' && pw && !room.passwordHash) {
        room.passwordHash = pw;
      }
      wss.emit('connection', ws, room, role);
    });
  });

  wss.on('connection', (ws: WebSocket, room: RoomEntry, role: Role) => {
    room.conns.set(ws, { controlledIds: new Set(), role });

    // Send Sync Step 1
    const enc = encoding.createEncoder();
    encoding.writeVarUint(enc, MESSAGE_SYNC);
    syncProtocol.writeSyncStep1(enc, room.doc);
    ws.send(encoding.toUint8Array(enc));

    // Send existing awareness states
    const states = room.awareness.getStates();
    if (states.size > 0) {
      const aEnc = encoding.createEncoder();
      encoding.writeVarUint(aEnc, MESSAGE_AWARENESS);
      encoding.writeVarUint8Array(
        aEnc,
        awarenessProtocol.encodeAwarenessUpdate(room.awareness, Array.from(states.keys())),
      );
      ws.send(encoding.toUint8Array(aEnc));
    }

    ws.on('message', (raw: Buffer | ArrayBuffer | Buffer[]) => {
      try {
        const data = Array.isArray(raw)
          ? Buffer.concat(raw)
          : raw instanceof ArrayBuffer
            ? new Uint8Array(raw)
            : new Uint8Array(raw);

        const decoder = decoding.createDecoder(data);
        const msgType = decoding.readVarUint(decoder);

        if (msgType === MESSAGE_SYNC) {
          const encoder = encoding.createEncoder();
          encoding.writeVarUint(encoder, MESSAGE_SYNC);
          const syncType = decoding.peekVarUint(decoder);
          // Viewers cannot push document updates (syncStep2 = 1, update = 2)
          if (role === 'viewer' && (syncType === 1 || syncType === 2)) {
            return;
          }
          syncProtocol.readSyncMessage(decoder, encoder, room.doc, ws);
          if (encoding.length(encoder) > 1) {
            ws.send(encoding.toUint8Array(encoder));
          }
        } else if (msgType === MESSAGE_AWARENESS) {
          const update = decoding.readVarUint8Array(decoder);
          awarenessProtocol.applyAwarenessUpdate(room.awareness, update, { ws });
        }
      } catch {
        // Ignore malformed packets safely
      }
    });

    ws.on('close', () => {
      const meta = room.conns.get(ws);
      room.conns.delete(ws);
      if (meta && meta.controlledIds.size > 0) {
        awarenessProtocol.removeAwarenessStates(
          room.awareness,
          Array.from(meta.controlledIds),
          null,
        );
      }
    });
  });

  return {
    server,
    wss,
    rooms,
    listen: () =>
      new Promise<number>((resolve) => {
        server.listen(port, () => {
          const addr = server.address();
          resolve(typeof addr === 'object' && addr ? addr.port : port);
        });
      }),
    close: () =>
      new Promise<void>((resolve) => {
        wss.close();
        server.close(() => resolve());
      }),
  };
}

const isMain =
  typeof process !== 'undefined' &&
  process.argv[1] &&
  process.argv[1].replace(/\\/g, '/').endsWith('server/index.ts');

if (isMain) {
  const port = Number(process.env.PORT || 1234);
  const distPath = path.resolve('dist');
  const srv = createCollabServer(port, {
    staticDir: fs.existsSync(path.join(distPath, 'index.html')) ? distPath : undefined,
  });
  void srv.listen().then((boundPort) => {
    console.log(`Sketchy Collab Server listening on http://localhost:${boundPort}`);
  });
}
