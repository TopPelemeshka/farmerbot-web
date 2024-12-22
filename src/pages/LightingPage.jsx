// src/pages/LightingPage.jsx
import React, { useEffect, useState } from 'react';
import Header from '../components/Header';
import Footer from '../components/Footer';
import axios from '../api/axiosInstance';
import Notification from '../components/Notification';

export default function LightingPage() {
  const [devices, setDevices] = useState([]);
  const [notification, setNotification] = useState({ message: '', type: '' });

  const [expandedDeviceId, setExpandedDeviceId] = useState(null);
  const [schedulesByDevice, setSchedulesByDevice] = useState({});

  const [scheduleForm, setScheduleForm] = useState({
    deviceId: null,
    time_ranges: [],
  });

  const [newRange, setNewRange] = useState({ range: '', power: '' });

  useEffect(() => {
    fetchLampDevices();
  }, []);

  const fetchLampDevices = async () => {
    try {
      const response = await axios.get('/api/devices');
      const allDevices = response.data || [];
      const lampDevices = allDevices.filter((d) => d.type === 'lamp');
      setDevices(lampDevices);

      lampDevices.forEach((device) => {
        fetchSchedules(device.id);
      });
    } catch (err) {
      setNotification({ message: 'Не удалось загрузить устройства типа lamp.', type: 'error' });
    }
  };

  const fetchSchedules = async (deviceId) => {
    try {
      const { data } = await axios.get(`/api/devices/${deviceId}/schedules`);
      setSchedulesByDevice((prev) => ({
        ...prev,
        [deviceId]: data,
      }));
    } catch (err) {}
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

  const openScheduleForm = (deviceId) => {
    setScheduleForm({
      deviceId,
      time_ranges: [],
    });
    setNewRange({ range: '', power: '' });
  };

  const handleAddTimeRange = () => {
    if (!newRange.range || !newRange.power) {
      setNotification({ message: 'Укажите (HH:MM-HH:MM) и мощность (power).', type: 'error' });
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

  const handleCreateSchedule = async (e) => {
    e.preventDefault();
    const { deviceId, time_ranges } = scheduleForm;
    if (!deviceId) return;

    if (!time_ranges.length) {
      setNotification({ message: 'Добавьте хотя бы один интервал.', type: 'error' });
      return;
    }

    const payload = {
      schedule_type: 'range',
      time_ranges,
    };

    try {
      await axios.post(`/api/devices/${deviceId}/schedules`, payload);
      setNotification({ message: 'Расписание успешно создано.', type: 'success' });
      setScheduleForm({
        deviceId: null,
        time_ranges: [],
      });
      fetchSchedules(deviceId);
    } catch (err) {
      const msg = err.response?.data?.message || 'Ошибка при создании расписания.';
      setNotification({ message: msg, type: 'error' });
    }
  };

  return (
    <div className="w-screen h-screen flex flex-col">
      <Header />
      <div className="flex-1 p-4 overflow-auto bg-gray-100">
        <h2 className="text-xl font-semibold mb-4">Устройства: освещение (lamp)</h2>
        <table className="w-full bg-white border-collapse">
          <thead>
            <tr className="border-b bg-gray-200">
              <th className="p-2">Управление</th>
              <th className="p-2">ID</th>
              <th className="p-2">Имя</th>
              <th className="p-2">Локация</th>
              <th className="p-2">Модуль</th>
              <th className="p-2">Активно</th>
              <th className="p-2">Порт</th>
              <th className="p-2">Производительность</th>
              <th className="p-2">Расписания</th>
              <th className="p-2">Действия</th>
            </tr>
          </thead>
          <tbody>
            {devices.map((device) => {
              const { id, name, location, module, is_active, port, performance } = device;
              const isExpanded = expandedDeviceId === id;
              const schedules = schedulesByDevice[id] || [];

              return (
                <React.Fragment key={id}>
                  <tr className="border-b hover:bg-gray-50">
                    <td className="p-2">
                      {is_active ? (
                        <button
                          onClick={() => handleDeactivate(id)}
                          className="mr-2 px-2 py-1 bg-orange-500 text-white rounded hover:bg-orange-600"
                        >
                          Деактивировать
                        </button>
                      ) : (
                        <button
                          onClick={() => handleActivate(id)}
                          className="mr-2 px-2 py-1 bg-green-500 text-white rounded hover:bg-green-600"
                        >
                          Активировать
                        </button>
                      )}
                    </td>
                    <td className="p-2">{id}</td>
                    <td className="p-2">{name}</td>
                    <td className="p-2">{location}</td>
                    <td className="p-2">{module}</td>
                    <td className="p-2">{is_active ? 'Да' : 'Нет'}</td>
                    <td className="p-2">{port}</td>
                    <td className="p-2">{performance ?? '-'}</td>
                    <td className="p-2">
                      <button
                        onClick={() => toggleExpand(id)}
                        className="px-2 py-1 bg-blue-500 text-white rounded hover:bg-blue-600"
                      >
                        {isExpanded ? `Свернуть` : `Показать (${schedules.length})`}
                      </button>
                    </td>
                    <td className="p-2">
                      <button
                        onClick={() => openScheduleForm(id)}
                        className="px-2 py-1 bg-green-600 text-white rounded hover:bg-green-700"
                      >
                        Добавить расписание
                      </button>
                    </td>
                  </tr>

                  {isExpanded && (
                    <tr>
                      <td colSpan={10} className="bg-gray-50">
                        <div className="p-4">
                          <h4 className="font-semibold mb-2">Текущие расписания ({schedules.length})</h4>
                          {schedules.length === 0 ? (
                            <p>Нет расписаний.</p>
                          ) : (
                            <table className="w-full border-collapse">
                              <thead>
                                <tr className="border-b bg-gray-200">
                                  <th className="p-2">ID</th>
                                  <th className="p-2">Тип</th>
                                  <th className="p-2">Интервалы</th>
                                  <th className="p-2">Удалить</th>
                                </tr>
                              </thead>
                              <tbody>
                                {schedules.map((sch) => (
                                  <tr key={sch.id} className="border-b hover:bg-gray-50">
                                    <td className="p-2">{sch.id}</td>
                                    <td className="p-2">
                                      {sch.schedule_type === 'range' ? 'По интервалам' : sch.schedule_type}
                                    </td>
                                    <td className="p-2">
                                      {sch.time_ranges && sch.time_ranges.length > 0
                                        ? sch.time_ranges.map((tr, idx) => (
                                            <div key={idx}>
                                              {tr.range} (power: {tr.power})
                                            </div>
                                          ))
                                        : '-'}
                                    </td>
                                    <td className="p-2">
                                      <button
                                        onClick={() => handleDeleteSchedule(id, sch.id)}
                                        className="px-2 py-1 bg-red-500 text-white rounded hover:bg-red-600"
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
          <div className="mt-8 bg-white p-4 rounded shadow">
            <h3 className="text-lg font-semibold mb-2">
              Добавить расписание для устройства {scheduleForm.deviceId}
            </h3>
            <form onSubmit={handleCreateSchedule} className="flex flex-col gap-4">
              <h4 className="font-semibold">Интервалы</h4>
              {scheduleForm.time_ranges.length > 0 && (
                <ul className="list-none mb-2">
                  {scheduleForm.time_ranges.map((tr, index) => (
                    <li key={index} className="mb-1">
                      {tr.range} (power: {tr.power})
                      <button
                        type="button"
                        onClick={() => handleRemoveTimeRange(index)}
                        className="ml-2 px-2 py-1 bg-red-500 text-white rounded hover:bg-red-600"
                      >
                        Удалить
                      </button>
                    </li>
                  ))}
                </ul>
              )}
              <div className="flex items-center gap-2">
                <input
                  type="text"
                  placeholder="Интервал (HH:MM-HH:MM)"
                  value={newRange.range}
                  onChange={(e) => setNewRange((prev) => ({ ...prev, range: e.target.value }))}
                  className="px-2 py-1 border border-gray-300 rounded w-52"
                />
                <input
                  type="number"
                  placeholder="Мощность"
                  value={newRange.power}
                  onChange={(e) => setNewRange((prev) => ({ ...prev, power: e.target.value }))}
                  className="px-2 py-1 border border-gray-300 rounded w-24"
                />
                <button
                  type="button"
                  onClick={handleAddTimeRange}
                  className="px-2 py-1 bg-blue-500 text-white rounded hover:bg-blue-600"
                >
                  +
                </button>
              </div>

              <div className="text-right mt-4">
                <button
                  type="submit"
                  className="mr-2 px-4 py-2 bg-green-600 text-white rounded hover:bg-green-700"
                >
                  Сохранить расписание
                </button>
                <button
                  type="button"
                  onClick={() =>
                    setScheduleForm({
                      deviceId: null,
                      time_ranges: [],
                    })
                  }
                  className="px-4 py-2 bg-gray-300 rounded hover:bg-gray-400"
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
