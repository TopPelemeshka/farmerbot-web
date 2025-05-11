// src/pages/admin/LogViewerPage.jsx
import React, { useState, useEffect, useCallback } from 'react';
import { toast } from 'react-hot-toast';
import * as api from '../../services/api';
import Spinner from '../../components/Spinner';
import { IconFileText, IconFilter, IconArrowUp, IconArrowDown } from '@tabler/icons-react'; // Убраны лишние иконки

const LOG_LEVEL_OPTIONS = [
    { value: '', label: 'Все уровни' },
    { value: 'error', label: 'Error', color: 'text-red-500 dark:text-red-400', bgColor: 'bg-red-50 dark:bg-red-900/30' },
    { value: 'warn', label: 'Warn', color: 'text-yellow-500 dark:text-yellow-400', bgColor: 'bg-yellow-50 dark:bg-yellow-900/30' },
    { value: 'info', label: 'Info', color: 'text-blue-500 dark:text-blue-400', bgColor: 'bg-blue-50 dark:bg-blue-900/30' },
    { value: 'debug', label: 'Debug', color: 'text-purple-500 dark:text-purple-400', bgColor: 'bg-purple-50 dark:bg-purple-900/30' },
    { value: 'verbose', label: 'Verbose', color: 'text-gray-500 dark:text-gray-400', bgColor: 'bg-gray-50 dark:bg-gray-700/30' },
    { value: 'silly', label: 'Silly', color: 'text-gray-400 dark:text-gray-500', bgColor: 'bg-gray-50 dark:bg-gray-700/30' },
    { value: 'unknown', label: 'Unknown', color: 'text-gray-400 dark:text-gray-500', bgColor: 'bg-gray-100 dark:bg-gray-700' },
];

const LOG_LEVEL_MAP = LOG_LEVEL_OPTIONS.reduce((acc, opt) => {
    if(opt.value) acc[opt.value] = opt;
    return acc;
}, {});


const LogViewerPage = () => {
    const [logsData, setLogsData] = useState({ logs: [], total: 0, page: 1, limit: 50, totalPages: 1, logFilePath: '' });
    const [isLoading, setIsLoading] = useState(false);
    const [filters, setFilters] = useState({
        date: new Date().toISOString().split('T')[0],
        level: '',
        page: 1,
        limit: 50,
    });
    const [sortOrder, setSortOrder] = useState('desc'); // 'asc' for oldest first, 'desc' for newest first

    const fetchLogs = useCallback(async (currentFilters) => {
        setIsLoading(true);
        const params = { ...currentFilters };
        if (!params.date) {
            params.date = new Date().toISOString().split('T')[0];
        }
        if (!params.level) delete params.level;

        try {
            const response = await api.getLogs(params);
            // Сортировка на клиенте, так как API не поддерживает
            let fetchedLogs = response.data.logs || [];
            if (sortOrder === 'asc') {
                fetchedLogs.sort((a, b) => new Date(a.timestamp.replace(' ', 'T')+'Z') - new Date(b.timestamp.replace(' ', 'T')+'Z')); // Добавляем Z для корректного парсинга в UTC
            } else { // desc
                fetchedLogs.sort((a, b) => new Date(b.timestamp.replace(' ', 'T')+'Z') - new Date(a.timestamp.replace(' ', 'T')+'Z'));
            }

            setLogsData({ ...(response.data || {}), logs: fetchedLogs });

        } catch (error) {
            const errorMsg = error.response?.data?.message || "Ошибка загрузки логов.";
            if (error.response?.status === 404) {
                 // ИСПРАВЛЕНО: toast.info -> toast
                 toast(errorMsg, { icon: 'ℹ️' });
                 setLogsData({ logs: [], total: 0, page: 1, limit: currentFilters.limit, totalPages: 1, logFilePath: '' });
            } else {
                 toast.error(errorMsg);
                 console.error("Ошибка загрузки логов:", error.response?.data || error);
            }
        } finally {
            setIsLoading(false);
        }
    }, [sortOrder]); // Добавили sortOrder в зависимости

    // useEffect для первоначальной загрузки и при изменении страницы или лимита
    useEffect(() => {
        fetchLogs(filters);
    }, [filters.page, filters.limit, fetchLogs]); // fetchLogs уже включает sortOrder

    const handleFilterChange = (e) => {
        const { name, value } = e.target;
        setFilters(prev => ({ ...prev, [name]: value, page: 1 }));
    };
    
    const handleDateChange = (e) => { // Отдельный обработчик для даты, чтобы сразу обновлять
         setFilters(prev => ({ ...prev, date: e.target.value, page: 1 }));
    };

    const handleSubmitFilters = (e) => {
        e.preventDefault();
        fetchLogs(filters); // Вызываем fetchLogs с текущими фильтрами (включая обновленную дату, если есть)
    };
    
    const handlePageChange = (newPage) => {
        if (newPage >= 1 && newPage <= logsData.totalPages) {
            setFilters(prev => ({ ...prev, page: newPage }));
        }
    };

    const handleSortToggle = () => {
        const newSortOrder = sortOrder === 'asc' ? 'desc' : 'asc';
        setSortOrder(newSortOrder);
        // Пересортировываем уже загруженные данные, если они есть, или перезапрашиваем
        if (logsData.logs.length > 0) {
            const sortedLogs = [...logsData.logs];
            if (newSortOrder === 'asc') {
                sortedLogs.sort((a, b) => new Date(a.timestamp.replace(' ', 'T')+'Z') - new Date(b.timestamp.replace(' ', 'T')+'Z'));
            } else { // desc
                sortedLogs.sort((a, b) => new Date(b.timestamp.replace(' ', 'T')+'Z') - new Date(a.timestamp.replace(' ', 'T')+'Z'));
            }
            setLogsData(prev => ({...prev, logs: sortedLogs}));
        } else {
            // Если логов нет, просто меняем sortOrder, следующий fetchLogs учтет это
        }
    };

    const getLogLevelStyles = (level) => {
        return LOG_LEVEL_MAP[level.toLowerCase()] || LOG_LEVEL_MAP.unknown;
    };

    return (
        <div className="p-6">
            <h1 className="text-3xl font-semibold text-gray-800 dark:text-white mb-6 flex items-center">
                <IconFileText size={30} className="mr-3 text-primary" /> Просмотр Журналов Сервера
            </h1>

            <form onSubmit={handleSubmitFilters} className="bg-white dark:bg-gray-800 p-4 rounded-lg shadow-md mb-6 space-y-4">
                <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-5 gap-4 items-end">
                    <div>
                        <label htmlFor="date" className="block text-xs font-medium text-gray-700 dark:text-gray-300">Дата*</label>
                        <input type="date" id="date" name="date" value={filters.date} onChange={handleDateChange} required className="mt-1 form-input text-sm"/>
                    </div>
                    <div>
                        <label htmlFor="level" className="block text-xs font-medium text-gray-700 dark:text-gray-300">Уровень</label>
                        <select id="level" name="level" value={filters.level} onChange={handleFilterChange} className="mt-1 form-select text-sm">
                            {LOG_LEVEL_OPTIONS.map(opt => <option key={opt.value} value={opt.value}>{opt.label}</option>)}
                        </select>
                    </div>
                     <div>
                        <label htmlFor="limit" className="block text-xs font-medium text-gray-700 dark:text-gray-300">Записей на стр.</label>
                        <select id="limit" name="limit" value={filters.limit} onChange={handleFilterChange} className="mt-1 form-select text-sm">
                            <option value="50">50</option>
                            <option value="100">100</option>
                            <option value="200">200</option>
                        </select>
                    </div>
                    <div> {/* Кнопка сортировки */}
                        <label className="block text-xs font-medium text-gray-700 dark:text-gray-300">Сортировка</label>
                        <button type="button" onClick={handleSortToggle} className="mt-1 w-full bg-gray-200 dark:bg-gray-700 hover:bg-gray-300 dark:hover:bg-gray-600 text-gray-700 dark:text-gray-200 font-medium py-2 px-3 rounded-md flex items-center justify-center text-sm transition-colors h-9">
                            {sortOrder === 'asc' ? <IconArrowUp size={16} className="mr-1.5"/> : <IconArrowDown size={16} className="mr-1.5"/>}
                            {sortOrder === 'asc' ? 'Старые сверху' : 'Новые сверху'}
                        </button>
                    </div>
                    <button type="submit" disabled={isLoading} className="w-full bg-primary hover:bg-primary-dark text-white font-medium py-2 px-3 rounded-md flex items-center justify-center text-sm transition-colors disabled:opacity-70 h-9">
                        {isLoading ? <Spinner size="h-4 w-4 mr-1.5" /> : <IconFilter size={16} className="mr-1.5" />}
                        Применить
                    </button>
                </div>
            </form>

            {logsData.logFilePath && (
                <p className="text-xs text-gray-500 dark:text-gray-400 mb-4">
                    Файл журнала: <span className="font-mono">{logsData.logFilePath}</span>
                </p>
            )}

            {isLoading && logsData.logs.length === 0 ? (
                <div className="flex justify-center items-center h-64"><Spinner size="h-10 w-10" /><p className="ml-3 text-lg">Загрузка логов...</p></div>
            ) : logsData.logs.length === 0 ? (
                <p className="text-center text-gray-500 dark:text-gray-400 py-10 text-lg">
                    Записи логов не найдены для выбранной даты или фильтров.
                </p>
            ) : (
                <>
                    <div className="overflow-x-auto bg-white dark:bg-gray-800 shadow-md rounded-lg">
                        <table className="min-w-full divide-y divide-gray-200 dark:divide-gray-700">
                            <thead className="bg-gray-50 dark:bg-gray-700">
                                <tr>
                                    <th className="px-3 py-2 text-left text-xs font-medium text-gray-500 dark:text-gray-300 uppercase w-40">Время</th>
                                    <th className="px-3 py-2 text-left text-xs font-medium text-gray-500 dark:text-gray-300 uppercase w-20">Уровень</th>
                                    <th className="px-3 py-2 text-left text-xs font-medium text-gray-500 dark:text-gray-300 uppercase">Сообщение</th>
                                </tr>
                            </thead>
                            <tbody>
                                {logsData.logs.map((log, index) => {
                                    const levelStyle = getLogLevelStyles(log.level);
                                    return (
                                        <tr key={index} className={`hover:bg-gray-50 dark:hover:bg-gray-700/50 ${levelStyle.bgColor || ''}`}>
                                            <td className="px-3 py-1.5 whitespace-nowrap text-xs font-mono text-gray-600 dark:text-gray-300 align-top">{log.timestamp}</td>
                                            <td className={`px-3 py-1.5 whitespace-nowrap text-xs font-semibold align-top ${levelStyle.color || 'text-gray-700 dark:text-gray-200'}`}>
                                                {log.level.toUpperCase()}
                                            </td>
                                            <td className="px-3 py-1.5 text-xs text-gray-700 dark:text-gray-200 align-top">
                                                <pre className="whitespace-pre-wrap break-words">{log.message}</pre>
                                            </td>
                                        </tr>
                                    );
                                })}
                            </tbody>
                        </table>
                    </div>
                    {/* Пагинация */}
                    {logsData.totalPages > 1 && (
                        <div className="mt-6 flex justify-between items-center text-sm">
                            <button onClick={() => handlePageChange(filters.page - 1)} disabled={filters.page <= 1 || isLoading} className="px-3 py-1.5 border border-gray-300 dark:border-gray-600 rounded-md hover:bg-gray-100 dark:hover:bg-gray-700 disabled:opacity-50">
                                Назад
                            </button>
                            <span className="text-gray-700 dark:text-gray-300">
                                Страница {filters.page} из {logsData.totalPages} (Всего записей: {logsData.total})
                            </span>
                            <button onClick={() => handlePageChange(filters.page + 1)} disabled={filters.page >= logsData.totalPages || isLoading} className="px-3 py-1.5 border border-gray-300 dark:border-gray-600 rounded-md hover:bg-gray-100 dark:hover:bg-gray-700 disabled:opacity-50">
                                Вперед
                            </button>
                        </div>
                    )}
                </>
            )}
        </div>
    );
};

export default LogViewerPage;