// src/pages/admin/UserManagementPage.jsx
import React, { useState, useEffect, useCallback } from 'react';
import { toast } from 'react-hot-toast';
import * as api from '../../services/api';
import Spinner from '../../components/Spinner';
import { IconUsers, IconPlus, IconEdit, IconTrash, IconKey, IconLock, IconUserCheck, IconUserX, IconRefresh } from '@tabler/icons-react';

const USER_ROLE_OPTIONS = [
    { value: 'read_only', label: 'Только чтение (read_only)' },
    { value: 'management', label: 'Управление (management)' },
    { value: 'admin', label: 'Администратор (admin)' },
];

// Модальное окно для создания/редактирования пользователя
const UserFormModal = ({ isOpen, onClose, onSave, userToEdit }) => {
    const [formData, setFormData] = useState({
        username: '',
        password: '',
        role: 'read_only',
        is_active: true,
    });
    const [isSubmitting, setIsSubmitting] = useState(false);
    const isEditMode = !!userToEdit;

    useEffect(() => {
        if (userToEdit) {
            setFormData({
                username: userToEdit.username,
                password: '', // Пароль не загружаем для редактирования, только для смены
                role: userToEdit.role,
                is_active: userToEdit.is_active,
            });
        } else {
            setFormData({ username: '', password: '', role: 'read_only', is_active: true });
        }
    }, [userToEdit, isOpen]);

    const handleChange = (e) => {
        const { name, value, type, checked } = e.target;
        setFormData(prev => ({ ...prev, [name]: type === 'checkbox' ? checked : value }));
    };

    const handleSubmit = async (e) => {
        e.preventDefault();
        if (!isEditMode && !formData.password) {
            toast.error("Пароль обязателен при создании пользователя.");
            return;
        }
        if (formData.password && formData.password.length < 6 && !isEditMode) { // Пароль проверяем только при создании или если он введен для смены
            toast.error("Пароль должен быть не менее 6 символов.");
            return;
        }
        setIsSubmitting(true);
        try {
            await onSave(formData, isEditMode, userToEdit?.id);
            onClose();
        } catch (error) {
            // Ошибки обрабатываются в родительском компоненте
        } finally {
            setIsSubmitting(false);
        }
    };

    if (!isOpen) return null;

    return (
        <div className="fixed inset-0 bg-gray-600 bg-opacity-75 flex justify-center items-start pt-10 md:pt-20 p-4 z-50">
            <div className="bg-white dark:bg-gray-800 p-6 rounded-lg shadow-xl w-full max-w-lg max-h-[85vh] overflow-y-auto">
                <h3 className="text-xl font-semibold text-gray-800 dark:text-white mb-4">
                    {isEditMode ? 'Редактировать Пользователя' : 'Добавить Пользователя'}
                </h3>
                <form onSubmit={handleSubmit} className="space-y-4">
                    <div>
                        <label htmlFor="username" className="block text-sm font-medium text-gray-700 dark:text-gray-300">Логин*</label>
                        <input type="text" name="username" id="username" value={formData.username} onChange={handleChange} required 
                               disabled={isEditMode} // Логин нельзя менять после создания
                               className="mt-1 form-input disabled:bg-gray-200 dark:disabled:bg-gray-700"/>
                    </div>
                    {!isEditMode && (
                        <div>
                            <label htmlFor="password_form" className="block text-sm font-medium text-gray-700 dark:text-gray-300">Пароль*</label>
                            <input type="password" name="password" id="password_form" value={formData.password} onChange={handleChange} required 
                                   className="mt-1 form-input"/>
                            <p className="mt-1 text-xs text-gray-500 dark:text-gray-400">Минимум 6 символов.</p>
                        </div>
                    )}
                     <div>
                        <label htmlFor="role_form" className="block text-sm font-medium text-gray-700 dark:text-gray-300">Роль*</label>
                        <select name="role" id="role_form" value={formData.role} onChange={handleChange} required className="mt-1 form-select">
                            {USER_ROLE_OPTIONS.map(opt => <option key={opt.value} value={opt.value}>{opt.label}</option>)}
                        </select>
                    </div>
                    <div className="flex items-center">
                        <input type="checkbox" name="is_active" id="is_active_form" checked={formData.is_active} onChange={handleChange} className="form-checkbox"/>
                        <label htmlFor="is_active_form" className="ml-2 text-sm text-gray-700 dark:text-gray-300">Активен</label>
                    </div>
                    <div className="pt-4 flex justify-end space-x-3">
                        <button type="button" onClick={onClose} className="px-4 py-2 text-sm font-medium text-gray-700 dark:text-gray-300 bg-gray-100 dark:bg-gray-600 hover:bg-gray-200 dark:hover:bg-gray-500 rounded-md border border-gray-300 dark:border-gray-500">Отмена</button>
                        <button type="submit" disabled={isSubmitting} className="px-4 py-2 text-sm font-medium text-white bg-primary hover:bg-primary-dark rounded-md flex items-center disabled:opacity-50">
                            {isSubmitting ? <Spinner size="h-4 w-4 mr-2"/> : <IconKey size={18} className="mr-2"/>}
                            {isSubmitting ? 'Сохранение...' : 'Сохранить'}
                        </button>
                    </div>
                </form>
            </div>
        </div>
    );
};

// Модальное окно для смены пароля
const ChangePasswordModal = ({ isOpen, onClose, onSave, userId, username }) => {
    const [newPassword, setNewPassword] = useState('');
    const [isSubmitting, setIsSubmitting] = useState(false);

    const handleSubmit = async (e) => {
        e.preventDefault();
        if (newPassword.length < 6) {
            toast.error("Новый пароль должен быть не менее 6 символов.");
            return;
        }
        setIsSubmitting(true);
        try {
            await onSave(userId, newPassword);
            setNewPassword('');
            onClose();
        } catch (error) {
            // Ошибка обработается в родительском компоненте
        } finally {
            setIsSubmitting(false);
        }
    };

    if (!isOpen) return null;

    return (
         <div className="fixed inset-0 bg-gray-600 bg-opacity-75 flex justify-center items-start pt-10 md:pt-20 p-4 z-50">
            <div className="bg-white dark:bg-gray-800 p-6 rounded-lg shadow-xl w-full max-w-md">
                <h3 className="text-xl font-semibold text-gray-800 dark:text-white mb-1">Сменить пароль для</h3>
                <p className="text-sm text-primary dark:text-primary-light mb-4">{username}</p>
                <form onSubmit={handleSubmit} className="space-y-4">
                    <div>
                        <label htmlFor="newPassword_modal" className="block text-sm font-medium text-gray-700 dark:text-gray-300">Новый пароль*</label>
                        <input type="password" name="newPassword" id="newPassword_modal" value={newPassword} onChange={(e) => setNewPassword(e.target.value)} required 
                               className="mt-1 form-input"/>
                        <p className="mt-1 text-xs text-gray-500 dark:text-gray-400">Минимум 6 символов.</p>
                    </div>
                    <div className="pt-4 flex justify-end space-x-3">
                        <button type="button" onClick={() => { setNewPassword(''); onClose();}} className="px-4 py-2 text-sm font-medium text-gray-700 dark:text-gray-300 bg-gray-100 dark:bg-gray-600 hover:bg-gray-200 dark:hover:bg-gray-500 rounded-md border border-gray-300 dark:border-gray-500">Отмена</button>
                        <button type="submit" disabled={isSubmitting} className="px-4 py-2 text-sm font-medium text-white bg-orange-500 hover:bg-orange-600 rounded-md flex items-center disabled:opacity-50">
                            {isSubmitting ? <Spinner size="h-4 w-4 mr-2"/> : <IconLock size={18} className="mr-2"/>}
                            {isSubmitting ? 'Смена...' : 'Сменить пароль'}
                        </button>
                    </div>
                </form>
            </div>
        </div>
    )
};


const UserManagementPage = () => {
    const [users, setUsers] = useState([]);
    const [isLoading, setIsLoading] = useState(true);
    const [isUserModalOpen, setIsUserModalOpen] = useState(false);
    const [editingUser, setEditingUser] = useState(null);
    const [isPasswordModalOpen, setIsPasswordModalOpen] = useState(false);
    const [userForPasswordChange, setUserForPasswordChange] = useState(null);

    const fetchUsers = useCallback(async (showLoadingIndicator = true) => {
        if (showLoadingIndicator) setIsLoading(true);
        try {
            const response = await api.getUsers();
            setUsers(response.data || []);
        } catch (error) {
            toast.error("Ошибка загрузки списка пользователей.");
            console.error("Ошибка загрузки пользователей:", error);
        } finally {
            if (showLoadingIndicator) setIsLoading(false);
        }
    }, []);

    useEffect(() => {
        fetchUsers();
    }, [fetchUsers]);

    const handleOpenCreateUserModal = () => {
        setEditingUser(null);
        setIsUserModalOpen(true);
    };

    const handleOpenEditUserModal = (user) => {
        setEditingUser(user);
        setIsUserModalOpen(true);
    };
    
    const handleOpenPasswordModal = (user) => {
        setUserForPasswordChange(user);
        setIsPasswordModalOpen(true);
    }

    const handleSaveUser = async (formData, isEditMode, userId) => {
        try {
            if (isEditMode) {
                const dataToUpdate = { role: formData.role, is_active: formData.is_active };
                // Логин не меняем, пароль меняется отдельным эндпоинтом
                await api.updateUser(userId, dataToUpdate);
                toast.success(`Пользователь "${formData.username}" обновлен.`);
            } else {
                await api.createUser(formData);
                toast.success(`Пользователь "${formData.username}" создан.`);
            }
            fetchUsers(false);
        } catch (error) {
            const errorMsg = error.response?.data?.message || (isEditMode ? 'Ошибка обновления пользователя.' : 'Ошибка создания пользователя.');
            toast.error(errorMsg);
            console.error("Ошибка сохранения пользователя:", error.response?.data || error);
            throw error; 
        }
    };

    const handleChangePassword = async (userId, newPassword) => {
        try {
            await api.changeUserPassword(userId, newPassword);
            toast.success(`Пароль для пользователя успешно изменен.`);
            fetchUsers(false);
        } catch (error) {
            toast.error("Ошибка смены пароля.");
            console.error("Ошибка смены пароля:", error.response?.data || error);
            throw error;
        }
    };

    const handleDeleteUser = async (user) => {
        if (window.confirm(`Вы уверены, что хотите удалить пользователя "${user.username}"? Это действие необратимо.`)) {
            try {
                await api.deleteUser(user.id);
                toast.success(`Пользователь "${user.username}" удален.`);
                fetchUsers(false);
            } catch (error) {
                toast.error('Ошибка удаления пользователя.');
            }
        }
    };

    return (
        <div className="p-6">
            <h1 className="text-3xl font-semibold text-gray-800 dark:text-white mb-6 flex items-center">
                <IconUsers size={30} className="mr-3 text-primary" /> Управление Пользователями
            </h1>

            <div className="mb-6 flex justify-between items-center">
                <p className="text-sm text-gray-600 dark:text-gray-400">
                    Управление учетными записями пользователей системы.
                </p>
                 <div className="flex space-x-2">
                     <button 
                        onClick={() => fetchUsers(true)} 
                        disabled={isLoading}
                        className="bg-blue-500 hover:bg-blue-600 text-white font-medium py-2 px-3 rounded-md flex items-center text-sm transition-colors disabled:opacity-70"
                        title="Обновить список пользователей"
                    >
                        {isLoading && users.length === 0 ? <Spinner size="h-4 w-4 mr-1.5" /> : <IconRefresh size={16} className="mr-1.5" />} Обновить
                    </button>
                    <button onClick={handleOpenCreateUserModal} className="bg-primary hover:bg-primary-dark text-white font-medium py-2 px-3 rounded-md flex items-center text-sm transition-colors">
                        <IconPlus size={16} className="mr-1.5" /> Добавить пользователя
                    </button>
                </div>
            </div>

            {isLoading && users.length === 0 ? (
                <div className="flex justify-center items-center h-40"><Spinner size="h-8 w-8" /> <p className="ml-3">Загрузка пользователей...</p></div>
            ) : users.length === 0 ? (
                <p className="text-center text-gray-500 dark:text-gray-400 py-8">Пользователи не найдены. Добавьте первого пользователя.</p>
            ) : (
                <div className="overflow-x-auto bg-white dark:bg-gray-800 shadow-md rounded-lg">
                    <table className="min-w-full divide-y divide-gray-200 dark:divide-gray-700">
                        <thead className="bg-gray-50 dark:bg-gray-700">
                            <tr>
                                <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 dark:text-gray-300 uppercase">Логин</th>
                                <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 dark:text-gray-300 uppercase">Роль</th>
                                <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 dark:text-gray-300 uppercase">Статус</th>
                                <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 dark:text-gray-300 uppercase">Создан</th>
                                <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 dark:text-gray-300 uppercase">Обновлен</th>
                                <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 dark:text-gray-300 uppercase">Действия</th>
                            </tr>
                        </thead>
                        <tbody className="bg-white dark:bg-gray-800 divide-y divide-gray-200 dark:divide-gray-700">
                            {users.map(user => (
                                <tr key={user.id}>
                                    <td className="px-4 py-2 whitespace-nowrap text-sm font-medium text-gray-900 dark:text-white">{user.username}</td>
                                    <td className="px-4 py-2 text-sm text-gray-600 dark:text-gray-300">{USER_ROLE_OPTIONS.find(r => r.value === user.role)?.label || user.role}</td>
                                    <td className="px-4 py-2 whitespace-nowrap">
                                        {user.is_active 
                                            ? <IconUserCheck size={20} className="text-green-500" title="Активен"/> 
                                            : <IconUserX size={20} className="text-red-500" title="Неактивен"/>}
                                    </td>
                                    <td className="px-4 py-2 whitespace-nowrap text-xs text-gray-500 dark:text-gray-400">{new Date(user.createdAt).toLocaleString('ru-RU')}</td>
                                    <td className="px-4 py-2 whitespace-nowrap text-xs text-gray-500 dark:text-gray-400">{new Date(user.updatedAt).toLocaleString('ru-RU')}</td>
                                    <td className="px-4 py-2 whitespace-nowrap text-sm font-medium">
                                        <div className="flex items-center space-x-2">
                                            <button onClick={() => handleOpenEditUserModal(user)} className="text-yellow-600 hover:text-yellow-800 dark:text-yellow-400 dark:hover:text-yellow-300" title="Редактировать (роль, статус)"><IconEdit size={18}/></button>
                                            <button onClick={() => handleOpenPasswordModal(user)} className="text-blue-600 hover:text-blue-800 dark:text-blue-400 dark:hover:text-blue-300" title="Сменить пароль"><IconLock size={18}/></button>
                                            <button onClick={() => handleDeleteUser(user)} className="text-red-600 hover:text-red-800 dark:text-red-400 dark:hover:text-red-300" title="Удалить"><IconTrash size={18}/></button>
                                        </div>
                                    </td>
                                </tr>
                            ))}
                        </tbody>
                    </table>
                </div>
            )}
            <UserFormModal 
                isOpen={isUserModalOpen} 
                onClose={() => setIsUserModalOpen(false)} 
                onSave={handleSaveUser}
                userToEdit={editingUser}
            />
            {userForPasswordChange && (
                <ChangePasswordModal
                    isOpen={isPasswordModalOpen}
                    onClose={() => { setIsPasswordModalOpen(false); setUserForPasswordChange(null); }}
                    onSave={handleChangePassword}
                    userId={userForPasswordChange.id}
                    username={userForPasswordChange.username}
                />
            )}
        </div>
    );
};

export default UserManagementPage;