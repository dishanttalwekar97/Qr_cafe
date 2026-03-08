import { useEffect, useMemo } from 'react';
import { io } from 'socket.io-client';

const useSocket = () => {
  const socket = useMemo(() => {
    const socketUrl = import.meta.env.VITE_SOCKET_URL || 'http://localhost:5000';
    return io(socketUrl, {
      transports: ['websocket', 'polling'],
    });
  }, []);

  useEffect(() => {
    return () => {
      socket.disconnect();
    };
  }, [socket]);

  return socket;
};

export default useSocket;