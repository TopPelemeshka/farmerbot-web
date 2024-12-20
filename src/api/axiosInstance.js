// src/api/axiosInstance.js
import axios from 'axios';

const instance = axios.create({
  baseURL: '/api', // Теперь все запросы начинаются с /api и проксируются
});

// Перехватчик для добавления API-ключа к каждому запросу
instance.interceptors.request.use(
  (config) => {
    const apiKey = localStorage.getItem('apiKey');
    if (apiKey) {
      config.headers['x-api-key'] = apiKey;
    }
    return config;
  },
  (error) => {
    return Promise.reject(error);
  }
);

export default instance;
