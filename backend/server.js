const express = require('express');
const multer = require('multer');
const cors = require('cors');
const { v4: uuidv4 } = require('uuid');

const app = express();
const PORT = process.env.PORT || 5000;

// Middleware
app.use(cors());
app.use(express.json());

// In-memory storage for images
const images = new Map();

// Custom file filter
const fileFilter = (req, file, cb) => {
  const allowedMimes = ['image/jpeg', 'image/png', 'image/jpg'];
  if (allowedMimes.includes(file.mimetype)) {
    cb(null, true);
  } else {
    cb(new Error('Invalid file type. Only JPEG and PNG are allowed.'), false);
  }
};

// Multer configuration
const upload = multer({
  limits: {
    fileSize: 3 * 1024 * 1024, // 3MB limit
  },
  fileFilter: fileFilter,
});

// POST /upload - Upload single image with proper error handling
app.post('/upload', (req, res) => {
  upload.single('image')(req, res, function (err) {
    if (err) {
      // Handle Multer errors
      if (err instanceof multer.MulterError) {
        if (err.code === 'LIMIT_FILE_SIZE') {
          return res.status(400).json({ error: 'File size too large. Maximum 3MB allowed.' });
        }
        return res.status(400).json({ error: err.message });
      }
      // Handle custom file filter errors
      if (err.message.includes('Invalid file type')) {
        return res.status(400).json({ error: err.message });
      }
      return res.status(500).json({ error: 'Internal server error' });
    }

    // If no file was uploaded
    if (!req.file) {
      return res.status(400).json({ error: 'No file uploaded' });
    }

    try {
      const imageId = uuidv4();
      const imageData = {
        id: imageId,
        filename: req.file.originalname,
        mimetype: req.file.mimetype,
        data: req.file.buffer,
        size: req.file.size,
        uploadedAt: new Date().toISOString(),
      };

      images.set(imageId, imageData);

      res.status(201).json({
        id: imageId,
        filename: imageData.filename,
        mimetype: imageData.mimetype,
        size: imageData.size,
        uploadedAt: imageData.uploadedAt,
      });
    } catch (error) {
      console.error('Upload processing error:', error);
      res.status(500).json({ error: 'Internal server error' });
    }
  });
});

// GET /images - Get all images metadata
app.get('/images', (req, res) => {
  try {
    const imagesList = Array.from(images.values()).map(image => ({
      id: image.id,
      filename: image.filename,
      mimetype: image.mimetype,
      size: image.size,
      uploadedAt: image.uploadedAt,
    }));
    res.json(imagesList);
  } catch (error) {
    res.status(500).json({ error: 'Internal server error' });
  }
});

// GET /images/:id - Get specific image data
app.get('/images/:id', (req, res) => {
  try {
    const imageId = req.params.id;
    const image = images.get(imageId);

    if (!image) {
      return res.status(404).json({ error: 'Image not found' });
    }

    res.set('Content-Type', image.mimetype);
    res.set('Content-Length', image.size);
    res.send(image.data);
  } catch (error) {
    res.status(500).json({ error: 'Internal server error' });
  }
});

// PUT /images/:id/rename - Rename image
app.put('/images/:id/rename', (req, res) => {
  try {
    const imageId = req.params.id;
    const { newFilename } = req.body;

    if (!images.has(imageId)) {
      return res.status(404).json({ error: 'Image not found' });
    }

    if (!newFilename || newFilename.trim() === '') {
      return res.status(400).json({ error: 'New filename is required' });
    }

    // Validate filename extension
    const image = images.get(imageId);
    const fileExtension = image.filename.split('.').pop();
    const newFilenameWithExtension = `${newFilename.trim()}.${fileExtension}`;

    // Update the image filename
    image.filename = newFilenameWithExtension;

    res.json({
      id: imageId,
      filename: image.filename,
      message: 'Image renamed successfully'
    });
  } catch (error) {
    console.error('Rename error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// DELETE /images/:id - Delete image
app.delete('/images/:id', (req, res) => {
  try {
    const imageId = req.params.id;

    if (!images.has(imageId)) {
      return res.status(404).json({ error: 'Image not found' });
    }

    images.delete(imageId);
    res.status(200).json({ message: 'Image deleted successfully' });
  } catch (error) {
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Health check endpoint
app.get('/health', (req, res) => {
  res.json({ status: 'OK', timestamp: new Date().toISOString() });
});

const server = app.listen(PORT, () => {
  console.log(`Server running on port ${PORT}`);
});

module.exports = { app, images, server };