// src/pages/LampsPage.jsx
import React, { useEffect, useState } from 'react';
import Header from '../components/Header';
import Footer from '../components/Footer';
import axios from '../api/axiosInstance';
import Notification from '../components/Notification';

export default function LampsPage() {
  const [lamps, setLamps] = useState([]);
  const [error, setError] = useState(null);
  const [notification, setNotification] = useState({ message: '', type: '' });

  useEffect(() => {
    fetchLamps();
  }, []);

  const fetchLamps = async () => {
    try {
      const response = await axios.get('/api/lamps'); // измените на актуальный путь
      setLamps(response.data);
    } catch (err) {
      setNotification({ message: 'Не удалось загрузить данные об освещении.', type: 'error' });
    }
  };

  const handleTurnOn = async (id) => {
    try {
      await axios.post(`/api/lamps/${id}/turnOn`);
      setNotification({ message: 'Лампа включена.', type: 'success' });
      fetchLamps();
    } catch (err) {
      setNotification({ message: 'Ошибка при включении лампы.', type: 'error' });
    }
  };

  const handleTurnOff = async (id) => {
    try {
      await axios.post(`/api/lamps/${id}/turnOff`);
      setNotification({ message: 'Лампа выключена.', type: 'success' });
      fetchLamps();
    } catch (err) {
      setNotification({ message: 'Ошибка при выключении лампы.', type: 'error' });
    }
  };

  return (
    <div style={{ width: '100vw', height: '100vh', display:'flex', flexDirection:'column' }}>
      <Header />
      <div style={{ flex:'1 0 auto', padding:'1rem', overflow:'auto', backgroundColor: '#f0f2f5' }}>
        <h2>Освещение</h2>
        {error && <div style={{ color: 'red' }}>{error}</div>}
        <button onClick={() => { /* Реализуйте переход на страницу создания лампы */ }} style={{ marginBottom: '1rem', padding: '0.5rem 1rem', borderRadius: '4px', border: 'none', backgroundColor: '#4CAF50', color: '#fff', cursor: 'pointer' }}>Добавить лампу</button>
        <table border="1" cellPadding="10" style={{ width: '100%', borderCollapse: 'collapse', backgroundColor: '#fff' }}>
          <thead>
            <tr>
              <th>ID</th>
              <th>Устройство</th>
              <th>Состояние</th>
              <th>Порт</th>
              <th>Производительность</th>
              <th>Действия</th>
            </tr>
          </thead>
          <tbody>
            {lamps.map(lamp => (
              <tr key={lamp.id}>
                <td>{lamp.id}</td>
                <td>{lamp.device_name}</td>
                <td>{lamp.is_on ? 'Включено' : 'Выключено'}</td>
                <td>{lamp.port}</td>
                <td>{lamp.performance || '-'}</td>
                <td>
                  {lamp.is_on 
                    ? <button onClick={() => handleTurnOff(lamp.id)} style={{ marginRight: '0.5rem', padding: '0.3rem 0.6rem', borderRadius: '4px', border: 'none', backgroundColor: '#f44336', color: '#fff', cursor: 'pointer' }}>Выключить</button>
                    : <button onClick={() => handleTurnOn(lamp.id)} style={{ marginRight: '0.5rem', padding: '0.3rem 0.6rem', borderRadius: '4px', border: 'none', backgroundColor: '#4CAF50', color: '#fff', cursor: 'pointer' }}>Включить</button>
                  }
                  {/* Можно добавить кнопку для удаления или редактирования */}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <Footer />
      <Notification message={notification.message} type={notification.type} onClose={() => setNotification({ message: '', type: '' })} />
    </div>
  );
}
