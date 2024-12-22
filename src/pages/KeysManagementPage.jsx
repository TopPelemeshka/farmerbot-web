// src/pages/KeysManagementPage.jsx
import React, { useEffect, useState } from 'react';
import Header from '../components/Header';
import Footer from '../components/Footer';
import axios from '../api/axiosInstance';
import Notification from '../components/Notification';

export default function KeysManagementPage() {
  const [keys, setKeys] = useState([]);
  const [newKey, setNewKey] = useState('');
  const [newDescription, setNewDescription] = useState('');
  const [newRole, setNewRole] = useState('read_only');
  const [notification, setNotification] = useState({ message: '', type: '' });

  useEffect(() => {
    fetchKeys();
  }, []);

  const fetchKeys = async () => {
    try {
      const response = await axios.get('/api/keys');
      setKeys(response.data);
    } catch (err) {
      setNotification({ message: 'Не удалось загрузить ключи.', type: 'error' });
    }
  };

  const handleCreateKey = async (e) => {
    e.preventDefault();
    try {
      await axios.post('/api/keys', {
        key: newKey,
        description: newDescription,
        role: newRole,
      });
      setNotification({ message: 'Ключ успешно создан.', type: 'success' });
      setNewKey('');
      setNewDescription('');
      setNewRole('read_only');
      fetchKeys();
    } catch (err) {
      setNotification({ message: err.response?.data?.message || 'Ошибка при создании ключа.', type: 'error' });
    }
  };

  const handleDeleteKey = async (keyToDelete) => {
    if (!window.confirm(`Вы уверены, что хотите удалить ключ: ${keyToDelete}?`)) return;
    try {
      await axios.delete(`/api/keys/${keyToDelete}`);
      setNotification({ message: 'Ключ успешно удалён.', type: 'success' });
      fetchKeys();
    } catch (err) {
      setNotification({ message: err.response?.data?.message || 'Ошибка при удалении ключа.', type: 'error' });
    }
  };

  const closeNotification = () => {
    setNotification({ message: '', type: '' });
  };

  return (
    <div className="w-screen h-screen flex flex-col">
      <Header />
      <div className="flex-1 p-4 overflow-auto bg-gray-100">
        <h2 className="text-xl font-semibold mb-4">Управление ключами</h2>
        <form
          onSubmit={handleCreateKey}
          className="mb-8 bg-white p-4 rounded shadow flex flex-col gap-3 max-w-xl"
        >
          <div>
            <label className="block font-medium mb-1">Новый ключ:</label>
            <input
              type="text"
              value={newKey}
              onChange={(e) => setNewKey(e.target.value)}
              required
              className="w-full px-2 py-1 border border-gray-300 rounded"
            />
          </div>
          <div>
            <label className="block font-medium mb-1">Описание:</label>
            <input
              type="text"
              value={newDescription}
              onChange={(e) => setNewDescription(e.target.value)}
              className="w-full px-2 py-1 border border-gray-300 rounded"
            />
          </div>
          <div>
            <label className="block font-medium mb-1">Роль:</label>
            <select
              value={newRole}
              onChange={(e) => setNewRole(e.target.value)}
              className="px-2 py-1 border border-gray-300 rounded"
            >
              <option value="read_only">Только чтение</option>
              <option value="management">Управление</option>
              <option value="admin">Админ</option>
            </select>
          </div>
          <button
            type="submit"
            className="mt-2 px-4 py-2 bg-green-600 text-white rounded hover:bg-green-700 w-40"
          >
            Создать ключ
          </button>
        </form>
        <h3 className="text-lg font-semibold mb-2">Существующие ключи:</h3>
        <table className="w-full bg-white border-collapse">
          <thead>
            <tr className="border-b bg-gray-200">
              <th className="p-2">Ключ</th>
              <th className="p-2">Описание</th>
              <th className="p-2">Роль</th>
              <th className="p-2">Действия</th>
            </tr>
          </thead>
          <tbody>
            {keys.map((keyItem) => (
              <tr key={keyItem.key} className="border-b hover:bg-gray-50">
                <td className="p-2">{keyItem.key}</td>
                <td className="p-2">{keyItem.description || '-'}</td>
                <td className="p-2">{keyItem.role}</td>
                <td className="p-2">
                  <button
                    onClick={() => handleDeleteKey(keyItem.key)}
                    className="px-2 py-1 bg-red-500 text-white rounded hover:bg-red-600"
                  >
                    Удалить
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <Footer />
      <Notification message={notification.message} type={notification.type} onClose={closeNotification} />
    </div>
  );
}
