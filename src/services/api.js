// src/services/api.js
import axios from 'axios';
import useAuthStore from '../store/authStore';
import { toast } from 'react-hot-toast';

const VITE_API_BASE_URL = import.meta.env.VITE_API_BASE_URL || '';
console.log(`[API Service] Используется базовый URL BFF: ${VITE_API_BASE_URL}`);

const api = axios.create({
    baseURL: VITE_API_BASE_URL,
});

api.interceptors.request.use(
  (config) => {
    if (config.url?.endsWith('/auth/login')) {
      return config;
    }
    const { token } = useAuthStore.getState();
    if (token) {
      config.headers['Authorization'] = `Bearer ${token}`;
    }
    delete config.headers['x-api-key'];
    return config;
  },
  (error) => {
    return Promise.reject(error);
  }
);

api.interceptors.response.use(
  (response) => response,
  (error) => {
    if (error.response?.status === 401 && !error.config.url?.endsWith('/auth/login')) {
      const { isLoggedIn, logout } = useAuthStore.getState();
      if (isLoggedIn) {
         toast.error('Ваша сессия истекла или недействительна. Пожалуйста, войдите снова.');
         logout();
         setTimeout(() => {
             window.location.replace('/login'); 
         }, 1500);
      }
    }
    return Promise.reject(error);
  }
);

// --- Аутентификация ---
export const loginUser = (username, password) => api.post('/auth/login', { username, password });

// --- Устройства ---
export const getDevices = (params) => api.get('/proxy/devices', { params }); // Добавлен params
export const getDeviceById = (id) => api.get(`/proxy/devices/${id}`);
export const createDevice = (data) => api.post('/proxy/devices', data);
export const updateDevice = (id, data) => api.patch(`/proxy/devices/${id}`, data);
export const deleteDevice = (id) => api.delete(`/proxy/devices/${id}`);
export const activateDevice = (id) => api.patch(`/proxy/devices/${id}/activate`, {});
export const deactivateDevice = (id) => api.patch(`/proxy/devices/${id}/deactivate`, {});
export const getDeviceStatus = (id) => api.get(`/proxy/devices/${id}/status`);
export const getDeviceHistory = (id, params) => api.get(`/proxy/devices/${id}/history`, { params });
export const sendDeviceCommand = (id, commandData) => api.post(`/proxy/devices/${id}/commands`, commandData);
export const getAvailableCommands = (id) => api.get(`/proxy/devices/${id}/available-commands`);
export const getDeviceDataFields = (deviceId) => api.get(`/proxy/devices/${deviceId}/data-fields`);
export const getWebcams = () => api.get('/proxy/devices/webcams');
export const getModules = () => api.get('/proxy/devices/modules');
export const getModuleDefinitions = () => api.get('/proxy/devices/modules/definitions');
export const getInterfaces = () => api.get('/proxy/devices/interfaces');
export const getPorts = () => api.get('/proxy/devices/ports');

// --- Расписания ---
export const getDeviceSchedules = (deviceId) => api.get(`/proxy/devices/${deviceId}/schedules`);
export const createDeviceSchedule = (deviceId, data) => api.post(`/proxy/devices/${deviceId}/schedules`, data);
export const deleteDeviceSchedule = (deviceId, scheduleId) => api.delete(`/proxy/devices/${deviceId}/schedules/${scheduleId}`);

// --- Фотографии ---
export const getPhotos = (params) => api.get('/proxy/photos', { params });
export const getDevicePhotos = (deviceId, params) => api.get(`/proxy/devices/${deviceId}/photos`, { params });
export const getPhotoById = (photoId) => api.get(`/proxy/photos/${photoId}`);
export const updatePhotoDescription = (photoId, description) => api.patch(`/proxy/photos/${photoId}/description`, { description });
export const deletePhoto = (photoId) => api.delete(`/proxy/photos/${photoId}`);

// URL для просмотра файлов фото теперь должны указывать на BFF
// Убедимся, что VITE_API_BASE_URL корректно обрабатывается, если он пустой (для относительных путей)
const getBaseUrlForImages = () => {
    // Если VITE_API_BASE_URL это полный URL (например, http://localhost:3001), используем его.
    // Если он пустой (относительный путь к BFF, например, /bff-api), то браузер сам дополнит домен.
    return VITE_API_BASE_URL; 
};

export const getPhotoViewUrl = (photoId) => `${getBaseUrlForImages()}/proxy/photos/${photoId}/view`;
export const getPhotoMediumUrl = (photoId) => `${getBaseUrlForImages()}/proxy/photos/${photoId}/medium`;
export const getPhotoThumbnailUrl = (photoId) => `${getBaseUrlForImages()}/proxy/photos/${photoId}/thumbnail`;


// --- Хранилище ---
export const getStorageStats = () => api.get('/proxy/storage');
export const getStorageSettings = () => api.get('/proxy/storage/settings');
export const updateStorageSettings = (settings) => api.put('/proxy/storage/settings', settings);
export const triggerStorageCleanup = (options) => api.post('/proxy/storage/cleanup', options || {});
export const checkStorageSpace = () => api.get('/proxy/storage/check');

// --- Статистика ---
export const getStatistics = (params) => api.get('/proxy/statistics', { params });

// --- Сценарии ---
export const getScenarios = (params) => api.get('/proxy/scenarios', { params });
export const createScenario = (data) => api.post('/proxy/scenarios', data);
export const getScenarioById = (id) => api.get(`/proxy/scenarios/${id}`);
export const updateScenario = (id, data) => api.put(`/proxy/scenarios/${id}`, data);
export const patchScenario = (id, data) => api.patch(`/proxy/scenarios/${id}`, data);
export const deleteScenario = (id) => api.delete(`/proxy/scenarios/${id}`);
export const activateScenario = (id) => api.patch(`/proxy/scenarios/${id}/activate`, {});
export const deactivateScenario = (id) => api.patch(`/proxy/scenarios/${id}/deactivate`, {});

// --- Управление Пользователями (Admin) ---
export const getUsers = () => api.get('/proxy/admin/users');
export const createUser = (data) => api.post('/proxy/admin/users', data);
export const getUserById = (id) => api.get(`/proxy/admin/users/${id}`);
export const updateUser = (id, data) => api.patch(`/proxy/admin/users/${id}`, data);
export const changeUserPassword = (id, newPassword) => api.patch(`/proxy/admin/users/${id}/password`, { newPassword });
export const deleteUser = (id) => api.delete(`/proxy/admin/users/${id}`);

// --- Управление API Ключами (Admin) ---
export const getApiKeys = () => api.get('/proxy/keys');
export const createApiKey = (data) => api.post('/proxy/keys', data);
export const updateApiKey = (key, data) => api.patch(`/proxy/keys/${key}`, data);
export const enableApiKey = (key) => api.patch(`/proxy/keys/${key}/enable`, {});
export const disableApiKey = (key) => api.patch(`/proxy/keys/${key}/disable`, {});
export const deleteApiKey = (key) => api.delete(`/proxy/keys/${key}`);

// --- Логи (Admin) ---
export const getLogs = (params) => api.get('/proxy/logs', { params });

// --- Уведомления (Admin) ---
export const getNotifications = (params) => api.get('/proxy/notifications', { params });
export const markNotificationAsRead = (id) => api.patch(`/proxy/notifications/${id}/read`, {});
export const markAllNotificationsAsRead = () => api.patch('/proxy/notifications/read-all', {});
export const deleteNotification = (id) => api.delete(`/proxy/notifications/${id}`);
export const deleteReadNotifications = () => api.delete('/proxy/notifications/read');

// --- Настройки (Admin) ---
export const getRetentionSettings = () => api.get('/proxy/settings/retention');
export const updateRetentionSettings = (settings) => api.put('/proxy/settings/retention', settings);

// НОВЫЕ ФУНКЦИИ ДЛЯ НАСТРОЕК ДВИЖКА
export const getEngineSettings = () => api.get('/proxy/settings/engine');
export const updateEngineSettings = (settings) => api.put('/proxy/settings/engine', settings);

export default api;