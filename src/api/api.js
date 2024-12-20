// src/api/api.js
import axios from './axiosInstance';

// Получение информации о текущем ключе
export const getKeyInfo = async () => {
  try {
    const response = await axios.get('/api/keyinfo');
    return response.data;
  } catch (error) {
    throw error;
  }
};

// Получение всех ключей (только для admin)
export const getAllKeys = async () => {
  try {
    const response = await axios.get('/api/keys');
    return response.data;
  } catch (error) {
    throw error;
  }
};

// Создание нового ключа (только для admin)
export const createKey = async (key, description, role) => {
  try {
    const response = await axios.post('/api/keys', { key, description, role });
    return response.data;
  } catch (error) {
    throw error;
  }
};

// Обновление роли ключа (только для admin)
export const updateKeyRole = async (key, role) => {
  try {
    const response = await axios.patch(`/api/keys/${key}`, { role });
    return response.data;
  } catch (error) {
    throw error;
  }
};

// Удаление ключа (только для admin)
export const deleteKey = async (key) => {
  try {
    const response = await axios.delete(`/api/keys/${key}`);
    return response.data;
  } catch (error) {
    throw error;
  }
};

// Другие API функции по необходимости
