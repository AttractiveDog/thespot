import React, { createContext, useContext } from 'react';

interface SocketContextType {
  socket: null;
  connected: boolean;
}

const SocketContext = createContext<SocketContextType>({
  socket: null,
  connected: false,
});

// Temporary placeholder - Socket.IO has compatibility issues with React Native
// We'll implement polling-based real-time updates instead
export function SocketProvider({ children }: { children: React.ReactNode }) {
  return (
    <SocketContext.Provider value={{ socket: null, connected: false }}>
      {children}
    </SocketContext.Provider>
  );
}

export function useSocket() {
  const context = useContext(SocketContext);
  if (context === undefined) {
    throw new Error('useSocket must be used within a SocketProvider');
  }
  return context;
}
