// src/services/api.js
import axios from 'axios';
import useAuthStore from '../store/authStore'; // Импортируем hook Zustand
import { toast } from 'react-hot-toast'; // Для уведомлений

// URL нашего Веб-сервера (BFF) из переменных окружения
const VITE_API_BASE_URL = import.meta.env.VITE_API_BASE_URL || 'http://localhost:4000';

console.log(`[API Service] Используется базовый URL BFF: ${VITE_API_BASE_URL}`);

// Создаем инстанс axios для работы с BFF
const api = axios.create({
    baseURL: VITE_API_BASE_URL,
});

// --- Request Interceptor ---
// Добавляет JWT токен в заголовок Authorization для всех запросов, кроме /auth/login
api.interceptors.request.use(
  (config) => {
    // Не модифицируем запрос на вход
    if (config.url?.endsWith('/auth/login')) {
      console.debug('[API Interceptor] Пропуск добавления заголовков для /auth/login');
      return config;
    }

    const { token } = useAuthStore.getState(); // Получаем актуальный токен

    if (token) {
      config.headers['Authorization'] = `Bearer ${token}`;
      console.debug('[API Interceptor] Добавлен заголовок Authorization');
    } else {
      console.debug('[API Interceptor] JWT токен отсутствует, заголовок Authorization не добавлен.');
    }

    // Удаляем заголовок x-api-key, если он вдруг где-то остался (не должен)
    delete config.headers['x-api-key'];

    return config;
  },
  (error) => {
    console.error('[API Interceptor] Ошибка в request interceptor:', error);
    return Promise.reject(error);
  }
);

// --- Response Interceptor ---
// Обрабатывает ошибки, особенно 401 для автоматического выхода
api.interceptors.response.use(
  (response) => response, // Успешный ответ просто возвращаем
  (error) => {
    console.error('[API Interceptor] Ошибка в response interceptor:', error.response?.status, error.response?.data || error.message);
    // Автоматический выход при ошибке 401 (Unauthorized),
    // если это не ошибка от самого эндпоинта входа /auth/login
    if (error.response?.status === 401 && !error.config.url?.endsWith('/auth/login')) {
      const { isLoggedIn, logout } = useAuthStore.getState();
      // Проверяем, что мы еще залогинены, чтобы избежать бесконечного цикла logout
      if (isLoggedIn) {
         console.warn('[API Interceptor] Получен ответ 401 от BFF, выполняем выход...');
         toast.error('Ваша сессия истекла или недействительна. Пожалуйста, войдите снова.');
         logout();
         // Принудительно перезагружаем страницу или перенаправляем на /login
         // Используем timeout, чтобы toast успел показаться
         setTimeout(() => {
             window.location.href = '/login';
         }, 1500);
      }
    }
    // Возвращаем ошибку дальше для обработки в вызывающем коде
    return Promise.reject(error);
  }
);

// ============================================================================
// Функции-обертки для вызовов API через BFF (/proxy)
// Это рекомендуемый способ, чтобы скрыть префикс /proxy от остального кода
// ============================================================================

// --- Аутентификация ---
export const loginUser = (username, password) => api.post('/auth/login', { username, password });
// Валидацию токена можно делать на клиенте или через BFF, если нужно
// export const validateToken = () => api.post('/auth/validate-token'); // Потребует токен в заголовке

// --- Устройства ---
export const getDevices = () => api.get('/proxy/devices');
export const getDeviceById = (id) => api.get(`/proxy/devices/${id}`); // Убедимся, что ID передается
export const createDevice = (data) => api.post('/proxy/devices', data);
export const updateDevice = (id, data) => api.patch(`/proxy/devices/${id}`, data);
export const deleteDevice = (id) => api.delete(`/proxy/devices/${id}`);
export const activateDevice = (id) => api.patch(`/proxy/devices/${id}/activate`, {});
export const deactivateDevice = (id) => api.patch(`/proxy/devices/${id}/deactivate`, {});
export const getDeviceStatus = (id) => api.get(`/proxy/devices/${id}/status`);
export const getDeviceHistory = (id, params) => api.get(`/proxy/devices/${id}/history`, { params }); // params = { limit, offset, ... }
export const sendDeviceCommand = (id, commandData) => api.post(`/proxy/devices/${id}/commands`, commandData);
export const getAvailableCommands = (id) => api.get(`/proxy/devices/${id}/available-commands`);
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
export const getPhotos = (params) => api.get('/proxy/photos', { params }); // params = { page, limit, device_id, ... }
export const getDevicePhotos = (deviceId, params) => api.get(`/proxy/devices/${deviceId}/photos`, { params });
export const getPhotoById = (photoId) => api.get(`/proxy/photos/${photoId}`);
export const updatePhotoDescription = (photoId, description) => api.patch(`/proxy/photos/${photoId}/description`, { description });
export const deletePhoto = (photoId) => api.delete(`/proxy/photos/${photoId}`);
// URL для просмотра фото остаются без изменений в компонентах, т.к. они указывают на API
// export const getPhotoViewUrl = (photoId) => `${VITE_API_BASE_URL}/proxy/photos/${photoId}/view`; // Пример, если нужно генерировать URL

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
export const updateApiKey = (key, data) => api.patch(`/proxy/keys/${key}`, data); // Обновление роли/описания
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


// Экспортируем сам инстанс на всякий случай, но лучше использовать функции выше
export default api;