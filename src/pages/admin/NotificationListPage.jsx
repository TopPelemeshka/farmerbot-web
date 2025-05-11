// src/pages/admin/NotificationListPage.jsx
import React, { useState, useEffect, useCallback } from 'react';
import { Link as RouterLink } from 'react-router-dom';
import { toast } from 'react-hot-toast';
import * as api from '../../services/api';
import Spinner from '../../components/Spinner';
import {
  IconBellRinging, IconFilter, IconEye, IconTrash, IconChecks, IconMailOpened, IconRefresh,
  IconAlertTriangle, IconInfoCircle, IconSettings, IconDeviceDesktop, IconScript, IconKey, IconDatabase
} from '@tabler/icons-react';

const NOTIFICATION_LEVEL_OPTIONS = [
    { value: '', label: 'Все уровни' },
    { value: 'info', label: 'Info', icon: IconInfoCircle, color: 'text-blue-500 dark:text-blue-400' },
    { value: 'warning', label: 'Warning', icon: IconAlertTriangle, color: 'text-yellow-500 dark:text-yellow-400' },
    { value: 'error', label: 'Error', icon: IconAlertTriangle, color: 'text-red-500 dark:text-red-400' },
];

const NOTIFICATION_TYPE_OPTIONS = [
    { value: '', label: 'Все типы' },
    { value: 'storage', label: 'Хранилище', icon: IconDatabase },
    { value: 'system', label: 'Система', icon: IconSettings },
    { value: 'security', label: 'Безопасность', icon: IconKey },
    { value: 'device_error', label: 'Ошибка устройства', icon: IconDeviceDesktop },
    { value: 'scenario_error', label: 'Ошибка сценария', icon: IconScript },
    { value: 'info', label: 'Информация (общая)', icon: IconInfoCircle },
    { value: 'device_maintenance', label: 'Обслуживание устр-ва', icon: IconDeviceDesktop },
];

const getEntityLink = (type, id) => {
    if (!type || !id) return null;
    switch (type) {
        case 'device': return `/devices/${id}`;
        case 'scenario': return `/scenarios/${id}`;
        // Добавить другие типы сущностей по мере необходимости
        default: return null;
    }
};

const NotificationListPage = () => {
    const [notificationsData, setNotificationsData] = useState({ notifications: [], total: 0, page: 1, limit: 20, totalPages: 1 });
    const [isLoading, setIsLoading] = useState(false);
    const [isActionLoading, setIsActionLoading] = useState(false); // Для кнопок действий над списком
    const [filters, setFilters] = useState({
        is_read: '', // 'true', 'false', or ''
        level: '',
        type: '',
        page: 1,
        limit: 20,
    });

    const fetchNotifications = useCallback(async (currentFilters) => {
        setIsLoading(true);
        const params = { ...currentFilters };
        if (params.is_read === '') delete params.is_read;
        else params.is_read = params.is_read === 'true'; // Преобразуем в boolean для API

        if (!params.level) delete params.level;
        if (!params.type) delete params.type;
        
        try {
            const response = await api.getNotifications(params);
            setNotificationsData(response.data || { notifications: [], total: 0, page: 1, limit: currentFilters.limit, totalPages: 1 });
        } catch (error) {
            toast.error("Ошибка загрузки уведомлений.");
            console.error("Ошибка загрузки уведомлений:", error.response?.data || error);
        } finally {
            setIsLoading(false);
        }
    }, []);

    useEffect(() => {
        fetchNotifications(filters);
    }, [filters, fetchNotifications]); // Перезагрузка при смене любых фильтров, включая страницу

    const handleFilterChange = (e) => {
        const { name, value } = e.target;
        setFilters(prev => ({ ...prev, [name]: value, page: 1 })); // Сброс на 1 страницу
    };

    const handlePageChange = (newPage) => {
        if (newPage >= 1 && newPage <= notificationsData.totalPages) {
            setFilters(prev => ({ ...prev, page: newPage }));
        }
    };
    
    const handleRefresh = () => {
        fetchNotifications(filters);
    };

    const handleMarkAsRead = async (notificationId) => {
        try {
            await api.markNotificationAsRead(notificationId);
            toast.success("Уведомление помечено как прочитанное.");
            fetchNotifications(filters); // Обновить список
        } catch (error) {
            toast.error("Ошибка при пометке уведомления.");
        }
    };

    const handleDeleteNotification = async (notificationId) => {
        if (window.confirm("Вы уверены, что хотите удалить это уведомление?")) {
            try {
                await api.deleteNotification(notificationId);
                toast.success("Уведомление удалено.");
                fetchNotifications(filters);
            } catch (error) {
                toast.error("Ошибка удаления уведомления.");
            }
        }
    };
    
    const handleMarkAllRead = async () => {
        if (window.confirm("Пометить все непрочитанные уведомления как прочитанные?")) {
            setIsActionLoading(true);
            try {
                const response = await api.markAllNotificationsAsRead();
                toast.success(response.data.message || "Все уведомления помечены как прочитанные.");
                fetchNotifications(filters);
            } catch (error) {
                toast.error("Ошибка при пометке всех уведомлений.");
            } finally {
                setIsActionLoading(false);
            }
        }
    };

    const handleDeleteRead = async () => {
         if (window.confirm("Удалить все прочитанные уведомления? Это действие необратимо.")) {
            setIsActionLoading(true);
            try {
                const response = await api.deleteReadNotifications();
                toast.success(response.data.message || "Прочитанные уведомления удалены.");
                fetchNotifications(filters);
            } catch (error) {
                toast.error("Ошибка удаления прочитанных уведомлений.");
            } finally {
                setIsActionLoading(false);
            }
        }
    };


    const LevelIcon = ({ level }) => {
        const levelInfo = NOTIFICATION_LEVEL_OPTIONS.find(opt => opt.value === level);
        if (!levelInfo || !levelInfo.icon) return null;
        const IconComponent = levelInfo.icon;
        return <IconComponent size={18} className={`mr-1.5 ${levelInfo.color}`} />;
    };
    
    const TypeIcon = ({ type }) => {
        const typeInfo = NOTIFICATION_TYPE_OPTIONS.find(opt => opt.value === type);
        if (!typeInfo || !typeInfo.icon) return <IconInfoCircle size={16} className="mr-1.5 text-gray-500" />;
        const IconComponent = typeInfo.icon;
        return <IconComponent size={16} className="mr-1.5 text-gray-500 dark:text-gray-400" />;
    };


    return (
        <div className="p-6">
            <h1 className="text-3xl font-semibold text-gray-800 dark:text-white mb-6 flex items-center">
                <IconBellRinging size={30} className="mr-3 text-primary" /> Системные Уведомления
            </h1>

            {/* Фильтры */}
            <div className="bg-white dark:bg-gray-800 p-4 rounded-lg shadow-md mb-6">
                <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-4 items-end">
                    <div>
                        <label htmlFor="is_read_filter" className="block text-xs font-medium text-gray-700 dark:text-gray-300">Статус прочтения</label>
                        <select id="is_read_filter" name="is_read" value={filters.is_read} onChange={handleFilterChange} className="mt-1 form-select text-sm">
                            <option value="">Все</option>
                            <option value="false">Непрочитанные</option>
                            <option value="true">Прочитанные</option>
                        </select>
                    </div>
                    <div>
                        <label htmlFor="level_filter" className="block text-xs font-medium text-gray-700 dark:text-gray-300">Уровень</label>
                        <select id="level_filter" name="level" value={filters.level} onChange={handleFilterChange} className="mt-1 form-select text-sm">
                            {NOTIFICATION_LEVEL_OPTIONS.map(opt => <option key={opt.value} value={opt.value}>{opt.label}</option>)}
                        </select>
                    </div>
                    <div>
                        <label htmlFor="type_filter" className="block text-xs font-medium text-gray-700 dark:text-gray-300">Тип</label>
                        <select id="type_filter" name="type" value={filters.type} onChange={handleFilterChange} className="mt-1 form-select text-sm">
                            {NOTIFICATION_TYPE_OPTIONS.map(opt => <option key={opt.value} value={opt.value}>{opt.label}</option>)}
                        </select>
                    </div>
                     <button onClick={handleRefresh} disabled={isLoading || isActionLoading} className="w-full bg-blue-500 hover:bg-blue-600 text-white font-medium py-2 px-3 rounded-md flex items-center justify-center text-sm transition-colors disabled:opacity-70 h-9 sm:h-auto">
                        {isLoading ? <Spinner size="h-4 w-4 mr-1.5" /> : <IconRefresh size={16} className="mr-1.5" />}
                        Обновить
                    </button>
                </div>
            </div>
            
            {/* Действия над списком */}
             <div className="mb-6 flex flex-wrap gap-3">
                <button onClick={handleMarkAllRead} disabled={isActionLoading} className="bg-green-500 hover:bg-green-600 text-white font-medium py-2 px-3 rounded-md flex items-center text-sm transition-colors disabled:opacity-70">
                    {isActionLoading ? <Spinner size="h-4 w-4 mr-1.5" /> : <IconChecks size={16} className="mr-1.5" />}
                    Пометить все прочитанными
                </button>
                <button onClick={handleDeleteRead} disabled={isActionLoading} className="bg-red-500 hover:bg-red-600 text-white font-medium py-2 px-3 rounded-md flex items-center text-sm transition-colors disabled:opacity-70">
                    {isActionLoading ? <Spinner size="h-4 w-4 mr-1.5" /> : <IconTrash size={16} className="mr-1.5" />}
                    Удалить прочитанные
                </button>
            </div>


            {isLoading && notificationsData.notifications.length === 0 ? (
                <div className="flex justify-center items-center h-64"><Spinner size="h-10 w-10" /><p className="ml-3 text-lg">Загрузка уведомлений...</p></div>
            ) : notificationsData.notifications.length === 0 ? (
                <p className="text-center text-gray-500 dark:text-gray-400 py-10 text-lg">Нет уведомлений по заданным фильтрам.</p>
            ) : (
                <div className="space-y-3">
                    {notificationsData.notifications.map(notif => {
                        const entityLink = getEntityLink(notif.related_entity_type, notif.related_entity_id);
                        const levelInfo = NOTIFICATION_LEVEL_OPTIONS.find(l => l.value === notif.level) || {};
                        const typeInfo = NOTIFICATION_TYPE_OPTIONS.find(t => t.value === notif.type) || {};
                        
                        return (
                            <div key={notif.id} className={`p-4 rounded-lg shadow border-l-4 ${notif.is_read ? 'bg-gray-50 dark:bg-gray-800/60 border-gray-300 dark:border-gray-600' : `${levelInfo.bgColor || 'bg-white dark:bg-gray-800'} border-l-${levelInfo.color?.replace('text-','').replace('-500','').replace('-400','')} ` }`}>
                                <div className="flex justify-between items-start">
                                    <div>
                                        <div className="flex items-center mb-1">
                                            <LevelIcon level={notif.level} />
                                            <TypeIcon type={notif.type} />
                                            <span className={`text-sm font-semibold ${levelInfo.color || 'text-gray-800 dark:text-white'}`}>{typeInfo.label || notif.type} - {levelInfo.label || notif.level}</span>
                                        </div>
                                        <p className="text-sm text-gray-700 dark:text-gray-300 break-words">{notif.message}</p>
                                        <p className="text-xs text-gray-500 dark:text-gray-400 mt-1.5">
                                            {new Date(notif.createdAt).toLocaleString('ru-RU')}
                                            {notif.updatedAt !== notif.createdAt && ` (Обновлено: ${new Date(notif.updatedAt).toLocaleString('ru-RU')})`}
                                        </p>
                                    </div>
                                    <div className="flex flex-col sm:flex-row items-end sm:items-center space-y-1 sm:space-y-0 sm:space-x-2 flex-shrink-0 ml-2">
                                        {entityLink && (
                                            <RouterLink to={entityLink} title="Перейти к связанной сущности" className="p-1 text-blue-500 hover:text-blue-700 dark:text-blue-400 dark:hover:text-blue-300">
                                                <IconEye size={18} />
                                            </RouterLink>
                                        )}
                                        {!notif.is_read && (
                                            <button onClick={() => handleMarkAsRead(notif.id)} title="Пометить как прочитанное" className="p-1 text-green-500 hover:text-green-700">
                                                <IconMailOpened size={18} />
                                            </button>
                                        )}
                                        <button onClick={() => handleDeleteNotification(notif.id)} title="Удалить уведомление" className="p-1 text-red-500 hover:text-red-700">
                                            <IconTrash size={18} />
                                        </button>
                                    </div>
                                </div>
                            </div>
                        );
                    })}
                     {/* Пагинация */}
                    {notificationsData.totalPages > 1 && (
                        <div className="mt-6 flex justify-center items-center space-x-2">
                            <button onClick={() => handlePageChange(filters.page - 1)} disabled={filters.page <= 1 || isLoading} className="px-3 py-1.5 border border-gray-300 dark:border-gray-600 rounded-md text-sm hover:bg-gray-100 dark:hover:bg-gray-700 disabled:opacity-50">
                                Назад
                            </button>
                            <span className="text-sm text-gray-700 dark:text-gray-300">
                                Страница {filters.page} из {notificationsData.totalPages} (Всего: {notificationsData.total})
                            </span>
                            <button onClick={() => handlePageChange(filters.page + 1)} disabled={filters.page >= notificationsData.totalPages || isLoading} className="px-3 py-1.5 border border-gray-300 dark:border-gray-600 rounded-md text-sm hover:bg-gray-100 dark:hover:bg-gray-700 disabled:opacity-50">
                                Вперед
                            </button>
                        </div>
                    )}
                </div>
            )}
        </div>
    );
};

export default NotificationListPage;