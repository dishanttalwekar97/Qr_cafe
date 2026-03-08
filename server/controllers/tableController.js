const QRCode = require('qrcode');
const Table = require('../models/Table');

const getTables = async (_req, res, next) => {
  try {
    const tables = await Table.find().sort({ tableNumber: 1 });
    return res.json(tables);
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

    const tableNumberAsNumber = Number(tableNumber);

    const exists = await Table.findOne({ tableNumber: tableNumberAsNumber });
    if (exists) {
      return res.status(409).json({ message: 'Table already exists.' });
    }

    const frontendUrl = process.env.FRONTEND_URL || 'http://localhost:5173';
    const qrUrl = `${frontendUrl}/table/${tableNumberAsNumber}`;
    const qrCode = await QRCode.toDataURL(qrUrl);

    const table = await Table.create({
      tableNumber: tableNumberAsNumber,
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
    const table = await Table.findOne({ tableNumber: Number(tableNumber) });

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
    const deleted = await Table.findByIdAndDelete(id);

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