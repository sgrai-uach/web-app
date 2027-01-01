import { io, type Socket } from 'socket.io-client';
import type {
  MisionAsignadaPayload,
  PrevencionActualizadaPayload,
} from '@/types/notificaciones';
import {
  obtenerSocketTerreno,
  establecerSocketTerreno,
  desconectarSocketTerreno,
} from '@/lib/socket/terrenoSocket';

let socketInstance: Socket | null = null;
let currentPatrullaId: string | null = null;
let currentCuadrillaId: string | null = null;
const socketsConListenerConnect = new WeakSet<Socket>();

function resolveSocketUrl(): string {
  if (process.env.NEXT_PUBLIC_SOCKET_URL) {
    return process.env.NEXT_PUBLIC_SOCKET_URL;
  }
  if (process.env.NEXT_PUBLIC_API_URL) {
    return process.env.NEXT_PUBLIC_API_URL;
  }
  if (typeof window !== 'undefined' && window.location?.origin) {
    return window.location.origin;
  }
  return 'http://localhost:4001';
}

/**
 * Obtiene o inicializa la conexión cliente de Socket.IO para terreno.
 */
export function getSocket(tokenOverride?: string): Socket {
  if (!socketInstance) {
    const token = tokenOverride || undefined;
    const existente = obtenerSocketTerreno();
    const tokenExistente = (existente?.auth as { token?: string } | undefined)?.token;
    if (existente && (!token || tokenExistente === token)) {
      socketInstance = existente;
    } else {
      const socketUrl = resolveSocketUrl();

      socketInstance = io(socketUrl, {
        path: '/api/socket.io/',
        transports: ['websocket', 'polling'],
        withCredentials: true,
        autoConnect: false,
        reconnection: true,
        reconnectionAttempts: Infinity,
        reconnectionDelay: 1000,
        reconnectionDelayMax: 5000,
        auth: token ? { token, client: 'terreno' } : { client: 'terreno' },
      });
      establecerSocketTerreno(socketInstance, token);
    }

    if (!socketsConListenerConnect.has(socketInstance)) {
      socketsConListenerConnect.add(socketInstance);
      if (typeof socketInstance?.on === 'function') {
        socketInstance.on('connect_error', (err) => {
          const msg = err?.message ?? '';
          if (/autenticaci[oó]n|inv[aá]lida|expirado|revocado|401/i.test(msg)) {
            socketInstance?.disconnect();
            import('@/lib/api/client')
              .then(({ handleUnauthorizedSession }) => handleUnauthorizedSession())
              .catch(() => {});
          }
        });
        socketInstance.on('connect', () => {
          if (currentPatrullaId) {
            const room = `patrulla:${currentPatrullaId}`;
            socketInstance?.emit('join', room);
            socketInstance?.emit('unirse', room);
          }
          if (currentCuadrillaId) {
            const room = `cuadrilla:${currentCuadrillaId}`;
            socketInstance?.emit('join', room);
            socketInstance?.emit('unirse', room);
          }
        });
      }
    }
  }

  return socketInstance;
}

/**
 * Conecta el socket al servidor en tiempo real.
 */
export function conectarSocket(token?: string): Socket {
  const socket = getSocket(token);
  if (!socket.connected) {
    socket.connect();
  }
  return socket;
}

/**
 * Desconecta el socket y limpia el estado local.
 */
export function desconectarSocket(): void {
  if (socketInstance) {
    if (currentPatrullaId) {
      const room = `patrulla:${currentPatrullaId}`;
      socketInstance.emit('leave', room);
      socketInstance.emit('salir', room);
    }
    if (currentCuadrillaId) {
      const room = `cuadrilla:${currentCuadrillaId}`;
      socketInstance.emit('leave', room);
      socketInstance.emit('salir', room);
    }
    const target = socketInstance;
    socketInstance = null;
    desconectarSocketTerreno(target);
  }
  currentPatrullaId = null;
  currentCuadrillaId = null;
}

/**
 * Suscribe al cliente a la sala operativa de su patrulla (HU-35 §2.1).
 */
export function unirseASalaPatrulla(patrullaId: string): void {
  if (!patrullaId) return;
  currentPatrullaId = patrullaId;
  const socket = getSocket();
  const room = `patrulla:${patrullaId}`;

  if (socket.connected) {
    socket.emit('join', room);
    socket.emit('unirse', room);
  }
}

/**
 * Abandona la sala operativa de la patrulla.
 */
export function salirDeSalaPatrulla(patrullaId: string): void {
  if (!patrullaId) return;
  if (currentPatrullaId === patrullaId) {
    currentPatrullaId = null;
  }
  if (socketInstance && socketInstance.connected) {
    const room = `patrulla:${patrullaId}`;
    socketInstance.emit('leave', room);
    socketInstance.emit('salir', room);
  }
}

/**
 * Suscribe al cliente a la sala operativa de su cuadrilla (H40).
 */
export function unirseASalaCuadrilla(cuadrillaId: string): void {
  if (!cuadrillaId) return;
  currentCuadrillaId = cuadrillaId;
  const socket = getSocket();
  const room = `cuadrilla:${cuadrillaId}`;

  if (socket.connected) {
    socket.emit('join', room);
    socket.emit('unirse', room);
  }
}

/**
 * Abandona la sala operativa de la cuadrilla.
 */
export function salirDeSalaCuadrilla(cuadrillaId: string): void {
  if (!cuadrillaId) return;
  if (currentCuadrillaId === cuadrillaId) {
    currentCuadrillaId = null;
  }
  if (socketInstance && socketInstance.connected) {
    const room = `cuadrilla:${cuadrillaId}`;
    socketInstance.emit('leave', room);
    socketInstance.emit('salir', room);
  }
}

/**
 * Emite el acuse técnico inmediato ('RECIBIDA') o de lectura operativa ('LEIDA')
 * vía WebSocket directamente al backend (HU-35 §2.1).
 */
export function emitirAckNotificacionSocket(
  notificacionId: string,
  estado: 'RECIBIDA' | 'LEIDA'
): Promise<{ ok: boolean; message?: string; error?: string }> {
  return new Promise((resolve) => {
    const socket = getSocket();

    if (!socket.connected) {
      resolve({ ok: false, error: 'Socket no conectado' });
      return;
    }

    const timer = setTimeout(() => {
      resolve({ ok: false, error: 'Timeout al emitir acuse por WebSocket' });
    }, 4000);

    socket.emit(
      'notificacion:ack',
      { notificacionId, estado },
      (response: { ok: boolean; message?: string; error?: string }) => {
        clearTimeout(timer);
        resolve(response || { ok: true });
      }
    );
  });
}

/**
 * Registra un callback para escuchar el evento `mision:asignada`.
 * Devuelve una función para desuscribirse.
 */
export function onMisionAsignada(
  handler: (payload: MisionAsignadaPayload) => void
): () => void {
  const socket = getSocket();
  socket.on('mision:asignada', handler);
  return () => {
    socket.off('mision:asignada', handler);
  };
}

/**
 * Registra un callback para escuchar el evento `prevencion:actualizada` (HU-33).
 * Devuelve una función para desuscribirse.
 */
export function onPrevencionActualizada(
  handler: (payload: PrevencionActualizadaPayload) => void
): () => void {
  const socket = getSocket();
  socket.on('prevencion:actualizada', handler);
  return () => {
    socket.off('prevencion:actualizada', handler);
  };
}

/**
 * Registra un callback para cuando el socket se conecta o reconecta.
 */
export function onSocketConnect(callback: () => void): () => void {
  const socket = getSocket();
  socket.on('connect', callback);
  return () => {
    socket.off('connect', callback);
  };
}

/**
 * Consulta el estado de conexión del socket.
 */
export function isSocketConnected(): boolean {
  return Boolean(socketInstance && socketInstance.connected);
}

