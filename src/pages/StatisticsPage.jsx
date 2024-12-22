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

ChartJS.register(
  CategoryScale,
  LinearScale,
  PointElement,
  LineElement,
  Title,
  Tooltip,
  Legend
);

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

function formatLocalDate(date) {
  const pad = (n) => n.toString().padStart(2, '0');
  const year = date.getFullYear();
  const month = pad(date.getMonth() + 1);
  const day = pad(date.getDate());
  const hours = pad(date.getHours());
  const minutes = pad(date.getMinutes());
  return `${year}-${month}-${day}T${hours}:${minutes}`;
}

function getDefaultStartDate() {
  const d = new Date();
  d.setDate(d.getDate() - 7);
  return formatLocalDate(d);
}

function getDefaultEndDate() {
  const d = new Date();
  return formatLocalDate(d);
}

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

  const [groupBy, setGroupBy] = useState('hour');
  const [startDate, setStartDate] = useState(getDefaultStartDate());
  const [endDate, setEndDate] = useState(getDefaultEndDate());

  const fetchAllStatistics = async () => {
    try {
      const fetchPromises = allowedTypes.map((type) =>
        axios
          .get('/api/statistics', {
            params: {
              type,
              group_by: groupBy,
              start_date: startDate,
              end_date: endDate,
            },
          })
          .then((response) => {
            if (Array.isArray(response.data)) {
              return {
                type,
                data: response.data.map((sensor) => ({
                  ...sensor,
                  data: sensor.data.map((dp) => ({
                    timestamp: dp.timestamp,
                    value: dp.value
                  }))
                }))
              };
            } else {
              return { type, data: [] };
            }
          })
      );

      const results = await Promise.all(fetchPromises);
      const stats = {};
      results.forEach((result) => {
        if (result.data && result.data.length > 0) {
          stats[result.type] = result.data;
        }
      });

      if (Object.keys(stats).length === 0) {
        setNotification({ message: 'Нет данных по указанным параметрам.', type: 'info' });
      } else {
        setNotification({ message: 'Статистика успешно загружена.', type: 'success' });
      }

      setStatistics(stats);
      setError(null);
    } catch (err) {
      setError(err.response?.data?.message || err.message || 'Не удалось загрузить статистику.');
      setStatistics({});
      setNotification({
        message: err.response?.data?.message || 'Произошла ошибка при загрузке данных.',
        type: 'error'
      });
    }
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    fetchAllStatistics();
  };

  const closeNotification = () => {
    setNotification({ message: '', type: '' });
  };

  const buildChartData = (type, data) => {
    if (!data || data.length === 0) {
      return { labels: [], datasets: [] };
    }

    const allTimestampsSet = new Set();
    data.forEach((sensor) => {
      sensor.data.forEach((dp) => {
        allTimestampsSet.add(new Date(dp.timestamp).getTime());
      });
    });

    const allTimestamps = Array.from(allTimestampsSet).sort((a, b) => a - b);
    const labels = allTimestamps.map((ts) => new Date(ts).toLocaleString());

    const sensorDataMap = {};
    data.forEach((sensor) => {
      sensorDataMap[sensor.device_id] = {};
      sensor.data.forEach((dp) => {
        const ts = new Date(dp.timestamp).getTime();
        sensorDataMap[sensor.device_id][ts] = dp.value;
      });
    });

    const datasets = data.map((sensor, index) => {
      const dataPoints = allTimestamps.map((ts) => {
        const value = sensorDataMap[sensor.device_id][ts];
        return value !== undefined ? value : null;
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

  const handleExportToExcel = () => {
    if (!statistics || Object.keys(statistics).length === 0) {
      setNotification({ message: 'Нет данных для экспорта.', type: 'error' });
      return;
    }

    const workbook = XLSX.utils.book_new();
    Object.keys(statistics).forEach((type) => {
      const sensors = statistics[type];
      const sheetData = [
        ['Устройство', 'Локация', 'Временной интервал', 'Среднее значение']
      ];

      sensors.forEach((sensor) => {
        sensor.data.forEach((dp) => {
          sheetData.push([
            sensor.name,
            sensor.location,
            new Date(dp.timestamp).toLocaleString(),
            dp.value
          ]);
        });
      });

      const worksheet = XLSX.utils.aoa_to_sheet(sheetData);
      const sheetName = type.replace('_', ' ').toUpperCase().slice(0, 31);
      XLSX.utils.book_append_sheet(workbook, worksheet, sheetName);
    });

    const excelBuffer = XLSX.write(workbook, { bookType: 'xlsx', type: 'array' });
    const data = new Blob([excelBuffer], { type: 'application/octet-stream' });
    saveAs(data, 'statistics.xlsx');
  };

  useEffect(() => {
    fetchAllStatistics();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    const interval = setInterval(() => {
      setEndDate(getDefaultEndDate());
    }, 60000);
    return () => clearInterval(interval);
  }, []);

  return (
    <div className="w-screen min-h-screen flex flex-col bg-gray-50">
      <Header />
      <div className="my-container flex-1 py-4">
        <h2 className="text-xl font-semibold mb-4">Статистика сенсоров</h2>
        {error && <div className="text-red-600 mb-4">{error}</div>}

        <form
          onSubmit={handleSubmit}
          className="mb-4 bg-white p-4 rounded shadow flex flex-wrap gap-4"
        >
          <div className="flex flex-col min-w-[200px]">
            <label htmlFor="groupBy" className="font-medium mb-1">
              Группировать по:
            </label>
            <select
              id="groupBy"
              value={groupBy}
              onChange={(e) => setGroupBy(e.target.value)}
              className="px-2 py-1 border border-gray-300 rounded"
            >
              <option value="minute">Минуты</option>
              <option value="hour">Часы</option>
              <option value="day">Дни</option>
            </select>
          </div>

          <div className="flex flex-col min-w-[200px]">
            <label htmlFor="startDate" className="font-medium mb-1">
              Начальная дата:
            </label>
            <input
              type="datetime-local"
              id="startDate"
              value={startDate}
              onChange={(e) => setStartDate(e.target.value)}
              required
              max={endDate}
              className="px-2 py-1 border border-gray-300 rounded"
            />
          </div>

          <div className="flex flex-col min-w-[200px]">
            <label htmlFor="endDate" className="font-medium mb-1">
              Конечная дата:
            </label>
            <input
              type="datetime-local"
              id="endDate"
              value={endDate}
              onChange={(e) => setEndDate(e.target.value)}
              required
              max={getDefaultEndDate()}
              className="px-2 py-1 border border-gray-300 rounded"
            />
          </div>

          <div className="flex items-end">
            <button
              type="submit"
              className="px-4 py-2 bg-blue-500 text-white rounded hover:bg-blue-600"
            >
              Получить статистику
            </button>
          </div>
        </form>

        <div className="mb-4">
          <button
            onClick={handleExportToExcel}
            className="px-4 py-2 bg-green-600 text-white rounded hover:bg-green-700 disabled:opacity-50"
            disabled={!statistics || Object.keys(statistics).length === 0}
          >
            Скачать Excel
          </button>
        </div>

        {Object.keys(statistics).length > 0 ? (
          <div className="flex flex-wrap gap-4">
            {Object.keys(statistics).map((type, index) => {
              const chartData = buildChartData(type, statistics[type]);

              return (
                <div
                  key={type}
                  className="bg-white p-4 rounded shadow w-full md:w-1/2.1"
                  /* 
                    Теперь графики всегда 2 в ряд при экранах шириной >= 768px (md).
                    На маленьких экранах (до md) — всю ширину (w-full).
                  */
                >
                  <h3 className="text-lg font-semibold mb-2">
                    {type.replace('_', ' ').toUpperCase()}
                  </h3>
                  <div className="h-80 overflow-hidden">
                    {chartData.labels.length > 0 && chartData.datasets.length > 0 ? (
                      <Line
                        data={chartData}
                        options={{
                          responsive: true,
                          maintainAspectRatio: false,
                          plugins: {
                            legend: {
                              position: 'top'
                            },
                            title: {
                              display: true,
                              text: `График ${type.replace('_', ' ').toUpperCase()}`
                            }
                          },
                          interaction: {
                            mode: 'index',
                            intersect: false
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
                      <div className="text-gray-600 mt-2">Нет данных для отображения.</div>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        ) : (
          !error && <div className="text-gray-600">Нет данных для отображения.</div>
        )}
      </div>
      <Footer />
      <Notification
        message={notification.message}
        type={notification.type}
        onClose={closeNotification}
      />
    </div>
  );
}

