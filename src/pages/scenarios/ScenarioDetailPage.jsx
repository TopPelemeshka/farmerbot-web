// src/pages/scenarios/ScenarioDetailPage.jsx
import React, { useState, useEffect, useCallback } from 'react';
import { useParams, Link, useNavigate } from 'react-router-dom';
import { toast } from 'react-hot-toast';
import * as api from '../../services/api';
import useAuthStore from '../../store/authStore';
import Spinner from '../../components/Spinner';
import {
  IconArrowLeft, IconEdit, IconPlayerPlay, IconPlayerStop, IconCircleCheck, IconCircleX,
  IconClockHour4, IconAlertTriangle, IconRun, IconListDetails,
  IconLogicAnd, IconLogicOr, IconDeviceAnalytics, IconAlarm, IconRepeat, IconCode, IconHourglassHigh,
} from '@tabler/icons-react';

// Компонент для рекурсивного отображения условий (как и раньше, но можно улучшить отступами)
const ConditionItem = ({ condition, level = 0, allDevices = [] }) => {
  const indentStyle = { paddingLeft: `${level * 20}px` };
  const deviceName = (deviceId) => {
    const device = allDevices.find(d => d.id === deviceId);
    return device ? `${device.name} (ID: ${deviceId})` : `Неизвестное устройство (ID: ${deviceId})`;
  };

  if (condition.operator === 'AND' || condition.operator === 'OR') {
    return (
      <div style={indentStyle} className="my-1 p-2 border-l-2 border-gray-300 dark:border-gray-600 first:border-l-0 first:pl-0">
        <div className="flex items-center font-semibold text-gray-700 dark:text-gray-200">
          {condition.operator === 'AND' ? <IconLogicAnd className="mr-1 text-blue-500" /> : <IconLogicOr className="mr-1 text-purple-500" />}
          {condition.operator === 'AND' ? "И (Все условия)" : "ИЛИ (Любое из условий)"}
        </div>
        {(condition.conditions || []).map((subCond, index) => (
          <ConditionItem key={subCond.client_id || index} condition={subCond} level={level + 1} allDevices={allDevices}/>
        ))}
      </div>
    );
  }

  let icon, text;
  switch (condition.type) {
    case 'device_data':
      icon = <IconDeviceAnalytics className="mr-1 text-teal-500" />;
      text = `Данные устройства "${deviceName(condition.device_id)}": поле "${condition.data_field}" ${condition.operator} ${JSON.stringify(condition.value)}`;
      break;
    case 'time':
      icon = <IconAlarm className="mr-1 text-indigo-500" />;
      text = `Время: ${condition.time_operator === 'at' ? 'В' : condition.time_operator === 'before' ? 'До' : 'После'} ${condition.time_value}${condition.days_of_week && condition.days_of_week.length > 0 ? ` (Дни: ${condition.days_of_week.join(',')})` : ''}`;
      break;
    case 'interval':
      icon = <IconRepeat className="mr-1 text-orange-500" />;
      text = `Интервал: Каждые ${condition.interval_minutes} мин.`;
      break;
    default:
      icon = <IconAlertTriangle className="mr-1 text-red-500" />;
      text = `Неизвестное условие: ${condition.type}`;
  }

  return (
    <div style={indentStyle} className="flex items-center text-sm text-gray-600 dark:text-gray-400 my-1 py-1">
      {icon} {text}
    </div>
  );
};

// Компонент для отображения действия
const ActionItem = ({ action, index, allDevices = [] }) => {
  let icon, text;
  const deviceName = (deviceId) => {
    const device = allDevices.find(d => d.id === deviceId);
    return device ? `${device.name} (ID: ${deviceId})` : `Неизвестное устройство (ID: ${deviceId})`;
  };

  switch (action.type) {
    case 'command':
      icon = <IconCode className="mr-2 text-green-500 flex-shrink-0" />;
      text = `Команда для устройства "${deviceName(action.device_id)}": ${action.command_type}`;
      if (action.parameters && Object.keys(action.parameters).length > 0) {
        text += ` с параметрами: ${JSON.stringify(action.parameters)}`;
      }
      break;
    case 'delay':
      icon = <IconHourglassHigh className="mr-2 text-yellow-500 flex-shrink-0" />;
      text = `Задержка: ${action.duration_seconds} сек.`;
      break;
    default:
      icon = <IconAlertTriangle className="mr-2 text-red-500 flex-shrink-0" />;
      text = `Неизвестное действие: ${action.type}`;
  }
  return (
    <li className="flex items-start py-2 border-b border-gray-200 dark:border-gray-700 last:border-b-0">
      <span className="mr-2 text-gray-500 dark:text-gray-400">{index + 1}.</span>
      {icon}
      <span className="text-sm text-gray-700 dark:text-gray-300 whitespace-pre-wrap">{text}</span>
    </li>
  );
};


const ScenarioDetailPage = () => {
  const { id: scenarioId } = useParams();
  const [scenario, setScenario] = useState(null);
  const [allDevices, setAllDevices] = useState([]); // Для имен устройств
  const [isLoading, setIsLoading] = useState(true);
  const user = useAuthStore((state) => state.user);
  const navigate = useNavigate();
  const canManage = user?.role === 'admin' || user?.role === 'management';

  const fetchScenarioAndDevices = useCallback(async () => {
    setIsLoading(true);
    try {
      const [scenarioResponse, devicesResponse] = await Promise.all([
        api.getScenarioById(scenarioId),
        api.getDevices() // Получаем все устройства для отображения имен
      ]);
      setScenario(scenarioResponse.data);
      setAllDevices(devicesResponse.data || []);
    } catch (error) {
      toast.error('Ошибка загрузки данных сценария или устройств.');
      console.error("Ошибка загрузки:", error);
      if (error.response?.status === 404 && error.config.url.includes('/scenarios/')) {
         navigate('/scenarios'); // Если сценарий не найден
      }
    } finally {
      setIsLoading(false);
    }
  }, [scenarioId, navigate]);

  useEffect(() => {
    fetchScenarioAndDevices();
  }, [fetchScenarioAndDevices]);

  const handleActivateDeactivate = async () => {
    if (!scenario) return;
    const action = scenario.is_active ? api.deactivateScenario : api.activateScenario;
    const actionName = scenario.is_active ? 'деактивирован' : 'активирован';
    try {
      const response = await action(scenario.id);
      setScenario(response.data.scenario); 
      toast.success(`Сценарий успешно ${actionName}.`);
    } catch (err) {
      toast.error(`Ошибка ${actionName.slice(0, -1)}ии сценария: ${err.response?.data?.message || err.message}`);
    }
  };
  
  const ExecutionStatusIcon = ({ status }) => {
    switch (status) {
      case 'idle': return <IconClockHour4 size={18} className="text-gray-500 dark:text-gray-400" title="Ожидание" />;
      case 'triggered': return <IconAlertTriangle size={18} className="text-yellow-500 dark:text-yellow-400" title="Сработал триггер" />;
      case 'running': return <IconRun size={18} className="text-blue-500 dark:text-blue-400 animate-pulse" title="Выполняется" />;
      case 'delayed': return <IconClockHour4 size={18} className="text-orange-500 dark:text-orange-400" title="Задержка" />;
      case 'failed': return <IconCircleX size={18} className="text-red-500 dark:text-red-400" title="Ошибка выполнения" />;
      default: return <IconListDetails size={18} className="text-gray-400 dark:text-gray-500" title={status} />;
    }
  };

  if (isLoading) return <div className="flex justify-center items-center h-64"><Spinner size="h-12 w-12" /><p className="ml-4 text-xl">Загрузка сценария...</p></div>;
  if (!scenario) return <div className="p-4 text-xl text-center">Сценарий не найден.</div>;

  return (
    <div className="p-4 md:p-6 space-y-6">
      <Link to="/scenarios" className="flex items-center text-primary hover:underline mb-4">
        <IconArrowLeft size={20} className="mr-1" />
        Назад к списку сценариев
      </Link>

      <div className="bg-white dark:bg-gray-800 shadow-xl rounded-lg p-4 md:p-6">
        <div className="flex flex-col md:flex-row justify-between items-start md:items-center mb-4">
          <div>
            <h1 className="text-2xl md:text-3xl font-bold text-gray-900 dark:text-white">{scenario.name}</h1>
            <p className="text-sm text-gray-500 dark:text-gray-400">ID: {scenario.id}</p>
          </div>
          {canManage && (
            <div className="flex space-x-2 mt-4 md:mt-0">
              <Link
                to={`/scenarios/${scenarioId}/edit`}
                className="bg-yellow-500 hover:bg-yellow-600 text-white font-medium py-2 px-3 rounded-md flex items-center transition-colors text-sm"
              >
                <IconEdit size={16} className="mr-1.5" /> Редактировать
              </Link>
              <button
                onClick={handleActivateDeactivate}
                className={`${
                  scenario.is_active ? 'bg-red-500 hover:bg-red-600' : 'bg-green-500 hover:bg-green-600'
                } text-white font-medium py-2 px-3 rounded-md flex items-center transition-colors text-sm`}
              >
                {scenario.is_active ? <IconPlayerStop size={16} className="mr-1.5" /> : <IconPlayerPlay size={16} className="mr-1.5" />}
                {scenario.is_active ? 'Деактивировать' : 'Активировать'}
              </button>
            </div>
          )}
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-x-6 gap-y-4 mb-6 text-sm">
          <div><strong className="text-gray-600 dark:text-gray-300">Описание:</strong> 
            <p className="text-gray-800 dark:text-gray-100 whitespace-pre-wrap break-words mt-0.5">{scenario.description || '-'}</p>
          </div>
          <div>
            <strong className="text-gray-600 dark:text-gray-300">Активен:</strong> 
            {scenario.is_active ? <IconCircleCheck size={18} className="ml-2 inline text-green-500" /> : <IconCircleX size={18} className="ml-2 inline text-red-500" />}
          </div>
          <div>
            <strong className="text-gray-600 dark:text-gray-300">Статус выполнения:</strong> 
            <span className="ml-2 inline-flex items-center text-gray-800 dark:text-gray-100 capitalize">
                <ExecutionStatusIcon status={scenario.execution_status}/> <span className="ml-1">{scenario.execution_status}</span>
            </span>
          </div>
          {scenario.error_message && <div><strong className="text-red-500 dark:text-red-400">Сообщение об ошибке:</strong> <p className="text-red-700 dark:text-red-300 whitespace-pre-wrap break-words mt-0.5">{scenario.error_message}</p></div>}
          <div><strong className="text-gray-600 dark:text-gray-300">Последнее срабатывание:</strong> <span className="text-gray-800 dark:text-gray-100">{scenario.last_triggered_at ? new Date(scenario.last_triggered_at).toLocaleString('ru-RU') : '-'}</span></div>
          <div><strong className="text-gray-600 dark:text-gray-300">Последнее выполнение:</strong> <span className="text-gray-800 dark:text-gray-100">{scenario.last_executed_at ? new Date(scenario.last_executed_at).toLocaleString('ru-RU') : '-'}</span></div>
           {scenario.resume_at && <div><strong className="text-gray-600 dark:text-gray-300">Возобновление в:</strong> <span className="text-gray-800 dark:text-gray-100">{new Date(scenario.resume_at).toLocaleString('ru-RU')}</span></div>}
          {scenario.current_action_index !== null && <div><strong className="text-gray-600 dark:text-gray-300">Текущий шаг действия:</strong> <span className="text-gray-800 dark:text-gray-100">{scenario.current_action_index + 1}</span></div>}
          <div><strong className="text-gray-600 dark:text-gray-300">Создан:</strong> <span className="text-gray-800 dark:text-gray-100">{new Date(scenario.createdAt).toLocaleString('ru-RU')}</span></div>
          <div><strong className="text-gray-600 dark:text-gray-300">Обновлен:</strong> <span className="text-gray-800 dark:text-gray-100">{new Date(scenario.updatedAt).toLocaleString('ru-RU')}</span></div>
        </div>
      </div>

      <div className="bg-white dark:bg-gray-800 shadow-xl rounded-lg p-4 md:p-6">
        <h2 className="text-xl font-semibold text-gray-800 dark:text-gray-200 mb-3">Условия срабатывания (Триггеры)</h2>
        {scenario.trigger_conditions ? (
          <div className="p-2 bg-gray-50 dark:bg-gray-800/70 rounded-md">
            <ConditionItem condition={scenario.trigger_conditions} allDevices={allDevices}/>
          </div>
        ) : (
          <p className="text-gray-500 dark:text-gray-400">Условия не заданы.</p>
        )}
      </div>

      <div className="bg-white dark:bg-gray-800 shadow-xl rounded-lg p-4 md:p-6">
        <h2 className="text-xl font-semibold text-gray-800 dark:text-gray-200 mb-3">Последовательность действий</h2>
        {scenario.action_sequence && scenario.action_sequence.length > 0 ? (
          <ul className="divide-y divide-gray-200 dark:divide-gray-700">
            {scenario.action_sequence.map((action, index) => (
              <ActionItem key={action.client_id || index} action={action} index={index} allDevices={allDevices} />
            ))}
          </ul>
        ) : (
          <p className="text-gray-500 dark:text-gray-400">Последовательность действий не задана.</p>
        )}
      </div>
    </div>
  );
};

export default ScenarioDetailPage;