const request = require('supertest');
const { app, images, server } = require('../server');

describe('Mini Image Gallery API', () => {
  beforeEach(() => {
    images.clear();
  });

  afterAll((done) => {
    server.close(done);
  });

  describe('Health Check', () => {
    it('should return health status', async () => {
      const response = await request(app).get('/health');
      
      expect(response.status).toBe(200);
      expect(response.body).toHaveProperty('status', 'OK');
      expect(response.body).toHaveProperty('timestamp');
    });
  });

  describe('POST /upload', () => {
    it('should upload a valid JPEG image', async () => {
      const response = await request(app)
        .post('/upload')
        .attach('image', Buffer.from('fake jpeg image data'), {
          filename: 'test.jpg',
          contentType: 'image/jpeg',
        });

      expect(response.status).toBe(201);
      expect(response.body).toHaveProperty('id');
      expect(response.body.filename).toBe('test.jpg');
      expect(response.body.mimetype).toBe('image/jpeg');
    });

    it('should upload a valid PNG image', async () => {
      const response = await request(app)
        .post('/upload')
        .attach('image', Buffer.from('fake png image data'), {
          filename: 'test.png',
          contentType: 'image/png',
        });

      expect(response.status).toBe(201);
      expect(response.body.filename).toBe('test.png');
      expect(response.body.mimetype).toBe('image/png');
    });

    it('should reject file larger than 3MB', async () => {
      const largeBuffer = Buffer.alloc(4 * 1024 * 1024); // 4MB

      const response = await request(app)
        .post('/upload')
        .attach('image', largeBuffer, {
          filename: 'large.jpg',
          contentType: 'image/jpeg',
        });

      expect(response.status).toBe(400);
      expect(response.body.error).toContain('File size too large');
    });

    it('should reject non-image files', async () => {
      const response = await request(app)
        .post('/upload')
        .attach('image', Buffer.from('text data'), {
          filename: 'test.txt',
          contentType: 'text/plain',
        });

      expect(response.status).toBe(400);
      expect(response.body.error).toContain('Invalid file type');
    });

    it('should reject request with no file', async () => {
      const response = await request(app)
        .post('/upload')
        .send({});

      expect(response.status).toBe(400);
      expect(response.body.error).toContain('No file uploaded');
    });
  });

  describe('GET /images', () => {
    it('should return empty array when no images', async () => {
      const response = await request(app).get('/images');
      
      expect(response.status).toBe(200);
      expect(response.body).toEqual([]);
    });

    it('should return list of images', async () => {
      await request(app)
        .post('/upload')
        .attach('image', Buffer.from('test data'), {
          filename: 'test.jpg',
          contentType: 'image/jpeg',
        });

      const response = await request(app).get('/images');
      
      expect(response.status).toBe(200);
      expect(response.body).toHaveLength(1);
      expect(response.body[0]).toHaveProperty('id');
      expect(response.body[0]).toHaveProperty('filename');
    });
  });

  describe('PUT /images/:id/rename', () => {
    it('should rename an existing image', async () => {
      const uploadResponse = await request(app)
        .post('/upload')
        .attach('image', Buffer.from('test image data'), {
          filename: 'oldname.jpg',
          contentType: 'image/jpeg',
        });

      const imageId = uploadResponse.body.id;

      const renameResponse = await request(app)
        .put(`/images/${imageId}/rename`)
        .send({ newFilename: 'newname' });

      expect(renameResponse.status).toBe(200);
      expect(renameResponse.body.filename).toBe('newname.jpg');
      expect(renameResponse.body.message).toContain('renamed successfully');
    });

    it('should return 404 for non-existent image', async () => {
      const response = await request(app)
        .put('/images/non-existent-id/rename')
        .send({ newFilename: 'newname' });

      expect(response.status).toBe(404);
      expect(response.body.error).toContain('not found');
    });

    it('should return 400 for empty filename', async () => {
      const uploadResponse = await request(app)
        .post('/upload')
        .attach('image', Buffer.from('test image data'), {
          filename: 'test.jpg',
          contentType: 'image/jpeg',
        });

      const imageId = uploadResponse.body.id;

      const response = await request(app)
        .put(`/images/${imageId}/rename`)
        .send({ newFilename: '' });

      expect(response.status).toBe(400);
      expect(response.body.error).toContain('New filename is required');
    });
  });

  describe('DELETE /images/:id', () => {
    it('should delete an existing image', async () => {
      const uploadResponse = await request(app)
        .post('/upload')
        .attach('image', Buffer.from('test data'), {
          filename: 'test.jpg',
          contentType: 'image/jpeg',
        });

      const imageId = uploadResponse.body.id;

      const deleteResponse = await request(app)
        .delete(`/images/${imageId}`);

      expect(deleteResponse.status).toBe(200);
      expect(deleteResponse.body.message).toContain('deleted successfully');
    });

    it('should return 404 for non-existent image', async () => {
      const response = await request(app)
        .delete('/images/non-existent-id');

      expect(response.status).toBe(404);
      expect(response.body.error).toContain('not found');
    });
  });

  describe('GET /images/:id', () => {
    it('should return image data', async () => {
      const uploadResponse = await request(app)
        .post('/upload')
        .attach('image', Buffer.from('test image data'), {
          filename: 'test.jpg',
          contentType: 'image/jpeg',
        });

      const imageId = uploadResponse.body.id;

      const response = await request(app).get(`/images/${imageId}`);
      
      expect(response.status).toBe(200);
      expect(response.headers['content-type']).toBe('image/jpeg');
    });

    it('should return 404 for non-existent image', async () => {
      const response = await request(app).get('/images/non-existent-id');

      expect(response.status).toBe(404);
      expect(response.body.error).toContain('not found');
    });
  });
});