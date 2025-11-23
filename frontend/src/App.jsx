import React, { useState, useEffect } from 'react';
import axios from 'axios';
import './App.css';

const API_BASE = 'http://localhost:5000';

function App() {
  const [images, setImages] = useState([]);
  const [uploadProgress, setUploadProgress] = useState(0);
  const [isUploading, setIsUploading] = useState(false);
  const [error, setError] = useState('');
  const [isLoading, setIsLoading] = useState(true);
  const [dragOver, setDragOver] = useState(false);
  const [selectedImage, setSelectedImage] = useState(null);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingImage, setEditingImage] = useState(null);
  const [newFilename, setNewFilename] = useState('');

  // Fetch all images on component mount
  useEffect(() => {
    fetchImages();
    const timer = setTimeout(() => {
      setIsLoading(false);
    }, 1000);
    return () => clearTimeout(timer);
  }, []);

  // Close modal on Escape key press
  useEffect(() => {
    const handleEscape = (event) => {
      if (event.key === 'Escape') {
        closeModal();
      }
    };

    if (isModalOpen) {
      document.addEventListener('keydown', handleEscape);
      document.body.style.overflow = 'hidden';
    }

    return () => {
      document.removeEventListener('keydown', handleEscape);
      document.body.style.overflow = 'unset';
    };
  }, [isModalOpen]);

  const fetchImages = async () => {
    try {
      const response = await axios.get(`${API_BASE}/images`);
      setImages(response.data);
    } catch (error) {
      console.error('Error fetching images:', error);
      setError('Failed to load images');
    }
  };

  const handleFileUpload = async (file) => {
    if (!file) return;

    // Validate file type
    if (!file.type.match('image/jpeg') && !file.type.match('image/png')) {
      setError('Only JPEG and PNG images are allowed');
      return;
    }

    // Validate file size (3MB)
    if (file.size > 3 * 1024 * 1024) {
      setError('File size must be less than 3MB');
      return;
    }

    setError('');
    setIsUploading(true);
    setUploadProgress(0);

    const formData = new FormData();
    formData.append('image', file);

    try {
      // Simulate progress for better UX
      const progressInterval = setInterval(() => {
        setUploadProgress(prev => {
          if (prev >= 90) {
            clearInterval(progressInterval);
            return 90;
          }
          return prev + 10;
        });
      }, 100);

      await axios.post(`${API_BASE}/upload`, formData, {
        headers: {
          'Content-Type': 'multipart/form-data',
        },
        onUploadProgress: (progressEvent) => {
          const percentCompleted = Math.round(
            (progressEvent.loaded * 100) / progressEvent.total
          );
          setUploadProgress(percentCompleted);
        },
      });

      clearInterval(progressInterval);
      setUploadProgress(100);

      // Refresh images list
      await fetchImages();

      // Reset progress after a delay
      setTimeout(() => {
        setUploadProgress(0);
        setIsUploading(false);
      }, 1000);

    } catch (error) {
      setError(error.response?.data?.error || 'Upload failed');
      setIsUploading(false);
      setUploadProgress(0);
      clearInterval(progressInterval);
    }
  };

  const handleFileInput = (event) => {
    const file = event.target.files[0];
    if (file) {
      handleFileUpload(file);
    }
    event.target.value = '';
  };

  const handleDragOver = (event) => {
    event.preventDefault();
    setDragOver(true);
  };

  const handleDragLeave = (event) => {
    event.preventDefault();
    setDragOver(false);
  };

  const handleDrop = (event) => {
    event.preventDefault();
    setDragOver(false);
    const file = event.dataTransfer.files[0];
    if (file) {
      handleFileUpload(file);
    }
  };

  const handleImageClick = (image) => {
    setSelectedImage(image);
    setIsModalOpen(true);
  };

  const closeModal = () => {
    setIsModalOpen(false);
    setSelectedImage(null);
  };

  const handleDeleteImage = async (imageId, event) => {
    if (event) event.stopPropagation();
    
    if (!window.confirm('Are you sure you want to delete this image?')) {
      return;
    }

    try {
      await axios.delete(`${API_BASE}/images/${imageId}`);
      setImages(images.filter(img => img.id !== imageId));
      
      if (selectedImage && selectedImage.id === imageId) {
        closeModal();
      }
    } catch (error) {
      setError('Failed to delete image');
    }
  };

  const handleRenameImage = (imageId, currentFilename) => {
    // Extract filename without extension
    const nameWithoutExtension = currentFilename.replace(/\.[^/.]+$/, "");
    setNewFilename(nameWithoutExtension);
    setEditingImage(imageId);
  };

  const handleSaveRename = async (imageId) => {
    if (!newFilename.trim()) {
      setError('Filename cannot be empty');
      return;
    }

    try {
      const response = await axios.put(`${API_BASE}/images/${imageId}/rename`, {
        newFilename: newFilename.trim()
      });

      // Update the images list
      setImages(images.map(img => 
        img.id === imageId ? { ...img, filename: response.data.filename } : img
      ));

      // If the renamed image is currently selected in modal, update it
      if (selectedImage && selectedImage.id === imageId) {
        setSelectedImage({ ...selectedImage, filename: response.data.filename });
      }

      setEditingImage(null);
      setNewFilename('');
      setError('');
    } catch (error) {
      console.error('Rename error:', error);
      setError(error.response?.data?.error || 'Failed to rename image');
    }
  };

  const handleCancelRename = () => {
    setEditingImage(null);
    setNewFilename('');
    setError('');
  };

  const handleKeyPress = (event, imageId) => {
    if (event.key === 'Enter') {
      handleSaveRename(imageId);
    } else if (event.key === 'Escape') {
      handleCancelRename();
    }
  };

  const formatFileSize = (bytes) => {
    if (bytes === 0) return '0 Bytes';
    const k = 1024;
    const sizes = ['Bytes', 'KB', 'MB'];
    const i = Math.floor(Math.log(bytes) / Math.log(k));
    return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + ' ' + sizes[i];
  };

  const getUploadTime = (uploadedAt) => {
    const now = new Date();
    const uploaded = new Date(uploadedAt);
    const diffInHours = Math.floor((now - uploaded) / (1000 * 60 * 60));
    
    if (diffInHours < 1) {
      return 'Just now';
    } else if (diffInHours < 24) {
      return `${diffInHours}h ago`;
    } else {
      return `${Math.floor(diffInHours / 24)}d ago`;
    }
  };

  const navigateImage = (direction) => {
    if (!selectedImage) return;
    
    const currentIndex = images.findIndex(img => img.id === selectedImage.id);
    let newIndex;
    
    if (direction === 'next') {
      newIndex = (currentIndex + 1) % images.length;
    } else {
      newIndex = (currentIndex - 1 + images.length) % images.length;
    }
    
    setSelectedImage(images[newIndex]);
  };

  if (isLoading) {
    return (
      <div className="app">
        <div className="loading-container">
          <div className="loading-spinner"></div>
          <h2>Loading Gallery...</h2>
        </div>
      </div>
    );
  }

  return (
    <div className="app">
      <header className="app-header">
        <h1>Mini Image Gallery</h1>
        <p>Upload and manage your images with style</p>
      </header>

      <main className="app-main">
        <section className="upload-section">
          <div 
            className={`upload-area ${dragOver ? 'drag-over' : ''}`}
            onDragOver={handleDragOver}
            onDragLeave={handleDragLeave}
            onDrop={handleDrop}
          >
            <input
              type="file"
              id="file-upload"
              accept="image/jpeg, image/png"
              onChange={handleFileInput}
              disabled={isUploading}
              style={{ display: 'none' }}
            />
            <label 
              htmlFor="file-upload" 
              className={`upload-button ${isUploading ? 'uploading' : ''}`}
            >
              <span className="button-content">
                {isUploading ? (
                  <>
                    <span className="upload-icon">⏳</span>
                    Uploading...
                  </>
                ) : (
                  <>
                    <span className="upload-icon">📁</span>
                    Choose Image or Drag & Drop
                  </>
                )}
              </span>
            </label>
            
            {isUploading && (
              <div className="progress-container">
                <div className="progress-bar">
                  <div 
                    className="progress-fill" 
                    style={{ width: `${uploadProgress}%` }}
                  ></div>
                </div>
                <span className="progress-text">{uploadProgress}%</span>
              </div>
            )}

            {!isUploading && (
              <div className="upload-info">
                <p>Supported formats: JPEG, PNG</p>
                <p>Max file size: 3MB</p>
              </div>
            )}
          </div>

          {error && (
            <div className="error-message">
              <span className="error-icon">⚠️</span>
              {error}
            </div>
          )}
        </section>

        <section className="gallery-section">
          <h2>
            <span className="gallery-icon">🖼️</span>
            Image Gallery 
            <span className="image-count">({images.length} {images.length === 1 ? 'image' : 'images'})</span>
          </h2>
          
          {images.length === 0 ? (
            <div className="empty-gallery">
              <div className="empty-icon">📷</div>
              <h3>No images yet</h3>
              <p>Upload your first image to get started!</p>
            </div>
          ) : (
            <div className="gallery-grid">
              {images.map((image) => (
                <div 
                  key={image.id} 
                  className="gallery-item"
                  onClick={() => handleImageClick(image)}
                >
                  <div className="image-container">
                    <img
                      src={`${API_BASE}/images/${image.id}`}
                      alt={image.filename}
                      loading="lazy"
                      onError={(e) => {
                        e.target.src = 'data:image/svg+xml;base64,PHN2ZyB3aWR0aD0iMjAwIiBoZWlnaHQ9IjE1MCIgdmlld0JveD0iMCAwIDIwMCAxNTAiIGZpbGw9Im5vbmUiIHhtbG5zPSJodHRwOi8vd3d3LnczLm9yZy8yMDAwL3N2ZyI+CjxyZWN0IHdpZHRoPSIyMDAiIGhlaWdodD0iMTUwIiBmaWxsPSIjMUUyOTNCIi8+CjxwYXRoIGQ9Ik04MCA2MEgxMjBNODAgODBIMTIwTTgwIDEwMEgxMjBNNjAgNjBWNzBNNjAgODBWNzBNNjAgMTAwVjk1TTE0MCA2MFY3ME0xNDAgODBWNzBNMTQwIDEwMFY5NSIgc3Ryb2tlPSIjNDc1NTZBIiBzdHJva2Utd2lkdGg9IjIiLz4KPC9zdmc+';
                      }}
                    />
                    <button
                      className="delete-button"
                      onClick={(e) => handleDeleteImage(image.id, e)}
                      title="Delete image"
                      disabled={isUploading}
                    >
                      ×
                    </button>
                    <div className="image-overlay">
                      <span className="view-text">Click to View</span>
                    </div>
                  </div>
                  <div className="image-info">
                    <div className="image-details">
                      {editingImage === image.id ? (
                        <div className="rename-container">
                          <input
                            type="text"
                            value={newFilename}
                            onChange={(e) => setNewFilename(e.target.value)}
                            className="rename-input"
                            onKeyDown={(e) => handleKeyPress(e, image.id)}
                            autoFocus
                          />
                          <div className="rename-actions">
                            <button 
                              className="save-button"
                              onClick={() => handleSaveRename(image.id)}
                              title="Save"
                            >
                              ✓
                            </button>
                            <button 
                              className="cancel-button"
                              onClick={handleCancelRename}
                              title="Cancel"
                            >
                              ✕
                            </button>
                          </div>
                        </div>
                      ) : (
                        <div className="filename-container">
                          <span 
                            className="filename" 
                            title={image.filename}
                            onDoubleClick={() => handleRenameImage(image.id, image.filename)}
                          >
                            {image.filename}
                          </span>
                          <button
                            className="rename-button"
                            onClick={(e) => {
                              e.stopPropagation();
                              handleRenameImage(image.id, image.filename);
                            }}
                            title="Rename image"
                          >
                            ✏️
                          </button>
                        </div>
                      )}
                      <div className="image-meta">
                        <span className="file-size">
                          {formatFileSize(image.size)}
                        </span>
                        <span className="upload-time">
                          {getUploadTime(image.uploadedAt)}
                        </span>
                      </div>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>
      </main>

      {isModalOpen && selectedImage && (
        <div className="modal-overlay" onClick={closeModal}>
          <div className="modal-content" onClick={(e) => e.stopPropagation()}>
            <button className="modal-close" onClick={closeModal}>
              ×
            </button>
            
            <div className="modal-header">
              <h3>{selectedImage.filename}</h3>
              <div className="modal-meta">
                <span>{formatFileSize(selectedImage.size)}</span>
                <span>•</span>
                <span>{getUploadTime(selectedImage.uploadedAt)}</span>
              </div>
            </div>

            <div className="image-viewer">
              <button 
                className="nav-button prev-button" 
                onClick={() => navigateImage('prev')}
                disabled={images.length <= 1}
              >
                ‹
              </button>
              
              <div className="image-container-modal">
                <img
                  src={`${API_BASE}/images/${selectedImage.id}`}
                  alt={selectedImage.filename}
                  onError={(e) => {
                    e.target.src = 'data:image/svg+xml;base64,PHN2ZyB3aWR0aD0iNDAwIiBoZWlnaHQ9IjMwMCIgdmlld0JveD0iMCAwIDQwMCAzMDAiIGZpbGw9Im5vbmUiIHhtbG5zPSJodHRwOi8vd3d3LnczLm9yZy8yMDAwL3N2ZyI+CjxyZWN0IHdpZHRoPSI0MDAiIGhlaWdodD0iMzAwIiBmaWxsPSIjMUUyOTNCIi8+CjxwYXRoIGQ9Ik0xNjAgMTIwSDI0ME0xNjAgMTYwSDI0ME0xNjAgMjAwSDI0ME0xMjAgMTIwVjE0ME0xMjAgMTYwVjE0ME0xMjAgMjAwVjE5ME0yODAgMTIwVjE0ME0yODAgMTYwVjE0ME0yODAgMjAwVjE5MCIgc3Ryb2tlPSIjNDc1NTZBIiBzdHJva2Utd2lkdGg9IjIiLz4KPC9zdmc+';
                  }}
                />
              </div>
              
              <button 
                className="nav-button next-button" 
                onClick={() => navigateImage('next')}
                disabled={images.length <= 1}
              >
                ›
              </button>
            </div>

            <div className="modal-footer">
              <div className="image-counter">
                {images.findIndex(img => img.id === selectedImage.id) + 1} of {images.length}
              </div>
              <div className="modal-actions">
                <button 
                  className="rename-button-modal"
                  onClick={() => {
                    handleRenameImage(selectedImage.id, selectedImage.filename);
                    closeModal();
                  }}
                >
                  Rename
                </button>
                <button 
                  className="delete-button-modal"
                  onClick={(e) => {
                    handleDeleteImage(selectedImage.id, e);
                    closeModal();
                  }}
                >
                  Delete Image
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      <footer className="app-footer">
        <p>Mini Image Gallery • Built with React & Node.js</p>
      </footer>
    </div>
  );
}

export default App;