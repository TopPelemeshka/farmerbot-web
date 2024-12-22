// src/pages/DevicesPage.jsx

import React, { useEffect, useState } from 'react';
import Header from '../components/Header';
import Footer from '../components/Footer';
import axios from '../api/axiosInstance';
import Notification from '../components/Notification';

export default function DevicesPage() {
  const [devices, setDevices] = useState([]);

  // --- Список доступных модулей (ключ: тип устройства -> массив модулей)
  const [allowedModules, setAllowedModules] = useState({
    sensor: [],
    camera: [],
    lamp: [],
    irrigation: [],
    ventilation: [],
    manipulator: [],
  });

  // Поля для добавления нового устройства
  const [newType, setNewType] = useState('sensor');
  const [newName, setNewName] = useState('');
  const [newLocation, setNewLocation] = useState('');
  const [newModule, setNewModule] = useState('');
  const [newPort, setNewPort] = useState('');
  const [newPerformance, setNewPerformance] = useState('');
  // Удалено поле "volume"

  // Храним периодичность (в секундах) для каждого sensor
  const [sensorIntervals, setSensorIntervals] = useState({});

  const [notification, setNotification] = useState({ message: '', type: '' });

  // ID устройства, которое мы редактируем (или null, если не редактируем)
  const [editDeviceId, setEditDeviceId] = useState(null);

  // Поля редактирования (пример: name, location, sensorInterval)
  const [editName, setEditName] = useState('');
  const [editLocation, setEditLocation] = useState('');
  const [editSensorInterval, setEditSensorInterval] = useState('');

  useEffect(() => {
    fetchDevices();
    fetchAllowedModules();
  }, []);

  // Получаем список устройств вместе с их расписаниями
  const fetchDevices = async () => {
    try {
      const response = await axios.get('/api/devices');
      const devicesData = response.data;

      // Для каждого сенсора извлекаем периодичность из расписаний
      const devicesWithIntervals = await Promise.all(
        devicesData.map(async (device) => {
          if (device.type === 'sensor') {
            try {
              const schedulesResponse = await axios.get(`/api/devices/${device.id}/schedules`);
              const schedules = schedulesResponse.data;
              const sensorPeriodic = schedules.find(
                (sch) => sch.schedule_type === 'sensor_periodic'
              );
              return {
                ...device,
                sensorInterval: sensorPeriodic ? sensorPeriodic.interval : '',
                scheduleId: sensorPeriodic ? sensorPeriodic.id : null,
              };
            } catch (err) {
              // Если нет расписаний или произошла ошибка, оставляем interval пустым
              return {
                ...device,
                sensorInterval: '',
                scheduleId: null,
              };
            }
          }
          return device;
        })
      );

      setDevices(devicesWithIntervals);
    } catch (err) {
      setNotification({ message: 'Не удалось загрузить устройства.', type: 'error' });
    }
  };

  // Получаем список доступных модулей с эндпоинта /api/devices/modules
  const fetchAllowedModules = async () => {
    try {
      const response = await axios.get('/api/devices/modules');
      // Предполагаем, что ответ имеет вид:
      // {
      //   sensor: ["moduleA","moduleB"],
      //   camera: ["moduleA"],
      //   ...
      // }
      setAllowedModules(response.data);
    } catch (err) {
      // Если эндпоинт недоступен — предупреждаем и продолжаем
      setNotification({ message: 'Не удалось загрузить список модулей.', type: 'warning' });
    }
  };

  // Создание нового устройства
  const handleCreateDevice = async (e) => {
    e.preventDefault();

    const payload = {
      type: newType,
      name: newName.trim(),
      location: newLocation.trim(),
      module: newModule.trim(),
      port: Number(newPort),
    };

    // Установка производительности по умолчанию для определённых типов
    if (['lamp', 'irrigation', 'ventilation'].includes(newType)) {
      payload.performance = newPerformance ? Number(newPerformance) : 100;
    } else {
      // Для остальных типов производительность не требуется
      payload.performance = null;
    }

    try {
      const createResponse = await axios.post('/api/devices', payload);
      const createdDevice = createResponse.data;

      // Если тип устройства сенсор, создаём расписание с интервалом по умолчанию
      if (createdDevice.type === 'sensor') {
        await axios.post(`/api/devices/${createdDevice.id}/schedules`, {
          schedule_type: 'sensor_periodic',
          interval: 60, // По умолчанию 60 секунд
        });
      }

      setNotification({ message: 'Устройство успешно добавлено.', type: 'success' });

      // Очистка полей
      setNewType('sensor');
      setNewName('');
      setNewLocation('');
      setNewModule('');
      setNewPort('');
      setNewPerformance('');
      // Удалено поле "volume"

      // Обновляем список
      fetchDevices();
    } catch (err) {
      const msg = err.response?.data?.message || 'Ошибка при добавлении устройства.';
      setNotification({ message: msg, type: 'error' });
    }
  };

  // Удаление устройства
  const handleDelete = async (id) => {
    if (!window.confirm('Вы уверены, что хотите удалить это устройство?')) return;
    try {
      await axios.delete(`/api/devices/${id}`);
      setDevices((prev) => prev.filter((device) => device.id !== id));
      setNotification({ message: 'Устройство успешно удалено.', type: 'success' });
    } catch (err) {
      setNotification({ message: 'Ошибка при удалении устройства.', type: 'error' });
    }
  };

  // Активация
  const handleActivate = async (id) => {
    try {
      await axios.patch(`/api/devices/${id}/activate`);
      setDevices((prev) =>
        prev.map((device) =>
          device.id === id ? { ...device, is_active: true } : device
        )
      );
      setNotification({ message: 'Устройство активировано.', type: 'success' });
    } catch (err) {
      setNotification({ message: 'Ошибка при активации устройства.', type: 'error' });
    }
  };

  // Деактивация
  const handleDeactivate = async (id) => {
    try {
      await axios.patch(`/api/devices/${id}/deactivate`);
      setDevices((prev) =>
        prev.map((device) =>
          device.id === id ? { ...device, is_active: false } : device
        )
      );
      setNotification({ message: 'Устройство деактивировано.', type: 'success' });
    } catch (err) {
      setNotification({ message: 'Ошибка при деактивации устройства.', type: 'error' });
    }
  };

  // Создание/обновление расписания для сенсора (sensor_periodic)
  const handleSetSensorInterval = async (deviceId) => {
    const intervalSeconds = parseInt(sensorIntervals[deviceId], 10);
    if (isNaN(intervalSeconds) || intervalSeconds <= 0) {
      setNotification({ message: 'Некорректное число секунд для сенсора.', type: 'error' });
      return;
    }

    try {
      // 1. Сначала получаем все расписания данного устройства
      const { data: schedules } = await axios.get(`/api/devices/${deviceId}/schedules`);
      // 2. Ищем расписание с sensor_periodic
      const oldPeriodic = schedules.find((sch) => sch.schedule_type === 'sensor_periodic');
      // 3. Если нашли — удаляем
      if (oldPeriodic) {
        await axios.delete(`/api/devices/${deviceId}/schedules/${oldPeriodic.id}`);
      }
      // 4. Создаём новое расписание sensor_periodic
      await axios.post(`/api/devices/${deviceId}/schedules`, {
        schedule_type: 'sensor_periodic',
        interval: intervalSeconds,
      });

      setNotification({
        message: `Периодичность ${intervalSeconds} c. установлена для сенсора (старое расписание удалено).`,
        type: 'success',
      });

      // Обновляем локальный стейт
      setDevices((prev) =>
        prev.map((device) =>
          device.id === deviceId
            ? { ...device, sensorInterval: intervalSeconds, scheduleId: oldPeriodic ? null : device.scheduleId }
            : device
        )
      );
    } catch (err) {
      const msg =
        err.response?.data?.message ||
        'Ошибка при создании/обновлении расписания для сенсора.';
      setNotification({ message: msg, type: 'error' });
    }
  };

  // --- Редактирование устройства ---
  const handleEditStart = (device) => {
    setEditDeviceId(device.id);
    setEditName(device.name);
    setEditLocation(device.location || '');
    if (device.type === 'sensor') {
      setEditSensorInterval(device.sensorInterval || '');
    } else {
      setEditSensorInterval('');
    }
  };

  const handleEditCancel = () => {
    setEditDeviceId(null);
    setEditName('');
    setEditLocation('');
    setEditSensorInterval('');
  };

  const handleEditSave = async () => {
    if (!editDeviceId) return;
    try {
      // Найдём устройство, которое редактируем
      const deviceToEdit = devices.find((device) => device.id === editDeviceId);
      if (!deviceToEdit) throw new Error('Устройство не найдено.');

      // Подготовим данные для обновления
      const payload = {
        name: editName.trim(),
        location: editLocation.trim(),
      };

      // Если устройство сенсор и периодичность изменилась
      if (deviceToEdit.type === 'sensor') {
        const newInterval = parseInt(editSensorInterval, 10);
        if (isNaN(newInterval) || newInterval <= 0) {
          setNotification({ message: 'Некорректное число секунд для сенсора.', type: 'error' });
          return;
        }

        // Если периодичность изменилась, обновляем расписание
        if (newInterval !== deviceToEdit.sensorInterval) {
          // 1. Удаляем старое расписание, если есть
          if (deviceToEdit.scheduleId) {
            await axios.delete(`/api/devices/${editDeviceId}/schedules/${deviceToEdit.scheduleId}`);
          }

          // 2. Создаём новое расписание
          const createScheduleResponse = await axios.post(`/api/devices/${editDeviceId}/schedules`, {
            schedule_type: 'sensor_periodic',
            interval: newInterval,
          });

          const newSchedule = createScheduleResponse.data;

          // Добавляем информацию о новом расписании в payload, если требуется
          // В данном случае мы обновляем локальный стейт ниже
          payload.sensorInterval = newInterval;
          payload.scheduleId = newSchedule.id;
        }
      }

      // Отправляем PATCH-запрос на обновление устройства
      await axios.patch(`/api/devices/${editDeviceId}`, payload);
      setNotification({ message: 'Устройство успешно изменено.', type: 'success' });

      // Обновим локальный стейт
      setDevices((prev) =>
        prev.map((dev) => {
          if (dev.id === editDeviceId) {
            return {
              ...dev,
              name: editName,
              location: editLocation,
              ...(dev.type === 'sensor'
                ? {
                    sensorInterval: payload.sensorInterval || dev.sensorInterval,
                    scheduleId: payload.scheduleId || dev.scheduleId,
                  }
                : {}),
            };
          }
          return dev;
        })
      );

      // Сброс режима редактирования
      handleEditCancel();
    } catch (err) {
      const msg = err.response?.data?.message || 'Ошибка при изменении устройства.';
      setNotification({ message: msg, type: 'error' });
    }
  };

  return (
    <div style={{ width: '100vw', height: '100vh', display: 'flex', flexDirection: 'column' }}>
      <Header />

      <div style={{ flex: '1 0 auto', padding: '1rem', overflow: 'auto', backgroundColor: '#f0f2f5' }}>
        <h2>Устройства</h2>

        {/* Панель добавления нового устройства */}
        <div
          style={{
            backgroundColor: '#fff',
            padding: '1rem',
            marginBottom: '1rem',
            borderRadius: '8px',
            boxShadow: '0 2px 4px rgba(0,0,0,0.1)',
          }}
        >
          <h3 style={{ marginTop: 0 }}>Добавить новое устройство</h3>
          <form onSubmit={handleCreateDevice} style={{ display: 'flex', flexWrap: 'wrap', gap: '1rem' }}>
            {/* Тип устройства */}
            <div style={{ display: 'flex', flexDirection: 'column' }}>
              <label htmlFor="type">Тип устройства</label>
              <select
                id="type"
                value={newType}
                onChange={(e) => {
                  setNewType(e.target.value);
                  // Установка производительности по умолчанию или очистка
                  if (['irrigation', 'ventilation', 'lamp'].includes(e.target.value)) {
                    setNewPerformance('100');
                  } else {
                    setNewPerformance('');
                  }
                }}
                style={{
                  padding: '0.3rem',
                  borderRadius: '4px',
                  border: '1px solid #ccc',
                }}
              >
                <option value="sensor">sensor</option>
                <option value="camera">camera</option>
                <option value="lamp">lamp</option>
                <option value="irrigation">irrigation</option>
                <option value="ventilation">ventilation</option>
                <option value="manipulator">manipulator</option>
              </select>
            </div>

            {/* Имя */}
            <div style={{ display: 'flex', flexDirection: 'column' }}>
              <label htmlFor="name">Имя</label>
              <input
                id="name"
                type="text"
                value={newName}
                onChange={(e) => setNewName(e.target.value)}
                required
                style={{ padding: '0.3rem', borderRadius: '4px', border: '1px solid #ccc' }}
              />
            </div>

            {/* Локация */}
            <div style={{ display: 'flex', flexDirection: 'column' }}>
              <label htmlFor="location">Локация</label>
              <input
                id="location"
                type="text"
                value={newLocation}
                onChange={(e) => setNewLocation(e.target.value)}
                required
                style={{ padding: '0.3rem', borderRadius: '4px', border: '1px solid #ccc' }}
              />
            </div>

            {/* Модуль (список) */}
            <div style={{ display: 'flex', flexDirection: 'column' }}>
              <label htmlFor="module">Модуль</label>
              <select
                id="module"
                value={newModule}
                onChange={(e) => setNewModule(e.target.value)}
                required
                style={{ padding: '0.3rem', borderRadius: '4px', border: '1px solid #ccc' }}
              >
                <option value="">-- Выберите модуль --</option>
                {allowedModules[newType]?.length > 0 ? (
                  allowedModules[newType].map((modName) => (
                    <option key={modName} value={modName}>
                      {modName}
                    </option>
                  ))
                ) : (
                  <option value="">Нет доступных модулей</option>
                )}
              </select>
            </div>

            {/* Порт */}
            <div style={{ display: 'flex', flexDirection: 'column' }}>
              <label htmlFor="port">Порт</label>
              <input
                id="port"
                type="number"
                min="1"
                max="65535"
                value={newPort}
                onChange={(e) => setNewPort(e.target.value)}
                required
                style={{
                  padding: '0.3rem',
                  borderRadius: '4px',
                  border: '1px solid #ccc',
                  width: '100px',
                }}
              />
            </div>

            {/* Производительность (опционально) */}
            {['lamp', 'irrigation', 'ventilation'].includes(newType) && (
              <div style={{ display: 'flex', flexDirection: 'column' }}>
                <label htmlFor="performance">Производительность (опц.)</label>
                <input
                  id="performance"
                  type="number"
                  min="0"
                  step="0.1"
                  value={newPerformance}
                  onChange={(e) => setNewPerformance(e.target.value)}
                  required
                  style={{
                    padding: '0.3rem',
                    borderRadius: '4px',
                    border: '1px solid #ccc',
                    width: '100px',
                  }}
                />
              </div>
            )}

            {/* Удалено поле "Volume (опц.)" */}

            <div style={{ alignSelf: 'flex-end' }}>
              <button
                type="submit"
                style={{
                  padding: '0.5rem 1rem',
                  borderRadius: '4px',
                  border: 'none',
                  backgroundColor: '#4CAF50',
                  color: '#fff',
                  cursor: 'pointer',
                }}
              >
                Добавить
              </button>
            </div>
          </form>
        </div>

        {/* Таблица текущих устройств */}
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
              <th>Тип</th>
              <th>Имя</th>
              <th>Локация</th>
              <th>Модуль</th>
              <th>Активно</th>
              <th>Порт</th>
              <th>Производительность</th>
              <th>Периодичность (сек.)</th>
              <th>Действия</th>
            </tr>
          </thead>
          <tbody>
            {devices.map((device) => {
              const isEditing = editDeviceId === device.id;
              return (
                <tr key={device.id}>
                  <td style={{ whiteSpace: 'nowrap' }}>
                    {device.is_active ? (
                      <button
                        onClick={() => handleDeactivate(device.id)}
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
                        onClick={() => handleActivate(device.id)}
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

                  <td>{device.id}</td>
                  <td>{device.type}</td>

                  {/* Имя: если редактируем - инпут, иначе текст */}
                  <td>
                    {isEditing ? (
                      <input
                        type="text"
                        value={editName}
                        onChange={(e) => setEditName(e.target.value)}
                        style={{ width: '150px' }}
                        required
                      />
                    ) : (
                      device.name
                    )}
                  </td>

                  {/* Локация: если редактируем - инпут, иначе текст */}
                  <td>
                    {isEditing ? (
                      <input
                        type="text"
                        value={editLocation}
                        onChange={(e) => setEditLocation(e.target.value)}
                        style={{ width: '150px' }}
                        required
                      />
                    ) : (
                      device.location
                    )}
                  </td>

                  <td>{device.module}</td>
                  <td>{device.is_active ? 'Да' : 'Нет'}</td>
                  <td>{device.port}</td>
                  <td>{['lamp', 'irrigation', 'ventilation'].includes(device.type) ? (device.performance ?? '-') : '-'}</td>

                  {/* Периодичность для сенсоров */}
                  <td>
                    {device.type === 'sensor' ? (
                      isEditing ? (
                        <input
                          type="number"
                          min="1"
                          value={editSensorInterval}
                          onChange={(e) => setEditSensorInterval(e.target.value)}
                          style={{ width: '80px' }}
                          required
                        />
                      ) : (
                        device.sensorInterval || '-'
                      )
                    ) : (
                      '-'
                    )}
                  </td>

                  <td style={{ whiteSpace: 'nowrap' }}>
                    {/* Для сенсора отображаем поле для интервала, если не в режиме редактирования */}
                    {device.type === 'sensor' && !isEditing && (
                      <div
                        style={{
                          display: 'flex',
                          alignItems: 'center',
                          gap: '0.5rem',
                          marginBottom: '0.5rem',
                        }}
                      >
                        <input
                          type="number"
                          min="1"
                          placeholder="сек."
                          value={sensorIntervals[device.id] ?? ''}
                          onChange={(e) =>
                            setSensorIntervals((prev) => ({
                              ...prev,
                              [device.id]: e.target.value,
                            }))
                          }
                          style={{
                            width: '70px',
                            padding: '0.3rem',
                            borderRadius: '4px',
                            border: '1px solid #ccc',
                          }}
                        />
                        <button
                          onClick={() => handleSetSensorInterval(device.id)}
                          style={{
                            padding: '0.3rem 0.6rem',
                            borderRadius: '4px',
                            border: 'none',
                            backgroundColor: '#2196F3',
                            color: '#fff',
                            cursor: 'pointer',
                          }}
                        >
                          Set
                        </button>
                      </div>
                    )}

                    {/* Кнопки редактирования/сохранения/отмены/удаления */}
                    {isEditing ? (
                      <>
                        <button
                          onClick={handleEditSave}
                          style={{
                            marginRight: '0.5rem',
                            padding: '0.3rem 0.6rem',
                            borderRadius: '4px',
                            border: 'none',
                            backgroundColor: '#2196F3',
                            color: '#fff',
                            cursor: 'pointer',
                          }}
                        >
                          Сохранить
                        </button>
                        <button
                          onClick={handleEditCancel}
                          style={{
                            padding: '0.3rem 0.6rem',
                            borderRadius: '4px',
                            border: 'none',
                            backgroundColor: '#ccc',
                            color: '#000',
                            cursor: 'pointer',
                          }}
                        >
                          Отмена
                        </button>
                      </>
                    ) : (
                      <>
                        <button
                          onClick={() => handleEditStart(device)}
                          style={{
                            marginRight: '0.5rem',
                            padding: '0.3rem 0.6rem',
                            borderRadius: '4px',
                            border: 'none',
                            backgroundColor: '#2196F3',
                            color: '#fff',
                            cursor: 'pointer',
                          }}
                        >
                          Изменить
                        </button>
                        <button
                          onClick={() => handleDelete(device.id)}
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
                      </>
                    )}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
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
