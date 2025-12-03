import React, { createContext, useContext, useEffect, useMemo, useState } from 'react';
import { io, Socket } from 'socket.io-client';
import { API_BASE } from '@/lib/api';
import { getAccount, getToken, getActiveRole, inferRoleFromPath } from '@/lib/session';
import type { SessionRole } from '@/lib/session';

interface SocketContextType {
  socket: Socket | null;
  connected: boolean;
}

const SocketContext = createContext<SocketContextType>({ socket: null, connected: false });

export const useSocket = () => useContext(SocketContext);

export const SocketProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [socket, setSocket] = useState<Socket | null>(null);
  const [connected, setConnected] = useState(false);
  const [account, setAccount] = useState<any>(() => getAccount());

  const accountId = useMemo(() => {
    if (!account) return null;
    return account._id || account.id || account.userId || null;
  }, [account]);

  const accountRole = useMemo<SessionRole | null>(() => {
    if (!account) return null;
    return (account.role as SessionRole | undefined) ?? getActiveRole() ?? inferRoleFromPath();
  }, [account]);

  useEffect(() => {
    if (typeof window === 'undefined') return undefined;

    const syncAccount = () => {
      const nextAccount = getAccount();
      setAccount((prev) => {
        const prevId = prev?._id || prev?.id || prev?.userId || null;
        const nextId = nextAccount?._id || nextAccount?.id || nextAccount?.userId || null;
        const prevRole = (prev?.role as SessionRole | undefined) ?? null;
        const nextRole = (nextAccount?.role as SessionRole | undefined) ?? null;
        if (prevId === nextId && prevRole === nextRole) {
          return prev;
        }
        return nextAccount;
      });
    };

    syncAccount();
    window.addEventListener('auth:session-updated', syncAccount);
    window.addEventListener('storage', syncAccount);

    return () => {
      window.removeEventListener('auth:session-updated', syncAccount);
      window.removeEventListener('storage', syncAccount);
    };
  }, []);

  useEffect(() => {
    if (!accountId || !accountRole) {
      if (socket) {
        socket.close();
        setSocket(null);
      }
      setConnected(false);
      return;
    }

    if (socket) {
      socket.close();
      setSocket(null);
    }

    const SOCKET_URL = (import.meta as any).env?.VITE_SOCKET_URL || API_BASE;
    const token = getToken(accountRole);
    const newSocket = io(SOCKET_URL, {
      withCredentials: true,
      transports: ['websocket'],
      reconnection: true,
      reconnectionAttempts: 5,
      reconnectionDelay: 1000,
      auth: token ? { token } : undefined,
    });

    newSocket.on('connect', () => {
      console.log('✅ Socket connected');
      setConnected(true);

      if (accountRole === 'provider') {
        newSocket.emit('joinProvider', accountId);
      } else {
        newSocket.emit('join', accountId);
      }
    });

    newSocket.on('disconnect', () => {
      console.log('❌ Socket disconnected');
      setConnected(false);
    });

    newSocket.on('connect_error', (err) => {
      console.error('🔌 Socket connect_error:', err?.message || err);
    });

    setSocket(newSocket);

    return () => {
      newSocket.close();
      setConnected(false);
    };
  }, [accountId, accountRole]);

  return (
    <SocketContext.Provider value={{ socket, connected }}>
      {children}
    </SocketContext.Provider>
  );
};
