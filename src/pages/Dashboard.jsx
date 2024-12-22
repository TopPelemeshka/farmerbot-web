// src/pages/Dashboard.jsx
import React, { useEffect, useState } from 'react';
import Header from '../components/Header';
import Footer from '../components/Footer';
import axios from '../api/axiosInstance';
import { useAuth } from '../hooks/useAuth';
import Panel from '../components/Panel';
import Notification from '../components/Notification';

/**
 * Перевод "HH:MM" в число минут с начала суток
 */
function parseTimeToMinutes(hhmm) {
  const [hh, mm] = hhmm.split(':');
  return parseInt(hh, 10) * 60 + parseInt(mm, 10);
}

/**
 * Вспомогательная функция: дан массив расписаний для n устройств одного типа
 * (lamp или ventilation). У каждого расписания (type=range) есть time_ranges: [ { range, power }, ... ].
 * Нужно по минутам (0..1439) определить union включения (хотя бы одно устройство),
 * и параллельно считать "среднюю мощность".
 */
function calculateRangeStatsForDevices(devices) {
  const minutePowerTotals = new Array(1440).fill(0);
  const minuteCount = new Array(1440).fill(0);

  devices.forEach((dev) => {
    if (!dev.schedules) return;
    dev.schedules.forEach((sch) => {
      if (sch.schedule_type !== 'range' || !sch.time_ranges) return;
      sch.time_ranges.forEach((tr) => {
        const [startStr, endStr] = tr.range.split('-');
        if (!startStr || !endStr) return;
        const start = parseTimeToMinutes(startStr);
        const end = parseTimeToMinutes(endStr);
        let powerVal = parseFloat(tr.power) || 0;

        function fillRange(s, e) {
          for (let m = s; m < e; m++) {
            minutePowerTotals[m] += powerVal;
            minuteCount[m] += 1;
          }
        }

        if (end >= start) {
          fillRange(start, end);
        } else {
          fillRange(start, 1440);
          fillRange(0, end);
        }
      });
    });
  });

  let totalOnMinutes = 0;
  let sumOfPowers = 0;
  for (let i = 0; i < 1440; i++) {
    if (minuteCount[i] > 0) {
      totalOnMinutes++;
      const avgThisMinute = minutePowerTotals[i] / minuteCount[i];
      sumOfPowers += avgThisMinute;
    }
  }

  const totalHours = totalOnMinutes / 60;
  let avgPower = 0;
  if (totalOnMinutes > 0) {
    avgPower = sumOfPowers / totalOnMinutes;
  }

  return {
    totalHours,
    avgPower,
  };
}

/**
 * Расчёт суточного расхода воды (в мл) и числа поливов (если нужно).
 */
function calculateIrrigationForDevice(device) {
  let totalWaterMl = 0;
  let totalRuns = 0;

  if (!device.schedules || device.schedules.length === 0) {
    return { waterMl: 0, runs: 0 };
  }

  device.schedules.forEach((sch) => {
    if (sch.schedule_type === 'custom_times') {
      if (sch.custom_times) {
        sch.custom_times.forEach((ct) => {
          totalWaterMl += ct.volume || 0;
          totalRuns += 1;
        });
      }
    } else if (sch.schedule_type === 'range') {
      if (sch.time_ranges && device.performance) {
        const perfLph = parseFloat(device.performance) || 0;
        sch.time_ranges.forEach((tr) => {
          const [startStr, endStr] = tr.range.split('-');
          if (!startStr || !endStr) return;
          const start = parseTimeToMinutes(startStr);
          const end = parseTimeToMinutes(endStr);
          let duration = 0;
          if (end >= start) {
            duration = end - start;
          } else {
            duration = (1440 - start) + end;
          }
          const hours = duration / 60.0;
          const mlThisInterval = perfLph * 1000 * hours;
          totalWaterMl += mlThisInterval;
          totalRuns += 1;
        });
      }
    } else if (sch.schedule_type === 'periodic') {
      const intervalMin = sch.interval || 0;
      const vol = sch.volume || 0;
      if (intervalMin > 0 && vol > 0) {
        const runsCount = Math.floor(1440 / intervalMin);
        totalRuns += runsCount;
        totalWaterMl += runsCount * vol;
      }
    }
  });

  return { waterMl: totalWaterMl, runs: totalRuns };
}

/**
 * Вспомогательная функция для форматирования дат в локальное ISO-форматирование
 */
function toISOStringLocal(date) {
  const pad = (n) => n.toString().padStart(2, '0');
  const year = date.getFullYear();
  const month = pad(date.getMonth() + 1);
  const day = pad(date.getDate());
  const hours = pad(date.getHours());
  const minutes = pad(date.getMinutes());
  const seconds = pad(date.getSeconds());
  return `${year}-${month}-${day}T${hours}:${minutes}:${seconds}`;
}

export default function Dashboard() {
  const { role } = useAuth();

  const [devicesInfo, setDevicesInfo] = useState({ total: 0, active: 0 });
  const [stats, setStats] = useState({});
  const [irrigationData, setIrrigationData] = useState(null);
  const [lightingData, setLightingData] = useState(null);
  const [ventData, setVentData] = useState(null);
  const [notification, setNotification] = useState({ message: '', type: '' });

  useEffect(() => {
    fetchDevices();
    fetchStats();
    fetchIrrigationOverview();
    fetchLightingOverview();
    fetchVentilationOverview();

    // Опционально: обновлять статистику каждые 5 минут
    const statsInterval = setInterval(() => {
      fetchStats();
    }, 5 * 60 * 1000); // 5 минут

    return () => clearInterval(statsInterval);
  }, []);

  /**
   * Получение информации об устройствах
   */
  const fetchDevices = async () => {
    try {
      const response = await axios.get('/api/devices');
      const devices = response.data;
      const total = devices.length;
      const active = devices.filter((d) => d.is_active).length;
      setDevicesInfo({ total, active });
    } catch (err) {
      setNotification({ message: 'Не удалось загрузить данные об устройствах.', type: 'error' });
    }
  };

  /**
   * Получение статистики за последние 10 минут
   */
  const fetchStats = async () => {
    try {
      // 1. Формируем временной диапазон: последние 10 минут
      const now = new Date();
      const tenMinutesAgo = new Date(now.getTime() - 10 * 60 * 1000);

      // 2. Список метрик, которые хотим отобразить на панели
      const metrics = ['temperature', 'humidity', 'co2']; // Добавьте другие метрики по необходимости

      // 3. Делаем параллельные запросы к /api/statistics для каждой метрики
      const requests = metrics.map((metric) =>
        axios.get('/api/statistics', {
          params: {
            type: metric,
            start_date: toISOStringLocal(tenMinutesAgo),
            end_date: toISOStringLocal(now),
            group_by: 'minute', // или другой параметр, если нужно
          },
        })
          .then((resp) => {
            return { metric, result: resp.data };
          })
          .catch((err) => {
            if (err.response && err.response.status === 404) {
              return { metric, result: [] };
            }
            throw err;
          })
      );

      const results = await Promise.all(requests);

      // 4. Агрегируем данные
      const aggregated = {};

      results.forEach(({ metric, result }) => {
        if (!result || result.length === 0) {
          return;
        }

        const lastValues = [];

        result.forEach((sensor) => {
          if (sensor.data && sensor.data.length > 0) {
            // Берём последнее значение по времени
            const sorted = [...sensor.data].sort((a, b) => new Date(a.timestamp) - new Date(b.timestamp));
            const last = sorted[sorted.length - 1];
            lastValues.push(last.value);
          }
        });

        if (lastValues.length > 0) {
          const sum = lastValues.reduce((acc, val) => acc + val, 0);
          const avg = sum / lastValues.length;
          aggregated[metric] = avg;
        }
      });

      setStats(aggregated);
    } catch (error) {
      setNotification({
        message: 'Не удалось загрузить свежую статистику.',
        type: 'error',
      });
    }
  };

  /**
   * Формирует строку для отображения статистики
   */
  function buildStatsString(stats) {
    const parts = [];

    if (typeof stats.temperature !== 'undefined') {
      parts.push(`T=${stats.temperature.toFixed(1)}°C`);
    }
    if (typeof stats.humidity !== 'undefined') {
      parts.push(`H=${stats.humidity.toFixed(1)}%`);
    }
    if (typeof stats.co2 !== 'undefined') {
      parts.push(`CO2=${stats.co2.toFixed(0)}ppm`);
    }

    if (parts.length === 0) {
      return 'Нет данных за последние 10 минут';
    }
    return parts.join(', ');
  }

  /**
   * Функции для получения сводных данных по поливу, освещению и вентиляции
   */
  const fetchIrrigationOverview = async () => {
    try {
      const { data: devices } = await axios.get('/api/devices');
      const irrigationDevices = devices.filter((d) => d.type === 'irrigation');
      if (irrigationDevices.length === 0) {
        setIrrigationData(null);
        return;
      }

      let totalMl = 0;
      let totalRuns = 0;

      for (const dev of irrigationDevices) {
        const schRes = await axios.get(`/api/devices/${dev.id}/schedules`);
        dev.schedules = schRes.data;
        const { waterMl, runs } = calculateIrrigationForDevice(dev);
        totalMl += waterMl;
        totalRuns += runs;
      }

      if (totalMl === 0 && totalRuns === 0) {
        setIrrigationData(null);
      } else {
        setIrrigationData({ waterPerDay: Math.round(totalMl), countPerDay: totalRuns });
      }
    } catch (err) {
      setNotification({ message: 'Не удалось загрузить сводные данные о поливе.', type: 'error' });
    }
  };

  const fetchLightingOverview = async () => {
    try {
      const { data: devices } = await axios.get('/api/devices');
      const lampDevices = devices.filter((d) => d.type === 'lamp');
      if (lampDevices.length === 0) {
        setLightingData(null);
        return;
      }

      for (const dev of lampDevices) {
        const schRes = await axios.get(`/api/devices/${dev.id}/schedules`);
        dev.schedules = schRes.data;
      }

      const { totalHours, avgPower } = calculateRangeStatsForDevices(lampDevices);
      if (totalHours === 0) {
        setLightingData(null);
      } else {
        setLightingData({
          hours: Math.round(totalHours * 10) / 10,
          power: Math.round(avgPower * 10) / 10,
        });
      }
    } catch (err) {
      setNotification({ message: 'Не удалось загрузить сводные данные об освещении.', type: 'error' });
    }
  };

  const fetchVentilationOverview = async () => {
    try {
      const { data: devices } = await axios.get('/api/devices');
      const ventDevices = devices.filter((d) => d.type === 'ventilation');
      if (ventDevices.length === 0) {
        setVentData(null);
        return;
      }

      for (const dev of ventDevices) {
        const schRes = await axios.get(`/api/devices/${dev.id}/schedules`);
        dev.schedules = schRes.data;
      }

      const { totalHours, avgPower } = calculateRangeStatsForDevices(ventDevices);
      if (totalHours === 0) {
        setVentData(null);
      } else {
        setVentData({
          hours: Math.round(totalHours * 10) / 10,
          power: Math.round(avgPower * 10) / 10,
        });
      }
    } catch (err) {
      setNotification({ message: 'Не удалось загрузить сводные данные по вентиляции.', type: 'error' });
    }
  };

  /**
   * Закрытие уведомлений
   */
  const closeNotification = () => setNotification({ message: '', type: '' });

  return (
    <div style={{ width: '100vw', height: '100vh', overflow: 'hidden', display: 'flex', flexDirection: 'column' }}>
      <Header />
      <div
        style={{
          flex: '1 0 auto',
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fit, minmax(250px, 1fr))',
          gridGap: '1rem',
          padding: '1rem',
          overflow: 'auto',
          backgroundColor: '#f0f2f5',
        }}
      >
        <Panel
          title="Девайсы"
          info={`${devicesInfo.total} всего / ${devicesInfo.active} активных`}
          link="/devices"
        />

        <Panel
          title="Статистика"
          info={buildStatsString(stats)}
          link="/statistics"
        />

        {/* Полив */}
        <Panel
          title="Полив"
          info={
            irrigationData
              ? `${irrigationData.waterPerDay} мл/день, ${irrigationData.countPerDay} поливов/день`
              : 'Полив не настроен'
          }
          link="/irrigation"
        />

        {/* Освещение */}
        <Panel
          title="Освещение"
          info={
            lightingData
              ? `${lightingData.hours} ч/день, средняя мощность: ${lightingData.power}`
              : 'Освещение не настроено'
          }
          link="/lighting"
        />

        {/* Вентиляция */}
        <Panel
          title="Вентиляция"
          info={
            ventData
              ? `${ventData.hours} ч/день, средняя мощность: ${ventData.power}`
              : 'Вентиляция не настроена'
          }
          link="/ventilation"
        />

        <Panel title="Фото" info={<span style={{ fontSize: '2rem' }}>📷</span>} link="/photos" fullClickable />

        {role === 'admin' && (
          <Panel
            title="Управление ключами"
            info={<span style={{ fontSize: '2rem' }}>🔑</span>}
            link="/keys"
            fullClickable
          />
        )}
      </div>
      <Footer />
      <Notification message={notification.message} type={notification.type} onClose={closeNotification} />
    </div>
  );
}
