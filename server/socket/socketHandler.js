const Table = require('../models/Table');
const { buildAdminRoom, buildTableRoom } = require('../middleware/cafeContextMiddleware');

module.exports = (io) => {
  io.on('connection', (socket) => {
    socket.on('joinTable', async ({ qrToken }) => {
      if (!qrToken) return;

      const table = await Table.findOne({ qrToken })
        .select('_id tenantId')
        .lean()
        .catch(() => null);

      if (!table) return;
      socket.join(buildTableRoom({ tenantId: table.tenantId, tableId: table._id }));
    });


    socket.on('joinAdmin', ({ tenantId }) => {
      if (!tenantId) return;
      socket.join(buildAdminRoom(tenantId));
    });

    socket.on('callWaiter', async ({ qrToken }) => {
      if (!qrToken) return;

      const table = await Table.findOne({ qrToken })
        .select('tenantId tableNumber')
        .lean()
        .catch(() => null);

      if (!table) return;

      io.to(buildAdminRoom(table.tenantId)).emit('callWaiter', {
        tableNumber: Number(table.tableNumber),
      });
    });

    socket.on('disconnect', () => {
      // Connection closed naturally.
    });
  });
};
