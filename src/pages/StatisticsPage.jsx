// src/pages/StatisticsPage.jsx
import React, { useEffect, useState } from 'react';
import Header from '../components/Header';
import Footer from '../components/Footer';
import axios from '../api/axiosInstance';
import { useAuth } from '../hooks/useAuth';
import Notification from '../components/Notification';

export default function StatisticsPage() {
  const [statistics, setStatistics] = useState([]);
  const [error, setError] = useState(null);
  const { role } = useAuth();
  const [notification, setNotification] = useState({ message: '', type: '' });

  // Параметры для статистики
  const [type, setType] = useState('temperature');
  const [groupBy, setGroupBy] = useState('day');
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');

  const fetchStatistics = async () => {
    try {
      const response = await axios.get('/api/statistics', {
        params: {
          type,
          group_by: groupBy,
          start_date: startDate,
          end_date: endDate,
        }
      });
      setStatistics(response.data);
      setError(null);
    } catch (err) {
      setError(err.response?.data?.message || 'Не удалось загрузить статистику.');
      setStatistics([]);
    }
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    fetchStatistics();
  };

  const closeNotification = () => {
    setNotification({ message: '', type: '' });
  };

  return (
    <div style={{ width: '100vw', height: '100vh', display:'flex', flexDirection:'column' }}>
      <Header />
      <div style={{ flex: '1 0 auto', padding: '1rem', overflow: 'auto', backgroundColor: '#f0f2f5' }}>
        <h2>Статистика сенсоров</h2>
        {error && <div style={{ color: 'red' }}>{error}</div>}
        <form onSubmit={handleSubmit} style={{ marginBottom: '1rem', backgroundColor: '#fff', padding: '1rem', borderRadius: '8px', boxShadow: '0 2px 4px rgba(0,0,0,0.1)' }}>
          <div style={{ marginBottom: '0.5rem' }}>
            <label>Тип данных: </label>
            <select value={type} onChange={(e) => setType(e.target.value)} style={{ marginLeft: '0.5rem' }}>
              <option value="temperature">Температура</option>
              <option value="humidity">Влажность</option>
              <option value="co2">CO2</option>
              <option value="light_intensity">Интенсивность света</option>
              <option value="soil_moisture">Влажность почвы</option>
              <option value="soil_ph">pH почвы</option>
              <option value="pressure">Давление</option>
              <option value="oxygen">Кислород</option>
              <option value="uv_index">UV индекс</option>
            </select>
          </div>
          <div style={{ marginBottom: '0.5rem' }}>
            <label>Группировать по: </label>
            <select value={groupBy} onChange={(e) => setGroupBy(e.target.value)} style={{ marginLeft: '0.5rem' }}>
              <option value="minute">Минуты</option>
              <option value="hour">Часы</option>
              <option value="day">Дни</option>
            </select>
          </div>
          <div style={{ marginBottom: '0.5rem' }}>
            <label>Начальная дата: </label>
            <input 
              type="datetime-local" 
              value={startDate}
              onChange={(e) => setStartDate(e.target.value)}
              required
              style={{ marginLeft: '0.5rem' }}
            />
          </div>
          <div style={{ marginBottom: '0.5rem' }}>
            <label>Конечная дата: </label>
            <input 
              type="datetime-local" 
              value={endDate}
              onChange={(e) => setEndDate(e.target.value)}
              required
              style={{ marginLeft: '0.5rem' }}
            />
          </div>
          <button type="submit" style={{ padding: '0.5rem 1rem', borderRadius: '4px', border: 'none', backgroundColor: '#2196F3', color: '#fff', cursor: 'pointer' }}>Получить статистику</button>
        </form>
        {statistics.map(sensor => (
          <div key={sensor.device_id} style={{ marginBottom: '2rem', backgroundColor: '#fff', padding: '1rem', borderRadius: '8px', boxShadow: '0 2px 4px rgba(0,0,0,0.1)' }}>
            <h3>{sensor.name} ({sensor.location})</h3>
            <table border="1" cellPadding="10" style={{ width: '100%', borderCollapse: 'collapse' }}>
              <thead>
                <tr>
                  <th>Интервал времени</th>
                  <th>Среднее значение</th>
                </tr>
              </thead>
              <tbody>
                {sensor.data.map((dataPoint, index) => (
                  <tr key={index}>
                    <td>{new Date(dataPoint.timestamp).toLocaleString()}</td>
                    <td>{dataPoint.value.toFixed(2)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ))}
      </div>
      <Footer />
      <Notification message={notification.message} type={notification.type} onClose={closeNotification} />
    </div>
  );
}
