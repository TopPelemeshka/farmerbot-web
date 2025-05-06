// src/pages/devices/DeviceListPage.jsx
import React, { useState, useEffect, useCallback, useMemo } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { toast } from 'react-hot-toast';
import useAuthStore from '../../store/authStore';
import * as api from '../../services/api'; // Импортируем все из api.js
import Spinner from '../../components/Spinner';
import DeviceStatusIndicator from '../../components/DeviceStatusIndicator.jsx';
import {
  IconPlus,
  IconTrash,
  IconEdit,
  IconEye,
  IconPlayerPlay,
  IconPlayerStop,
  IconRefresh,
  IconSearch,
  IconFilter,
  IconX,
} from '@tabler/icons-react';

const POLLING_INTERVAL = 3000; // 3 секунды
const MAX_POLLING_ATTEMPTS = 7; // 7 * 3 = 21 секунда таймаут

const DeviceListPage = () => {
  const [devices, setDevices] = useState([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState(null);
  const user = useAuthStore((state) => state.user);
  const navigate = useNavigate();

  // Состояние для отслеживания статусов устройств
  // { deviceId: { state: 'idle' | 'loading' | 'success' | 'error_command' | 'error_data' | 'error_timeout' | 'error_api', 
  //                data: null, timestamp: null, message: null, commandId: null, timeoutId: null, attempts: 0 } }
  const [deviceStatuses, setDeviceStatuses] = useState({});

  // Фильтры и поиск
  const [searchTerm, setSearchTerm] = useState('');
  const [filterType, setFilterType] = useState('');
  const [filterActive, setFilterActive] = useState(''); // 'all', 'active', 'inactive'

  const canManage = user?.role === 'admin' || user?.role === 'management';

  const fetchDevices = useCallback(async () => {
    setIsLoading(true);
    setError(null);
    try {
      const response = await api.getDevices();
      setDevices(response.data || []);
      // Инициализируем статусы для каждого устройства
      const initialStatuses = {};
      (response.data || []).forEach(dev => {
        initialStatuses[dev.id] = { state: 'idle', message: 'Статус не проверялся' };
      });
      setDeviceStatuses(initialStatuses);
    } catch (err) {
      console.error("Ошибка загрузки устройств:", err);
      setError(err.response?.data?.message || err.message || "Не удалось загрузить устройства.");
      toast.error(err.response?.data?.message || "Ошибка загрузки устройств");
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchDevices();
  }, [fetchDevices]);

  // Очистка таймаутов при размонтировании
  useEffect(() => {
    return () => {
      Object.values(deviceStatuses).forEach(status => {
        if (status.timeoutId) clearTimeout(status.timeoutId);
      });
    };
  }, [deviceStatuses]);

  const pollDeviceStatus = useCallback(async (deviceId, commandId, attempt = 0) => {
    if (attempt >= MAX_POLLING_ATTEMPTS) {
      setDeviceStatuses(prev => ({
        ...prev,
        [deviceId]: { ...prev[deviceId], state: 'error_timeout', message: 'Таймаут проверки статуса.', commandId: null, timeoutId: null },
      }));
      console.warn(`Таймаут для устройства ${deviceId}, команда ${commandId}`);
      return;
    }

    try {
      const historyResponse = await api.getDeviceHistory(deviceId, { limit: 10 }); // Увеличим лимит на всякий случай
      const historyEntry = (historyResponse.data.operations || []).find(op => op.command_id === commandId);

      if (historyEntry) {
        if (historyEntry.success) {
          // Проверка на ошибки в status_data (зависит от модуля, упрощенный вариант)
          let statusDataMessage = 'Статус получен успешно.';
          let finalState = 'success';
          if (historyEntry.status_data && typeof historyEntry.status_data.is_available === 'boolean' && !historyEntry.status_data.is_available) {
            finalState = 'error_data';
            statusDataMessage = historyEntry.status_data.error || 'Устройство сообщило о недоступности.';
          } else if (historyEntry.status_data && historyEntry.status_data.error) {
            finalState = 'error_data';
            statusDataMessage = `Ошибка устройства: ${historyEntry.status_data.error}`;
          }

          setDeviceStatuses(prev => ({
            ...prev,
            [deviceId]: {
              state: finalState,
              data: historyEntry.status_data,
              timestamp: historyEntry.timestamp,
              message: statusDataMessage,
              commandId: null,
              timeoutId: null,
            },
          }));
        } else {
          setDeviceStatuses(prev => ({
            ...prev,
            [deviceId]: {
              state: 'error_command',
              message: `Команда getStatus не выполнена: ${historyEntry.status_data?.error || 'Неизвестная ошибка команды'}`,
              data: historyEntry.status_data,
              timestamp: historyEntry.timestamp,
              commandId: null,
              timeoutId: null,
            },
          }));
        }
      } else {
        // Команда еще не в истории, продолжаем polling
        const timeoutId = setTimeout(() => pollDeviceStatus(deviceId, commandId, attempt + 1), POLLING_INTERVAL);
        setDeviceStatuses(prev => ({
          ...prev,
          [deviceId]: { ...prev[deviceId], timeoutId: timeoutId, attempts: attempt + 1 },
        }));
      }
    } catch (err) {
      console.error(`Ошибка polling для устройства ${deviceId}:`, err);
      setDeviceStatuses(prev => ({
        ...prev,
        [deviceId]: {
          state: 'error_api',
          message: `Ошибка API при проверке статуса: ${err.message}`,
          commandId: null,
          timeoutId: null,
        },
      }));
    }
  }, []);

  const handleCheckSingleDeviceStatus = async (deviceId) => {
    if (deviceStatuses[deviceId]?.state === 'loading') return;

    setDeviceStatuses(prev => ({
      ...prev,
      [deviceId]: { ...prev[deviceId], state: 'loading', message: 'Запрос статуса...', commandId: null, timeoutId: null, attempts: 0 },
    }));

    try {
      const response = await api.sendDeviceCommand(deviceId, { command_type: 'getStatus' });
      const commandId = response.data?.command?.command_id;
      if (commandId) {
        setDeviceStatuses(prev => ({ ...prev, [deviceId]: { ...prev[deviceId], commandId: commandId } }));
        pollDeviceStatus(deviceId, commandId);
      } else {
        throw new Error("Не удалось получить command_id от BFF");
      }
    } catch (err) {
      console.error(`Ошибка отправки getStatus для ${deviceId}:`, err);
      toast.error(`Ошибка запроса статуса: ${err.response?.data?.message || err.message}`);
      setDeviceStatuses(prev => ({
        ...prev,
        [deviceId]: { state: 'error_api', message: `Ошибка API: ${err.response?.data?.message || err.message}`, commandId: null },
      }));
    }
  };

  const handleCheckAllStatuses = async () => {
    const activeDevices = devices.filter(d => d.is_active);
    if (activeDevices.length === 0) {
      toast.info("Нет активных устройств для проверки.");
      return;
    }
    toast.promise(
        Promise.all(activeDevices.map(dev => handleCheckSingleDeviceStatus(dev.id))),
        {
            loading: `Запрос статусов для ${activeDevices.length} устройств...`,
            success: 'Запросы на проверку статусов отправлены.',
            error: 'Ошибка при отправке запросов на проверку статусов.',
        }
    );
  };
  
  const handleActivateDeactivate = async (deviceId, isActive) => {
    const action = isActive ? api.deactivateDevice : api.activateDevice;
    const actionName = isActive ? 'деактивировано' : 'активировано';
    try {
      await action(deviceId);
      toast.success(`Устройство успешно ${actionName}.`);
      fetchDevices(); // Обновляем список
    } catch (err) {
      toast.error(`Ошибка ${actionName.slice(0, -1)}ии устройства: ${err.response?.data?.message || err.message}`);
    }
  };

  const handleDeleteDevice = async (deviceId, deviceName) => {
    if (window.confirm(`Вы уверены, что хотите удалить устройство "${deviceName}"? Это действие необратимо.`)) {
      try {
        await api.deleteDevice(deviceId);
        toast.success(`Устройство "${deviceName}" успешно удалено.`);
        fetchDevices(); // Обновляем список
      } catch (err) {
        toast.error(`Ошибка удаления устройства: ${err.response?.data?.message || err.message}`);
      }
    }
  };

  const filteredDevices = useMemo(() => {
    return devices.filter(device => {
      const nameMatch = device.name.toLowerCase().includes(searchTerm.toLowerCase());
      const typeMatch = filterType ? device.type === filterType : true;
      const activeMatch = filterActive === 'all' || filterActive === ''
        ? true
        : filterActive === 'active' ? device.is_active : !device.is_active;
      return nameMatch && typeMatch && activeMatch;
    });
  }, [devices, searchTerm, filterType, filterActive]);

  const deviceTypes = useMemo(() => [...new Set(devices.map(d => d.type))], [devices]);

  if (isLoading && devices.length === 0) return <div className="flex justify-center items-center h-64"><Spinner size="h-12 w-12" /> <p className="ml-4 text-xl">Загрузка устройств...</p></div>;
  if (error) return <div className="p-4 text-red-600 bg-red-100 rounded-md">Ошибка: {error}</div>;

  return (
    <div className="p-6">
      <div className="flex justify-between items-center mb-6">
        <h1 className="text-3xl font-semibold text-gray-800 dark:text-white">Список устройств</h1>
        {canManage && (
          <div className="flex gap-2">
            <button
              onClick={handleCheckAllStatuses}
              className="bg-blue-500 hover:bg-blue-600 text-white font-medium py-2 px-4 rounded-md flex items-center transition-colors"
              title="Проверить статус всех активных устройств"
            >
              <IconRefresh size={18} className="mr-2" /> Проверить все
            </button>
            <Link
              to="/devices/new"
              className="bg-primary hover:bg-primary-dark text-white font-medium py-2 px-4 rounded-md flex items-center transition-colors"
            >
              <IconPlus size={18} className="mr-2" /> Добавить устройство
            </Link>
          </div>
        )}
      </div>

      {/* Фильтры */}
      <div className="mb-6 p-4 bg-white dark:bg-gray-800 rounded-md shadow">
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <div>
            <label htmlFor="searchTerm" className="block text-sm font-medium text-gray-700 dark:text-gray-300">Поиск по имени</label>
            <div className="mt-1 relative rounded-md shadow-sm">
              <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
                <IconSearch className="h-5 w-5 text-gray-400" aria-hidden="true" />
              </div>
              <input
                type="text"
                name="searchTerm"
                id="searchTerm"
                className="focus:ring-primary-light focus:border-primary-light block w-full pl-10 sm:text-sm border-gray-300 dark:border-gray-600 dark:bg-gray-700 rounded-md py-2"
                placeholder="Имя устройства..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
              />
            </div>
          </div>
          <div>
            <label htmlFor="filterType" className="block text-sm font-medium text-gray-700 dark:text-gray-300">Тип устройства</label>
            <select
              id="filterType"
              name="filterType"
              className="mt-1 block w-full pl-3 pr-10 py-2 text-base border-gray-300 dark:border-gray-600 dark:bg-gray-700 focus:outline-none focus:ring-primary-light focus:border-primary-light sm:text-sm rounded-md"
              value={filterType}
              onChange={(e) => setFilterType(e.target.value)}
            >
              <option value="">Все типы</option>
              {deviceTypes.map(type => <option key={type} value={type}>{type}</option>)}
            </select>
          </div>
          <div>
            <label htmlFor="filterActive" className="block text-sm font-medium text-gray-700 dark:text-gray-300">Статус активности</label>
            <select
              id="filterActive"
              name="filterActive"
              className="mt-1 block w-full pl-3 pr-10 py-2 text-base border-gray-300 dark:border-gray-600 dark:bg-gray-700 focus:outline-none focus:ring-primary-light focus:border-primary-light sm:text-sm rounded-md"
              value={filterActive}
              onChange={(e) => setFilterActive(e.target.value)}
            >
              <option value="all">Все</option>
              <option value="active">Активные</option>
              <option value="inactive">Неактивные</option>
            </select>
          </div>
        </div>
      </div>

      {filteredDevices.length === 0 && !isLoading ? (
         <div className="text-center py-10 text-gray-500 dark:text-gray-400">
            <IconFilter size={48} className="mx-auto mb-2" />
           <p className="text-xl">Устройства не найдены.</p>
           <p>Попробуйте изменить фильтры или добавить новое устройство.</p>
         </div>
      ) : (
        <div className="overflow-x-auto bg-white dark:bg-gray-800 shadow rounded-lg">
          <table className="min-w-full divide-y divide-gray-200 dark:divide-gray-700">
            <thead className="bg-gray-50 dark:bg-gray-700">
              <tr>
                <th scope="col" className="px-6 py-3 text-left text-xs font-medium text-gray-500 dark:text-gray-300 uppercase tracking-wider">Имя</th>
                <th scope="col" className="px-6 py-3 text-left text-xs font-medium text-gray-500 dark:text-gray-300 uppercase tracking-wider">Тип</th>
                <th scope="col" className="px-6 py-3 text-left text-xs font-medium text-gray-500 dark:text-gray-300 uppercase tracking-wider">Расположение</th>
                <th scope="col" className="px-6 py-3 text-left text-xs font-medium text-gray-500 dark:text-gray-300 uppercase tracking-wider">Активность</th>
                <th scope="col" className="px-6 py-3 text-left text-xs font-medium text-gray-500 dark:text-gray-300 uppercase tracking-wider">Статус (актуальный)</th>
                <th scope="col" className="px-6 py-3 text-left text-xs font-medium text-gray-500 dark:text-gray-300 uppercase tracking-wider">Действия</th>
              </tr>
            </thead>
            <tbody className="bg-white dark:bg-gray-800 divide-y divide-gray-200 dark:divide-gray-700">
              {filteredDevices.map((device) => (
                <tr key={device.id}>
                  <td className="px-6 py-4 whitespace-nowrap">
                    <div className="text-sm font-medium text-gray-900 dark:text-white">{device.name}</div>
                    <div className="text-xs text-gray-500 dark:text-gray-400">{device.module}</div>
                  </td>
                  <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-500 dark:text-gray-300">{device.type}</td>
                  <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-500 dark:text-gray-300">{device.location}</td>
                  <td className="px-6 py-4 whitespace-nowrap">
                    <span className={`px-2 inline-flex text-xs leading-5 font-semibold rounded-full ${
                      device.is_active ? 'bg-green-100 text-green-800 dark:bg-green-700 dark:text-green-100' : 'bg-red-100 text-red-800 dark:bg-red-700 dark:text-red-100'
                    }`}>
                      {device.is_active ? 'Активно' : 'Неактивно'}
                    </span>
                  </td>
                  <td className="px-6 py-4 whitespace-nowrap">
                    <DeviceStatusIndicator 
                        statusInfo={deviceStatuses[device.id]} 
                        onRefresh={canManage ? () => handleCheckSingleDeviceStatus(device.id) : undefined}
                    />
                  </td>
                  <td className="px-6 py-4 whitespace-nowrap text-sm font-medium">
                    <div className="flex items-center space-x-2">
                      <Link to={`/devices/${device.id}`} className="text-indigo-600 hover:text-indigo-900 dark:text-indigo-400 dark:hover:text-indigo-200" title="Просмотр">
                        <IconEye size={20} />
                      </Link>
                      {canManage && (
                        <>
                          <Link to={`/devices/${device.id}/edit`} className="text-yellow-600 hover:text-yellow-900 dark:text-yellow-400 dark:hover:text-yellow-200" title="Редактировать">
                            <IconEdit size={20} />
                          </Link>
                          <button 
                            onClick={() => handleActivateDeactivate(device.id, device.is_active)}
                            className={`${device.is_active ? 'text-gray-500 hover:text-red-700' : 'text-gray-500 hover:text-green-700'} dark:hover:text-gray-200`}
                            title={device.is_active ? 'Деактивировать' : 'Активировать'}
                          >
                            {device.is_active ? <IconPlayerStop size={20} /> : <IconPlayerPlay size={20} />}
                          </button>
                          <button 
                            onClick={() => handleDeleteDevice(device.id, device.name)}
                            className="text-red-600 hover:text-red-900 dark:text-red-400 dark:hover:text-red-200" title="Удалить">
                            <IconTrash size={20} />
                          </button>
                        </>
                      )}
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
};

export default DeviceListPage;