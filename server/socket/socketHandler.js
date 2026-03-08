module.exports = (io) => {
  io.on('connection', (socket) => {
    socket.on('joinTable', ({ tableNumber }) => {
      if (!tableNumber) return;
      socket.join(`table-${Number(tableNumber)}`);
    });

    socket.on('joinAdmin', () => {
      socket.join('admin');
    });

    socket.on('callWaiter', ({ tableNumber }) => {
      io.to('admin').emit('callWaiter', {
        tableNumber: Number(tableNumber),
      });
    });

    socket.on('disconnect', () => {
      // Connection closed naturally.
    });
  });
};