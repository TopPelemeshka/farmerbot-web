// src/pages/admin/SettingsPage.jsx
import React, { useState, useEffect, useCallback } from 'react';
import { toast } from 'react-hot-toast';
import * as api from '../../services/api';
import Spinner from '../../components/Spinner';
import useAuthStore from '../../store/authStore';
import { IconSettings, IconDatabaseImport, IconDeviceFloppy, IconEngine } from '@tabler/icons-react';

const SettingsPage = () => {
    const [activeTab, setActiveTab] = useState('retention');
    const user = useAuthStore((state) => state.user);
    const isAdmin = user?.role === 'admin';

    // Состояния для настроек хранения
    const [retentionSettings, setRetentionSettings] = useState({
        sensorDataRetentionDays: '',
        historyRetentionDays: '',
    });
    const [initialRetentionSettings, setInitialRetentionSettings] = useState({
        sensorDataRetentionDays: '',
        historyRetentionDays: '',
    });
    const [isRetentionLoading, setIsRetentionLoading] = useState(true);
    const [isRetentionSaving, setIsRetentionSaving] = useState(false);

    // Состояния для настроек движка
    const [engineSettings, setEngineSettings] = useState({
        maxDataAgeMinutes: '',
        globalStatusPollIntervalMinutes: '',
        globalDataPollIntervalMinutes: '',
        engineIntervalMs: '',
    });
    const [initialEngineSettings, setInitialEngineSettings] = useState({
        maxDataAgeMinutes: '',
        globalStatusPollIntervalMinutes: '',
        globalDataPollIntervalMinutes: '',
        engineIntervalMs: '',
    });
    const [isEngineLoading, setIsEngineLoading] = useState(true);
    const [isEngineSaving, setIsEngineSaving] = useState(false);


    const fetchRetentionSettings = useCallback(async () => {
        setIsRetentionLoading(true);
        try {
            const response = await api.getRetentionSettings();
            const settings = response.data;
            const currentValues = {
                sensorDataRetentionDays: settings.sensorDataRetentionDays === null || settings.sensorDataRetentionDays === undefined ? '' : String(settings.sensorDataRetentionDays),
                historyRetentionDays: settings.historyRetentionDays === null || settings.historyRetentionDays === undefined ? '' : String(settings.historyRetentionDays),
            };
            setRetentionSettings(currentValues);
            setInitialRetentionSettings(currentValues);
        } catch (error) {
            toast.error("Ошибка загрузки настроек хранения данных.");
            console.error("Ошибка загрузки настроек хранения:", error.response?.data || error);
        } finally {
            setIsRetentionLoading(false);
        }
    }, []);

    const fetchEngineSettings = useCallback(async () => {
        setIsEngineLoading(true);
        try {
            const response = await api.getEngineSettings();
            const settings = response.data;
            const currentValues = {
                maxDataAgeMinutes: settings.maxDataAgeMinutes === null || settings.maxDataAgeMinutes === undefined ? '' : String(settings.maxDataAgeMinutes),
                globalStatusPollIntervalMinutes: settings.globalStatusPollIntervalMinutes === null || settings.globalStatusPollIntervalMinutes === undefined ? '' : String(settings.globalStatusPollIntervalMinutes),
                globalDataPollIntervalMinutes: settings.globalDataPollIntervalMinutes === null || settings.globalDataPollIntervalMinutes === undefined ? '' : String(settings.globalDataPollIntervalMinutes),
                engineIntervalMs: String(settings.engineIntervalMs || ''),
            };
            setEngineSettings(currentValues);
            setInitialEngineSettings(currentValues);
        } catch (error) {
            toast.error("Ошибка загрузки настроек движка.");
            console.error("Ошибка загрузки настроек движка:", error.response?.data || error);
        } finally {
            setIsEngineLoading(false);
        }
    }, []);

    useEffect(() => {
        if (activeTab === 'retention') {
            fetchRetentionSettings();
        } else if (activeTab === 'engine') {
            fetchEngineSettings();
        }
    }, [activeTab, fetchRetentionSettings, fetchEngineSettings]);

    const handleRetentionInputChange = (e) => {
        if (!isAdmin) return;
        const { name, value } = e.target;
        if (value === '-' || value === '' || (!isNaN(parseInt(value, 10)) && parseInt(value,10) >= -1) ) {
            setRetentionSettings(prev => ({ ...prev, [name]: value }));
        }
    };
    
    const handleEngineInputChange = (e) => {
        if (!isAdmin) return;
        const { name, value } = e.target;
        if (name === 'engineIntervalMs') return;
        if (value === '' || (!isNaN(parseInt(value, 10)) && parseInt(value,10) >= 0) ) {
            setEngineSettings(prev => ({ ...prev, [name]: value }));
        }
    };

    const handleRetentionSubmit = async (e) => {
        e.preventDefault();
        if (!isAdmin) return;
        
        const sensorDays = retentionSettings.sensorDataRetentionDays;
        const historyDays = retentionSettings.historyRetentionDays;

        if ((sensorDays !== '' && (isNaN(parseInt(sensorDays, 10)) || parseInt(sensorDays, 10) < -1)) ||
            (historyDays !== '' && (isNaN(parseInt(historyDays, 10)) || parseInt(historyDays, 10) < -1))) {
            toast.error("Значения для хранения должны быть целым числом >= -1.");
            return;
        }
        
        const payload = {};
        const currentSensorDaysVal = sensorDays === '' ? null : parseInt(sensorDays, 10);
        const currentHistoryDaysVal = historyDays === '' ? null : parseInt(historyDays, 10);

        const initialSensorDaysVal = initialRetentionSettings.sensorDataRetentionDays === '' ? null : parseInt(initialRetentionSettings.sensorDataRetentionDays, 10);
        const initialHistoryDaysVal = initialRetentionSettings.historyRetentionDays === '' ? null : parseInt(initialRetentionSettings.historyRetentionDays, 10);

        if (currentSensorDaysVal !== initialSensorDaysVal) {
            payload.sensorDataRetentionDays = currentSensorDaysVal;
        }
        if (currentHistoryDaysVal !== initialHistoryDaysVal) {
            payload.historyRetentionDays = currentHistoryDaysVal;
        }
        
        if (Object.keys(payload).length === 0) {
            toast.info("Нет изменений для сохранения настроек хранения.");
            return;
        }

        setIsRetentionSaving(true);
        try {
            const response = await api.updateRetentionSettings(payload);
            const updated = response.data;
            const newSettings = {
                sensorDataRetentionDays: updated.sensorDataRetentionDays === null || updated.sensorDataRetentionDays === undefined ? '' : String(updated.sensorDataRetentionDays),
                historyRetentionDays: updated.historyRetentionDays === null || updated.historyRetentionDays === undefined ? '' : String(updated.historyRetentionDays),
            };
            setRetentionSettings(newSettings);
            setInitialRetentionSettings(newSettings);
            toast.success("Настройки хранения данных обновлены.");
        } catch (error) {
            toast.error(error.response?.data?.message || "Ошибка сохранения настроек хранения.");
        } finally {
            setIsRetentionSaving(false);
        }
    };

    const handleEngineSubmit = async (e) => {
        e.preventDefault();
        if (!isAdmin) return;
        const { maxDataAgeMinutes, globalStatusPollIntervalMinutes, globalDataPollIntervalMinutes } = engineSettings;

        if ((maxDataAgeMinutes !== '' && (isNaN(parseInt(maxDataAgeMinutes, 10)) || parseInt(maxDataAgeMinutes, 10) < 0)) ||
            (globalStatusPollIntervalMinutes !== '' && (isNaN(parseInt(globalStatusPollIntervalMinutes, 10)) || parseInt(globalStatusPollIntervalMinutes, 10) < 0)) ||
            (globalDataPollIntervalMinutes !== '' && (isNaN(parseInt(globalDataPollIntervalMinutes, 10)) || parseInt(globalDataPollIntervalMinutes, 10) < 0))
        ) {
            toast.error("Значения интервалов движка должны быть целым числом >= 0 (0 для отключения).");
            return;
        }

        const payload = {};
        const currentMaxDataAge = maxDataAgeMinutes === '' ? null : Number(maxDataAgeMinutes);
        const currentGlobalStatusPoll = globalStatusPollIntervalMinutes === '' ? null : Number(globalStatusPollIntervalMinutes);
        const currentGlobalDataPoll = globalDataPollIntervalMinutes === '' ? null : Number(globalDataPollIntervalMinutes);
        
        const initialMaxDataAge = initialEngineSettings.maxDataAgeMinutes === '' || initialEngineSettings.maxDataAgeMinutes === 'null' ? null : Number(initialEngineSettings.maxDataAgeMinutes);
        const initialGlobalStatusPoll = initialEngineSettings.globalStatusPollIntervalMinutes === '' || initialEngineSettings.globalStatusPollIntervalMinutes === 'null' ? null : Number(initialEngineSettings.globalStatusPollIntervalMinutes);
        const initialGlobalDataPoll = initialEngineSettings.globalDataPollIntervalMinutes === '' || initialEngineSettings.globalDataPollIntervalMinutes === 'null' ? null : Number(initialEngineSettings.globalDataPollIntervalMinutes);

        if (currentMaxDataAge !== initialMaxDataAge) {
            payload.maxDataAgeMinutes = currentMaxDataAge;
        }
        if (currentGlobalStatusPoll !== initialGlobalStatusPoll) {
            payload.globalStatusPollIntervalMinutes = currentGlobalStatusPoll;
        }
        if (currentGlobalDataPoll !== initialGlobalDataPoll) {
            payload.globalDataPollIntervalMinutes = currentGlobalDataPoll;
        }

        if (Object.keys(payload).length === 0) {
            toast.info("Нет изменений для сохранения настроек движка.");
            return;
        }
        
        setIsEngineSaving(true);
        try {
            const response = await api.updateEngineSettings(payload);
            const updated = response.data.settings; 
            const newSettings = {
                maxDataAgeMinutes: updated.maxDataAgeMinutes === null || updated.maxDataAgeMinutes === undefined ? '' : String(updated.maxDataAgeMinutes),
                globalStatusPollIntervalMinutes: updated.globalStatusPollIntervalMinutes === null || updated.globalStatusPollIntervalMinutes === undefined ? '' : String(updated.globalStatusPollIntervalMinutes),
                globalDataPollIntervalMinutes: updated.globalDataPollIntervalMinutes === null || updated.globalDataPollIntervalMinutes === undefined ? '' : String(updated.globalDataPollIntervalMinutes),
                engineIntervalMs: String(updated.engineIntervalMs || ''),
            };
            setEngineSettings(newSettings);
            setInitialEngineSettings(newSettings);
            toast.success(response.data.message || "Настройки движка обновлены.");
        } catch (error) {
            toast.error(error.response?.data?.message || "Ошибка сохранения настроек движка.");
            console.error("Ошибка сохранения настроек движка:", error.response?.data || error);
        } finally {
            setIsEngineSaving(false);
        }
    };
    
    const noRetentionChanges = !initialRetentionSettings || (
        (retentionSettings.sensorDataRetentionDays === '' ? null : parseInt(retentionSettings.sensorDataRetentionDays, 10)) === (initialRetentionSettings.sensorDataRetentionDays === '' ? null : parseInt(initialRetentionSettings.sensorDataRetentionDays, 10)) &&
        (retentionSettings.historyRetentionDays === '' ? null : parseInt(retentionSettings.historyRetentionDays, 10)) === (initialRetentionSettings.historyRetentionDays === '' ? null : parseInt(initialRetentionSettings.historyRetentionDays, 10))
    );
    
    const noEngineChangesMade = () => {
        if (!initialEngineSettings) return true;
        const currentMaxDataAge = engineSettings.maxDataAgeMinutes === '' ? null : Number(engineSettings.maxDataAgeMinutes);
        const currentGlobalStatusPoll = engineSettings.globalStatusPollIntervalMinutes === '' ? null : Number(engineSettings.globalStatusPollIntervalMinutes);
        const currentGlobalDataPoll = engineSettings.globalDataPollIntervalMinutes === '' ? null : Number(engineSettings.globalDataPollIntervalMinutes);

        const initialMaxDataAge = initialEngineSettings.maxDataAgeMinutes === '' || initialEngineSettings.maxDataAgeMinutes === 'null' ? null : Number(initialEngineSettings.maxDataAgeMinutes);
        const initialGlobalStatusPoll = initialEngineSettings.globalStatusPollIntervalMinutes === '' || initialEngineSettings.globalStatusPollIntervalMinutes === 'null' ? null : Number(initialEngineSettings.globalStatusPollIntervalMinutes);
        const initialGlobalDataPoll = initialEngineSettings.globalDataPollIntervalMinutes === '' || initialEngineSettings.globalDataPollIntervalMinutes === 'null' ? null : Number(initialEngineSettings.globalDataPollIntervalMinutes);

        return currentMaxDataAge === initialMaxDataAge &&
               currentGlobalStatusPoll === initialGlobalStatusPoll &&
               currentGlobalDataPoll === initialGlobalDataPoll;
    };

    return (
        <div className="p-6">
            <h1 className="text-3xl font-semibold text-gray-800 dark:text-white mb-6 flex items-center">
                <IconSettings size={30} className="mr-3 text-primary" /> Настройки Системы
            </h1>
            
            <div className="mb-6 border-b border-gray-200 dark:border-gray-700">
                <nav className="-mb-px flex space-x-8" aria-label="Tabs">
                     <button
                        onClick={() => setActiveTab('retention')}
                        className={`${
                        activeTab === 'retention'
                            ? 'border-primary text-primary'
                            : 'border-transparent text-gray-500 hover:text-gray-700 hover:border-gray-300 dark:text-gray-400 dark:hover:text-gray-200 dark:hover:border-gray-600'
                        } whitespace-nowrap py-3 px-1 border-b-2 font-medium text-sm flex items-center`}
                    >
                        <IconDatabaseImport size={18} className="mr-2" /> Хранение Данных
                    </button>
                    <button
                        onClick={() => setActiveTab('engine')}
                        className={`${
                        activeTab === 'engine'
                            ? 'border-primary text-primary'
                            : 'border-transparent text-gray-500 hover:text-gray-700 hover:border-gray-300 dark:text-gray-400 dark:hover:text-gray-200 dark:hover:border-gray-600'
                        } whitespace-nowrap py-3 px-1 border-b-2 font-medium text-sm flex items-center`}
                    >
                       <IconEngine size={18} className="mr-2" /> Настройки Движка
                    </button>
                </nav>
            </div>

            {activeTab === 'retention' && (
                <form onSubmit={handleRetentionSubmit} className="bg-white dark:bg-gray-800 shadow-xl rounded-lg p-6">
                    <h2 className="text-xl font-semibold text-gray-700 dark:text-gray-200 mb-1">Сроки Хранения Исторических Данных</h2>
                    <p className="text-xs text-gray-500 dark:text-gray-400 mb-4">
                        Укажите количество дней. `-1` = бессрочно.
                    </p>
                    {isRetentionLoading && !initialRetentionSettings ? (
                        <div className="flex justify-center items-center h-32"><Spinner/> <p className="ml-2">Загрузка...</p></div>
                    ) : (
                        <div className="space-y-4">
                            <div>
                                <label htmlFor="sensorDataRetentionDays" className="block text-sm font-medium text-gray-700 dark:text-gray-300">Данные сенсоров (дней)</label>
                                <input type="number" name="sensorDataRetentionDays" id="sensorDataRetentionDays" value={retentionSettings.sensorDataRetentionDays} onChange={handleRetentionInputChange} min="-1" placeholder="-1 (бессрочно)" className="mt-1 form-input w-full md:w-1/2" disabled={!isAdmin}/>
                            </div>
                            <div>
                                <label htmlFor="historyRetentionDays" className="block text-sm font-medium text-gray-700 dark:text-gray-300">История операций и команд (дней)</label>
                                <input type="number" name="historyRetentionDays" id="historyRetentionDays" value={retentionSettings.historyRetentionDays} onChange={handleRetentionInputChange} min="-1" placeholder="-1 (бессрочно)" className="mt-1 form-input w-full md:w-1/2" disabled={!isAdmin}/>
                            </div>
                            {isAdmin && (
                                <div className="pt-4 flex justify-end">
                                    <button type="submit" disabled={isRetentionSaving || isRetentionLoading || noRetentionChanges} className="bg-primary hover:bg-primary-dark text-white font-medium py-2 px-4 rounded-md flex items-center disabled:opacity-60">
                                        {isRetentionSaving ? <Spinner size="h-5 w-5 mr-2"/> : <IconDeviceFloppy size={18} className="mr-2"/>}
                                        {isRetentionSaving ? 'Сохранение...' : 'Сохранить Хранение'}
                                    </button>
                                </div>
                            )}
                        </div>
                    )}
                </form>
            )}

            {activeTab === 'engine' && (
                 <form onSubmit={handleEngineSubmit} className="bg-white dark:bg-gray-800 shadow-xl rounded-lg p-6">
                    <h2 className="text-xl font-semibold text-gray-700 dark:text-gray-200 mb-1">Настройки Движка и Опроса</h2>
                     <p className="text-xs text-gray-500 dark:text-gray-400 mb-4">
                        Значение `0` для интервалов отключает соответствующий глобальный опрос/проверку.
                    </p>
                    {isEngineLoading && !initialEngineSettings ? (
                        <div className="flex justify-center items-center h-32"><Spinner /> <p className="ml-2">Загрузка...</p></div>
                    ) : (
                        <div className="space-y-4">
                            <div>
                                <label htmlFor="maxDataAgeMinutes" className="block text-sm font-medium text-gray-700 dark:text-gray-300">Макс. возраст данных для триггеров (мин)</label>
                                <input type="number" name="maxDataAgeMinutes" id="maxDataAgeMinutes" value={engineSettings.maxDataAgeMinutes} onChange={handleEngineInputChange} min="0" placeholder="Напр. 60" className="mt-1 form-input w-full md:w-1/2" disabled={!isAdmin}/>
                            </div>
                             <div>
                                <label htmlFor="globalStatusPollIntervalMinutes" className="block text-sm font-medium text-gray-700 dark:text-gray-300">Глобальный интервал опроса статусов (мин)</label>
                                <input type="number" name="globalStatusPollIntervalMinutes" id="globalStatusPollIntervalMinutes" value={engineSettings.globalStatusPollIntervalMinutes} onChange={handleEngineInputChange} min="0" placeholder="Напр. 30" className="mt-1 form-input w-full md:w-1/2" disabled={!isAdmin}/>
                            </div>
                            <div>
                                <label htmlFor="globalDataPollIntervalMinutes" className="block text-sm font-medium text-gray-700 dark:text-gray-300">Глобальный интервал опроса данных сенсоров (мин)</label>
                                <input type="number" name="globalDataPollIntervalMinutes" id="globalDataPollIntervalMinutes" value={engineSettings.globalDataPollIntervalMinutes} onChange={handleEngineInputChange} min="0" placeholder="Напр. 5" className="mt-1 form-input w-full md:w-1/2" disabled={!isAdmin}/>
                            </div>
                            <div>
                                <label className="block text-sm font-medium text-gray-700 dark:text-gray-300">Частота проверки движка сценариев (мс)</label>
                                <p className="mt-1 text-sm p-2 bg-gray-100 dark:bg-gray-700 rounded-md w-full md:w-1/2">{engineSettings.engineIntervalMs} (не изменяется через API)</p>
                            </div>
                            {isAdmin && (
                                <div className="pt-4 flex justify-end">
                                    <button type="submit" disabled={isEngineSaving || isEngineLoading || noEngineChangesMade()} className="bg-primary hover:bg-primary-dark text-white font-medium py-2 px-4 rounded-md flex items-center disabled:opacity-60">
                                        {isEngineSaving ? <Spinner size="h-5 w-5 mr-2"/> : <IconDeviceFloppy size={18} className="mr-2"/>}
                                        {isEngineSaving ? 'Сохранение...' : 'Сохранить Настройки Движка'}
                                    </button>
                                </div>
                            )}
                        </div>
                    )}
                </form>
            )}
        </div>
    );
};

export default SettingsPage;