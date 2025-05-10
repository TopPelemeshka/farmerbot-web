// src/pages/devices/DeviceDetailPage.jsx
import React, { useState, useEffect, useCallback } from 'react';
import { useParams, Link, useNavigate } from 'react-router-dom';
import { toast } from 'react-hot-toast';
import useAuthStore from '../../store/authStore';
import * as api from '../../services/api';
import Spinner from '../../components/Spinner';
import DeviceStatusIndicator from '../../components/DeviceStatusIndicator.jsx';
import PhotoDetailModal from '../../components/photos/PhotoDetailModal'; // Импорт для фото
import {
  IconArrowLeft,
  IconEdit,
  IconPlayerPlay,
  IconPlayerStop,
  IconTerminal2,
  IconRefresh,
  IconSend,
  IconCalendarPlus,
  IconTrashFilled,
  IconX as IconCloseModal,
  IconDeviceFloppy,
  IconClockHour4,
  IconPhoto, // Для вкладки Фотографии
} from '@tabler/icons-react';

const POLLING_INTERVAL = 3000;
const MAX_POLLING_ATTEMPTS = 7;
const PHOTOS_PER_DEVICE_PAGE = 12; // Количество фото на странице вкладки устройства

const ScheduleFormModal = ({ device, onClose, onScheduleCreated }) => {
  const [scheduleType, setScheduleType] = useState('');
  const [interval, setIntervalValue] = useState('');
  const [volume, setVolume] = useState('');
  const [timeRanges, setTimeRanges] = useState([{ range: '', power: '' }]);
  const [customTimes, setCustomTimesList] = useState([{ time: '', volume: '' }]);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const handleAddRange = () => setTimeRanges([...timeRanges, { range: '', power: '' }]);
  const handleRemoveRange = (index) => setTimeRanges(timeRanges.filter((_, i) => i !== index));
  const handleRangeChange = (index, field, value) => {
    const newRanges = [...timeRanges];
    newRanges[index][field] = value;
    setTimeRanges(newRanges);
  };

  const handleAddCustomTime = () => setCustomTimesList([...customTimes, { time: '', volume: '' }]);
  const handleRemoveCustomTime = (index) => setCustomTimesList(customTimes.filter((_, i) => i !== index));
  const handleCustomTimeChange = (index, field, value) => {
    const newTimes = [...customTimes];
    newTimes[index][field] = value;
    setCustomTimesList(newTimes);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setIsSubmitting(true);
    let payload = { schedule_type: scheduleType };

    try {
      if (device.type === 'sensor' && scheduleType !== 'sensor_periodic') {
        toast.error("Для устройств типа 'sensor' доступен только тип расписания 'sensor_periodic'.");
        setIsSubmitting(false); return;
      }
      if (device.type !== 'sensor' && scheduleType === 'sensor_periodic') {
         toast.error("Тип расписания 'sensor_periodic' доступен только для устройств типа 'sensor'.");
         setIsSubmitting(false); return;
      }


      if (scheduleType === 'sensor_periodic') {
        if (!interval || parseInt(interval, 10) <= 0) {
          toast.error("Интервал для 'sensor_periodic' должен быть положительным числом секунд.");
          setIsSubmitting(false); return;
        }
        payload.interval = parseInt(interval, 10);
      } else if (scheduleType === 'periodic') {
        if (!interval || parseInt(interval, 10) <= 0 || volume === '' || parseFloat(volume) < 0) {
          toast.error("Для 'periodic' укажите корректный интервал (мин) и неотрицательный объем (мл).");
          setIsSubmitting(false); return;
        }
        payload.interval = parseInt(interval, 10);
        payload.volume = parseFloat(volume);
      } else if (scheduleType === 'range') {
        if (timeRanges.some(r => !r.range.match(/^([01]\d|2[0-3]):([0-5]\d)-([01]\d|2[0-3]):([0-5]\d)$/) || r.power === '' || parseInt(r.power, 10) < 0 || parseInt(r.power, 10) > 100)) {
           toast.error("Для 'range' проверьте формат диапазонов (HH:MM-HH:MM) и мощность (0-100).");
           setIsSubmitting(false); return;
        }
        payload.time_ranges = timeRanges.map(r => ({ ...r, power: parseInt(r.power, 10) }));
      } else if (scheduleType === 'custom_times') {
         if (customTimes.some(t => !t.time.match(/^([01]\d|2[0-3]):([0-5]\d)$/) || t.volume === '' || parseFloat(t.volume) < 0)) {
           toast.error("Для 'custom_times' проверьте формат времени (HH:MM) и неотрицательный объем (мл).");
           setIsSubmitting(false); return;
        }
        payload.custom_times = customTimes.map(t => ({ ...t, volume: parseFloat(t.volume) }));
      } else {
        toast.error("Выберите тип расписания.");
        setIsSubmitting(false); return;
      }

      await api.createDeviceSchedule(device.id, payload);
      toast.success("Расписание успешно создано!");
      onScheduleCreated();
      onClose();
    } catch (err) {
      console.error("Ошибка создания расписания:", err.response?.data || err.message);
      const errorMsg = err.response?.data?.errors?.map(e => e.msg || e.message).join(', ') || err.response?.data?.message || 'Не удалось создать расписание.';
      toast.error(`Ошибка: ${errorMsg}`);
    } finally {
      setIsSubmitting(false);
    }
  };
  
  const scheduleTypeOptions = [
    { value: "sensor_periodic", label: "Периодический опрос датчика (sensor_periodic)", forSensorOnly: true },
    { value: "range", label: "Работа по диапазонам времени (range)" },
    { value: "custom_times", label: "Работа в конкретное время (custom_times)" },
    { value: "periodic", label: "Периодическое выполнение (periodic)" },
  ];

  return (
    <div className="fixed inset-0 bg-gray-600 bg-opacity-75 overflow-y-auto h-full w-full flex justify-center items-start pt-10 md:pt-20 p-4 z-50">
      <div className="bg-white dark:bg-gray-800 p-5 md:p-6 rounded-lg shadow-xl w-full max-w-lg max-h-[85vh] overflow-y-auto">
        <div className="flex justify-between items-center mb-4">
          <h3 className="text-xl font-semibold text-gray-800 dark:text-white">Новое расписание для "{device.name}"</h3>
          <button onClick={onClose} className="text-gray-400 hover:text-gray-600 dark:hover:text-gray-300">
            <IconCloseModal size={24} />
          </button>
        </div>
        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label htmlFor="schedule_type" className="block text-sm font-medium text-gray-700 dark:text-gray-300">Тип расписания*</label>
            <select id="schedule_type" value={scheduleType} onChange={(e) => setScheduleType(e.target.value)} required
              className="mt-1 block w-full pl-3 pr-10 py-2 text-base border-gray-300 dark:border-gray-600 dark:bg-gray-700 focus:outline-none focus:ring-primary-light focus:border-primary-light sm:text-sm rounded-md">
              <option value="">Выберите тип...</option>
              {scheduleTypeOptions
                .filter(opt => device.type === 'sensor' ? opt.forSensorOnly : !opt.forSensorOnly)
                .map(opt => <option key={opt.value} value={opt.value}>{opt.label}</option>)}
            </select>
          </div>

          {scheduleType === 'sensor_periodic' && (
            <div>
              <label htmlFor="interval_sensor" className="block text-sm font-medium text-gray-700 dark:text-gray-300">Интервал (секунды)*</label>
              <input type="number" id="interval_sensor" value={interval} onChange={(e) => setIntervalValue(e.target.value)} min="1" required
                className="mt-1 block w-full px-3 py-2 border border-gray-300 dark:border-gray-600 dark:bg-gray-700 rounded-md shadow-sm focus:outline-none focus:ring-primary-light focus:border-primary-light sm:text-sm" />
            </div>
          )}

          {scheduleType === 'periodic' && (
            <>
              <div>
                <label htmlFor="interval_periodic" className="block text-sm font-medium text-gray-700 dark:text-gray-300">Интервал (минуты)*</label>
                <input type="number" id="interval_periodic" value={interval} onChange={(e) => setIntervalValue(e.target.value)} min="1" required
                  className="mt-1 block w-full px-3 py-2 border border-gray-300 dark:border-gray-600 dark:bg-gray-700 rounded-md shadow-sm focus:outline-none focus:ring-primary-light focus:border-primary-light sm:text-sm" />
              </div>
              <div>
                <label htmlFor="volume_periodic" className="block text-sm font-medium text-gray-700 dark:text-gray-300">Объем (мл, если применимо)*</label>
                <input type="number" id="volume_periodic" value={volume} onChange={(e) => setVolume(e.target.value)} min="0" step="any" required
                  className="mt-1 block w-full px-3 py-2 border border-gray-300 dark:border-gray-600 dark:bg-gray-700 rounded-md shadow-sm focus:outline-none focus:ring-primary-light focus:border-primary-light sm:text-sm" />
              </div>
            </>
          )}
          
          {scheduleType === 'range' && (
            <div className="space-y-3 max-h-60 overflow-y-auto p-1">
              <label className="block text-sm font-medium text-gray-700 dark:text-gray-300">Диапазоны времени*</label>
              {timeRanges.map((r, index) => (
                <div key={index} className="flex items-center space-x-2 p-2 border dark:border-gray-600 rounded-md">
                  <input type="text" placeholder="HH:MM-HH:MM" value={r.range} onChange={(e) => handleRangeChange(index, 'range', e.target.value)} required pattern="^([01]\d|2[0-3]):([0-5]\d)-([01]\d|2[0-3]):([0-5]\d)$"
                    className="flex-grow px-2 py-1 border border-gray-300 dark:border-gray-500 dark:bg-gray-700 rounded-md text-sm" />
                  <input type="number" placeholder="Мощн. %" value={r.power} onChange={(e) => handleRangeChange(index, 'power', e.target.value)} min="0" max="100" required
                    className="w-24 px-2 py-1 border border-gray-300 dark:border-gray-500 dark:bg-gray-700 rounded-md text-sm" />
                  {timeRanges.length > 1 && <button type="button" onClick={() => handleRemoveRange(index)} className="text-red-500 hover:text-red-700 p-1"><IconTrashFilled size={18}/></button>}
                </div>
              ))}
              <button type="button" onClick={handleAddRange} className="text-sm text-primary hover:underline mt-2">+ Добавить диапазон</button>
            </div>
          )}

          {scheduleType === 'custom_times' && (
            <div className="space-y-3 max-h-60 overflow-y-auto p-1">
               <label className="block text-sm font-medium text-gray-700 dark:text-gray-300">Конкретное время выполнения*</label>
              {customTimes.map((ct, index) => (
                <div key={index} className="flex items-center space-x-2 p-2 border dark:border-gray-600 rounded-md">
                  <input type="text" placeholder="HH:MM" value={ct.time} onChange={(e) => handleCustomTimeChange(index, 'time', e.target.value)} required pattern="^([01]\d|2[0-3]):([0-5]\d)$"
                    className="w-28 px-2 py-1 border border-gray-300 dark:border-gray-500 dark:bg-gray-700 rounded-md text-sm" />
                  <input type="number" placeholder="Объем (мл)" value={ct.volume} onChange={(e) => handleCustomTimeChange(index, 'volume', e.target.value)} min="0" step="any" required
                    className="flex-grow px-2 py-1 border border-gray-300 dark:border-gray-500 dark:bg-gray-700 rounded-md text-sm" />
                  {customTimes.length > 1 && <button type="button" onClick={() => handleRemoveCustomTime(index)} className="text-red-500 hover:text-red-700 p-1"><IconTrashFilled size={18}/></button>}
                </div>
              ))}
              <button type="button" onClick={handleAddCustomTime} className="text-sm text-primary hover:underline mt-2">+ Добавить время</button>
            </div>
          )}

          <div className="pt-4 flex justify-end space-x-3">
            <button type="button" onClick={onClose} 
              className="px-4 py-2 text-sm font-medium text-gray-700 dark:text-gray-300 bg-gray-100 dark:bg-gray-600 hover:bg-gray-200 dark:hover:bg-gray-500 rounded-md border border-gray-300 dark:border-gray-500">
              Отмена
            </button>
            <button type="submit" disabled={isSubmitting || !scheduleType}
              className="px-4 py-2 text-sm font-medium text-white bg-primary hover:bg-primary-dark rounded-md flex items-center disabled:opacity-50">
              {isSubmitting ? <Spinner size="h-4 w-4 mr-2" /> : <IconDeviceFloppy size={18} className="mr-2" />}
              {isSubmitting ? 'Сохранение...' : 'Сохранить'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};


const DeviceDetailPage = () => {
  const { id: deviceId } = useParams();
  const [device, setDevice] = useState(null);
  const [lastKnownStatus, setLastKnownStatus] = useState(null);
  const [history, setHistory] = useState([]);
  const [availableCommands, setAvailableCommands] = useState({});
  const [selectedCommand, setSelectedCommand] = useState('');
  const [commandParams, setCommandParams] = useState({});
  const [isLoading, setIsLoading] = useState(true);
  const [isStatusLoading, setIsStatusLoading] = useState(false);
  const [isHistoryLoading, setIsHistoryLoading] = useState(false);
  const [error, setError] = useState(null);
  
  const [actualStatusInfo, setActualStatusInfo] = useState({ state: 'idle', message: 'Нажмите "Обновить статус"' });

  const [schedules, setSchedules] = useState([]);
  const [isSchedulesLoading, setIsSchedulesLoading] = useState(false);
  const [isScheduleFormVisible, setIsScheduleFormVisible] = useState(false);

  const user = useAuthStore((state) => state.user);
  const navigate = useNavigate();
  const canManage = user?.role === 'admin' || user?.role === 'management';

  // Состояния для вкладки "Фотографии"
  const [activeTab, setActiveTab] = useState('details');
  const [devicePhotos, setDevicePhotos] = useState([]);
  const [isPhotosLoading, setIsPhotosLoading] = useState(false);
  const [photosPagination, setPhotosPagination] = useState({ page: 1, limit: PHOTOS_PER_DEVICE_PAGE, total: 0, totalPages: 1 });
  const [selectedPhotoForModal, setSelectedPhotoForModal] = useState(null);


  const pollDeviceStatus = useCallback(async (currentCommandId, attempt = 0) => {
    if (attempt >= MAX_POLLING_ATTEMPTS) {
      setActualStatusInfo({ state: 'error_timeout', message: 'Таймаут проверки статуса.', commandId: null, timeoutId: null });
      setIsStatusLoading(false);
      return;
    }
    try {
      const historyResponse = await api.getDeviceHistory(deviceId, { limit: 10 });
      const historyEntry = (historyResponse.data.operations || []).find(op => op.command_id === currentCommandId);
      if (historyEntry) {
        if (historyEntry.success) {
          let statusDataMessage = 'Статус получен успешно.';
          let finalState = 'success';
          if (historyEntry.status_data && typeof historyEntry.status_data.is_available === 'boolean' && !historyEntry.status_data.is_available) {
            finalState = 'error_data';
            statusDataMessage = historyEntry.status_data.error || 'Устройство сообщило о недоступности.';
          } else if (historyEntry.status_data && historyEntry.status_data.error) {
            finalState = 'error_data';
            statusDataMessage = `Ошибка устройства: ${historyEntry.status_data.error}`;
          }
          setActualStatusInfo({
            state: finalState,
            data: historyEntry.status_data,
            timestamp: historyEntry.timestamp,
            message: statusDataMessage,
          });
        } else {
          setActualStatusInfo({
            state: 'error_command',
            message: `Команда getStatus не выполнена: ${historyEntry.status_data?.error || 'Неизвестная ошибка'}`,
            data: historyEntry.status_data,
            timestamp: historyEntry.timestamp,
          });
        }
        setIsStatusLoading(false); 
      } else {
        const timeoutId = setTimeout(() => pollDeviceStatus(currentCommandId, attempt + 1), POLLING_INTERVAL);
        setActualStatusInfo(prev => ({ ...prev, timeoutId }));
      }
    } catch (err) {
      setActualStatusInfo({ state: 'error_api', message: `Ошибка API при проверке: ${err.message}` });
      setIsStatusLoading(false);
    }
  }, [deviceId]); 

  const fetchDeviceSchedules = useCallback(async () => {
    if (!deviceId) return;
    setIsSchedulesLoading(true);
    try {
      const response = await api.getDeviceSchedules(deviceId);
      setSchedules(response.data || []);
    } catch (error) {
      console.warn("Ошибка загрузки расписаний:", error.response?.data?.message || error.message);
      toast.error("Не удалось загрузить расписания устройства.");
      setSchedules([]);
    } finally {
      setIsSchedulesLoading(false);
    }
  }, [deviceId]);

  const fetchDeviceDetails = useCallback(async () => {
    setIsLoading(true);
    setError(null);
    try {
      const [deviceRes, statusRes, historyRes, commandsRes] = await Promise.allSettled([
        api.getDeviceById(deviceId),
        api.getDeviceStatus(deviceId),
        api.getDeviceHistory(deviceId, { limit: 20 }),
        api.getAvailableCommands(deviceId)
      ]);

      if (deviceRes.status === 'fulfilled') {
        setDevice(deviceRes.value.data);
         // Если устройство - камера, и вкладка фото активна или становится активной, загружаем фото
        if (deviceRes.value.data.type === 'camera') { // Загружаем фото сразу при получении деталей устройства
            fetchDevicePhotos(1, deviceRes.value.data.id); 
        }
      } else {
        throw deviceRes.reason;
      }

      if (statusRes.status === 'fulfilled') setLastKnownStatus(statusRes.value.data);
      else if (statusRes.reason.response?.status !== 404) console.warn("Ошибка загрузки последнего статуса:", statusRes.reason);

      if (historyRes.status === 'fulfilled') setHistory(historyRes.value.data.operations || []);
      else console.warn("Ошибка загрузки истории:", historyRes.reason);
      
      if (commandsRes.status === 'fulfilled') setAvailableCommands(commandsRes.value.data || {});
      else console.warn("Ошибка загрузки доступных команд:", commandsRes.reason);

      fetchDeviceSchedules();

    } catch (err) {
      console.error("Ошибка загрузки деталей устройства:", err);
      setError(err.response?.data?.message || err.message || "Не удалось загрузить детали устройства.");
      toast.error(err.response?.data?.message || "Ошибка загрузки деталей устройства");
      if (err.response?.status === 404) navigate("/devices", {replace: true});
    } finally {
      setIsLoading(false);
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [deviceId, navigate, fetchDeviceSchedules]); // fetchDevicePhotos убрали из зависимостей, т.к. он вызывается внутри

  // Функция загрузки фото для текущего устройства
  const fetchDevicePhotos = useCallback(async (page = 1, currentDeviceId) => {
    const targetDeviceId = currentDeviceId || deviceId; // Используем переданный ID или из useParams
    if (!targetDeviceId || (device && device.type !== 'camera')) return;
    setIsPhotosLoading(true);
    try {
        const response = await api.getDevicePhotos(targetDeviceId, { page, limit: PHOTOS_PER_DEVICE_PAGE, sort: 'newest' });
        setDevicePhotos(response.data.photos || []);
        setPhotosPagination({
            page: response.data.page,
            limit: response.data.limit,
            total: response.data.total,
            totalPages: response.data.total_pages,
        });
    } catch (error) {
        toast.error(`Не удалось загрузить фотографии для устройства.`);
        console.error("Ошибка загрузки фото устройства:", error);
    } finally {
        setIsPhotosLoading(false);
    }
  }, [deviceId, device, PHOTOS_PER_DEVICE_PAGE]); // Добавили device в зависимости


  useEffect(() => {
    fetchDeviceDetails();
    return () => {
        if (actualStatusInfo.timeoutId) clearTimeout(actualStatusInfo.timeoutId);
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps 
  }, [deviceId]); 

  // Загрузка фото при смене вкладки или устройства
  useEffect(() => {
    if (device?.type === 'camera' && activeTab === 'photos') {
        fetchDevicePhotos(1, device.id); // Передаем ID устройства явно
    }
  }, [device, activeTab, fetchDevicePhotos]);


  const handleRefreshActualStatus = async () => {
    if (isStatusLoading) return;
    setIsStatusLoading(true);
    setActualStatusInfo({ state: 'loading', message: 'Запрос статуса...' });
    try {
      const response = await api.sendDeviceCommand(deviceId, { command_type: 'getStatus' });
      const commandId = response.data?.command?.command_id;
      if (commandId) {
        pollDeviceStatus(commandId);
      } else {
        throw new Error("Не удалось получить command_id");
      }
    } catch (err) {
      toast.error(`Ошибка запроса статуса: ${err.response?.data?.message || err.message}`);
      setActualStatusInfo({ state: 'error_api', message: `Ошибка API: ${err.response?.data?.message || err.message}` });
      setIsStatusLoading(false);
    }
  };
  
  const handleActivateDeactivate = async () => {
    if (!device) return;
    const action = device.is_active ? api.deactivateDevice : api.activateDevice;
    const actionName = device.is_active ? 'деактивировано' : 'активировано';
    try {
      const response = await action(deviceId);
      setDevice(response.data.device); 
      toast.success(`Устройство успешно ${actionName}.`);
    } catch (err) {
      toast.error(`Ошибка ${actionName.slice(0, -1)}ии: ${err.response?.data?.message || err.message}`);
    }
  };

  const handleCommandParamChange = (paramName, value) => {
    setCommandParams(prev => ({ ...prev, [paramName]: value }));
  };

  const handleSendCommand = async (e) => {
    e.preventDefault();
    if (!selectedCommand || !device?.is_active) {
        toast.error("Выберите команду и убедитесь, что устройство активно.");
        return;
    }
    
    const currentCommandDef = availableCommands[selectedCommand];
    const processedParams = { ...commandParams };
    if (currentCommandDef) {
        currentCommandDef.parameters.forEach(param => {
            if (processedParams[param.name] !== undefined) {
                if (param.type === 'number') processedParams[param.name] = parseFloat(processedParams[param.name]);
                if (param.type === 'boolean') processedParams[param.name] = String(processedParams[param.name]).toLowerCase() === 'true';
            }
        });
    }

    try {
      await api.sendDeviceCommand(deviceId, { command_type: selectedCommand, parameters: processedParams });
      toast.success(`Команда "${selectedCommand}" отправлена устройству.`);
      setCommandParams({}); 
      // Обновление истории через 2 секунды
      setTimeout(async () => {
        setIsHistoryLoading(true);
        try {
            const historyRes = await api.getDeviceHistory(deviceId, { limit: 20 });
            setHistory(historyRes.data.operations || []);
        } catch (histErr) {
            console.error("Ошибка обновления истории после команды:", histErr);
        } finally {
             setIsHistoryLoading(false);
        }
      }, 2000); 
    } catch (err) {
      toast.error(`Ошибка отправки команды: ${err.response?.data?.message || err.message}`);
    }
  };

  const handleDeleteSchedule = async (scheduleId) => {
    if (window.confirm("Вы уверены, что хотите удалить это расписание?")) {
      try {
        await api.deleteDeviceSchedule(deviceId, scheduleId);
        toast.success("Расписание успешно удалено.");
        fetchDeviceSchedules();
      } catch (err) {
        toast.error(`Ошибка удаления расписания: ${err.response?.data?.message || err.message}`);
      }
    }
  };

  const renderScheduleDetailsText = (schedule) => {
     switch (schedule.schedule_type) {
      case 'sensor_periodic':
        return `Каждые ${schedule.interval} сек.`;
      case 'periodic':
        return `Каждые ${schedule.interval} мин. (Объем: ${schedule.volume !== null ? schedule.volume : 'N/A'} мл)`;
      case 'range':
        return (schedule.time_ranges || []).map(r => `${r.range} (Мощн: ${r.power}%)`).join('; ');
      case 'custom_times':
        return (schedule.custom_times || []).map(t => `${t.time} (Объем: ${t.volume} мл)`).join('; ');
      default:
        return 'N/A';
    }
  };

  const handlePhotoDeletedInModal = (deletedPhotoId) => {
    setDevicePhotos(prevPhotos => prevPhotos.filter(p => p.id !== deletedPhotoId));
    if (devicePhotos.length === 1 && photosPagination.page > 1) {
        fetchDevicePhotos(photosPagination.page - 1, device.id);
    } else {
        fetchDevicePhotos(photosPagination.page, device.id);
    }
  };


  if (isLoading && !device) return <div className="flex justify-center items-center h-64"><Spinner size="h-12 w-12" /> <p className="ml-4 text-xl">Загрузка данных устройства...</p></div>;
  if (error) return <div className="p-4 text-red-600 bg-red-100 rounded-md">Ошибка: {error}</div>;
  if (!device) return <div className="p-4 text-xl text-center">Устройство не найдено.</div>;

  const commandDefinition = selectedCommand ? availableCommands[selectedCommand] : null;

  return (
    <div className="p-4 md:p-6 space-y-6">
      <Link to="/devices" className="flex items-center text-primary hover:underline mb-4">
        <IconArrowLeft size={20} className="mr-1" />
        Назад к списку устройств
      </Link>

      <div className="bg-white dark:bg-gray-800 shadow-xl rounded-lg p-4 md:p-6">
        <div className="flex flex-col md:flex-row justify-between items-start md:items-center mb-4">
          <div>
            <h1 className="text-2xl md:text-3xl font-bold text-gray-900 dark:text-white">{device.name}</h1>
            <p className="text-sm text-gray-500 dark:text-gray-400">ID: {device.id}</p>
          </div>
          {canManage && (
            <div className="flex space-x-2 mt-4 md:mt-0">
              <Link
                to={`/devices/${deviceId}/edit`}
                className="bg-yellow-500 hover:bg-yellow-600 text-white font-medium py-2 px-3 rounded-md flex items-center transition-colors text-sm"
              >
                <IconEdit size={16} className="mr-1.5" /> Редактировать
              </Link>
              <button
                onClick={handleActivateDeactivate}
                className={`${
                  device.is_active ? 'bg-red-500 hover:bg-red-600' : 'bg-green-500 hover:bg-green-600'
                } text-white font-medium py-2 px-3 rounded-md flex items-center transition-colors text-sm`}
              >
                {device.is_active ? <IconPlayerStop size={16} className="mr-1.5" /> : <IconPlayerPlay size={16} className="mr-1.5" />}
                {device.is_active ? 'Деактивировать' : 'Активировать'}
              </button>
            </div>
          )}
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-x-6 gap-y-2 mb-6 text-sm">
          <div><strong className="text-gray-600 dark:text-gray-300">Тип:</strong> <span className="text-gray-800 dark:text-gray-100">{device.type}</span></div>
          <div><strong className="text-gray-600 dark:text-gray-300">Расположение:</strong> <span className="text-gray-800 dark:text-gray-100">{device.location}</span></div>
          <div><strong className="text-gray-600 dark:text-gray-300">Модуль:</strong> <span className="text-gray-800 dark:text-gray-100">{device.module}</span></div>
          <div>
            <strong className="text-gray-600 dark:text-gray-300">Активность:</strong> 
            <span className={`ml-2 px-2 inline-flex text-xs leading-5 font-semibold rounded-full ${
                device.is_active ? 'bg-green-100 text-green-800 dark:bg-green-700 dark:text-green-100' : 'bg-red-100 text-red-800 dark:bg-red-700 dark:text-red-100'
            }`}>
                {device.is_active ? 'Активно' : 'Неактивно'}
            </span>
          </div>
          <div><strong className="text-gray-600 dark:text-gray-300">Интерфейс:</strong> <span className="text-gray-800 dark:text-gray-100">{device.interface_type}</span></div>
          {device.performance !== null && <div><strong className="text-gray-600 dark:text-gray-300">Производительность:</strong> <span className="text-gray-800 dark:text-gray-100">{device.performance}</span></div>}
          {device.port !== null && <div><strong className="text-gray-600 dark:text-gray-300">Порт:</strong> <span className="text-gray-800 dark:text-gray-100">{device.port}</span></div>}
          <div><strong className="text-gray-600 dark:text-gray-300">Создано:</strong> <span className="text-gray-800 dark:text-gray-100">{new Date(device.createdAt).toLocaleString('ru-RU')}</span></div>
          <div><strong className="text-gray-600 dark:text-gray-300">Обновлено:</strong> <span className="text-gray-800 dark:text-gray-100">{new Date(device.updatedAt).toLocaleString('ru-RU')}</span></div>
        </div>

        {device.interface_config && Object.keys(device.interface_config).length > 0 && (
          <div className="mb-2">
            <h3 className="text-md font-semibold text-gray-700 dark:text-gray-200 mb-1">Конфигурация интерфейса:</h3>
            <pre className="bg-gray-100 dark:bg-gray-700 p-2.5 rounded-md text-xs overflow-x-auto">
              {JSON.stringify(device.interface_config, null, 2)}
            </pre>
          </div>
        )}
      </div>

      {/* Вкладки */}
      <div className="border-b border-gray-200 dark:border-gray-700">
        <nav className="-mb-px flex space-x-4 overflow-x-auto pb-px" aria-label="Tabs">
          <button
            onClick={() => setActiveTab('details')}
            className={`${
              activeTab === 'details'
                ? 'border-primary text-primary'
                : 'border-transparent text-gray-500 hover:text-gray-700 hover:border-gray-300 dark:text-gray-400 dark:hover:text-gray-200 dark:hover:border-gray-600'
            } whitespace-nowrap py-3 px-2 border-b-2 font-medium text-sm`}
          >
            Детали и Управление
          </button>
          <button
            onClick={() => setActiveTab('schedules')}
            className={`${
              activeTab === 'schedules'
                ? 'border-primary text-primary'
                : 'border-transparent text-gray-500 hover:text-gray-700 hover:border-gray-300 dark:text-gray-400 dark:hover:text-gray-200 dark:hover:border-gray-600'
            } whitespace-nowrap py-3 px-2 border-b-2 font-medium text-sm`}
          >
            Расписания
          </button>
          {device.type === 'camera' && (
            <button
              onClick={() => setActiveTab('photos')}
              className={`${
                activeTab === 'photos'
                  ? 'border-primary text-primary'
                  : 'border-transparent text-gray-500 hover:text-gray-700 hover:border-gray-300 dark:text-gray-400 dark:hover:text-gray-200 dark:hover:border-gray-600'
              } whitespace-nowrap py-3 px-2 border-b-2 font-medium text-sm flex items-center`}
            >
              <IconPhoto size={16} className="mr-1.5" /> Фотографии ({photosPagination.total || 0})
            </button>
          )}
          <button
            onClick={() => setActiveTab('history')}
            className={`${
              activeTab === 'history'
                ? 'border-primary text-primary'
                : 'border-transparent text-gray-500 hover:text-gray-700 hover:border-gray-300 dark:text-gray-400 dark:hover:text-gray-200 dark:hover:border-gray-600'
            } whitespace-nowrap py-3 px-2 border-b-2 font-medium text-sm`}
          >
            История операций
          </button>
        </nav>
      </div>


      {activeTab === 'details' && (
        <>
          <div className="bg-white dark:bg-gray-800 shadow-xl rounded-lg p-4 md:p-6">
            <div className="flex justify-between items-center mb-3">
              <h2 className="text-xl font-semibold text-gray-800 dark:text-gray-200">Актуальный статус устройства</h2>
              {canManage && device.is_active && (
                <button
                  onClick={handleRefreshActualStatus}
                  disabled={isStatusLoading}
                  className="bg-blue-500 hover:bg-blue-600 text-white font-medium py-1.5 px-3 rounded-md flex items-center transition-colors text-sm disabled:opacity-50"
                >
                  {isStatusLoading ? <Spinner size="h-4 w-4 mr-2" /> : <IconRefresh size={16} className="mr-2" />}
                  Обновить статус
                </button>
              )}
            </div>
            <div className="flex items-center mb-2">
                <DeviceStatusIndicator statusInfo={actualStatusInfo} />
                <span className="ml-2 text-sm text-gray-600 dark:text-gray-400">
                    {actualStatusInfo.message} 
                    {actualStatusInfo.timestamp && ` (Данные от: ${new Date(actualStatusInfo.timestamp).toLocaleString('ru-RU')})`}
                </span>
            </div>
            {actualStatusInfo.state === 'success' && actualStatusInfo.data && (
                 <pre className="bg-gray-100 dark:bg-gray-700 p-3 rounded-md text-xs overflow-x-auto mt-2">
                    {JSON.stringify(actualStatusInfo.data, null, 2)}
                 </pre>
            )}
            {lastKnownStatus && (
                <div className="mt-4 pt-4 border-t border-gray-200 dark:border-gray-700">
                    <h3 className="text-md font-semibold text-gray-700 dark:text-gray-300 mb-1">Последний известный статус (из БД):</h3>
                    <p className="text-xs text-gray-500 dark:text-gray-400 mb-1">Время записи: {new Date(lastKnownStatus.timestamp).toLocaleString('ru-RU')}</p>
                    <pre className="bg-gray-100 dark:bg-gray-700 p-2 rounded-md text-xs overflow-x-auto">
                        {JSON.stringify(lastKnownStatus.status, null, 2)}
                    </pre>
                </div>
            )}
          </div>

          {canManage && device.is_active && Object.keys(availableCommands).length > 0 && (
            <div className="bg-white dark:bg-gray-800 shadow-xl rounded-lg p-4 md:p-6">
              <h2 className="text-xl font-semibold text-gray-800 dark:text-gray-200 mb-4 flex items-center">
                <IconTerminal2 size={24} className="mr-2 text-primary" /> Тестирование команд
              </h2>
                <form onSubmit={handleSendCommand} className="space-y-4">
                  <div>
                    <label htmlFor="commandSelect" className="block text-sm font-medium text-gray-700 dark:text-gray-300">Выберите команду:</label>
                    <select
                      id="commandSelect"
                      value={selectedCommand}
                      onChange={(e) => {
                        setSelectedCommand(e.target.value);
                        setCommandParams({}); 
                      }}
                      className="mt-1 block w-full form-select"
                    >
                      <option value="">-- Выберите команду --</option>
                      {Object.entries(availableCommands).map(([cmdName, cmdDef]) => (
                        <option key={cmdName} value={cmdName}>{cmdName} - {cmdDef.description.substring(0,50)}...</option>
                      ))}
                    </select>
                  </div>

                  {commandDefinition && commandDefinition.parameters.length > 0 && (
                    <div className="space-y-3 p-3 border border-gray-200 dark:border-gray-700 rounded-md">
                      <h3 className="text-md font-medium text-gray-700 dark:text-gray-300">Параметры команды:</h3>
                      {commandDefinition.parameters.map(param => (
                        <div key={param.name}>
                          <label htmlFor={`param-${param.name}`} className="block text-xs font-medium text-gray-700 dark:text-gray-400">
                            {param.description || param.name} ({param.type}){param.required ? <span className="text-red-500">*</span> : ''}
                          </label>
                           {param.type === 'boolean' ? (
                            <select
                                id={`param-${param.name}`}
                                value={commandParams[param.name] === undefined ? (param.default !== undefined ? String(param.default) : '') : String(commandParams[param.name])}
                                onChange={(e) => handleCommandParamChange(param.name, e.target.value)}
                                className="mt-1 block w-full form-select"
                            >
                                <option value="">{param.required ? 'Выберите...' : (param.default !== undefined ? `По умолч.: ${String(param.default)}` : 'Не указано')}</option>
                                <option value="true">Да (true)</option>
                                <option value="false">Нет (false)</option>
                            </select>
                           ) : (
                            <input
                                type={param.type === 'number' ? 'number' : 'text'}
                                id={`param-${param.name}`}
                                value={commandParams[param.name] === undefined ? (param.default !== undefined ? param.default : '') : commandParams[param.name]}
                                onChange={(e) => handleCommandParamChange(param.name, e.target.value)}
                                required={param.required}
                                step={param.type === 'number' ? 'any' : undefined}
                                className="mt-1 block w-full form-input"
                                placeholder={param.default !== undefined ? `По умолчанию: ${param.default}` : (param.description || '')}
                            />
                           )}
                        </div>
                      ))}
                    </div>
                  )}
                  <button
                    type="submit"
                    disabled={!selectedCommand || !device.is_active || isStatusLoading}
                    className="w-full bg-primary hover:bg-primary-dark text-white font-medium py-2 px-4 rounded-md flex items-center justify-center transition-colors disabled:opacity-50"
                  >
                    <IconSend size={18} className="mr-2" /> Отправить команду
                  </button>
                </form>
            </div>
          )}
        </>
      )}

      {activeTab === 'schedules' && (
        <div className="bg-white dark:bg-gray-800 shadow-xl rounded-lg p-4 md:p-6">
            <div className="flex justify-between items-center mb-4">
            <h2 className="text-xl font-semibold text-gray-800 dark:text-gray-200 flex items-center">
                <IconClockHour4 size={22} className="mr-2 text-primary"/> Расписания устройства
            </h2>
            {canManage && (
                <button
                onClick={() => setIsScheduleFormVisible(true)}
                className="bg-teal-500 hover:bg-teal-600 text-white font-medium py-1.5 px-3 rounded-md flex items-center transition-colors text-sm"
                >
                <IconCalendarPlus size={16} className="mr-2" /> Добавить расписание
                </button>
            )}
            </div>
            {isSchedulesLoading ? <Spinner /> : schedules.length === 0 ? (
            <p className="text-gray-500 dark:text-gray-400">Для этого устройства нет расписаний.</p>
            ) : (
            <ul className="space-y-3">
                {schedules.map(sch => (
                <li key={sch.id} className="p-3 bg-gray-50 dark:bg-gray-700 rounded-md border border-gray-200 dark:border-gray-600 flex justify-between items-start">
                    <div>
                    <p className="text-sm font-medium text-gray-800 dark:text-gray-100">{sch.schedule_type}</p>
                    <p className="text-xs text-gray-600 dark:text-gray-400 mt-0.5">{renderScheduleDetailsText(sch)}</p>
                    <p className="text-xs text-gray-400 dark:text-gray-500 mt-1">Создано: {new Date(sch.createdAt).toLocaleString('ru-RU')}</p>
                    </div>
                    {canManage && (
                    <button onClick={() => handleDeleteSchedule(sch.id)} className="text-red-500 hover:text-red-700 p-1" title="Удалить расписание">
                        <IconTrashFilled size={18} />
                    </button>
                    )}
                </li>
                ))}
            </ul>
            )}
        </div>
      )}
      
      {activeTab === 'photos' && device.type === 'camera' && (
        <div className="bg-white dark:bg-gray-800 shadow-xl rounded-lg p-4 md:p-6">
            <div className="flex justify-between items-center mb-4">
                <h2 className="text-xl font-semibold text-gray-800 dark:text-gray-200">Фотографии с этой камеры</h2>
                <button onClick={() => fetchDevicePhotos(1, device.id)} disabled={isPhotosLoading} className="p-1 text-blue-500 hover:text-blue-700" title="Обновить фото">
                    {isPhotosLoading ? <Spinner size="h-5 w-5" /> : <IconRefresh size={20} />}
                </button>
            </div>
            
            {isPhotosLoading && devicePhotos.length === 0 ? (
                <div className="flex justify-center items-center h-40"><Spinner /> <p className="ml-2">Загрузка фото...</p></div>
            ) : devicePhotos.length === 0 ? (
                <p className="text-gray-500 dark:text-gray-400 text-center py-5">Для этой камеры нет фотографий.</p>
            ) : (
                <>
                    <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-3 lg:grid-cols-4 gap-3">
                        {devicePhotos.map(photo => (
                             <div 
                                key={photo.id} 
                                className="aspect-[4/3] bg-gray-200 dark:bg-gray-700 rounded-md overflow-hidden shadow-sm hover:shadow-lg transition-shadow duration-150 cursor-pointer group relative"
                                onClick={() => setSelectedPhotoForModal(photo)}
                              >
                                <img 
                                  src={api.getPhotoThumbnailUrl(photo.id)} 
                                  alt={photo.description || `Фото от ${new Date(photo.timestamp).toLocaleDateString()}`} 
                                  className="w-full h-full object-cover"
                                  loading="lazy"
                                />
                                <div className="absolute inset-0 bg-black bg-opacity-0 group-hover:bg-opacity-30 transition-opacity duration-150 flex flex-col justify-end p-1.5">
                                  <p className="text-xs text-white opacity-0 group-hover:opacity-100 transition-opacity duration-150">
                                    {new Date(photo.timestamp).toLocaleString('ru-RU', { day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit' })}
                                  </p>
                                </div>
                              </div>
                        ))}
                    </div>
                    {photosPagination.totalPages > 1 && (
                        <div className="mt-6 flex justify-center items-center space-x-2">
                        <button onClick={() => fetchDevicePhotos(photosPagination.page - 1, device.id)} disabled={photosPagination.page <= 1 || isPhotosLoading} className="px-3 py-1 border border-gray-300 dark:border-gray-600 rounded-md text-sm hover:bg-gray-100 dark:hover:bg-gray-700 disabled:opacity-50">
                            Назад
                        </button>
                        <span className="text-sm text-gray-700 dark:text-gray-300">
                            Стр. {photosPagination.page} из {photosPagination.totalPages} (Всего: {photosPagination.total})
                        </span>
                        <button onClick={() => fetchDevicePhotos(photosPagination.page + 1, device.id)} disabled={photosPagination.page >= photosPagination.totalPages || isPhotosLoading} className="px-3 py-1 border border-gray-300 dark:border-gray-600 rounded-md text-sm hover:bg-gray-100 dark:hover:bg-gray-700 disabled:opacity-50">
                            Вперед
                        </button>
                        </div>
                    )}
                </>
            )}
        </div>
      )}


      {activeTab === 'history' && (
        <div className="bg-white dark:bg-gray-800 shadow-xl rounded-lg p-4 md:p-6">
            <h2 className="text-xl font-semibold text-gray-800 dark:text-gray-200 mb-4">История операций</h2>
            {isHistoryLoading ? <Spinner /> : history.length === 0 ? (
            <p className="text-gray-500 dark:text-gray-400">История операций пуста.</p>
            ) : (
            <div className="overflow-x-auto">
                <table className="min-w-full divide-y divide-gray-200 dark:divide-gray-700">
                <thead className="bg-gray-50 dark:bg-gray-700">
                    <tr>
                    <th className="px-4 py-2 text-left text-xs font-medium text-gray-500 dark:text-gray-300 uppercase">Время</th>
                    <th className="px-4 py-2 text-left text-xs font-medium text-gray-500 dark:text-gray-300 uppercase">Операция</th>
                    <th className="px-4 py-2 text-left text-xs font-medium text-gray-500 dark:text-gray-300 uppercase">Параметры</th>
                    <th className="px-4 py-2 text-left text-xs font-medium text-gray-500 dark:text-gray-300 uppercase">Успех</th>
                    <th className="px-4 py-2 text-left text-xs font-medium text-gray-500 dark:text-gray-300 uppercase">Данные статуса</th>
                    </tr>
                </thead>
                <tbody className="bg-white dark:bg-gray-800 divide-y divide-gray-200 dark:divide-gray-700">
                    {history.map(op => (
                    <tr key={op.id}>
                        <td className="px-4 py-2 whitespace-nowrap text-xs text-gray-500 dark:text-gray-400">{new Date(op.timestamp).toLocaleString('ru-RU')}</td>
                        <td className="px-4 py-2 whitespace-nowrap text-xs text-gray-700 dark:text-gray-200">{op.operation_type}</td>
                        <td className="px-4 py-2 whitespace-nowrap text-xs">
                            <pre className="max-w-xs overflow-x-auto text-gray-600 dark:text-gray-300 text-[11px]">{JSON.stringify(op.parameters, null, 1)}</pre>
                        </td>
                        <td className="px-4 py-2 whitespace-nowrap text-xs">
                        <span className={op.success ? 'text-green-600 dark:text-green-400' : 'text-red-600 dark:text-red-400'}>
                            {op.success ? 'Да' : 'Нет'}
                        </span>
                        </td>
                        <td className="px-4 py-2 whitespace-nowrap text-xs">
                            <pre className="max-w-xs overflow-x-auto text-gray-600 dark:text-gray-300 text-[11px]">{op.status_data ? JSON.stringify(op.status_data, null, 1) : '-'}</pre>
                        </td>
                    </tr>
                    ))}
                </tbody>
                </table>
            </div>
            )}
        </div>
      )}
      
      {isScheduleFormVisible && device && (
        <ScheduleFormModal 
          device={device} 
          onClose={() => setIsScheduleFormVisible(false)} 
          onScheduleCreated={() => { fetchDeviceSchedules(); }} 
        />
      )}
      {selectedPhotoForModal && (
        <PhotoDetailModal
            photoId={selectedPhotoForModal.id}
            isOpen={!!selectedPhotoForModal}
            onClose={() => setSelectedPhotoForModal(null)}
            onPhotoDeleted={handlePhotoDeletedInModal}
        />
      )}
    </div>
  );
};

export default DeviceDetailPage;