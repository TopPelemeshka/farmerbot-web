// src/pages/PhotosPage.jsx
import React, { useEffect, useState } from 'react';
import Header from '../components/Header';
import Footer from '../components/Footer';
import axios from '../api/axiosInstance';
import Notification from '../components/Notification';

export default function PhotosPage() {
  const [photos, setPhotos] = useState([]);
  const [notification, setNotification] = useState({ message: '', type: '' });

  useEffect(() => {
    fetchPhotos();
  }, []);

  const fetchPhotos = async () => {
    try {
      const response = await axios.get('/api/photos');
      setPhotos(response.data);
    } catch (err) {
      setNotification({ message: 'Не удалось загрузить фотографии.', type: 'error' });
    }
  };

  return (
    <div className="w-screen h-screen flex flex-col">
      <Header />
      <div className="flex-1 p-4 overflow-auto bg-gray-100">
        <h2 className="text-xl font-semibold mb-4">Фото</h2>
        <div className="flex flex-wrap gap-4">
          {photos.map((photo) => (
            <div
              key={photo.id}
              className="border border-gray-300 p-2 rounded bg-white flex flex-col items-center"
            >
              <img
                src={photo.url}
                alt={`Фото ${photo.id}`}
                className="max-w-xs max-h-52 rounded mb-2"
              />
              <div className="text-sm text-gray-700">Устройство: {photo.device_name}</div>
              <div className="text-sm text-gray-500">
                Время: {new Date(photo.timestamp).toLocaleString()}
              </div>
            </div>
          ))}
        </div>
      </div>
      <Footer />
      <Notification
        message={notification.message}
        type={notification.type}
        onClose={() => setNotification({ message: '', type: '' })}
      />
    </div>
  );
}
