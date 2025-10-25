// src/socket/index.js
import { io } from 'socket.io-client';

let socket = null;

function safeGetApiBase() {
  try { if (typeof import.meta !== 'undefined' && import.meta.env && import.meta.env.VITE_API_BASE) return import.meta.env.VITE_API_BASE; } catch(e){}
  try { if (typeof process !== 'undefined' && process.env && process.env.REACT_APP_API_BASE) return process.env.REACT_APP_API_BASE; } catch(e){}
  try { if (typeof window !== 'undefined' && window.__REACT_APP_API_BASE__) return window.__REACT_APP_API_BASE__; } catch(e){}
  return 'http://localhost:5000';
}

export function initSocket(token, options = {}) {
  if (!token) {
    console.warn('[socket] initSocket called without token');
    return null;
  }
  if (socket && socket.connected) return socket;

  const apiBase = safeGetApiBase();
  socket = io(apiBase, {
    auth: { token },
    transports: ['websocket', 'polling'],
    autoConnect: true,
    ...options,
  });

  socket.on('connect', () => {
    console.log('[socket] connected', socket.id);
  });

  socket.on('connect_error', (err) => {
    console.warn('[socket] connect_error', err && err.message ? err.message : err);
  });

  socket.on('disconnect', (reason) => {
    console.log('[socket] disconnected', reason);
  });

  // generic debug - remove in prod
  socket.onAny((ev, ...args) => {
    console.debug('[socket] recv', ev, args);
  });

  return socket;
}

export function getSocket() {
  return socket;
}

export function subscribe(event, handler) {
  if (!socket) {
    console.warn('[socket] subscribe called but socket not initialized', event);
    return;
  }
  socket.on(event, handler);
}

export function unsubscribe(event, handler) {
  if (!socket) return;
  socket.off(event, handler);
}

export function disconnectSocket() {
  if (socket) {
    socket.disconnect();
    socket = null;
  }
}
