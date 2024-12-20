// src/pages/DevicesPage.jsx
import React, { useEffect, useState } from 'react';
import Header from '../components/Header';
import Footer from '../components/Footer';
import axios from '../api/axiosInstance';
import { useNavigate } from 'react-router-dom';
import Notification from '../components/Notification';

export default function DevicesPage() {
  const [devices, setDevices] = useState([]);
  const [error, setError] = useState(null);
  const [notification, setNotification] = useState({ message: '', type: '' });
  const navigate = useNavigate();

  useEffect(() => {
    fetchDevices();
  }, []);

  const fetchDevices = async () => {
    try {
      const response = await axios.get('/api/devices');
      setDevices(response.data);
    } catch (err) {
      setNotification({ message: 'Не удалось загрузить устройства.', type: 'error' });
    }
  };

  const handleDelete = async (id) => {
    if (!window.confirm('Вы уверены, что хотите удалить это устройство?')) return;
    try {
      await axios.delete(`/api/devices/${id}`);
      setDevices(devices.filter(device => device.id !== id));
      setNotification({ message: 'Устройство успешно удалено.', type: 'success' });
    } catch (err) {
      setNotification({ message: 'Ошибка при удалении устройства.', type: 'error' });
    }
  };

  const handleActivate = async (id) => {
    try {
      await axios.patch(`/api/devices/${id}/activate`);
      setDevices(devices.map(device => device.id === id ? { ...device, is_active: true } : device));
      setNotification({ message: 'Устройство активировано.', type: 'success' });
    } catch (err) {
      setNotification({ message: 'Ошибка при активации устройства.', type: 'error' });
    }
  };

  const handleDeactivate = async (id) => {
    try {
      await axios.patch(`/api/devices/${id}/deactivate`);
      setDevices(devices.map(device => device.id === id ? { ...device, is_active: false } : device));
      setNotification({ message: 'Устройство деактивировано.', type: 'success' });
    } catch (err) {
      setNotification({ message: 'Ошибка при деактивации устройства.', type: 'error' });
    }
  };

  return (
    <div style={{ width: '100vw', height: '100vh', display: 'flex', flexDirection: 'column' }}>
      <Header />
      <div style={{ flex: '1 0 auto', padding: '1rem', overflow: 'auto', backgroundColor: '#f0f2f5' }}>
        <h2>Устройства</h2>
        <button onClick={() => navigate('/devices/new')} style={{ marginBottom: '1rem', padding: '0.5rem 1rem', borderRadius: '4px', border: 'none', backgroundColor: '#4CAF50', color: '#fff', cursor: 'pointer' }}>Добавить устройство</button>
        <table border="1" cellPadding="10" style={{ width: '100%', borderCollapse: 'collapse', backgroundColor: '#fff' }}>
          <thead>
            <tr>
              <th>ID</th>
              <th>Тип</th>
              <th>Имя</th>
              <th>Локация</th>
              <th>Модуль</th>
              <th>Активно</th>
              <th>Порт</th>
              <th>Производительность</th>
              <th>Действия</th>
            </tr>
          </thead>
          <tbody>
            {devices.map(device => (
              <tr key={device.id}>
                <td>{device.id}</td>
                <td>{device.type}</td>
                <td>{device.name}</td>
                <td>{device.location}</td>
                <td>{device.module}</td>
                <td>{device.is_active ? 'Да' : 'Нет'}</td>
                <td>{device.port}</td>
                <td>{device.performance || '-'}</td>
                <td>
                  {device.is_active 
                    ? <button onClick={() => handleDeactivate(device.id)} style={{ marginRight: '0.5rem', padding: '0.3rem 0.6rem', borderRadius: '4px', border: 'none', backgroundColor: '#ff9800', color: '#fff', cursor: 'pointer' }}>Деактивировать</button>
                    : <button onClick={() => handleActivate(device.id)} style={{ marginRight: '0.5rem', padding: '0.3rem 0.6rem', borderRadius: '4px', border: 'none', backgroundColor: '#4CAF50', color: '#fff', cursor: 'pointer' }}>Активировать</button>
                  }
                  <button onClick={() => handleDelete(device.id)} style={{ padding: '0.3rem 0.6rem', borderRadius: '4px', border: 'none', backgroundColor: '#f44336', color: '#fff', cursor: 'pointer' }}>Удалить</button>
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
