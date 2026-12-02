const multer = require('multer');
const path = require('path');

const storage = multer.diskStorage({
  destination: (req, file, cb) => {
    cb(null, path.join(__dirname, '..', 'uploads'));
  },
  filename: (req, file, cb) => {
    const ext = path.extname(file.originalname).toLowerCase();
    const uniqueName = `foto-${req.session.user.id}-${Date.now()}${ext}`;
    cb(null, uniqueName);
  }
});

function fileFilter(req, file, cb) {
  const allowedExt = ['.jpg', '.jpeg', '.png'];
  const allowedMime = ['image/jpeg', 'image/png'];
  const ext = path.extname(file.originalname).toLowerCase();

  if (allowedExt.includes(ext) && allowedMime.includes(file.mimetype)) {
    cb(null, true);
  } else {
    cb(new Error('Format foto harus JPG atau PNG.'), false);
  }
}

const uploadFoto = multer({
  storage,
  fileFilter,
  limits: {
    fileSize: 2 * 1024 * 1024 // Maksimal 2 MB
  }
});

module.exports = uploadFoto;