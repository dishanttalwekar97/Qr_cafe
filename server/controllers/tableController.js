const QRCode = require('qrcode');

const Table = require('../models/Table');
const { buildTableScanUrl, generateQrToken } = require('../utils/tableQr');

const ensureTableQrIdentity = async (table) => {
  if (!table) {
    return table;
  }

  let needsSave = false;

  if (!table.qrToken) {
    table.qrToken = generateQrToken();
    needsSave = true;
  }

  const expectedQrUrl = buildTableScanUrl(table.qrToken);
  if (!table.qrCode) {
    table.qrCode = await QRCode.toDataURL(expectedQrUrl);
    needsSave = true;
  }

  if (needsSave) {
    await table.save();
  }

  return table;
};

const getTables = async (req, res, next) => {
  try {
    const tables = await Table.find({ tenantId: req.user.tenantId }).sort({
      tableNumber: 1,
    });
    const hydratedTables = await Promise.all(tables.map((table) => ensureTableQrIdentity(table)));
    return res.json(hydratedTables);
  } catch (error) {
    next(error);
  }
};

const createTable = async (req, res, next) => {
  try {
    const { tableNumber } = req.body;

    if (!tableNumber) {
      return res.status(400).json({ message: 'tableNumber is required.' });
    }

    const tenantId = req.user.tenantId;
    const tableNumberAsNumber = Number(tableNumber);

    if (Number.isNaN(tableNumberAsNumber) || tableNumberAsNumber <= 0) {
      return res.status(400).json({ message: 'tableNumber must be a positive number.' });
    }

    const exists = await Table.findOne({
      tenantId,
      tableNumber: tableNumberAsNumber,
    });
    if (exists) {
      return res.status(409).json({ message: 'Table already exists.' });
    }

    const qrToken = generateQrToken();
    const qrUrl = buildTableScanUrl(qrToken);
    const qrCode = await QRCode.toDataURL(qrUrl);

    const table = await Table.create({
      tenantId,
      tableNumber: tableNumberAsNumber,
      qrToken,
      qrCode,
    });

    return res.status(201).json(table);
  } catch (error) {
    next(error);
  }
};

const getQRCodeByTableNumber = async (req, res, next) => {
  try {
    const { tableNumber } = req.params;

    const table = await Table.findOne({
      tenantId: req.user.tenantId,
      tableNumber: Number(tableNumber),
    });

    await ensureTableQrIdentity(table);

    if (!table || !table.qrCode) {
      return res.status(404).json({ message: 'QR code not found.' });
    }

    const base64Data = table.qrCode.replace(/^data:image\/png;base64,/, '');
    const imgBuffer = Buffer.from(base64Data, 'base64');

    res.setHeader('Content-Type', 'image/png');
    return res.send(imgBuffer);
  } catch (error) {
    next(error);
  }
};

const deleteTable = async (req, res, next) => {
  try {
    const { id } = req.params;
    const deleted = await Table.findOneAndDelete({
      _id: id,
      tenantId: req.user.tenantId,
    });

    if (!deleted) {
      return res.status(404).json({ message: 'Table not found.' });
    }

    return res.json({ message: 'Table deleted successfully.' });
  } catch (error) {
    next(error);
  }
};

module.exports = {
  getTables,
  createTable,
  getQRCodeByTableNumber,
  deleteTable,
};
