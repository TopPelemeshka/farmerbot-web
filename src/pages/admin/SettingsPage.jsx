// src/pages/admin/SettingsPage.jsx
import React, { useState, useEffect, useCallback } from 'react';
import { toast } from 'react-hot-toast';
import * as api from '../../services/api';
import Spinner from '../../components/Spinner';
import { IconSettings, IconDatabaseImport, IconDeviceFloppy } from '@tabler/icons-react';

const SettingsPage = () => {
    const [retentionSettings, setRetentionSettings] = useState({
        sensorDataRetentionDays: '',
        historyRetentionDays: '',
    });
    const [initialRetentionSettings, setInitialRetentionSettings] = useState(null);
    const [isLoading, setIsLoading] = useState(true);
    const [isSaving, setIsSaving] = useState(false);

    const fetchRetentionSettings = useCallback(async () => {
        setIsLoading(true);
        try {
            const response = await api.getRetentionSettings();
            const settings = response.data;
            setRetentionSettings({
                sensorDataRetentionDays: settings.sensorDataRetentionDays === null || settings.sensorDataRetentionDays === undefined ? '' : String(settings.sensorDataRetentionDays),
                historyRetentionDays: settings.historyRetentionDays === null || settings.historyRetentionDays === undefined ? '' : String(settings.historyRetentionDays),
            });
            setInitialRetentionSettings({ // Сохраняем для сравнения и чтобы правильно обработать -1
                sensorDataRetentionDays: String(settings.sensorDataRetentionDays),
                historyRetentionDays: String(settings.historyRetentionDays),
            });
        } catch (error) {
            toast.error("Ошибка загрузки настроек хранения данных.");
            console.error("Ошибка загрузки настроек хранения:", error);
        } finally {
            setIsLoading(false);
        }
    }, []);

    useEffect(() => {
        fetchRetentionSettings();
    }, [fetchRetentionSettings]);

    const handleInputChange = (e) => {
        const { name, value } = e.target;
        // Позволяем вводить '-' для -1, но затем валидируем
        if (value === '-' || value === '' || (!isNaN(parseInt(value, 10)) && parseInt(value,10) >= -1) ) {
            setRetentionSettings(prev => ({ ...prev, [name]: value }));
        }
    };

    const handleSubmit = async (e) => {
        e.preventDefault();
        
        const sensorDays = retentionSettings.sensorDataRetentionDays;
        const historyDays = retentionSettings.historyRetentionDays;

        if ((sensorDays !== '' && (isNaN(parseInt(sensorDays, 10)) || parseInt(sensorDays, 10) < -1)) ||
            (historyDays !== '' && (isNaN(parseInt(historyDays, 10)) || parseInt(historyDays, 10) < -1))) {
            toast.error("Значения должны быть целым числом >= -1 (или пустым для сброса на дефолт API, если он есть).");
            return;
        }
        
        const payload = {};
        // Отправляем только измененные значения
        // Преобразуем пустые строки в null, чтобы API мог сбросить на свои значения по умолчанию, если такие есть, или обработать как "не изменять"
        // Либо сервер должен быть готов принять null/undefined и не менять значение, если поле не передано
        // Для нашего API -1 это бессрочно. Если поле не передано, оно не меняется.
        // Поэтому отправляем только то, что изменилось от исходного значения.

        const currentSensorDaysStr = sensorDays === '' ? null : String(parseInt(sensorDays, 10));
        const currentHistoryDaysStr = historyDays === '' ? null : String(parseInt(historyDays, 10));

        if (currentSensorDaysStr !== initialRetentionSettings.sensorDataRetentionDays) {
            payload.sensorDataRetentionDays = sensorDays === '' ? null : parseInt(sensorDays, 10);
        }
        if (currentHistoryDaysStr !== initialRetentionSettings.historyRetentionDays) {
            payload.historyRetentionDays = historyDays === '' ? null : parseInt(historyDays, 10);
        }
        
        if (Object.keys(payload).length === 0) {
            toast.info("Нет изменений для сохранения.");
            return;
        }

        setIsSaving(true);
        try {
            const response = await api.updateRetentionSettings(payload);
            const updatedSettings = response.data;
            setRetentionSettings({ // Обновляем форму актуальными значениями с сервера
                 sensorDataRetentionDays: updatedSettings.sensorDataRetentionDays === null || updatedSettings.sensorDataRetentionDays === undefined ? '' : String(updatedSettings.sensorDataRetentionDays),
                historyRetentionDays: updatedSettings.historyRetentionDays === null || updatedSettings.historyRetentionDays === undefined ? '' : String(updatedSettings.historyRetentionDays),
            });
             setInitialRetentionSettings({
                sensorDataRetentionDays: String(updatedSettings.sensorDataRetentionDays),
                historyRetentionDays: String(updatedSettings.historyRetentionDays),
            });
            toast.success("Настройки хранения данных обновлены.");
        } catch (error) {
            toast.error(error.response?.data?.message || "Ошибка сохранения настроек.");
            console.error("Ошибка сохранения настроек:", error.response?.data || error);
        } finally {
            setIsSaving(false);
        }
    };
    
    const noChanges = JSON.stringify({
        sensorDataRetentionDays: retentionSettings.sensorDataRetentionDays === '' ? null : String(parseInt(retentionSettings.sensorDataRetentionDays,10)),
        historyRetentionDays: retentionSettings.historyRetentionDays === '' ? null : String(parseInt(retentionSettings.historyRetentionDays,10))
    }) === JSON.stringify({
        sensorDataRetentionDays: initialRetentionSettings?.sensorDataRetentionDays === 'null' ? null : initialRetentionSettings?.sensorDataRetentionDays,
        historyRetentionDays: initialRetentionSettings?.historyRetentionDays === 'null' ? null : initialRetentionSettings?.historyRetentionDays,
    });


    return (
        <div className="p-6">
            <h1 className="text-3xl font-semibold text-gray-800 dark:text-white mb-6 flex items-center">
                <IconSettings size={30} className="mr-3 text-primary" /> Настройки Системы
            </h1>
            
            <form onSubmit={handleSubmit} className="bg-white dark:bg-gray-800 shadow-xl rounded-lg p-6">
                <h2 className="text-xl font-semibold text-gray-700 dark:text-gray-200 mb-1 flex items-center">
                    <IconDatabaseImport size={24} className="mr-2 text-gray-500 dark:text-gray-400"/> Сроки Хранения Исторических Данных
                </h2>
                <p className="text-xs text-gray-500 dark:text-gray-400 mb-4">
                    Укажите количество дней для хранения данных. Значение `-1` означает "хранить бессрочно".
                    Оставьте поле пустым, чтобы не изменять текущее значение или если API поддерживает сброс на значение по умолчанию (не применимо для данного API, т.к. он ожидает число или `-1`).
                </p>

                {isLoading && !initialRetentionSettings ? (
                    <div className="flex justify-center items-center h-32"><Spinner size="h-8 w-8" /><p className="ml-2">Загрузка настроек...</p></div>
                ) : (
                    <div className="space-y-4">
                        <div>
                            <label htmlFor="sensorDataRetentionDays" className="block text-sm font-medium text-gray-700 dark:text-gray-300">
                                Данные сенсоров (дней)
                            </label>
                            <input 
                                type="number" 
                                name="sensorDataRetentionDays" 
                                id="sensorDataRetentionDays" 
                                value={retentionSettings.sensorDataRetentionDays} 
                                onChange={handleInputChange}
                                min="-1"
                                placeholder="Напр. 365 или -1"
                                className="mt-1 form-input w-full md:w-1/2"
                            />
                        </div>
                        <div>
                            <label htmlFor="historyRetentionDays" className="block text-sm font-medium text-gray-700 dark:text-gray-300">
                                История операций и команд (дней)
                            </label>
                            <input 
                                type="number" 
                                name="historyRetentionDays" 
                                id="historyRetentionDays" 
                                value={retentionSettings.historyRetentionDays} 
                                onChange={handleInputChange}
                                min="-1"
                                placeholder="Напр. 90 или -1"
                                className="mt-1 form-input w-full md:w-1/2"
                            />
                        </div>
                        <div className="pt-4 flex justify-end">
                            <button 
                                type="submit" 
                                disabled={isSaving || isLoading || noChanges}
                                className="bg-primary hover:bg-primary-dark text-white font-medium py-2 px-4 rounded-md flex items-center transition-colors disabled:opacity-60"
                            >
                                {isSaving ? <Spinner size="h-5 w-5 mr-2"/> : <IconDeviceFloppy size={18} className="mr-2"/>}
                                {isSaving ? 'Сохранение...' : 'Сохранить настройки'}
                            </button>
                        </div>
                    </div>
                )}
            </form>
            {/* Здесь можно будет добавить другие вкладки/секции настроек в будущем */}
        </div>
    );
};

export default SettingsPage;