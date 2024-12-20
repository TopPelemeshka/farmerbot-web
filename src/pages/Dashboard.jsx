// src/pages/Dashboard.jsx
import React, { useEffect, useState } from 'react';
import Header from '../components/Header';
import Footer from '../components/Footer';
import axios from '../api/axiosInstance';
import { useAuth } from '../hooks/useAuth';
import Panel from '../components/Panel';
import Notification from '../components/Notification';

export default function Dashboard() {
  const { role } = useAuth();
  const [devicesInfo, setDevicesInfo] = useState({ total:0, active:0 });
  const [stats, setStats] = useState({ temperature: 0, humidity:0, co2:0 });
  const [irrigation, setIrrigation] = useState(null);
  const [lightingHours, setLightingHours] = useState(0);
  const [notification, setNotification] = useState({ message: '', type: '' });

  useEffect(()=>{
    fetchDevices();
    fetchStats();
    fetchIrrigation();
    fetchLighting();
  },[]);

  const fetchDevices = async () => {
    try {
      const response = await axios.get('/api/devices');
      const devices = response.data;
      const total = devices.length;
      const active = devices.filter(d=>d.is_active).length;
      setDevicesInfo({ total, active });
    } catch (err) {
      setNotification({ message: 'Не удалось загрузить данные о устройствах.', type: 'error' });
    }
  };

  const fetchStats = async () => {
    try {
      // Предполагается, что есть API эндпоинт для получения статистики
      const response = await axios.get('/api/statistics', {
        params: {
          type: 'temperature',
          group_by: 'day',
          start_date: '2024-01-01T00:00:00Z',
          end_date: '2024-12-31T23:59:59Z'
        }
      });
      // Обработка данных и установка в состояние
      // Это пример, настройте согласно вашим данным
      setStats({ temperature: 25.5, humidity: 60, co2: 400 });
    } catch (err) {
      setNotification({ message: 'Не удалось загрузить статистику.', type: 'error' });
    }
  };

  const fetchIrrigation = async () => {
    try {
      const response = await axios.get('/api/irrigation');
      if (response.data.length > 0) {
        // Предполагается, что API возвращает объекты с полями waterPerDay и countPerDay
        setIrrigation(response.data[0]);
      } else {
        setIrrigation(null);
      }
    } catch (err) {
      setNotification({ message: 'Не удалось загрузить данные о поливе.', type: 'error' });
    }
  };

  const fetchLighting = async () => {
    try {
      const response = await axios.get('/api/lamps/statistics'); // измените на актуальный путь
      setLightingHours(response.data.totalHours);
    } catch (err) {
      setNotification({ message: 'Не удалось загрузить данные об освещении.', type: 'error' });
    }
  };

  const closeNotification = () => {
    setNotification({ message: '', type: '' });
  };

  return (
    <div style={{width:'100vw', height:'100vh', overflow:'hidden', display:'flex', flexDirection:'column'}}>
      <Header />
      <div style={{flex:'1 0 auto', display:'grid', gridTemplateColumns:'repeat(3, 1fr)', gridGap:'1rem', padding:'1rem', overflow:'auto', backgroundColor: '#f0f2f5'}}>
        <Panel title="Девайсы" info={`${devicesInfo.total} всего / ${devicesInfo.active} активных`} link="/devices" />
        <Panel title="Статистика" info={`T=${stats.temperature}°C, H=${stats.humidity}%, CO2=${stats.co2}ppm`} link="/statistics" />
        <Panel title="Полив" info={irrigation ? `${irrigation.waterPerDay} мл/день, ${irrigation.countPerDay} поливов/день` : 'Полив не настроен'} link="/irrigation" />
        <Panel title="Освещение" info={`${lightingHours} ч/день`} link="/lamps" />
        <Panel title="Фото" info={<span style={{fontSize:'2rem'}}>📷</span>} link="/photos" fullClickable />
        {role === 'admin' && <Panel title="Управление ключами" info={<span style={{fontSize:'2rem'}}>🔑</span>} link="/keys" fullClickable />}
      </div>
      <Footer />
      <Notification message={notification.message} type={notification.type} onClose={closeNotification} />
    </div>
  );
}
