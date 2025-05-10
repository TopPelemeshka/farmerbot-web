// src/pages/admin/StorageManagementPage.jsx
import React, { useState, useEffect, useCallback } from 'react';
import { toast } from 'react-hot-toast';
import * as api from '../../services/api';
import Spinner from '../../components/Spinner';
import useAuthStore from '../../store/authStore';
import { IconDatabase, IconSettings, IconTool, IconRefresh, IconAlertCircle, IconPlayerPlay, IconDeviceFloppy, IconProgressCheck, IconProgressX } from '@tabler/icons-react';

const StorageManagementPage = () => {
  const [stats, setStats] = useState(null);
  const [settings, setSettings] = useState(null);
  const [initialSettings, setInitialSettings] = useState(null); // Для отслеживания изменений
  const [isStatsLoading, setIsStatsLoading] = useState(true);
  const [isSettingsLoading, setIsSettingsLoading] = useState(true);
  const [isUpdatingSettings, setIsUpdatingSettings] = useState(false);
  const [isCheckingSpace, setIsCheckingSpace] = useState(false);
  const [spaceCheckResult, setSpaceCheckResult] = useState(null);
  const [isCleaning, setIsCleaning] = useState(false);
  const [cleanupResult, setCleanupResult] = useState(null);
  const [cleanupOptions, setCleanupOptions] = useState({ targetSpaceMB: '', batchSize: '' });

  const user = useAuthStore((state) => state.user);
  const isAdmin = user?.role === 'admin'; // Только админ может редактировать настройки

  const fetchStats = useCallback(async () => {
    setIsStatsLoading(true);
    try {
      const response = await api.getStorageStats();
      setStats(response.data);
    } catch (error) {
      toast.error("Ошибка загрузки статистики хранилища.");
      console.error("Stats error:", error);
    } finally {
      setIsStatsLoading(false);
    }
  }, []);

  const fetchSettings = useCallback(async () => {
    setIsSettingsLoading(true);
    try {
      const response = await api.getStorageSettings();
      setSettings(response.data.settings);
      setInitialSettings(response.data.settings); // Сохраняем исходные для сравнения
    } catch (error) {
      toast.error("Ошибка загрузки настроек хранилища.");
      console.error("Settings error:", error);
    } finally {
      setIsSettingsLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchStats();
    fetchSettings();
  }, [fetchStats, fetchSettings]);

  const handleSettingsChange = (e) => {
    const { name, value, type, checked } = e.target;
    setSettings(prev => ({
      ...prev,
      [name]: type === 'checkbox' ? checked : (type === 'number' ? (value === '' ? null : Number(value)) : value)
    }));
  };

  const handleSaveSettings = async (e) => {
    e.preventDefault();
    if (!isAdmin || !settings) return;

    // Собираем только измененные и валидные поля
    const changedSettings = {};
    for (const key in settings) {
        if (settings[key] !== initialSettings[key] && settings.hasOwnProperty(key) && key !== 'PHOTOS_DIR') {
            // Проверяем, что числовые поля не пустые строки, если они не nullable по схеме API (но API их примет как null)
            if (typeof initialSettings[key] === 'number' && settings[key] === '') {
                 // API ожидает числа или null. Если поле стало пустой строкой, но было числом,
                 // это может быть проблемой, если API не обработает это как null.
                 // Для простоты, если поле стало пустой строкой, а раньше было числом,
                 // будем считать, что пользователь хочет установить null (если API это позволяет).
                 // В нашем случае, API ожидает числа, поэтому пустую строку не отправляем, если оно не nullable
                 // Однако, наш API (из swagger) позволяет null для многих числовых полей, 
                 // но сама схема StorageSettingsUpdate ожидает integer/number.
                 // Предположим, что API обработает null правильно, если мы его пришлем,
                 // а express-validator может ругнуться на пустую строку.
                 // Для безопасности, если поле стало пустой строкой, но было числом, не отправляем его,
                 // если только оно не nullable и не 0. Или преобразуем в null.
                 // Для простоты, если поле стало пустой строкой, но было числом, пропустим его,
                 // если это не AUTO_CLEANUP_ENABLED.
                 // Или, если API ожидает число, то пустая строка - это ошибка валидации на клиенте.
                 // Но у нас тип 'number' для input, он сам не даст ввести не число.
                 // Проблема с Number('') -> 0.
                 // Будем отправлять как есть, а API разберется.
                 // В settings у нас уже либо число, либо null из-за Number(value)
                changedSettings[key] = settings[key];
            } else if (typeof initialSettings[key] !== 'number' && settings[key] !== initialSettings[key]) {
                 changedSettings[key] = settings[key];
            } else if (typeof initialSettings[key] === 'number' && Number(settings[key]) !== Number(initialSettings[key])) {
                 changedSettings[key] = settings[key]; // Если число изменилось
            }
        }
    }
    // Отдельно для boolean, так как '' не применимо
    if (settings.AUTO_CLEANUP_ENABLED !== initialSettings.AUTO_CLEANUP_ENABLED) {
        changedSettings.AUTO_CLEANUP_ENABLED = settings.AUTO_CLEANUP_ENABLED;
    }


    if (Object.keys(changedSettings).length === 0) {
        toast.info("Нет изменений для сохранения.");
        return;
    }
    
    setIsUpdatingSettings(true);
    try {
      const response = await api.updateStorageSettings(changedSettings);
      setSettings(response.data.settings);
      setInitialSettings(response.data.settings);
      toast.success("Настройки хранилища обновлены.");
    } catch (error) {
      toast.error(error.response?.data?.message || "Ошибка обновления настроек.");
      console.error("Update settings error:", error.response?.data || error);
    } finally {
      setIsUpdatingSettings(false);
    }
  };
  
  const handleCheckSpace = async () => {
    setIsCheckingSpace(true);
    setSpaceCheckResult(null);
    try {
      const response = await api.checkStorageSpace();
      setSpaceCheckResult(response.data);
      toast.success("Проверка состояния диска завершена.");
    } catch (error) {
      toast.error("Ошибка при проверке состояния диска.");
      setSpaceCheckResult({ status: 'error', message: error.response?.data?.message || error.message, error: true });
    } finally {
      setIsCheckingSpace(false);
    }
  };

  const handleCleanupOptionsChange = (e) => {
    const { name, value } = e.target;
    setCleanupOptions(prev => ({ ...prev, [name]: value === '' ? '' : Number(value) }));
  };

  const handleTriggerCleanup = async () => {
    setIsCleaning(true);
    setCleanupResult(null);
    const options = {};
    if (cleanupOptions.targetSpaceMB !== '' && !isNaN(cleanupOptions.targetSpaceMB)) options.targetSpaceMB = cleanupOptions.targetSpaceMB;
    if (cleanupOptions.batchSize !== '' && !isNaN(cleanupOptions.batchSize)) options.batchSize = cleanupOptions.batchSize;

    try {
      const response = await api.triggerStorageCleanup(Object.keys(options).length > 0 ? options : undefined);
      setCleanupResult(response.data);
      toast.success(response.data.message || "Запрос на очистку обработан.");
      fetchStats(); // Обновить статистику после очистки
    } catch (error) {
      toast.error(error.response?.data?.message || "Ошибка при запуске очистки.");
      setCleanupResult({ message: error.response?.data?.message || "Ошибка", photosDeleted: 0 });
    } finally {
      setIsCleaning(false);
    }
  };

  const renderSpaceCheckResult = () => {
    if (!spaceCheckResult) return null;
    const { status, message, freeSpace, totalSpace, usedPercentage, willTriggerCleanup, autoCleanupEnabled, error } = spaceCheckResult;
    let bgColor = 'bg-gray-100 dark:bg-gray-700';
    if (status === 'ok') bgColor = 'bg-green-100 dark:bg-green-800/30';
    if (status === 'warning') bgColor = 'bg-yellow-100 dark:bg-yellow-700/30';
    if (status === 'critical') bgColor = 'bg-red-100 dark:bg-red-700/30';
    if (error) bgColor = 'bg-red-100 dark:bg-red-700/30';

    return (
      <div className={`mt-3 p-3 rounded-md ${bgColor} text-sm`}>
        <p className="font-semibold">{message}</p>
        {typeof freeSpace === 'string' && <p>Свободно: {freeSpace} MB / Всего: {totalSpace} MB ({usedPercentage}%)</p>}
        {typeof willTriggerCleanup === 'boolean' && <p>Автоочистка {autoCleanupEnabled ? 'включена' : 'выключена'}. {willTriggerCleanup ? 'Будет запущена.' : 'Не будет запущена.'}</p>}
      </div>
    );
  };
  
  const renderCleanupResult = () => {
    if (!cleanupResult) return null;
    return (
        <div className={`mt-3 p-3 rounded-md text-sm ${cleanupResult.photosDeleted > 0 ? 'bg-green-100 dark:bg-green-800/30' : 'bg-blue-100 dark:bg-blue-800/30'}`}>
            <p>{cleanupResult.message}</p>
            <p>Удалено фото: {cleanupResult.photosDeleted}</p>
            {cleanupResult.spaceFreed && <p>Освобождено (по данным ОС): {cleanupResult.spaceFreed.toFixed(2)} MB</p>}
            {cleanupResult.sizeFreedAccordingToDb && <p>Освобождено (по данным БД): {cleanupResult.sizeFreedAccordingToDb.toFixed(2)} MB</p>}
        </div>
    );
  };

  return (
    <div className="p-4 md:p-6 space-y-6">
      <h1 className="text-2xl md:text-3xl font-semibold text-gray-800 dark:text-white mb-6 flex items-center">
        <IconDatabase size={30} className="mr-3 text-primary" /> Управление Хранилищем Фотографий
      </h1>

      {/* Статистика */}
      <div className="bg-white dark:bg-gray-800 shadow-lg rounded-lg p-4 md:p-6">
        <h2 className="text-xl font-semibold text-gray-700 dark:text-gray-200 mb-3 pb-2 border-b dark:border-gray-700 flex items-center">
          <IconProgressCheck size={22} className="mr-2 text-primary" /> Статистика Хранилища
          <button onClick={fetchStats} disabled={isStatsLoading} className="ml-auto p-1 text-blue-500 hover:text-blue-700" title="Обновить статистику">
            {isStatsLoading ? <Spinner size="h-5 w-5" /> : <IconRefresh size={20} />}
          </button>
        </h2>
        {isStatsLoading && !stats ? <Spinner /> : !stats ? <p>Не удалось загрузить статистику.</p> : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3 text-sm">
            <p><strong>Всего фото:</strong> {stats.totalCount}</p>
            <p><strong>Общий размер (БД):</strong> {stats.totalSizeMB} MB</p>
            <p><strong>Средний размер (БД):</strong> {stats.avgSizeMB} MB</p>
            <p><strong>Самое старое фото:</strong> {stats.oldestPhoto ? new Date(stats.oldestPhoto).toLocaleString('ru-RU') : '-'}</p>
            <p><strong>Самое новое фото:</strong> {stats.newestPhoto ? new Date(stats.newestPhoto).toLocaleString('ru-RU') : '-'}</p>
            {stats.diskSpace ? (
              <>
                <p><strong>Диск свободно:</strong> {stats.diskSpace.freeSpaceMB || 'N/A'} MB</p>
                <p><strong>Диск всего:</strong> {stats.diskSpace.totalSpaceMB || 'N/A'} MB</p>
                <p><strong>Диск занято:</strong> {stats.diskSpace.usedPercentage || 'N/A'}%</p>
                {stats.diskSpace.error && <p className="text-red-500 col-span-full">Ошибка чтения диска: {stats.diskSpace.error}</p>}
              </>
            ) : <p>Информация о диске недоступна.</p>}
          </div>
        )}
      </div>

      {/* Настройки */}
      <div className="bg-white dark:bg-gray-800 shadow-lg rounded-lg p-4 md:p-6">
        <h2 className="text-xl font-semibold text-gray-700 dark:text-gray-200 mb-3 pb-2 border-b dark:border-gray-700 flex items-center">
          <IconSettings size={22} className="mr-2 text-primary" /> Настройки Хранилища
        </h2>
        {isSettingsLoading && !settings ? <Spinner /> : !settings ? <p>Не удалось загрузить настройки.</p> : (
          <form onSubmit={handleSaveSettings} className="space-y-4 text-sm">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-medium text-gray-500 dark:text-gray-400">Путь к фото (только чтение):</label>
                <p className="mt-1 p-2 bg-gray-100 dark:bg-gray-700 rounded-md">{settings.PHOTOS_DIR}</p>
              </div>
              <div>
                <label htmlFor="MIN_FREE_SPACE_MB" className="block font-medium">Мин. свободное место (MB):</label>
                <input type="number" id="MIN_FREE_SPACE_MB" name="MIN_FREE_SPACE_MB" value={settings.MIN_FREE_SPACE_MB || ''} onChange={handleSettingsChange} disabled={!isAdmin} className="mt-1 form-input"/>
              </div>
              <div>
                <label htmlFor="WARNING_THRESHOLD_MB" className="block font-medium">Порог предупреждения (MB):</label>
                <input type="number" id="WARNING_THRESHOLD_MB" name="WARNING_THRESHOLD_MB" value={settings.WARNING_THRESHOLD_MB || ''} onChange={handleSettingsChange} disabled={!isAdmin} className="mt-1 form-input"/>
              </div>
              <div>
                <label htmlFor="CLEANUP_THRESHOLD_PERCENT" className="block font-medium">Порог очистки (% занято):</label>
                <input type="number" id="CLEANUP_THRESHOLD_PERCENT" name="CLEANUP_THRESHOLD_PERCENT" value={settings.CLEANUP_THRESHOLD_PERCENT || ''} onChange={handleSettingsChange} disabled={!isAdmin} min="0" max="100" className="mt-1 form-input"/>
              </div>
              <div>
                <label htmlFor="MAX_PHOTO_AGE_DAYS" className="block font-medium">Макс. возраст фото (дни):</label>
                <input type="number" id="MAX_PHOTO_AGE_DAYS" name="MAX_PHOTO_AGE_DAYS" value={settings.MAX_PHOTO_AGE_DAYS || ''} onChange={handleSettingsChange} disabled={!isAdmin} className="mt-1 form-input"/>
              </div>
              <div>
                <label htmlFor="CLEANUP_BATCH_SIZE" className="block font-medium">Размер пакета очистки:</label>
                <input type="number" id="CLEANUP_BATCH_SIZE" name="CLEANUP_BATCH_SIZE" value={settings.CLEANUP_BATCH_SIZE || ''} onChange={handleSettingsChange} disabled={!isAdmin} className="mt-1 form-input"/>
              </div>
              <div>
                <label htmlFor="CLEANUP_STRATEGY" className="block font-medium">Стратегия очистки:</label>
                <select id="CLEANUP_STRATEGY" name="CLEANUP_STRATEGY" value={settings.CLEANUP_STRATEGY} onChange={handleSettingsChange} disabled={!isAdmin} className="mt-1 form-select">
                  <option value="oldest_first">Сначала старые</option>
                  <option value="largest_first">Сначала большие</option>
                  {/* <option value="least_accessed">Редко используемые</option> */}
                </select>
              </div>
              <div className="flex items-center pt-4 md:pt-6">
                <input type="checkbox" id="AUTO_CLEANUP_ENABLED" name="AUTO_CLEANUP_ENABLED" checked={settings.AUTO_CLEANUP_ENABLED} onChange={handleSettingsChange} disabled={!isAdmin} className="form-checkbox"/>
                <label htmlFor="AUTO_CLEANUP_ENABLED" className="ml-2 font-medium">Автоматическая очистка включена</label>
              </div>
            </div>
            {isAdmin && (
              <div className="flex justify-end mt-4">
                <button type="submit" disabled={isUpdatingSettings || JSON.stringify(settings) === JSON.stringify(initialSettings)} className="bg-green-500 hover:bg-green-600 text-white font-medium py-2 px-4 rounded-md flex items-center disabled:opacity-60">
                  {isUpdatingSettings ? <Spinner size="h-5 w-5 mr-2" /> : <IconDeviceFloppy size={18} className="mr-2" />}
                  Сохранить настройки
                </button>
              </div>
            )}
          </form>
        )}
      </div>

      {/* Управление */}
      <div className="bg-white dark:bg-gray-800 shadow-lg rounded-lg p-4 md:p-6">
        <h2 className="text-xl font-semibold text-gray-700 dark:text-gray-200 mb-3 pb-2 border-b dark:border-gray-700 flex items-center">
          <IconTool size={22} className="mr-2 text-primary" /> Операции с Хранилищем
        </h2>
        <div className="space-y-4">
          {/* Проверка состояния */}
          <div>
            <button onClick={handleCheckSpace} disabled={isCheckingSpace} className="bg-blue-500 hover:bg-blue-600 text-white font-medium py-2 px-3 rounded-md flex items-center text-sm transition-colors">
              {isCheckingSpace ? <Spinner size="h-4 w-4 mr-1.5" /> : <IconAlertCircle size={16} className="mr-1.5" />}
              Проверить состояние диска
            </button>
            {renderSpaceCheckResult()}
          </div>
          {/* Ручная очистка */}
          <div className="pt-3 border-t dark:border-gray-700">
             <h3 className="text-md font-semibold mb-1.5">Ручная очистка:</h3>
             <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 items-end">
                 <div>
                    <label htmlFor="targetSpaceMB" className="block text-xs font-medium text-gray-500 dark:text-gray-400">Целевое свободное место (MB, опц.):</label>
                    <input type="number" id="targetSpaceMB" name="targetSpaceMB" value={cleanupOptions.targetSpaceMB} onChange={handleCleanupOptionsChange} placeholder="Напр. 2000" className="mt-0.5 form-input text-sm"/>
                 </div>
                 <div>
                    <label htmlFor="batchSize" className="block text-xs font-medium text-gray-500 dark:text-gray-400">Размер пакета (опц.):</label>
                    <input type="number" id="batchSize" name="batchSize" value={cleanupOptions.batchSize} onChange={handleCleanupOptionsChange} placeholder="Напр. 100" className="mt-0.5 form-input text-sm"/>
                 </div>
                 <button onClick={handleTriggerCleanup} disabled={isCleaning} className="bg-orange-500 hover:bg-orange-600 text-white font-medium py-2 px-3 rounded-md flex items-center justify-center text-sm transition-colors h-fit">
                    {isCleaning ? <Spinner size="h-4 w-4 mr-1.5" /> : <IconPlayerPlay size={16} className="mr-1.5" />}
                    Запустить очистку
                </button>
             </div>
            {renderCleanupResult()}
          </div>
        </div>
      </div>
    </div>
  );
};

export default StorageManagementPage;