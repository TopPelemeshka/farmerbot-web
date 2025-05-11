// src/pages/admin/ApiKeyManagementPage.jsx
import React, { useState, useEffect, useCallback } from 'react';
import { toast } from 'react-hot-toast';
import * as api from '../../services/api';
import Spinner from '../../components/Spinner';
import { IconLockAccess, IconPlus, IconEdit, IconTrash, IconToggleLeft, IconToggleRight, IconKey, IconClipboardText, IconRefresh } from '@tabler/icons-react';

const ROLE_OPTIONS = [
    { value: 'read_only', label: 'Только чтение (read_only)' },
    { value: 'management', label: 'Управление (management)' },
    { value: 'admin', label: 'Администратор (admin)' },
];

const ApiKeyFormModal = ({ isOpen, onClose, onSave, apiKeyToEdit }) => {
    const [formData, setFormData] = useState({
        key: '',
        description: '',
        role: 'read_only',
        is_enabled: true,
    });
    const [isSubmitting, setIsSubmitting] = useState(false);
    const isEditMode = !!apiKeyToEdit;

    useEffect(() => {
        if (apiKeyToEdit) {
            setFormData({
                key: apiKeyToEdit.key,
                description: apiKeyToEdit.description || '',
                role: apiKeyToEdit.role,
                is_enabled: apiKeyToEdit.is_enabled,
            });
        } else {
            setFormData({ key: '', description: '', role: 'read_only', is_enabled: true });
        }
    }, [apiKeyToEdit, isOpen]);

    const handleChange = (e) => {
        const { name, value, type, checked } = e.target;
        setFormData(prev => ({ ...prev, [name]: type === 'checkbox' ? checked : value }));
    };

    const handleSubmit = async (e) => {
        e.preventDefault();
        if (!formData.key && !isEditMode) { // Ключ обязателен только при создании
            toast.error("Значение ключа обязательно для создания.");
            return;
        }
        setIsSubmitting(true);
        try {
            await onSave(formData, isEditMode);
            onClose();
        } catch (error) {
            // Ошибки обрабатываются в родительском компоненте через onSave
        } finally {
            setIsSubmitting(false);
        }
    };
    
    const generateRandomKey = () => {
        const array = new Uint32Array(8); // 8 * 4 байта = 32 байта = 256 бит
        window.crypto.getRandomValues(array);
        const key = Array.from(array, dec => ('0' + dec.toString(16)).slice(-2)).join('');
        setFormData(prev => ({...prev, key: `fbk_${key}`.substring(0, 40)})); // Пример префикса и длины
        toast.success("Сгенерирован случайный ключ. Скопируйте его!");
    };

    if (!isOpen) return null;

    return (
        <div className="fixed inset-0 bg-gray-600 bg-opacity-75 flex justify-center items-start pt-10 md:pt-20 p-4 z-50">
            <div className="bg-white dark:bg-gray-800 p-6 rounded-lg shadow-xl w-full max-w-lg max-h-[85vh] overflow-y-auto">
                <h3 className="text-xl font-semibold text-gray-800 dark:text-white mb-4">
                    {isEditMode ? 'Редактировать API Ключ' : 'Добавить API Ключ'}
                </h3>
                <form onSubmit={handleSubmit} className="space-y-4">
                    {!isEditMode && (
                        <div>
                            <label htmlFor="key" className="block text-sm font-medium text-gray-700 dark:text-gray-300">Значение ключа*</label>
                            <div className="mt-1 flex rounded-md shadow-sm">
                                <input type="text" name="key" id="key" value={formData.key} onChange={handleChange} required 
                                className="form-input flex-1 min-w-0 rounded-none rounded-l-md"/>
                                <button type="button" onClick={generateRandomKey} title="Сгенерировать случайный ключ"
                                    className="inline-flex items-center px-3 rounded-r-md border border-l-0 border-gray-300 dark:border-gray-600 bg-gray-50 dark:bg-gray-700 text-gray-500 dark:text-gray-400 hover:bg-gray-100 dark:hover:bg-gray-600 text-sm">
                                    <IconKey size={18}/>
                                </button>
                            </div>
                             <p className="mt-1 text-xs text-gray-500 dark:text-gray-400">Рекомендуется сложный, случайно сгенерированный ключ (мин. 32 символа).</p>
                        </div>
                    )}
                    {isEditMode && (
                        <div>
                            <label className="block text-sm font-medium text-gray-700 dark:text-gray-300">Ключ (нельзя изменить)</label>
                            <p className="mt-1 text-sm p-2 bg-gray-100 dark:bg-gray-700 rounded-md font-mono break-all">{formData.key}</p>
                        </div>
                    )}
                    <div>
                        <label htmlFor="description" className="block text-sm font-medium text-gray-700 dark:text-gray-300">Описание</label>
                        <input type="text" name="description" id="description" value={formData.description} onChange={handleChange} className="mt-1 form-input"/>
                    </div>
                    <div>
                        <label htmlFor="role" className="block text-sm font-medium text-gray-700 dark:text-gray-300">Роль*</label>
                        <select name="role" id="role" value={formData.role} onChange={handleChange} required className="mt-1 form-select">
                            {ROLE_OPTIONS.map(opt => <option key={opt.value} value={opt.value}>{opt.label}</option>)}
                        </select>
                    </div>
                    {isEditMode && ( // Статус активности редактируется только через отдельные кнопки в таблице
                         <div>
                            <label className="block text-sm font-medium text-gray-700 dark:text-gray-300">Статус</label>
                            <p className={`mt-1 text-sm p-2 rounded-md ${formData.is_enabled ? 'bg-green-100 dark:bg-green-700 text-green-700 dark:text-green-200' : 'bg-red-100 dark:bg-red-700 text-red-700 dark:text-red-200'}`}>
                                {formData.is_enabled ? 'Включен' : 'Отключен'}
                            </p>
                        </div>
                    )}
                    {!isEditMode && (
                        <div className="flex items-center">
                            <input type="checkbox" name="is_enabled" id="is_enabled_form" checked={formData.is_enabled} onChange={handleChange} className="form-checkbox"/>
                            <label htmlFor="is_enabled_form" className="ml-2 text-sm text-gray-700 dark:text-gray-300">Включен при создании</label>
                        </div>
                    )}
                    <div className="pt-4 flex justify-end space-x-3">
                        <button type="button" onClick={onClose} className="px-4 py-2 text-sm font-medium text-gray-700 dark:text-gray-300 bg-gray-100 dark:bg-gray-600 hover:bg-gray-200 dark:hover:bg-gray-500 rounded-md border border-gray-300 dark:border-gray-500">Отмена</button>
                        <button type="submit" disabled={isSubmitting} className="px-4 py-2 text-sm font-medium text-white bg-primary hover:bg-primary-dark rounded-md flex items-center disabled:opacity-50">
                            {isSubmitting ? <Spinner size="h-4 w-4 mr-2"/> : <IconDeviceFloppy size={18} className="mr-2"/>}
                            {isSubmitting ? 'Сохранение...' : 'Сохранить'}
                        </button>
                    </div>
                </form>
            </div>
        </div>
    );
};


const ApiKeyManagementPage = () => {
    const [apiKeys, setApiKeys] = useState([]);
    const [isLoading, setIsLoading] = useState(true);
    const [isModalOpen, setIsModalOpen] = useState(false);
    const [editingApiKey, setEditingApiKey] = useState(null); // null для создания, объект ключа для редактирования

    const fetchApiKeys = useCallback(async (showLoadingIndicator = true) => {
        if (showLoadingIndicator) setIsLoading(true);
        try {
            const response = await api.getApiKeys();
            setApiKeys(response.data || []);
        } catch (error) {
            toast.error("Ошибка загрузки API ключей.");
            console.error("Ошибка API ключей:", error);
        } finally {
            if (showLoadingIndicator) setIsLoading(false);
        }
    }, []);

    useEffect(() => {
        fetchApiKeys();
    }, [fetchApiKeys]);

    const handleOpenCreateModal = () => {
        setEditingApiKey(null);
        setIsModalOpen(true);
    };

    const handleOpenEditModal = (apiKey) => {
        setEditingApiKey(apiKey);
        setIsModalOpen(true);
    };

    const handleSaveApiKey = async (formData, isEditMode) => {
        try {
            if (isEditMode && editingApiKey) {
                // Только роль и описание можно менять через общую форму
                const dataToUpdate = {};
                if (formData.role !== editingApiKey.role) dataToUpdate.role = formData.role;
                if (formData.description !== (editingApiKey.description || '')) dataToUpdate.description = formData.description;
                
                if (Object.keys(dataToUpdate).length > 0) {
                     await api.updateApiKey(editingApiKey.key, dataToUpdate);
                     toast.success(`Ключ "${editingApiKey.key.substring(0,10)}..." обновлен.`);
                } else {
                    toast.info("Нет изменений для сохранения.");
                }
            } else {
                await api.createApiKey({ 
                    key: formData.key, 
                    description: formData.description, 
                    role: formData.role,
                    is_enabled: formData.is_enabled 
                });
                toast.success(`Ключ "${formData.key.substring(0,10)}..." создан.`);
            }
            fetchApiKeys(false); // Обновить список без индикатора основной загрузки
        } catch (error) {
            const errorMsg = error.response?.data?.message || (isEditMode ? 'Ошибка обновления ключа.' : 'Ошибка создания ключа.');
            toast.error(errorMsg);
            console.error("Ошибка сохранения ключа:", error.response?.data || error);
            throw error; // Чтобы модальное окно не закрылось при ошибке
        }
    };

    const handleToggleEnable = async (apiKey) => {
        const action = apiKey.is_enabled ? api.disableApiKey : api.enableApiKey;
        const actionName = apiKey.is_enabled ? 'отключен' : 'включен';
        try {
            await action(apiKey.key);
            toast.success(`Ключ "${apiKey.key.substring(0,10)}..." успешно ${actionName}.`);
            fetchApiKeys(false);
        } catch (error) {
            toast.error(`Ошибка ${actionName.slice(0,-2)}ия ключа.`);
        }
    };

    const handleDeleteApiKey = async (apiKey) => {
        if (window.confirm(`Вы уверены, что хотите удалить ключ "${apiKey.key.substring(0,10)}..."? Это действие необратимо.`)) {
            try {
                await api.deleteApiKey(apiKey.key);
                toast.success(`Ключ "${apiKey.key.substring(0,10)}..." удален.`);
                fetchApiKeys(false);
            } catch (error) {
                toast.error('Ошибка удаления ключа.');
            }
        }
    };
    
    const copyToClipboard = (text) => {
        navigator.clipboard.writeText(text).then(() => {
            toast.success("Ключ скопирован в буфер обмена!");
        }, (err) => {
            toast.error("Не удалось скопировать ключ.");
            console.error('Ошибка копирования: ', err);
        });
    };

    return (
        <div className="p-6">
            <h1 className="text-3xl font-semibold text-gray-800 dark:text-white mb-6 flex items-center">
                <IconLockAccess size={30} className="mr-3 text-primary" /> Управление API Ключами
            </h1>

            <div className="mb-6 flex justify-between items-center">
                <p className="text-sm text-gray-600 dark:text-gray-400">
                    Управление API-ключами для доступа к FarmerBot API.
                </p>
                <div className="flex space-x-2">
                     <button 
                        onClick={() => fetchApiKeys(true)} 
                        disabled={isLoading}
                        className="bg-blue-500 hover:bg-blue-600 text-white font-medium py-2 px-3 rounded-md flex items-center text-sm transition-colors disabled:opacity-70"
                        title="Обновить список ключей"
                    >
                        {isLoading && apiKeys.length === 0 ? <Spinner size="h-4 w-4 mr-1.5" /> : <IconRefresh size={16} className="mr-1.5" />} Обновить
                    </button>
                    <button onClick={handleOpenCreateModal} className="bg-primary hover:bg-primary-dark text-white font-medium py-2 px-3 rounded-md flex items-center text-sm transition-colors">
                        <IconPlus size={16} className="mr-1.5" /> Добавить ключ
                    </button>
                </div>
            </div>

            {isLoading && apiKeys.length === 0 ? (
                <div className="flex justify-center items-center h-40"><Spinner size="h-8 w-8" /> <p className="ml-3">Загрузка ключей...</p></div>
            ) : apiKeys.length === 0 ? (
                <p className="text-center text-gray-500 dark:text-gray-400 py-8">API ключи не найдены. Добавьте первый ключ.</p>
            ) : (
                <div className="overflow-x-auto bg-white dark:bg-gray-800 shadow-md rounded-lg">
                    <table className="min-w-full divide-y divide-gray-200 dark:divide-gray-700">
                        <thead className="bg-gray-50 dark:bg-gray-700">
                            <tr>
                                <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 dark:text-gray-300 uppercase">Ключ (начало)</th>
                                <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 dark:text-gray-300 uppercase">Описание</th>
                                <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 dark:text-gray-300 uppercase">Роль</th>
                                <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 dark:text-gray-300 uppercase">Статус</th>
                                <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 dark:text-gray-300 uppercase">Действия</th>
                            </tr>
                        </thead>
                        <tbody className="bg-white dark:bg-gray-800 divide-y divide-gray-200 dark:divide-gray-700">
                            {apiKeys.map(apiKey => (
                                <tr key={apiKey.key}>
                                    <td className="px-4 py-2 whitespace-nowrap text-sm font-mono text-gray-700 dark:text-gray-200" title={apiKey.key}>
                                        {apiKey.key.substring(0, 10)}...{apiKey.key.substring(apiKey.key.length - 5)}
                                        <button onClick={() => copyToClipboard(apiKey.key)} title="Скопировать ключ" className="ml-2 p-0.5 text-gray-400 hover:text-primary">
                                            <IconClipboardText size={14}/>
                                        </button>
                                    </td>
                                    <td className="px-4 py-2 text-sm text-gray-600 dark:text-gray-300 max-w-xs truncate" title={apiKey.description}>{apiKey.description || '-'}</td>
                                    <td className="px-4 py-2 text-sm text-gray-600 dark:text-gray-300">{ROLE_OPTIONS.find(r => r.value === apiKey.role)?.label || apiKey.role}</td>
                                    <td className="px-4 py-2 whitespace-nowrap">
                                        <span className={`px-2 inline-flex text-xs leading-5 font-semibold rounded-full ${
                                            apiKey.is_enabled ? 'bg-green-100 text-green-800 dark:bg-green-700 dark:text-green-100' : 'bg-red-100 text-red-800 dark:bg-red-700 dark:text-red-100'
                                        }`}>
                                            {apiKey.is_enabled ? 'Включен' : 'Отключен'}
                                        </span>
                                    </td>
                                    <td className="px-4 py-2 whitespace-nowrap text-sm font-medium">
                                        <div className="flex items-center space-x-2">
                                            <button onClick={() => handleOpenEditModal(apiKey)} className="text-yellow-600 hover:text-yellow-800 dark:text-yellow-400 dark:hover:text-yellow-300" title="Редактировать"><IconEdit size={18}/></button>
                                            <button onClick={() => handleToggleEnable(apiKey)} className={apiKey.is_enabled ? "text-red-500 hover:text-red-700" : "text-green-500 hover:text-green-700"} title={apiKey.is_enabled ? "Отключить" : "Включить"}>
                                                {apiKey.is_enabled ? <IconToggleLeft size={20}/> : <IconToggleRight size={20}/>}
                                            </button>
                                            <button onClick={() => handleDeleteApiKey(apiKey)} className="text-red-600 hover:text-red-800 dark:text-red-400 dark:hover:text-red-300" title="Удалить"><IconTrash size={18}/></button>
                                        </div>
                                    </td>
                                </tr>
                            ))}
                        </tbody>
                    </table>
                </div>
            )}
            <ApiKeyFormModal 
                isOpen={isModalOpen} 
                onClose={() => setIsModalOpen(false)} 
                onSave={handleSaveApiKey}
                apiKeyToEdit={editingApiKey}
            />
        </div>
    );
};

export default ApiKeyManagementPage;