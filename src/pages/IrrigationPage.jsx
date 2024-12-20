// src/pages/IrrigationPage.jsx
import React, { useEffect, useState } from 'react';
import Header from '../components/Header';
import Footer from '../components/Footer';
import axios from '../api/axiosInstance';
import Notification from '../components/Notification';

export default function IrrigationPage() {
  const [irrigations, setIrrigations] = useState([]);
  const [error, setError] = useState(null);
  const [notification, setNotification] = useState({ message: '', type: '' });

  useEffect(() => {
    fetchIrrigations();
  }, []);

  const fetchIrrigations = async () => {
    try {
      // Предполагается, что есть API эндпоинт для получения информации о поливе
      const response = await axios.get('/api/irrigation');
      setIrrigations(response.data);
    } catch (err) {
      setNotification({ message: 'Не удалось загрузить данные о поливе.', type: 'error' });
    }
  };

  const handleStartIrrigation = async (id) => {
    try {
      await axios.post(`/api/irrigation/${id}/start`);
      setNotification({ message: 'Полив запущен.', type: 'success' });
      fetchIrrigations();
    } catch (err) {
      setNotification({ message: 'Ошибка при запуске полива.', type: 'error' });
    }
  };

  const handleStopIrrigation = async (id) => {
    try {
      await axios.post(`/api/irrigation/${id}/stop`);
      setNotification({ message: 'Полив остановлен.', type: 'success' });
      fetchIrrigations();
    } catch (err) {
      setNotification({ message: 'Ошибка при остановке полива.', type: 'error' });
    }
  };

  return (
    <div style={{ width: '100vw', height: '100vh', display:'flex', flexDirection:'column' }}>
      <Header />
      <div style={{ flex:'1 0 auto', padding:'1rem', overflow:'auto', backgroundColor: '#f0f2f5' }}>
        <h2>Полив</h2>
        {error && <div style={{ color: 'red' }}>{error}</div>}
        <button onClick={() => { /* Реализуйте переход на страницу создания полива */ }} style={{ marginBottom: '1rem', padding: '0.5rem 1rem', borderRadius: '4px', border: 'none', backgroundColor: '#4CAF50', color: '#fff', cursor: 'pointer' }}>Настроить полив</button>
        <table border="1" cellPadding="10" style={{ width: '100%', borderCollapse: 'collapse', backgroundColor: '#fff' }}>
          <thead>
            <tr>
              <th>ID</th>
              <th>Устройство</th>
              <th>Время запуска</th>
              <th>Время остановки</th>
              <th>Статус</th>
              <th>Действия</th>
            </tr>
          </thead>
          <tbody>
            {irrigations.map(irrigation => (
              <tr key={irrigation.id}>
                <td>{irrigation.id}</td>
                <td>{irrigation.device_name}</td>
                <td>{irrigation.start_time ? new Date(irrigation.start_time).toLocaleString() : '-'}</td>
                <td>{irrigation.stop_time ? new Date(irrigation.stop_time).toLocaleString() : '-'}</td>
                <td>{irrigation.is_active ? 'Включено' : 'Выключено'}</td>
                <td>
                  {irrigation.is_active 
                    ? <button onClick={() => handleStopIrrigation(irrigation.id)} style={{ marginRight: '0.5rem', padding: '0.3rem 0.6rem', borderRadius: '4px', border: 'none', backgroundColor: '#f44336', color: '#fff', cursor: 'pointer' }}>Остановить</button>
                    : <button onClick={() => handleStartIrrigation(irrigation.id)} style={{ marginRight: '0.5rem', padding: '0.3rem 0.6rem', borderRadius: '4px', border: 'none', backgroundColor: '#4CAF50', color: '#fff', cursor: 'pointer' }}>Запустить</button>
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
