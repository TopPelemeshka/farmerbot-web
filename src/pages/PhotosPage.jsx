// src/pages/PhotosPage.jsx
import React, { useEffect, useState } from 'react';
import Header from '../components/Header';
import Footer from '../components/Footer';
import axios from '../api/axiosInstance';
import Notification from '../components/Notification';

export default function PhotosPage() {
  const [photos, setPhotos] = useState([]);
  const [error, setError] = useState(null);
  const [notification, setNotification] = useState({ message: '', type: '' });

  useEffect(() => {
    fetchPhotos();
  }, []);

  const fetchPhotos = async () => {
    try {
      const response = await axios.get('/api/photos'); // измените на актуальный путь
      setPhotos(response.data);
    } catch (err) {
      setNotification({ message: 'Не удалось загрузить фотографии.', type: 'error' });
    }
  };

  return (
    <div style={{ width: '100vw', height: '100vh', display:'flex', flexDirection:'column' }}>
      <Header />
      <div style={{ flex:'1 0 auto', padding:'1rem', overflow:'auto', backgroundColor: '#f0f2f5' }}>
        <h2>Фото</h2>
        {error && <div style={{ color: 'red' }}>{error}</div>}
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: '1rem' }}>
          {photos.map(photo => (
            <div key={photo.id} style={{ border: '1px solid #ccc', padding: '0.5rem', borderRadius: '8px', backgroundColor: '#fff' }}>
              <img src={photo.url} alt={`Фото ${photo.id}`} style={{ maxWidth: '200px', maxHeight: '200px', borderRadius: '4px' }} />
              <div>Устройство: {photo.device_name}</div>
              <div>Время: {new Date(photo.timestamp).toLocaleString()}</div>
            </div>
          ))}
        </div>
      </div>
      <Footer />
      <Notification message={notification.message} type={notification.type} onClose={() => setNotification({ message: '', type: '' })} />
    </div>
  );
}
