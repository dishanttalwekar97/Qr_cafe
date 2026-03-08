const fs = require('fs');
const path = require('path');
const multer = require('multer');

const uploadDir = path.join(__dirname, '..', 'uploads');

if (!fs.existsSync(uploadDir)) {
  fs.mkdirSync(uploadDir, { recursive: true });
}

const MAX_FILENAME_LENGTH = 110;
const FALLBACK_EXTENSION_BY_MIMETYPE = {
  'image/jpeg': '.jpg',
  'image/png': '.png',
  'image/webp': '.webp',
  'image/gif': '.gif',
  'image/svg+xml': '.svg',
};

const toSafeBaseName = (originalName = '') => {
  const parsed = path.parse(originalName);
  const normalized = (parsed.name || 'image')
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-zA-Z0-9-_]+/g, '-')
    .replace(/-+/g, '-')
    .replace(/^-|-$/g, '')
    .toLowerCase();

  return (normalized || 'image').slice(0, 60);
};

const toSafeExtension = (originalName = '', mimetype = '') => {
  const extension = path.extname(originalName).toLowerCase();

  if (/^\.[a-z0-9]{1,10}$/.test(extension)) {
    return extension;
  }

  return FALLBACK_EXTENSION_BY_MIMETYPE[mimetype] || '.img';
};

const storage = multer.diskStorage({
  destination: (_req, _file, cb) => {
    fs.mkdir(uploadDir, { recursive: true }, (error) => {
      if (error) {
        cb(error);
        return;
      }

      cb(null, uploadDir);
    });
  },
  filename: (_req, file, cb) => {
    const baseName = toSafeBaseName(file.originalname);
    const extension = toSafeExtension(file.originalname, file.mimetype);
    const uniquePrefix = `${Date.now()}-${Math.round(Math.random() * 1e9)}`;

    const maxBaseLength = Math.max(
      8,
      MAX_FILENAME_LENGTH - uniquePrefix.length - extension.length - 1
    );

    const safeBaseName = baseName.slice(0, maxBaseLength);
    cb(null, `${uniquePrefix}-${safeBaseName}${extension}`);
  },
});

const fileFilter = (_req, file, cb) => {
  if (file.mimetype.startsWith('image/')) {
    cb(null, true);
  } else {
    cb(new Error('Only image files are allowed.'), false);
  }
};

const upload = multer({
  storage,
  fileFilter,
  limits: { fileSize: 2 * 1024 * 1024 },
});

module.exports = upload;