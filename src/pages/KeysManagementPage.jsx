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
      const response = await axios.post('/api/keys', {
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
    <div style={{ width: '100vw', height: '100vh', display:'flex', flexDirection:'column' }}>
      <Header />
      <div style={{ flex: '1 0 auto', padding: '1rem', overflow: 'auto', backgroundColor: '#f0f2f5' }}>
        <h2>Управление ключами</h2>
        <form onSubmit={handleCreateKey} style={{ marginBottom: '2rem', backgroundColor: '#fff', padding: '1rem', borderRadius: '8px', boxShadow: '0 2px 4px rgba(0,0,0,0.1)' }}>
          <div style={{ marginBottom: '0.5rem' }}>
            <label>Новый ключ: </label>
            <input
              type="text"
              value={newKey}
              onChange={(e) => setNewKey(e.target.value)}
              required
              style={{ marginLeft: '0.5rem', padding: '0.3rem', borderRadius: '4px', border: '1px solid #ccc', width: '300px' }}
            />
          </div>
          <div style={{ marginBottom: '0.5rem' }}>
            <label>Описание: </label>
            <input
              type="text"
              value={newDescription}
              onChange={(e) => setNewDescription(e.target.value)}
              style={{ marginLeft: '0.5rem', padding: '0.3rem', borderRadius: '4px', border: '1px solid #ccc', width: '300px' }}
            />
          </div>
          <div style={{ marginBottom: '0.5rem' }}>
            <label>Роль: </label>
            <select value={newRole} onChange={(e) => setNewRole(e.target.value)} style={{ marginLeft: '0.5rem', padding: '0.3rem', borderRadius: '4px', border: '1px solid #ccc' }}>
              <option value="read_only">Только чтение</option>
              <option value="management">Управление</option>
              <option value="admin">Админ</option>
            </select>
          </div>
          <button type="submit" style={{ padding: '0.5rem 1rem', borderRadius: '4px', border: 'none', backgroundColor: '#4CAF50', color: '#fff', cursor: 'pointer' }}>Создать ключ</button>
        </form>
        <h3>Существующие ключи:</h3>
        <table border="1" cellPadding="10" style={{ width: '100%', borderCollapse: 'collapse', backgroundColor: '#fff' }}>
          <thead>
            <tr>
              <th>Ключ</th>
              <th>Описание</th>
              <th>Роль</th>
              <th>Действия</th>
            </tr>
          </thead>
          <tbody>
            {keys.map((keyItem) => (
              <tr key={keyItem.key}>
                <td>{keyItem.key}</td>
                <td>{keyItem.description || '-'}</td>
                <td>{keyItem.role}</td>
                <td>
                  <button onClick={() => handleDeleteKey(keyItem.key)} style={{ padding: '0.3rem 0.6rem', borderRadius: '4px', border: 'none', backgroundColor: '#f44336', color: '#fff', cursor: 'pointer' }}>Удалить</button>
                  {/* Можно добавить кнопки для изменения роли */}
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
