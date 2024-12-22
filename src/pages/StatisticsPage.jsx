// src/pages/StatisticsPage.jsx

import React, { useEffect, useState } from 'react';
import Header from '../components/Header';
import Footer from '../components/Footer';
import axios from '../api/axiosInstance';
import { useAuth } from '../hooks/useAuth';
import Notification from '../components/Notification';
import {
  Chart as ChartJS,
  CategoryScale,
  LinearScale,
  PointElement,
  LineElement,
  Title,
  Tooltip,
  Legend
} from 'chart.js';
import { Line } from 'react-chartjs-2';
import * as XLSX from 'xlsx';
import { saveAs } from 'file-saver';

// Регистрация необходимых компонентов Chart.js
ChartJS.register(
  CategoryScale,
  LinearScale,
  PointElement,
  LineElement,
  Title,
  Tooltip,
  Legend
);

// Список разрешённых типов данных
const allowedTypes = [
  'temperature',
  'humidity',
  'co2',
  'light_intensity',
  'soil_moisture',
  'soil_ph',
  'pressure',
  'oxygen',
  'uv_index'
];

/**
 * Форматирует объект Date в строку формата "YYYY-MM-DDTHH:mm" с учетом локального времени
 */
function formatLocalDate(date) {
  const pad = (n) => n.toString().padStart(2, '0');
  const year = date.getFullYear();
  const month = pad(date.getMonth() + 1);
  const day = pad(date.getDate());
  const hours = pad(date.getHours());
  const minutes = pad(date.getMinutes());
  return `${year}-${month}-${day}T${hours}:${minutes}`;
}

/**
 * Получение даты за 7 дней до текущей даты в локальном времени
 */
function getDefaultStartDate() {
  const d = new Date();
  d.setDate(d.getDate() - 7);
  return formatLocalDate(d);
}

/**
 * Получение текущей даты и времени в локальном времени
 */
function getDefaultEndDate() {
  const d = new Date();
  return formatLocalDate(d);
}

/**
 * Вспомогательная функция для генерации цветов
 */
function getColor(index) {
  const colors = [
    'rgba(75,192,192,1)',
    'rgba(255,99,132,1)',
    'rgba(54,162,235,1)',
    'rgba(255,206,86,1)',
    'rgba(153,102,255,1)',
    'rgba(255,159,64,1)',
    'rgba(199,199,199,1)',
    'rgba(83,102,255,1)',
    'rgba(255,99,71,1)'
  ];
  return colors[index % colors.length];
}

export default function StatisticsPage() {
  const [statistics, setStatistics] = useState({});
  const [error, setError] = useState(null);
  const { role } = useAuth();
  const [notification, setNotification] = useState({ message: '', type: '' });

  // Параметры для статистики
  const [groupBy, setGroupBy] = useState('hour');
  const [startDate, setStartDate] = useState(getDefaultStartDate());
  const [endDate, setEndDate] = useState(getDefaultEndDate());

  /**
   * Функция для получения статистики для всех типов данных
   */
  const fetchAllStatistics = async () => {
    try {
      const fetchPromises = allowedTypes.map(type =>
        axios.get('/api/statistics', {
          params: {
            type,
            group_by: groupBy,
            start_date: startDate,
            end_date: endDate,
          }
        })
        .then(response => {
          // Проверка, является ли response.data массивом или объектом
          if (Array.isArray(response.data)) {
            // Данные существуют
            return {
              type,
              data: response.data.map(sensor => ({
                ...sensor,
                data: sensor.data.map(dp => ({
                  timestamp: dp.timestamp,
                  value: dp.value // Используем dp.value вместо dp[type]
                }))
              }))
            };
          } else if (response.data && Array.isArray(response.data.data)) {
            // Нет данных для этого типа
            return { type, data: [] };
          } else {
            // Неизвестный формат ответа
            throw new Error('Неправильный формат ответа от сервера.');
          }
        })
      );

      const results = await Promise.all(fetchPromises);
      const stats = {};
      results.forEach(result => {
        if (result.data && result.data.length > 0) {
          stats[result.type] = result.data;
        }
      });

      if (Object.keys(stats).length === 0) {
        // Нет данных ни для одного типа
        setNotification({ message: 'Нет данных по указанным параметрам.', type: 'info' });
      } else {
        setNotification({ message: 'Статистика успешно загружена.', type: 'success' });
      }

      setStatistics(stats);
      setError(null);
    } catch (err) {
      setError(err.response?.data?.message || err.message || 'Не удалось загрузить статистику.');
      setStatistics({});
      setNotification({ message: err.response?.data?.message || 'Произошла ошибка при загрузке данных.', type: 'error' });
    }
  };

  /**
   * Функция обработки отправки формы
   */
  const handleSubmit = (e) => {
    e.preventDefault();
    fetchAllStatistics();
  };

  /**
   * Функция для закрытия уведомлений
   */
  const closeNotification = () => {
    setNotification({ message: '', type: '' });
  };

  /**
   * Функция для построения данных для графика
   */
  const buildChartData = (type, data) => {
    if (!data || data.length === 0) {
      return { labels: [], datasets: [] };
    }

    // Собираем уникальные временные метки
    const allTimestampsSet = new Set();
    data.forEach(sensor => {
      sensor.data.forEach(dp => {
        allTimestampsSet.add(new Date(dp.timestamp).getTime());
      });
    });

    const allTimestamps = Array.from(allTimestampsSet).sort((a, b) => a - b);
    const labels = allTimestamps.map(ts => new Date(ts).toLocaleString());

    // Создаём мапу для быстрого доступа к значениям по timestamp для каждого сенсора
    const sensorDataMap = {};
    data.forEach((sensor) => {
      sensorDataMap[sensor.device_id] = {};
      sensor.data.forEach(dp => {
        const ts = new Date(dp.timestamp).getTime();
        sensorDataMap[sensor.device_id][ts] = dp.value;
      });
    });

    // Формируем datasets
    const datasets = data.map((sensor, index) => {
      const dataPoints = allTimestamps.map(ts => {
        const value = sensorDataMap[sensor.device_id][ts];
        return value !== undefined ? value : null; // Если нет данных для этого timestamp
      });

      return {
        label: `${sensor.name} (${sensor.location})`,
        data: dataPoints,
        borderColor: getColor(index),
        backgroundColor: getColor(index),
        fill: false,
        tension: 0.1
      };
    });

    return { labels, datasets };
  };

  /**
   * Функция для экспорта данных в Excel
   */
  const handleExportToExcel = () => {
    if (!statistics || Object.keys(statistics).length === 0) {
      setNotification({ message: 'Нет данных для экспорта.', type: 'error' });
      return;
    }

    const workbook = XLSX.utils.book_new();

    Object.keys(statistics).forEach((type) => {
      const sensors = statistics[type];
      const sheetData = [
        ["Устройство", "Локация", "Временной интервал", "Среднее значение"]
      ];

      sensors.forEach(sensor => {
        sensor.data.forEach(dp => {
          sheetData.push([
            sensor.name,
            sensor.location,
            new Date(dp.timestamp).toLocaleString(),
            dp.value
          ]);
        });
      });

      const worksheet = XLSX.utils.aoa_to_sheet(sheetData);
      // Ограничение длины имени листа до 31 символов
      const sheetName = type.replace('_', ' ').toUpperCase().slice(0, 31);
      XLSX.utils.book_append_sheet(workbook, worksheet, sheetName);
    });

    const excelBuffer = XLSX.write(workbook, { bookType: 'xlsx', type: 'array' });
    const data = new Blob([excelBuffer], { type: 'application/octet-stream' });
    saveAs(data, 'statistics.xlsx');
  };

  // Загружаем статистику при монтировании компонента с дефолтными параметрами
  useEffect(() => {
    fetchAllStatistics();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Обновляем endDate на текущее локальное время при каждом рендере
  useEffect(() => {
    const interval = setInterval(() => {
      setEndDate(getDefaultEndDate());
    }, 60000); // Обновлять каждую минуту

    return () => clearInterval(interval);
  }, []);

  return (
    <div style={{ width: '100vw', height: '100vh', display:'flex', flexDirection:'column' }}>
      <Header />
      <div style={{ flex: '1 0 auto', padding: '1rem', overflow: 'auto', backgroundColor: '#f0f2f5' }}>
        <h2>Статистика сенсоров</h2>
        {error && <div style={{ color: 'red', marginBottom: '1rem' }}>{error}</div>}
        <form onSubmit={handleSubmit} style={{ marginBottom: '1rem', backgroundColor: '#fff', padding: '1rem', borderRadius: '8px', boxShadow: '0 2px 4px rgba(0,0,0,0.1)' }}>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: '1rem', marginBottom: '1rem' }}>
            {/* Группировка */}
            <div style={{ flex: '1 1 200px' }}>
              <label htmlFor="groupBy">Группировать по: </label>
              <select
                id="groupBy"
                value={groupBy}
                onChange={(e) => setGroupBy(e.target.value)}
                style={{ marginLeft: '0.5rem', width: '100%', padding: '0.5rem' }}
              >
                <option value="minute">Минуты</option>
                <option value="hour">Часы</option>
                <option value="day">Дни</option>
              </select>
            </div>

            {/* Начальная дата */}
            <div style={{ flex: '1 1 250px' }}>
              <label htmlFor="startDate">Начальная дата: </label>
              <input 
                type="datetime-local" 
                id="startDate"
                value={startDate}
                onChange={(e) => setStartDate(e.target.value)}
                required
                style={{ marginLeft: '0.5rem', width: '100%', padding: '0.5rem' }}
                max={endDate} // Начальная дата не может быть позже конечной
              />
            </div>

            {/* Конечная дата */}
            <div style={{ flex: '1 1 250px' }}>
              <label htmlFor="endDate">Конечная дата: </label>
              <input 
                type="datetime-local" 
                id="endDate"
                value={endDate}
                onChange={(e) => setEndDate(e.target.value)}
                required
                style={{ marginLeft: '0.5rem', width: '100%', padding: '0.5rem' }}
                max={getDefaultEndDate()} // Ограничиваем выбор до текущего локального времени
              />
            </div>
          </div>
          <button
            type="submit"
            style={{
              padding: '0.75rem 1.5rem',
              borderRadius: '4px',
              border: 'none',
              backgroundColor: '#2196F3',
              color: '#fff',
              cursor: 'pointer',
              fontSize: '1rem'
            }}
          >
            Получить статистику
          </button>
        </form>

        {/* Кнопка для скачивания Excel */}
        <button
          onClick={handleExportToExcel}
          style={{
            padding: '0.75rem 1.5rem',
            borderRadius: '4px',
            border: 'none',
            backgroundColor: '#4CAF50',
            color: '#fff',
            cursor: 'pointer',
            fontSize: '1rem',
            marginBottom: '1rem'
          }}
          disabled={!statistics || Object.keys(statistics).length === 0}
        >
          Скачать Excel
        </button>

        {/* Отображение графиков */}
        {Object.keys(statistics).length > 0 ? (
          Object.keys(statistics).map((type, index) => {
            const chartData = buildChartData(type, statistics[type]);

            return (
              <div key={type} style={{ marginBottom: '2rem', backgroundColor: '#fff', padding: '1rem', borderRadius: '8px', boxShadow: '0 2px 4px rgba(0,0,0,0.1)' }}>
                <h3>{type.replace('_', ' ').toUpperCase()}</h3>
                {chartData.labels.length > 0 && chartData.datasets.length > 0 ? (
                  <Line
                    data={chartData}
                    options={{
                      responsive: true,
                      plugins: {
                        legend: {
                          position: 'top',
                        },
                        title: {
                          display: true,
                          text: `График ${type.replace('_', ' ').toUpperCase()}`
                        }
                      },
                      interaction: {
                        mode: 'index',
                        intersect: false,
                      },
                      scales: {
                        x: {
                          title: {
                            display: true,
                            text: 'Время'
                          }
                        },
                        y: {
                          title: {
                            display: true,
                            text: 'Среднее значение'
                          },
                          beginAtZero: true
                        }
                      }
                    }}
                  />
                ) : (
                  <div style={{ color: '#555', marginTop: '1rem' }}>Нет данных для отображения.</div>
                )}
              </div>
            );
          })
        ) : (
          !error && <div style={{ color: '#555', marginTop: '1rem' }}>Нет данных для отображения.</div>
        )}

        {/* Уведомления */}
        <Notification message={notification.message} type={notification.type} onClose={closeNotification} />
      </div>
      <Footer />
    </div>
  );
}
