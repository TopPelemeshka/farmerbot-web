// src/pages/devices/DeviceDetailPage.jsx
import React, { useState, useEffect, useCallback } from 'react';
import { useParams, Link, useNavigate } from 'react-router-dom';
import { toast } from 'react-hot-toast';
import useAuthStore from '../../store/authStore';
import * as api from '../../services/api';
import Spinner from '../../components/Spinner';
import DeviceStatusIndicator from '../../components/DeviceStatusIndicator.jsx';
import { IconArrowLeft, IconEdit, IconPlayerPlay, IconPlayerStop, IconTerminal2, IconRefresh, IconSend } from '@tabler/icons-react';

const POLLING_INTERVAL = 3000;
const MAX_POLLING_ATTEMPTS = 7;

const DeviceDetailPage = () => {
  const { id: deviceId } = useParams();
  const [device, setDevice] = useState(null);
  const [lastKnownStatus, setLastKnownStatus] = useState(null);
  const [history, setHistory] = useState([]);
  const [availableCommands, setAvailableCommands] = useState({});
  const [selectedCommand, setSelectedCommand] = useState('');
  const [commandParams, setCommandParams] = useState({});
  const [isLoading, setIsLoading] = useState(true);
  const [isStatusLoading, setIsStatusLoading] = useState(false); // Для кнопки "Обновить статус"
  const [isHistoryLoading, setIsHistoryLoading] = useState(false);
  const [isCommandsLoading, setIsCommandsLoading] = useState(false);
  const [error, setError] = useState(null);
  
  // Состояние для актуального статуса, аналогично списку
  const [actualStatusInfo, setActualStatusInfo] = useState({ state: 'idle', message: 'Нажмите "Обновить статус"' });

  const user = useAuthStore((state) => state.user);
  const navigate = useNavigate();
  const canManage = user?.role === 'admin' || user?.role === 'management';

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
        setIsStatusLoading(false); // Загрузка завершена
      } else {
        const timeoutId = setTimeout(() => pollDeviceStatus(currentCommandId, attempt + 1), POLLING_INTERVAL);
        // Сохраняем timeoutId для возможной очистки
        setActualStatusInfo(prev => ({ ...prev, timeoutId }));
      }
    } catch (err) {
      setActualStatusInfo({ state: 'error_api', message: `Ошибка API при проверке: ${err.message}` });
      setIsStatusLoading(false);
    }
  }, [deviceId]);

  const fetchDeviceDetails = useCallback(async () => {
    setIsLoading(true);
    setError(null);
    try {
      const [deviceRes, statusRes, historyRes, commandsRes] = await Promise.allSettled([
        api.getDeviceById(deviceId),
        api.getDeviceStatus(deviceId), // Последний известный статус
        api.getDeviceHistory(deviceId, { limit: 20 }),
        api.getAvailableCommands(deviceId)
      ]);

      if (deviceRes.status === 'fulfilled') setDevice(deviceRes.value.data);
      else throw deviceRes.reason;

      if (statusRes.status === 'fulfilled') setLastKnownStatus(statusRes.value.data);
      else if (statusRes.reason.response?.status !== 404) console.warn("Ошибка загрузки последнего статуса:", statusRes.reason);

      if (historyRes.status === 'fulfilled') setHistory(historyRes.value.data.operations || []);
      else console.warn("Ошибка загрузки истории:", historyRes.reason);
      
      if (commandsRes.status === 'fulfilled') setAvailableCommands(commandsRes.value.data || {});
      else console.warn("Ошибка загрузки доступных команд:", commandsRes.reason);

    } catch (err) {
      console.error("Ошибка загрузки деталей устройства:", err);
      setError(err.response?.data?.message || err.message || "Не удалось загрузить детали устройства.");
      toast.error(err.response?.data?.message || "Ошибка загрузки деталей устройства");
      if (err.response?.status === 404) navigate("/devices", {replace: true}); // Если устройство не найдено
    } finally {
      setIsLoading(false);
    }
  }, [deviceId, navigate]);

  useEffect(() => {
    fetchDeviceDetails();
    // Очистка таймаута при размонтировании
    return () => {
        if (actualStatusInfo.timeoutId) clearTimeout(actualStatusInfo.timeoutId);
    }
  }, [fetchDeviceDetails, actualStatusInfo.timeoutId]);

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
      setDevice(response.data.device); // Обновляем данные устройства из ответа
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
    
    // Преобразование параметров к нужным типам (упрощенно)
    const currentCommandDef = availableCommands[selectedCommand];
    const processedParams = { ...commandParams };
    if (currentCommandDef) {
        currentCommandDef.parameters.forEach(param => {
            if (processedParams[param.name] !== undefined) {
                if (param.type === 'number') processedParams[param.name] = parseFloat(processedParams[param.name]);
                if (param.type === 'boolean') processedParams[param.name] = processedParams[param.name] === 'true' || processedParams[param.name] === true;
            }
        });
    }

    try {
      await api.sendDeviceCommand(deviceId, { command_type: selectedCommand, parameters: processedParams });
      toast.success(`Команда "${selectedCommand}" отправлена устройству.`);
      setCommandParams({}); // Сброс параметров
      // Можно добавить задержку и обновить историю
      setTimeout(async () => {
        setIsHistoryLoading(true);
        const historyRes = await api.getDeviceHistory(deviceId, { limit: 20 });
        setHistory(historyRes.data.operations || []);
        setIsHistoryLoading(false);
      }, 2000); // Обновить историю через 2 сек
    } catch (err) {
      toast.error(`Ошибка отправки команды: ${err.response?.data?.message || err.message}`);
    }
  };

  if (isLoading) return <div className="flex justify-center items-center h-64"><Spinner size="h-12 w-12" /> <p className="ml-4 text-xl">Загрузка данных устройства...</p></div>;
  if (error) return <div className="p-4 text-red-600 bg-red-100 rounded-md">Ошибка: {error}</div>;
  if (!device) return <div className="p-4 text-xl text-center">Устройство не найдено.</div>;

  const commandDefinition = selectedCommand ? availableCommands[selectedCommand] : null;

  return (
    <div className="p-6 space-y-6">
      <Link to="/devices" className="flex items-center text-primary hover:underline mb-4">
        <IconArrowLeft size={20} className="mr-1" />
        Назад к списку устройств
      </Link>

      <div className="bg-white dark:bg-gray-800 shadow-xl rounded-lg p-6">
        <div className="flex flex-col md:flex-row justify-between items-start md:items-center mb-4">
          <div>
            <h1 className="text-3xl font-bold text-gray-900 dark:text-white">{device.name}</h1>
            <p className="text-sm text-gray-500 dark:text-gray-400">ID: {device.id}</p>
          </div>
          {canManage && (
            <div className="flex space-x-2 mt-4 md:mt-0">
              <Link
                to={`/devices/${deviceId}/edit`}
                className="bg-yellow-500 hover:bg-yellow-600 text-white font-medium py-2 px-4 rounded-md flex items-center transition-colors"
              >
                <IconEdit size={18} className="mr-2" /> Редактировать
              </Link>
              <button
                onClick={handleActivateDeactivate}
                className={`${
                  device.is_active ? 'bg-red-500 hover:bg-red-600' : 'bg-green-500 hover:bg-green-600'
                } text-white font-medium py-2 px-4 rounded-md flex items-center transition-colors`}
              >
                {device.is_active ? <IconPlayerStop size={18} className="mr-2" /> : <IconPlayerPlay size={18} className="mr-2" />}
                {device.is_active ? 'Деактивировать' : 'Активировать'}
              </button>
            </div>
          )}
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-6 mb-6">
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
          <div className="mb-6">
            <h3 className="text-lg font-semibold text-gray-700 dark:text-gray-200 mb-2">Конфигурация интерфейса:</h3>
            <pre className="bg-gray-100 dark:bg-gray-700 p-3 rounded-md text-xs overflow-x-auto">
              {JSON.stringify(device.interface_config, null, 2)}
            </pre>
          </div>
        )}
      </div>

      {/* Актуальный статус */}
      <div className="bg-white dark:bg-gray-800 shadow-xl rounded-lg p-6">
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
         {/* Последний известный статус (из /api/devices/:id/status) */}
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

      {/* Панель тестирования команд */}
      {canManage && device.is_active && Object.keys(availableCommands).length > 0 && (
        <div className="bg-white dark:bg-gray-800 shadow-xl rounded-lg p-6">
          <h2 className="text-xl font-semibold text-gray-800 dark:text-gray-200 mb-4 flex items-center">
            <IconTerminal2 size={24} className="mr-2 text-primary" /> Тестирование команд
          </h2>
          {isCommandsLoading ? <Spinner /> : (
            <form onSubmit={handleSendCommand} className="space-y-4">
              <div>
                <label htmlFor="commandSelect" className="block text-sm font-medium text-gray-700 dark:text-gray-300">Выберите команду:</label>
                <select
                  id="commandSelect"
                  value={selectedCommand}
                  onChange={(e) => {
                    setSelectedCommand(e.target.value);
                    setCommandParams({}); // Сбрасываем параметры при смене команды
                  }}
                  className="mt-1 block w-full pl-3 pr-10 py-2 text-base border-gray-300 dark:border-gray-600 dark:bg-gray-700 focus:outline-none focus:ring-primary-light focus:border-primary-light sm:text-sm rounded-md"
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
                        {param.name} ({param.type}){param.required ? '*' : ''}
                        {param.description && <span className="text-gray-500 dark:text-gray-500 text-xs ml-1"> - {param.description}</span>}
                      </label>
                       {param.type === 'boolean' ? (
                        <select
                            id={`param-${param.name}`}
                            value={commandParams[param.name] === undefined ? (param.default !== undefined ? String(param.default) : '') : String(commandParams[param.name])}
                            onChange={(e) => handleCommandParamChange(param.name, e.target.value === 'true')}
                            className="mt-1 block w-full pl-3 pr-10 py-2 text-base border-gray-300 dark:border-gray-600 dark:bg-gray-700 focus:outline-none focus:ring-primary-light focus:border-primary-light sm:text-sm rounded-md"
                        >
                            <option value="">{param.required ? 'Выберите...' : '(не указано)'}</option>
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
                            className="mt-1 block w-full px-3 py-2 border border-gray-300 dark:border-gray-600 dark:bg-gray-700 rounded-md shadow-sm focus:outline-none focus:ring-primary-light focus:border-primary-light sm:text-sm"
                            placeholder={param.default !== undefined ? `По умолчанию: ${param.default}` : ''}
                        />
                       )}
                    </div>
                  ))}
                </div>
              )}
              <button
                type="submit"
                disabled={!selectedCommand || !device.is_active}
                className="w-full bg-primary hover:bg-primary-dark text-white font-medium py-2 px-4 rounded-md flex items-center justify-center transition-colors disabled:opacity-50"
              >
                <IconSend size={18} className="mr-2" /> Отправить команду
              </button>
            </form>
          )}
        </div>
      )}

      {/* История операций */}
      <div className="bg-white dark:bg-gray-800 shadow-xl rounded-lg p-6">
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
                        <pre className="max-w-xs overflow-x-auto text-gray-600 dark:text-gray-300">{JSON.stringify(op.parameters, null, 1)}</pre>
                    </td>
                    <td className="px-4 py-2 whitespace-nowrap text-xs">
                      <span className={op.success ? 'text-green-600 dark:text-green-400' : 'text-red-600 dark:text-red-400'}>
                        {op.success ? 'Да' : 'Нет'}
                      </span>
                    </td>
                    <td className="px-4 py-2 whitespace-nowrap text-xs">
                        <pre className="max-w-xs overflow-x-auto text-gray-600 dark:text-gray-300">{op.status_data ? JSON.stringify(op.status_data, null, 1) : '-'}</pre>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
        {/* Пагинация для истории (если записей много, здесь не реализована для краткости) */}
      </div>
    </div>
  );
};

export default DeviceDetailPage;