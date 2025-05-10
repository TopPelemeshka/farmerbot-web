// src/pages/system/InterfaceListPage.jsx
import React, { useState, useEffect } from 'react';
import { toast } from 'react-hot-toast';
import * as api from '../../services/api';
import Spinner from '../../components/Spinner';
import { IconNetwork, IconSettings } from '@tabler/icons-react';

const InterfaceListPage = () => {
  const [interfaces, setInterfaces] = useState({});
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    const fetchInterfaces = async () => {
      setIsLoading(true);
      try {
        const response = await api.getInterfaces();
        setInterfaces(response.data || {});
      } catch (error) {
        toast.error("Ошибка загрузки определений интерфейсов.");
        console.error("Ошибка загрузки интерфейсов:", error);
      } finally {
        setIsLoading(false);
      }
    };
    fetchInterfaces();
  }, []);

  if (isLoading) return <div className="flex justify-center items-center h-64"><Spinner size="h-12 w-12" /> <p className="ml-4 text-xl">Загрузка интерфейсов...</p></div>;
  if (Object.keys(interfaces).length === 0) return <p className="p-4 text-center text-gray-500 dark:text-gray-400">Определения интерфейсов не найдены.</p>;

  return (
    <div className="p-6 space-y-6">
      <h1 className="text-3xl font-semibold text-gray-800 dark:text-white mb-6">
         <IconNetwork size={32} className="inline-block mr-3 text-primary" />
         Интерфейсы Подключения
      </h1>

      {Object.entries(interfaces).map(([interfaceName, interfaceDef]) => (
        <div key={interfaceName} className="bg-white dark:bg-gray-800 shadow-lg rounded-lg p-6">
          <h2 className="text-2xl font-semibold text-primary dark:text-primary-light mb-2">{interfaceName}</h2>
          <p className="text-sm text-gray-600 dark:text-gray-400 mb-3">{interfaceDef.description}</p>
          <p className="text-sm text-gray-600 dark:text-gray-400 mb-4">
            Использует поле `port` устройства: <span className={`font-medium ${interfaceDef.hasPort ? 'text-green-600 dark:text-green-400' : 'text-red-600 dark:text-red-400'}`}>{interfaceDef.hasPort ? 'Да' : 'Нет'}</span>
          </p>

          {interfaceDef.configFields && interfaceDef.configFields.length > 0 && (
            <>
              <h3 className="text-lg font-semibold text-gray-700 dark:text-gray-200 mb-3 flex items-center">
                <IconSettings size={20} className="mr-2 text-gray-500" />
                Поля конфигурации (`interface_config`):
              </h3>
              <div className="overflow-x-auto">
                <table className="min-w-full divide-y divide-gray-200 dark:divide-gray-700 border border-gray-200 dark:border-gray-700">
                  <thead className="bg-gray-50 dark:bg-gray-700">
                    <tr>
                      <th className="px-4 py-2 text-left text-xs font-medium text-gray-500 dark:text-gray-300 uppercase">Имя поля</th>
                      <th className="px-4 py-2 text-left text-xs font-medium text-gray-500 dark:text-gray-300 uppercase">Тип</th>
                      <th className="px-4 py-2 text-left text-xs font-medium text-gray-500 dark:text-gray-300 uppercase">Описание</th>
                      <th className="px-4 py-2 text-left text-xs font-medium text-gray-500 dark:text-gray-300 uppercase">Обяз.</th>
                      <th className="px-4 py-2 text-left text-xs font-medium text-gray-500 dark:text-gray-300 uppercase">По умолч.</th>
                      <th className="px-4 py-2 text-left text-xs font-medium text-gray-500 dark:text-gray-300 uppercase">Опции/Комментарий</th>
                    </tr>
                  </thead>
                  <tbody className="bg-white dark:bg-gray-800 divide-y divide-gray-200 dark:divide-gray-700">
                    {interfaceDef.configFields.map(field => (
                      <tr key={field.name}>
                        <td className="px-4 py-2 text-sm text-gray-800 dark:text-gray-100 font-mono">{field.name}</td>
                        <td className="px-4 py-2 text-sm text-gray-600 dark:text-gray-300">{field.type}</td>
                        <td className="px-4 py-2 text-sm text-gray-600 dark:text-gray-300">{field.description}</td>
                        <td className="px-4 py-2 text-sm text-center">{field.required ? <span className="text-red-500">Да</span> : 'Нет'}</td>
                        <td className="px-4 py-2 text-sm text-gray-600 dark:text-gray-300">{field.default !== undefined ? String(field.default) : '-'}</td>
                        <td className="px-4 py-2 text-sm text-gray-600 dark:text-gray-300">
                          {field.options && field.options.length > 0 && (
                            <div className="mb-1"><strong>Опции:</strong> {field.options.join(', ')}</div>
                          )}
                          {field.min !== undefined && <div className="mb-1"><strong>Мин:</strong> {field.min}</div>}
                          {field.max !== undefined && <div className="mb-1"><strong>Макс:</strong> {field.max}</div>}
                          {field.comment && <div><span className="italic">{field.comment}</span></div>}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </>
          )}
          {(!interfaceDef.configFields || interfaceDef.configFields.length === 0) && (
             <p className="text-sm text-gray-500 dark:text-gray-400">Для этого интерфейса нет специфических полей конфигурации.</p>
          )}
        </div>
      ))}
    </div>
  );
};

export default InterfaceListPage;