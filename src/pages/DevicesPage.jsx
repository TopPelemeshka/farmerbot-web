// src/pages/DevicesPage.jsx

import React, { useEffect, useState } from 'react';
import Header from '../components/Header';
import Footer from '../components/Footer';
import axios from '../api/axiosInstance';
import Notification from '../components/Notification';

export default function DevicesPage() {
  const [devices, setDevices] = useState([]);

  const [allowedModules, setAllowedModules] = useState({
    sensor: [],
    camera: [],
    lamp: [],
    irrigation: [],
    ventilation: [],
    manipulator: [],
  });

  const [newType, setNewType] = useState('sensor');
  const [newName, setNewName] = useState('');
  const [newLocation, setNewLocation] = useState('');
  const [newModule, setNewModule] = useState('');
  const [newPort, setNewPort] = useState('');
  const [newPerformance, setNewPerformance] = useState('');

  const [sensorIntervals, setSensorIntervals] = useState({});

  const [notification, setNotification] = useState({ message: '', type: '' });

  const [editDeviceId, setEditDeviceId] = useState(null);
  const [editName, setEditName] = useState('');
  const [editLocation, setEditLocation] = useState('');
  const [editSensorInterval, setEditSensorInterval] = useState('');

  useEffect(() => {
    fetchDevices();
    fetchAllowedModules();
  }, []);

  const fetchDevices = async () => {
    try {
      const response = await axios.get('/api/devices');
      const devicesData = response.data;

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

  const fetchAllowedModules = async () => {
    try {
      const response = await axios.get('/api/devices/modules');
      setAllowedModules(response.data);
    } catch (err) {
      setNotification({ message: 'Не удалось загрузить список модулей.', type: 'warning' });
    }
  };

  const handleCreateDevice = async (e) => {
    e.preventDefault();

    const payload = {
      type: newType,
      name: newName.trim(),
      location: newLocation.trim(),
      module: newModule.trim(),
      port: Number(newPort),
    };

    if (['lamp', 'irrigation', 'ventilation'].includes(newType)) {
      payload.performance = newPerformance ? Number(newPerformance) : 100;
    } else {
      payload.performance = null;
    }

    try {
      const createResponse = await axios.post('/api/devices', payload);
      const createdDevice = createResponse.data;

      if (createdDevice.type === 'sensor') {
        await axios.post(`/api/devices/${createdDevice.id}/schedules`, {
          schedule_type: 'sensor_periodic',
          interval: 60,
        });
      }

      setNotification({ message: 'Устройство успешно добавлено.', type: 'success' });
      setNewType('sensor');
      setNewName('');
      setNewLocation('');
      setNewModule('');
      setNewPort('');
      setNewPerformance('');

      fetchDevices();
    } catch (err) {
      const msg = err.response?.data?.message || 'Ошибка при добавлении устройства.';
      setNotification({ message: msg, type: 'error' });
    }
  };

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

  const handleSetSensorInterval = async (deviceId) => {
    const intervalSeconds = parseInt(sensorIntervals[deviceId], 10);
    if (isNaN(intervalSeconds) || intervalSeconds <= 0) {
      setNotification({ message: 'Некорректное число секунд для сенсора.', type: 'error' });
      return;
    }

    try {
      const { data: schedules } = await axios.get(`/api/devices/${deviceId}/schedules`);
      const oldPeriodic = schedules.find((sch) => sch.schedule_type === 'sensor_periodic');
      if (oldPeriodic) {
        await axios.delete(`/api/devices/${deviceId}/schedules/${oldPeriodic.id}`);
      }
      await axios.post(`/api/devices/${deviceId}/schedules`, {
        schedule_type: 'sensor_periodic',
        interval: intervalSeconds,
      });

      setNotification({
        message: `Периодичность ${intervalSeconds} c. установлена для сенсора (старое расписание удалено).`,
        type: 'success',
      });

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
      const deviceToEdit = devices.find((device) => device.id === editDeviceId);
      if (!deviceToEdit) throw new Error('Устройство не найдено.');

      const payload = {
        name: editName.trim(),
        location: editLocation.trim(),
      };

      if (deviceToEdit.type === 'sensor') {
        const newInterval = parseInt(editSensorInterval, 10);
        if (isNaN(newInterval) || newInterval <= 0) {
          setNotification({ message: 'Некорректное число секунд для сенсора.', type: 'error' });
          return;
        }

        if (newInterval !== deviceToEdit.sensorInterval) {
          if (deviceToEdit.scheduleId) {
            await axios.delete(`/api/devices/${editDeviceId}/schedules/${deviceToEdit.scheduleId}`);
          }
          const createScheduleResponse = await axios.post(
            `/api/devices/${editDeviceId}/schedules`,
            {
              schedule_type: 'sensor_periodic',
              interval: newInterval,
            }
          );
          const newSchedule = createScheduleResponse.data;
          payload.sensorInterval = newInterval;
          payload.scheduleId = newSchedule.id;
        }
      }

      await axios.patch(`/api/devices/${editDeviceId}`, payload);
      setNotification({ message: 'Устройство успешно изменено.', type: 'success' });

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

      handleEditCancel();
    } catch (err) {
      const msg = err.response?.data?.message || 'Ошибка при изменении устройства.';
      setNotification({ message: msg, type: 'error' });
    }
  };

  return (
    <div className="w-screen h-screen flex flex-col">
      <Header />
      <div className="flex-1 p-4 overflow-auto bg-gray-100">
        <h2 className="text-xl font-semibold mb-4">Устройства</h2>

        {/* Форма добавления нового устройства */}
        <div className="bg-white p-4 mb-4 rounded shadow">
          <h3 className="text-lg font-semibold mb-2">Добавить новое устройство</h3>
          <form onSubmit={handleCreateDevice} className="flex flex-wrap gap-4">
            <div className="flex flex-col">
              <label htmlFor="type" className="font-medium mb-1">Тип устройства</label>
              <select
                id="type"
                value={newType}
                onChange={(e) => {
                  setNewType(e.target.value);
                  if (['irrigation', 'ventilation', 'lamp'].includes(e.target.value)) {
                    setNewPerformance('100');
                  } else {
                    setNewPerformance('');
                  }
                }}
                className="px-2 py-1 border border-gray-300 rounded"
              >
                <option value="sensor">sensor</option>
                <option value="camera">camera</option>
                <option value="lamp">lamp</option>
                <option value="irrigation">irrigation</option>
                <option value="ventilation">ventilation</option>
                <option value="manipulator">manipulator</option>
              </select>
            </div>

            <div className="flex flex-col">
              <label htmlFor="name" className="font-medium mb-1">Имя</label>
              <input
                id="name"
                type="text"
                value={newName}
                onChange={(e) => setNewName(e.target.value)}
                required
                className="px-2 py-1 border border-gray-300 rounded"
              />
            </div>

            <div className="flex flex-col">
              <label htmlFor="location" className="font-medium mb-1">Локация</label>
              <input
                id="location"
                type="text"
                value={newLocation}
                onChange={(e) => setNewLocation(e.target.value)}
                required
                className="px-2 py-1 border border-gray-300 rounded"
              />
            </div>

            <div className="flex flex-col">
              <label htmlFor="module" className="font-medium mb-1">Модуль</label>
              <select
                id="module"
                value={newModule}
                onChange={(e) => setNewModule(e.target.value)}
                required
                className="px-2 py-1 border border-gray-300 rounded"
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

            <div className="flex flex-col">
              <label htmlFor="port" className="font-medium mb-1">Порт</label>
              <input
                id="port"
                type="number"
                min="1"
                max="65535"
                value={newPort}
                onChange={(e) => setNewPort(e.target.value)}
                required
                className="px-2 py-1 border border-gray-300 rounded w-24"
              />
            </div>

            {['lamp', 'irrigation', 'ventilation'].includes(newType) && (
              <div className="flex flex-col">
                <label htmlFor="performance" className="font-medium mb-1">Производительность (опц.)</label>
                <input
                  id="performance"
                  type="number"
                  min="0"
                  step="0.1"
                  value={newPerformance}
                  onChange={(e) => setNewPerformance(e.target.value)}
                  required
                  className="px-2 py-1 border border-gray-300 rounded w-24"
                />
              </div>
            )}

            <div className="flex items-end ml-auto">
              <button
                type="submit"
                className="px-4 py-2 bg-green-600 text-white rounded hover:bg-green-700"
              >
                Добавить
              </button>
            </div>
          </form>
        </div>

        {/* Таблица устройств */}
        <table className="w-full border-collapse bg-white">
          <thead>
            <tr className="border-b bg-gray-200">
              <th className="p-2">Управление</th>
              <th className="p-2">ID</th>
              <th className="p-2">Тип</th>
              <th className="p-2">Имя</th>
              <th className="p-2">Локация</th>
              <th className="p-2">Модуль</th>
              <th className="p-2">Активно</th>
              <th className="p-2">Порт</th>
              <th className="p-2">Производительность</th>
              <th className="p-2">Периодичность (сек.)</th>
              <th className="p-2">Действия</th>
            </tr>
          </thead>
          <tbody>
            {devices.map((device) => {
              const isEditing = editDeviceId === device.id;
              return (
                <tr key={device.id} className="border-b hover:bg-gray-50">
                  <td className="p-2 whitespace-nowrap">
                    {device.is_active ? (
                      <button
                        onClick={() => handleDeactivate(device.id)}
                        className="mr-2 px-2 py-1 bg-orange-500 text-white rounded hover:bg-orange-600"
                      >
                        Деактивировать
                      </button>
                    ) : (
                      <button
                        onClick={() => handleActivate(device.id)}
                        className="mr-2 px-2 py-1 bg-green-500 text-white rounded hover:bg-green-600"
                      >
                        Активировать
                      </button>
                    )}
                  </td>

                  <td className="p-2">{device.id}</td>
                  <td className="p-2">{device.type}</td>

                  <td className="p-2">
                    {isEditing ? (
                      <input
                        type="text"
                        value={editName}
                        onChange={(e) => setEditName(e.target.value)}
                        className="border border-gray-300 rounded px-1 w-36"
                        required
                      />
                    ) : (
                      device.name
                    )}
                  </td>

                  <td className="p-2">
                    {isEditing ? (
                      <input
                        type="text"
                        value={editLocation}
                        onChange={(e) => setEditLocation(e.target.value)}
                        className="border border-gray-300 rounded px-1 w-36"
                        required
                      />
                    ) : (
                      device.location
                    )}
                  </td>

                  <td className="p-2">{device.module}</td>
                  <td className="p-2">{device.is_active ? 'Да' : 'Нет'}</td>
                  <td className="p-2">{device.port}</td>
                  <td className="p-2">
                    {['lamp', 'irrigation', 'ventilation'].includes(device.type)
                      ? device.performance ?? '-'
                      : '-'}
                  </td>

                  <td className="p-2">
                    {device.type === 'sensor' ? (
                      isEditing ? (
                        <input
                          type="number"
                          min="1"
                          value={editSensorInterval}
                          onChange={(e) => setEditSensorInterval(e.target.value)}
                          className="border border-gray-300 rounded px-1 w-20"
                          required
                        />
                      ) : (
                        device.sensorInterval || '-'
                      )
                    ) : (
                      '-'
                    )}
                  </td>

                  <td className="p-2 whitespace-nowrap">
                    {device.type === 'sensor' && !isEditing && (
                      <div className="flex items-center gap-2 mb-1">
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
                          className="border border-gray-300 rounded px-1 w-16"
                        />
                        <button
                          onClick={() => handleSetSensorInterval(device.id)}
                          className="px-2 py-1 bg-blue-500 text-white rounded hover:bg-blue-600"
                        >
                          Set
                        </button>
                      </div>
                    )}

                    {isEditing ? (
                      <>
                        <button
                          onClick={handleEditSave}
                          className="mr-2 px-2 py-1 bg-blue-500 text-white rounded hover:bg-blue-600"
                        >
                          Сохранить
                        </button>
                        <button
                          onClick={handleEditCancel}
                          className="px-2 py-1 bg-gray-300 rounded hover:bg-gray-400"
                        >
                          Отмена
                        </button>
                      </>
                    ) : (
                      <>
                        <button
                          onClick={() => handleEditStart(device)}
                          className="mr-2 px-2 py-1 bg-blue-500 text-white rounded hover:bg-blue-600"
                        >
                          Изменить
                        </button>
                        <button
                          onClick={() => handleDelete(device.id)}
                          className="px-2 py-1 bg-red-500 text-white rounded hover:bg-red-600"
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

