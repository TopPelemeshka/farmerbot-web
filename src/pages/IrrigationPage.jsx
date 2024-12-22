// src/pages/IrrigationPage.jsx
import React, { useEffect, useState } from 'react';
import Header from '../components/Header';
import Footer from '../components/Footer';
import axios from '../api/axiosInstance';
import Notification from '../components/Notification';

export default function IrrigationPage() {
  const [devices, setDevices] = useState([]);
  const [notification, setNotification] = useState({ message: '', type: '' });

  const [expandedDeviceId, setExpandedDeviceId] = useState(null);
  const [schedulesByDevice, setSchedulesByDevice] = useState({});

  // Форма для создания/редактирования расписания
  const [scheduleForm, setScheduleForm] = useState({
    deviceId: null,
    schedule_type: 'custom_times', // по умолчанию
    // для periodic:
    period: '', // период (минуты)
    volume: '', // мл на один запуск
    // для range:
    time_ranges: [], // [{ range, power }]
    // для custom_times:
    custom_times: [], // [{ time, volume }]
  });

  const [newRange, setNewRange] = useState({ range: '', power: '' });
  const [newCustomTime, setNewCustomTime] = useState({ time: '', volume: '' });

  useEffect(() => {
    fetchIrrigationDevices();
  }, []);

  const fetchIrrigationDevices = async () => {
    try {
      const response = await axios.get('/api/devices');
      const allDevices = response.data || [];
      const irrigationDevices = allDevices.filter((d) => d.type === 'irrigation');
      setDevices(irrigationDevices);

      irrigationDevices.forEach((device) => {
        fetchSchedules(device.id);
      });
    } catch (err) {
      setNotification({ message: 'Не удалось загрузить устройства типа irrigation.', type: 'error' });
    }
  };

  const fetchSchedules = async (deviceId) => {
    try {
      const { data } = await axios.get(`/api/devices/${deviceId}/schedules`);
      setSchedulesByDevice((prev) => ({ ...prev, [deviceId]: data }));
    } catch (err) {
      // можно выводить warning, но не будем спамить
    }
  };

  const handleActivate = async (id) => {
    try {
      await axios.patch(`/api/devices/${id}/activate`);
      setDevices((prev) =>
        prev.map((device) => (device.id === id ? { ...device, is_active: true } : device))
      );
      setNotification({ message: 'Устройство активировано.', type: 'success' });
    } catch (err) {
      setNotification({ message: 'Ошибка при активации устройства.', type: 'error' });
    }
  };

  const handleDeactivate = async (id) => {
    try {
      await axios.patch(`/api/devices/${id}/deactivate`);
      setDevices((prev) =>
        prev.map((device) => (device.id === id ? { ...device, is_active: false } : device))
      );
      setNotification({ message: 'Устройство деактивировано.', type: 'success' });
    } catch (err) {
      setNotification({ message: 'Ошибка при деактивации устройства.', type: 'error' });
    }
  };

  const toggleExpand = (deviceId) => {
    setExpandedDeviceId((prev) => (prev === deviceId ? null : deviceId));
  };

  const handleDeleteSchedule = async (deviceId, scheduleId) => {
    if (!window.confirm('Вы уверены, что хотите удалить это расписание?')) return;
    try {
      await axios.delete(`/api/devices/${deviceId}/schedules/${scheduleId}`);
      setNotification({ message: 'Расписание удалено.', type: 'success' });
      fetchSchedules(deviceId);
    } catch (err) {
      setNotification({ message: 'Ошибка при удалении расписания.', type: 'error' });
    }
  };

  const handleScheduleTypeChange = (e) => {
    const value = e.target.value;
    setScheduleForm((prev) => ({
      ...prev,
      schedule_type: value,
      period: '',
      volume: '',
      time_ranges: [],
      custom_times: [],
    }));
  };

  const openScheduleForm = (deviceId) => {
    setScheduleForm({
      deviceId,
      schedule_type: 'custom_times',
      period: '',
      volume: '',
      time_ranges: [],
      custom_times: [],
    });
  };

  // range
  const handleAddTimeRange = () => {
    if (!newRange.range || !newRange.power) {
      setNotification({ message: 'Укажите интервал (HH:MM-HH:MM) и мощность (power).', type: 'error' });
      return;
    }
    setScheduleForm((prev) => ({
      ...prev,
      time_ranges: [...prev.time_ranges, newRange],
    }));
    setNewRange({ range: '', power: '' });
  };

  const handleRemoveTimeRange = (index) => {
    setScheduleForm((prev) => {
      const updated = [...prev.time_ranges];
      updated.splice(index, 1);
      return { ...prev, time_ranges: updated };
    });
  };

  // custom_times
  const handleAddCustomTime = () => {
    if (!newCustomTime.time || !newCustomTime.volume) {
      setNotification({ message: 'Укажите время (HH:MM) и объём воды (мл).', type: 'error' });
      return;
    }
    setScheduleForm((prev) => ({
      ...prev,
      custom_times: [...prev.custom_times, newCustomTime],
    }));
    setNewCustomTime({ time: '', volume: '' });
  };

  const handleRemoveCustomTime = (index) => {
    setScheduleForm((prev) => {
      const updated = [...prev.custom_times];
      updated.splice(index, 1);
      return { ...prev, custom_times: updated };
    });
  };

  const handleCreateSchedule = async (e) => {
    e.preventDefault();
    const { deviceId, schedule_type, period, volume, time_ranges, custom_times } = scheduleForm;
    if (!deviceId) return;

    const payload = { schedule_type };

    if (schedule_type === 'custom_times') {
      if (!custom_times.length) {
        setNotification({ message: 'Добавьте хотя бы одну точку времени.', type: 'error' });
        return;
      }
      // Преобразуем volume к числу
      payload.custom_times = custom_times.map((ct) => ({
        time: ct.time,
        volume: Number(ct.volume),
      }));
    } else if (schedule_type === 'range') {
      // Используем performance устройства, чтобы на дашборде высчитать общее потребление
      if (!time_ranges.length) {
        setNotification({ message: 'Добавьте хотя бы один интервал.', type: 'error' });
        return;
      }
      payload.time_ranges = time_ranges; // [{ range, power }]
    } else if (schedule_type === 'periodic') {
      // Нужно period (минуты) и volume (мл за один пуск)
      const numPeriod = Number(period);
      const numVolume = Number(volume);
      if (!numPeriod || numPeriod <= 0 || !numVolume || numVolume <= 0) {
        setNotification({
          message: 'Укажите период > 0 (мин) и объём > 0 (мл) для периодического расписания.',
          type: 'error',
        });
        return;
      }
      payload.interval = numPeriod; // можно назвать поле "interval" или "period" - зависит от бэкенда
      payload.volume = numVolume;
    }

    try {
      await axios.post(`/api/devices/${deviceId}/schedules`, payload);
      setNotification({ message: 'Расписание успешно создано.', type: 'success' });
      setScheduleForm({
        deviceId: null,
        schedule_type: 'custom_times',
        period: '',
        volume: '',
        time_ranges: [],
        custom_times: [],
      });
      fetchSchedules(deviceId);
    } catch (err) {
      const msg = err.response?.data?.message || 'Ошибка при создании расписания.';
      setNotification({ message: msg, type: 'error' });
    }
  };

  return (
    <div style={{ width: '100vw', height: '100vh', display: 'flex', flexDirection: 'column' }}>
      <Header />
      <div style={{ flex: '1 0 auto', padding: '1rem', overflow: 'auto', backgroundColor: '#f0f2f5' }}>
        <h2>Устройства: полив (irrigation)</h2>

        <table
          border="1"
          cellPadding="10"
          style={{
            width: '100%',
            borderCollapse: 'collapse',
            backgroundColor: '#fff',
          }}
        >
          <thead>
            <tr>
              <th>Управление</th>
              <th>ID</th>
              <th>Имя</th>
              <th>Локация</th>
              <th>Модуль</th>
              <th>Активно</th>
              <th>Порт</th>
              <th>Производительность (л/ч)</th>
              <th>Расписания</th>
              <th>Действия</th>
            </tr>
          </thead>
          <tbody>
            {devices.map((device) => {
              const { id, name, location, module, is_active, port, performance } = device;
              const isExpanded = expandedDeviceId === id;
              const schedules = schedulesByDevice[id] || [];

              return (
                <React.Fragment key={id}>
                  <tr>
                    <td>
                      {is_active ? (
                        <button
                          onClick={() => handleDeactivate(id)}
                          style={{
                            marginRight: '0.5rem',
                            padding: '0.3rem 0.6rem',
                            borderRadius: '4px',
                            border: 'none',
                            backgroundColor: '#ff9800',
                            color: '#fff',
                            cursor: 'pointer',
                          }}
                        >
                          Деактивировать
                        </button>
                      ) : (
                        <button
                          onClick={() => handleActivate(id)}
                          style={{
                            marginRight: '0.5rem',
                            padding: '0.3rem 0.6rem',
                            borderRadius: '4px',
                            border: 'none',
                            backgroundColor: '#4CAF50',
                            color: '#fff',
                            cursor: 'pointer',
                          }}
                        >
                          Активировать
                        </button>
                      )}
                    </td>
                    <td>{id}</td>
                    <td>{name}</td>
                    <td>{location}</td>
                    <td>{module}</td>
                    <td>{is_active ? 'Да' : 'Нет'}</td>
                    <td>{port}</td>
                    <td>{performance ?? '-'}</td>
                    <td>
                      <button
                        onClick={() => toggleExpand(id)}
                        style={{
                          padding: '0.3rem 0.6rem',
                          borderRadius: '4px',
                          border: 'none',
                          backgroundColor: '#2196F3',
                          color: '#fff',
                          cursor: 'pointer',
                        }}
                      >
                        {isExpanded ? 'Свернуть' : `Показать (${schedules.length})`}
                      </button>
                    </td>
                    <td>
                      <button
                        onClick={() => openScheduleForm(id)}
                        style={{
                          padding: '0.3rem 0.6rem',
                          borderRadius: '4px',
                          border: 'none',
                          backgroundColor: '#8bc34a',
                          color: '#fff',
                          cursor: 'pointer',
                        }}
                      >
                        Добавить расписание
                      </button>
                    </td>
                  </tr>

                  {isExpanded && (
                    <tr>
                      <td colSpan={10} style={{ backgroundColor: '#fafafa' }}>
                        <div style={{ padding: '1rem' }}>
                          <h4>Текущие расписания ({schedules.length})</h4>
                          {schedules.length === 0 ? (
                            <p>Нет расписаний.</p>
                          ) : (
                            <table
                              border="1"
                              cellPadding="5"
                              style={{
                                width: '100%',
                                borderCollapse: 'collapse',
                                marginBottom: '1rem',
                              }}
                            >
                              <thead>
                                <tr>
                                  <th>ID</th>
                                  <th>Тип</th>
                                  <th>Период (мин)</th>
                                  <th>Объём (мл)</th>
                                  <th>Интервалы (range)</th>
                                  <th>Точки (custom_times)</th>
                                  <th>Удалить</th>
                                </tr>
                              </thead>
                              <tbody>
                                {schedules.map((sch) => (
                                  <tr key={sch.id}>
                                    <td>{sch.id}</td>
                                    <td>
                                      {sch.schedule_type === 'custom_times'
                                        ? 'По времени'
                                        : sch.schedule_type === 'range'
                                        ? 'По интервалам'
                                        : 'Периодическое'}
                                    </td>
                                    <td>{sch.interval ?? '-'}</td>
                                    <td>{sch.volume ?? '-'}</td>
                                    <td>
                                      {sch.time_ranges && sch.time_ranges.length > 0
                                        ? sch.time_ranges.map((tr, idx) => (
                                            <div key={idx}>
                                              {tr.range} (power: {tr.power})
                                            </div>
                                          ))
                                        : '-'}
                                    </td>
                                    <td>
                                      {sch.custom_times && sch.custom_times.length > 0
                                        ? sch.custom_times.map((ct, idx) => (
                                            <div key={idx}>
                                              {ct.time} ({ct.volume} мл)
                                            </div>
                                          ))
                                        : '-'}
                                    </td>
                                    <td>
                                      <button
                                        onClick={() => handleDeleteSchedule(id, sch.id)}
                                        style={{
                                          padding: '0.3rem 0.6rem',
                                          borderRadius: '4px',
                                          border: 'none',
                                          backgroundColor: '#f44336',
                                          color: '#fff',
                                          cursor: 'pointer',
                                        }}
                                      >
                                        Удалить
                                      </button>
                                    </td>
                                  </tr>
                                ))}
                              </tbody>
                            </table>
                          )}
                        </div>
                      </td>
                    </tr>
                  )}
                </React.Fragment>
              );
            })}
          </tbody>
        </table>

        {scheduleForm.deviceId && (
          <div
            style={{
              marginTop: '2rem',
              backgroundColor: '#fff',
              padding: '1rem',
              borderRadius: '8px',
              boxShadow: '0 2px 4px rgba(0,0,0,0.1)',
            }}
          >
            <h3>Добавить расписание для устройства {scheduleForm.deviceId}</h3>
            <form onSubmit={handleCreateSchedule} style={{ display: 'flex', flexWrap: 'wrap', gap: '1rem' }}>
              <div style={{ display: 'flex', flexDirection: 'column', minWidth: '200px' }}>
                <label>Тип расписания</label>
                <select value={scheduleForm.schedule_type} onChange={handleScheduleTypeChange}>
                  <option value="custom_times">По времени</option>
                  <option value="range">По интервалам</option>
                  <option value="periodic">Периодическое</option>
                </select>
              </div>

              {/* periodic */}
              {scheduleForm.schedule_type === 'periodic' && (
                <>
                  <div style={{ display: 'flex', flexDirection: 'column', minWidth: '100px' }}>
                    <label>Период (мин)</label>
                    <input
                      type="number"
                      value={scheduleForm.period}
                      onChange={(e) => setScheduleForm((prev) => ({ ...prev, period: e.target.value }))}
                    />
                  </div>
                  <div style={{ display: 'flex', flexDirection: 'column', minWidth: '100px' }}>
                    <label>Объём (мл)</label>
                    <input
                      type="number"
                      value={scheduleForm.volume}
                      onChange={(e) => setScheduleForm((prev) => ({ ...prev, volume: e.target.value }))}
                    />
                  </div>
                </>
              )}

              {/* range */}
              {scheduleForm.schedule_type === 'range' && (
                <div style={{ flex: '1 0 100%', marginTop: '1rem' }}>
                  <h4>Интервалы (HH:MM-HH:MM), power - просто поле для хранения</h4>
                  {scheduleForm.time_ranges.length > 0 && (
                    <ul style={{ listStyle: 'none', paddingLeft: 0, marginBottom: '1rem' }}>
                      {scheduleForm.time_ranges.map((tr, index) => (
                        <li key={index}>
                          {tr.range} (power: {tr.power})
                          <button
                            type="button"
                            onClick={() => handleRemoveTimeRange(index)}
                            style={{
                              marginLeft: '1rem',
                              padding: '0.2rem 0.5rem',
                              borderRadius: '4px',
                              border: 'none',
                              backgroundColor: '#f44336',
                              color: '#fff',
                              cursor: 'pointer',
                            }}
                          >
                            Удалить
                          </button>
                        </li>
                      ))}
                    </ul>
                  )}
                  <div style={{ display: 'flex', gap: '0.5rem' }}>
                    <input
                      type="text"
                      placeholder="Интервал (HH:MM-HH:MM)"
                      value={newRange.range}
                      onChange={(e) => setNewRange((prev) => ({ ...prev, range: e.target.value }))}
                    />
                    <input
                      type="number"
                      placeholder="power"
                      value={newRange.power}
                      onChange={(e) => setNewRange((prev) => ({ ...prev, power: e.target.value }))}
                    />
                    <button
                      type="button"
                      onClick={handleAddTimeRange}
                      style={{
                        padding: '0.3rem 0.6rem',
                        borderRadius: '4px',
                        border: 'none',
                        backgroundColor: '#2196F3',
                        color: '#fff',
                        cursor: 'pointer',
                      }}
                    >
                      +
                    </button>
                  </div>
                </div>
              )}

              {/* custom_times */}
              {scheduleForm.schedule_type === 'custom_times' && (
                <div style={{ flex: '1 0 100%', marginTop: '1rem' }}>
                  <h4>Точки (время + объём (мл))</h4>
                  {scheduleForm.custom_times.length > 0 && (
                    <ul style={{ listStyle: 'none', paddingLeft: 0, marginBottom: '1rem' }}>
                      {scheduleForm.custom_times.map((ct, index) => (
                        <li key={index}>
                          {ct.time} (объём: {ct.volume} мл)
                          <button
                            type="button"
                            onClick={() => handleRemoveCustomTime(index)}
                            style={{
                              marginLeft: '1rem',
                              padding: '0.2rem 0.5rem',
                              borderRadius: '4px',
                              border: 'none',
                              backgroundColor: '#f44336',
                              color: '#fff',
                              cursor: 'pointer',
                            }}
                          >
                            Удалить
                          </button>
                        </li>
                      ))}
                    </ul>
                  )}
                  <div style={{ display: 'flex', gap: '0.5rem' }}>
                    <input
                      type="text"
                      placeholder="Время (HH:MM)"
                      value={newCustomTime.time}
                      onChange={(e) => setNewCustomTime((prev) => ({ ...prev, time: e.target.value }))}
                    />
                    <input
                      type="number"
                      placeholder="Объём воды (мл)"
                      value={newCustomTime.volume}
                      onChange={(e) => setNewCustomTime((prev) => ({ ...prev, volume: e.target.value }))}
                    />
                    <button
                      type="button"
                      onClick={handleAddCustomTime}
                      style={{
                        padding: '0.3rem 0.6rem',
                        borderRadius: '4px',
                        border: 'none',
                        backgroundColor: '#2196F3',
                        color: '#fff',
                        cursor: 'pointer',
                      }}
                    >
                      +
                    </button>
                  </div>
                </div>
              )}

              <div style={{ flexBasis: '100%', textAlign: 'right' }}>
                <button
                  type="submit"
                  style={{
                    marginRight: '1rem',
                    padding: '0.5rem 1rem',
                    borderRadius: '4px',
                    border: 'none',
                    backgroundColor: '#4CAF50',
                    color: '#fff',
                    cursor: 'pointer',
                  }}
                >
                  Сохранить расписание
                </button>
                <button
                  type="button"
                  onClick={() =>
                    setScheduleForm({
                      deviceId: null,
                      schedule_type: 'custom_times',
                      period: '',
                      volume: '',
                      time_ranges: [],
                      custom_times: [],
                    })
                  }
                  style={{
                    padding: '0.5rem 1rem',
                    borderRadius: '4px',
                    border: 'none',
                    backgroundColor: '#ccc',
                    color: '#000',
                    cursor: 'pointer',
                  }}
                >
                  Отмена
                </button>
              </div>
            </form>
          </div>
        )}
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
