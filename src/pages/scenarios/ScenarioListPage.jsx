// src/pages/scenarios/ScenarioListPage.jsx
import React, { useState, useEffect, useCallback } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { toast } from 'react-hot-toast';
import * as api from '../../services/api';
import useAuthStore from '../../store/authStore';
import Spinner from '../../components/Spinner';
import {
  IconPlus,
  IconTrash,
  IconEdit,
  IconEye,
  IconPlayerPlay,
  IconPlayerStop,
  IconCircleCheck,
  IconCircleX,
  IconClockHour4,
  IconAlertTriangle,
  IconRun,
  IconListDetails,
  IconCopy, // Для клонирования
  IconRefresh, // Для обновления статусов
} from '@tabler/icons-react';

const ScenarioListPage = () => {
  const [scenarios, setScenarios] = useState([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isRefreshing, setIsRefreshing] = useState(false); // Для кнопки Обновить
  const [pagination, setPagination] = useState({
    page: 1,
    limit: 10,
    total: 0,
    totalPages: 1,
  });
  const user = useAuthStore((state) => state.user);
  const navigate = useNavigate();
  const canManage = user?.role === 'admin' || user?.role === 'management';

  const fetchScenarios = useCallback(async (page = 1, limit = 10, showLoadingIndicator = true) => {
    if (showLoadingIndicator) setIsLoading(true);
    else setIsRefreshing(true);

    try {
      const response = await api.getScenarios({ page, limit });
      setScenarios(response.data.scenarios || []);
      setPagination({
        page: response.data.page,
        limit: response.data.limit,
        total: response.data.total,
        totalPages: response.data.total_pages,
      });
    } catch (error) {
      toast.error('Ошибка загрузки списка сценариев.');
      console.error("Ошибка загрузки сценариев:", error);
    } finally {
      if (showLoadingIndicator) setIsLoading(false);
      setIsRefreshing(false);
    }
  }, []);

  useEffect(() => {
    fetchScenarios(pagination.page, pagination.limit);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pagination.page, pagination.limit]); // fetchScenarios мемоизирован, поэтому его можно не включать в список зависимостей Effect-а

  const handleRefreshStatuses = () => {
    toast.promise(
        fetchScenarios(pagination.page, pagination.limit, false),
        {
            loading: 'Обновление статусов...',
            success: 'Статусы сценариев обновлены.',
            error: 'Не удалось обновить статусы.',
        }
    );
  };

  const handleActivateDeactivate = async (scenarioId, isActive) => {
    const action = isActive ? api.deactivateScenario : api.activateScenario;
    const actionName = isActive ? 'деактивирован' : 'активирован';
    try {
      await action(scenarioId);
      toast.success(`Сценарий успешно ${actionName}.`);
      fetchScenarios(pagination.page, pagination.limit, false); // Обновляем список без полного лоадера
    } catch (err) {
      toast.error(`Ошибка ${actionName.slice(0, -1)}ии сценария: ${err.response?.data?.message || err.message}`);
    }
  };

  const handleDeleteScenario = async (scenarioId, scenarioName) => {
    if (window.confirm(`Вы уверены, что хотите удалить сценарий "${scenarioName}"? Это действие необратимо.`)) {
      try {
        await api.deleteScenario(scenarioId);
        toast.success(`Сценарий "${scenarioName}" успешно удален.`);
        if (scenarios.length === 1 && pagination.page > 1) {
             fetchScenarios(pagination.page - 1, pagination.limit, false);
        } else {
            fetchScenarios(pagination.page, pagination.limit, false);
        }
      } catch (err) {
        toast.error(`Ошибка удаления сценария: ${err.response?.data?.message || err.message}`);
      }
    }
  };

  const handleCloneScenario = async (scenarioId) => {
    setIsLoading(true);
    try {
      const response = await api.getScenarioById(scenarioId);
      const scenarioToClone = response.data;
      
      // Подготовка данных для нового сценария
      const { id, createdAt, updatedAt, last_triggered_at, last_executed_at, execution_status, error_message, resume_at, current_action_index, ...clonedData } = scenarioToClone;
      clonedData.name = `Копия ${scenarioToClone.name}`;
      clonedData.is_active = false; // Новый сценарий по умолчанию не активен

      navigate('/scenarios/new', { state: { prefillScenario: clonedData } });
      toast.info(`Сценарий "${scenarioToClone.name}" скопирован. Укажите новое имя и сохраните.`);
    } catch (error) {
      toast.error("Ошибка клонирования сценария.");
      console.error("Ошибка клонирования:", error);
    } finally {
      setIsLoading(false);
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

  if (isLoading && scenarios.length === 0) {
    return <div className="flex justify-center items-center h-64"><Spinner size="h-12 w-12" /><p className="ml-4 text-xl">Загрузка сценариев...</p></div>;
  }

  return (
    <div className="p-6">
      <div className="flex flex-col md:flex-row justify-between items-start md:items-center mb-6 gap-4">
        <h1 className="text-3xl font-semibold text-gray-800 dark:text-white">Сценарии автоматизации</h1>
        <div className="flex flex-wrap gap-2">
          <button
            onClick={handleRefreshStatuses}
            disabled={isRefreshing}
            className="bg-blue-500 hover:bg-blue-600 text-white font-medium py-2 px-4 rounded-md flex items-center transition-colors text-sm"
          >
            {isRefreshing ? <Spinner size="h-5 w-5 mr-2" color="text-white" /> : <IconRefresh size={18} className="mr-2" />}
            {isRefreshing ? 'Обновление...' : 'Обновить статусы'}
          </button>
          {canManage && (
            <Link
              to="/scenarios/new"
              className="bg-primary hover:bg-primary-dark text-white font-medium py-2 px-4 rounded-md flex items-center transition-colors text-sm"
            >
              <IconPlus size={18} className="mr-2" /> Добавить сценарий
            </Link>
          )}
        </div>
      </div>

      {scenarios.length === 0 && !isLoading ? (
        <p className="text-center text-gray-500 dark:text-gray-400 py-8">Сценарии не найдены.</p>
      ) : (
        <div className="overflow-x-auto bg-white dark:bg-gray-800 shadow rounded-lg">
          <table className="min-w-full divide-y divide-gray-200 dark:divide-gray-700">
            <thead className="bg-gray-50 dark:bg-gray-700">
              <tr>
                <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 dark:text-gray-300 uppercase">Название</th>
                <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 dark:text-gray-300 uppercase hidden md:table-cell">Описание</th>
                <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 dark:text-gray-300 uppercase">Активность</th>
                <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 dark:text-gray-300 uppercase">Статус</th>
                <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 dark:text-gray-300 uppercase hidden lg:table-cell">Последнее срабатывание</th>
                <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 dark:text-gray-300 uppercase hidden lg:table-cell">Последнее выполнение</th>
                <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 dark:text-gray-300 uppercase">Действия</th>
              </tr>
            </thead>
            <tbody className="bg-white dark:bg-gray-800 divide-y divide-gray-200 dark:divide-gray-700">
              {scenarios.map((scenario) => (
                <tr key={scenario.id}>
                  <td className="px-4 py-2 whitespace-nowrap">
                    <Link to={`/scenarios/${scenario.id}/edit`} className="text-sm font-medium text-primary hover:text-primary-dark dark:text-primary-light dark:hover:text-primary">
                        {scenario.name}
                    </Link>
                    <div className="text-xs text-gray-500 dark:text-gray-400 md:hidden mt-1 max-w-xs truncate" title={scenario.description}>
                        {scenario.description || '-'}
                    </div>
                  </td>
                  <td className="px-4 py-2 hidden md:table-cell">
                    <p className="text-sm text-gray-500 dark:text-gray-300 max-w-xs truncate" title={scenario.description}>
                      {scenario.description || '-'}
                    </p>
                  </td>
                  <td className="px-4 py-2 whitespace-nowrap">
                    {canManage ? (
                         <button 
                            onClick={() => handleActivateDeactivate(scenario.id, scenario.is_active)}
                            className={`p-1 rounded-full focus:outline-none focus:ring-2 focus:ring-offset-1 ${
                                scenario.is_active ? 'bg-green-500 hover:bg-green-600 focus:ring-green-400' : 'bg-red-500 hover:bg-red-600 focus:ring-red-400'
                            }`}
                            title={scenario.is_active ? 'Деактивировать' : 'Активировать'}
                         >
                            {scenario.is_active ? <IconCircleCheck size={20} className="text-white" /> : <IconCircleX size={20} className="text-white" />}
                         </button>
                    ) : (
                        scenario.is_active ? <IconCircleCheck size={20} className="text-green-500" title="Активен" /> : <IconCircleX size={20} className="text-red-500" title="Неактивен" />
                    )}
                  </td>
                  <td className="px-4 py-2 whitespace-nowrap">
                    <div className="flex items-center" title={scenario.error_message ? `Ошибка: ${scenario.error_message}` : (scenario.resume_at ? `Возобновление: ${new Date(scenario.resume_at).toLocaleString('ru-RU')}` : scenario.execution_status)}>
                        <ExecutionStatusIcon status={scenario.execution_status} />
                        <span className="ml-2 text-sm text-gray-700 dark:text-gray-300 capitalize">{scenario.execution_status}</span>
                    </div>
                  </td>
                  <td className="px-4 py-2 whitespace-nowrap text-xs text-gray-500 dark:text-gray-400 hidden lg:table-cell">
                    {scenario.last_triggered_at ? new Date(scenario.last_triggered_at).toLocaleString('ru-RU') : '-'}
                  </td>
                  <td className="px-4 py-2 whitespace-nowrap text-xs text-gray-500 dark:text-gray-400 hidden lg:table-cell">
                    {scenario.last_executed_at ? new Date(scenario.last_executed_at).toLocaleString('ru-RU') : '-'}
                  </td>
                  <td className="px-4 py-2 whitespace-nowrap text-sm font-medium">
                    <div className="flex items-center space-x-2">
                      <Link to={`/scenarios/${scenario.id}`} className="text-indigo-600 hover:text-indigo-900 dark:text-indigo-400 dark:hover:text-indigo-200" title="Просмотр деталей">
                        <IconEye size={20} />
                      </Link>
                      {canManage && (
                        <>
                          <Link to={`/scenarios/${scenario.id}/edit`} className="text-yellow-600 hover:text-yellow-900 dark:text-yellow-400 dark:hover:text-yellow-200" title="Редактировать">
                            <IconEdit size={20} />
                          </Link>
                          <button
                            onClick={() => handleCloneScenario(scenario.id)}
                            className="text-blue-600 hover:text-blue-900 dark:text-blue-400 dark:hover:text-blue-200"
                            title="Клонировать сценарий"
                          >
                            <IconCopy size={20} />
                          </button>
                          <button 
                            onClick={() => handleDeleteScenario(scenario.id, scenario.name)}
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

      {pagination.totalPages > 1 && (
        <div className="mt-6 flex justify-center items-center space-x-2">
          <button
            onClick={() => fetchScenarios(pagination.page - 1, pagination.limit)}
            disabled={pagination.page <= 1 || isLoading || isRefreshing}
            className="px-3 py-1 border border-gray-300 dark:border-gray-600 rounded-md text-sm hover:bg-gray-100 dark:hover:bg-gray-700 disabled:opacity-50"
          >
            Назад
          </button>
          <span className="text-sm text-gray-700 dark:text-gray-300">
            Страница {pagination.page} из {pagination.totalPages} (Всего: {pagination.total})
          </span>
          <button
            onClick={() => fetchScenarios(pagination.page + 1, pagination.limit)}
            disabled={pagination.page >= pagination.totalPages || isLoading || isRefreshing}
            className="px-3 py-1 border border-gray-300 dark:border-gray-600 rounded-md text-sm hover:bg-gray-100 dark:hover:bg-gray-700 disabled:opacity-50"
          >
            Вперед
          </button>
        </div>
      )}
    </div>
  );
};

export default ScenarioListPage;