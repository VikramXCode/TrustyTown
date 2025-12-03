import { Server } from 'socket.io';

let io;

export const initializeSocket = (server) => {
  io = new Server(server, {
    cors: {
      origin: [
        'http://localhost:5173',
        'http://localhost:8080',
        'http://localhost:5174',
        'http://localhost:3000'
      ],
      credentials: true
    }
  });

  io.on('connection', (socket) => {
    console.log(`✅ Socket connected: ${socket.id}`);

    // Join user-specific room
    socket.on('join', (userId) => {
      socket.join(`user_${userId}`);
      console.log(`👤 User ${userId} joined their room`);
    });

    // Join provider-specific room
    socket.on('joinProvider', (providerId) => {
      socket.join(`provider_${providerId}`);
      console.log(`🔧 Provider ${providerId} joined their room`);
    });

    // Handle disconnect
    socket.on('disconnect', () => {
      console.log(`❌ Socket disconnected: ${socket.id}`);
    });
  });

  return io;
};

export const getIO = () => {
  if (!io) {
    throw new Error('Socket.io not initialized');
  }
  return io;
};

// Emit booking update to user
export const emitBookingUpdate = (userId, booking) => {
  if (io) {
    io.to(`user_${userId}`).emit('bookingUpdate', booking);
  }
};

// Emit booking update to provider
export const emitProviderBookingUpdate = (providerId, booking) => {
  if (io) {
    console.log(`🔌 Socket: Emitting bookingUpdate to provider_${providerId}`, {
      bookingId: booking._id,
      status: booking.status,
      hidden: booking.hiddenFromProvider
    });
    io.to(`provider_${providerId}`).emit('bookingUpdate', booking);
  } else {
    console.error('❌ Socket.io not initialized when trying to emit provider booking update');
  }
};

// Emit notification to user
export const emitNotification = (userId, notification) => {
  if (io) {
    io.to(`user_${userId}`).emit('newNotification', notification);
  }
};

// Emit notification to provider (providers join provider_<id> room)
export const emitProviderNotification = (providerId, notification) => {
  if (io) {
    io.to(`provider_${providerId}`).emit('newNotification', notification);
  }
};
