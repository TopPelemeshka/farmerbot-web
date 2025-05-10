// src/pages/system/ScheduleListPage.jsx
import React, { useState, useEffect, useCallback } from 'react';
import { toast } from 'react-hot-toast';
import * as api from '../../services/api';
import Spinner from '../../components/Spinner';
import { IconClockHour4, IconDeviceDesktop, IconCalendarEvent } from '@tabler/icons-react';
import { Link as RouterLink } from 'react-router-dom';

const ScheduleListPage = () => {
  const [allSchedules, setAllSchedules] = useState([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState(null);

  const fetchAllSchedules = useCallback(async () => {
    setIsLoading(true);
    setError(null);
    try {
      const devicesResponse = await api.getDevices();
      const devices = devicesResponse.data || [];
      
      if (devices.length === 0) {
        setAllSchedules([]);
        setIsLoading(false);
        return;
      }

      const schedulePromises = devices.map(device => 
        api.getDeviceSchedules(device.id)
          .then(res => (res.data || []).map(sch => ({ ...sch, deviceName: device.name, deviceIdLink: device.id })))
          .catch(err => {
            console.warn(`Ошибка загрузки расписаний для устройства ${device.name} (ID: ${device.id}):`, err.response?.data?.message || err.message);
            return []; // Возвращаем пустой массив в случае ошибки для этого устройства
          })
      );

      const results = await Promise.allSettled(schedulePromises);
      
      const successfullyFetchedSchedules = results
        .filter(result => result.status === 'fulfilled')
        .flatMap(result => result.value);

      setAllSchedules(successfullyFetchedSchedules);

    } catch (err) {
      console.error("Критическая ошибка загрузки устройств для получения расписаний:", err);
      setError(err.response?.data?.message || err.message || "Не удалось загрузить расписания.");
      toast.error(err.response?.data?.message || "Ошибка загрузки расписаний");
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchAllSchedules();
  }, [fetchAllSchedules]);

  const renderScheduleDetails = (schedule) => {
    switch (schedule.schedule_type) {
      case 'sensor_periodic':
        return `Каждые ${schedule.interval} сек.`;
      case 'periodic':
        return `Каждые ${schedule.interval} мин. (Объем: ${schedule.volume || 'N/A'} мл)`;
      case 'range':
        return (schedule.time_ranges || []).map(r => `${r.range} (Мощн: ${r.power}%)`).join('; ');
      case 'custom_times':
        return (schedule.custom_times || []).map(t => `${t.time} (Объем: ${t.volume} мл)`).join('; ');
      default:
        return 'N/A';
    }
  };

  if (isLoading) return <div className="flex justify-center items-center h-64"><Spinner size="h-12 w-12" /> <p className="ml-4 text-xl">Загрузка всех расписаний...</p></div>;
  if (error) return <div className="p-4 text-red-600 bg-red-100 rounded-md">Ошибка: {error}</div>;

  return (
    <div className="p-6">
      <h1 className="text-3xl font-semibold text-gray-800 dark:text-white mb-6">
        <IconClockHour4 size={32} className="inline-block mr-3 text-primary" />
        Все Расписания Системы
      </h1>
      <p className="text-sm text-gray-600 dark:text-gray-400 mb-4">
        Здесь отображаются все активные и неактивные расписания для всех устройств в системе. 
        Управление расписаниями (добавление, удаление) производится на странице конкретного устройства.
      </p>

      {allSchedules.length === 0 ? (
        <p className="text-center text-gray-500 dark:text-gray-400 py-8">Расписания в системе не найдены.</p>
      ) : (
        <div className="overflow-x-auto bg-white dark:bg-gray-800 shadow-lg rounded-lg">
          <table className="min-w-full divide-y divide-gray-200 dark:divide-gray-700">
            <thead className="bg-gray-50 dark:bg-gray-700">
              <tr>
                <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 dark:text-gray-300 uppercase">Устройство</th>
                <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 dark:text-gray-300 uppercase">Тип Расписания</th>
                <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 dark:text-gray-300 uppercase">Параметры</th>
                <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 dark:text-gray-300 uppercase">Создано</th>
              </tr>
            </thead>
            <tbody className="bg-white dark:bg-gray-800 divide-y divide-gray-200 dark:divide-gray-700">
              {allSchedules.map(sch => (
                <tr key={sch.id}>
                  <td className="px-4 py-2 whitespace-nowrap text-sm">
                     <RouterLink to={`/devices/${sch.deviceIdLink}`} className="text-primary hover:underline font-medium flex items-center">
                         <IconDeviceDesktop size={16} className="mr-1.5 flex-shrink-0" />
                         {sch.deviceName}
                      </RouterLink>
                  </td>
                  <td className="px-4 py-2 whitespace-nowrap text-sm text-gray-700 dark:text-gray-200">{sch.schedule_type}</td>
                  <td className="px-4 py-2 text-xs text-gray-600 dark:text-gray-300">{renderScheduleDetails(sch)}</td>
                  <td className="px-4 py-2 whitespace-nowrap text-xs text-gray-500 dark:text-gray-400">{new Date(sch.createdAt).toLocaleString('ru-RU')}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
};

export default ScheduleListPage;