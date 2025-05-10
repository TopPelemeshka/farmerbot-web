// src/pages/system/PortScannerPage.jsx
import React, { useState, useEffect, useCallback } from 'react';
import { toast } from 'react-hot-toast';
import * as api from '../../services/api';
import Spinner from '../../components/Spinner';
import { IconPlugConnected, IconRefresh, IconDeviceDesktop, IconLink } from '@tabler/icons-react';
import { Link as RouterLink } from 'react-router-dom';


const PortScannerPage = () => {
  const [portsData, setPortsData] = useState({ available: {}, occupied: [] });
  const [isLoading, setIsLoading] = useState(true);

  const fetchPorts = useCallback(async () => {
    setIsLoading(true);
    try {
      const response = await api.getPorts();
      setPortsData(response.data || { available: {}, occupied: [] });
      toast.success("Список портов обновлен.");
    } catch (error) {
      toast.error("Ошибка загрузки информации о портах.");
      console.error("Ошибка загрузки портов:", error);
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchPorts();
  }, [fetchPorts]);

  if (isLoading && Object.keys(portsData.available).length === 0 && portsData.occupied.length === 0) {
    return <div className="flex justify-center items-center h-64"><Spinner size="h-12 w-12" /> <p className="ml-4 text-xl">Сканирование портов...</p></div>;
  }
  
  const renderAvailablePortDetails = (port, type) => {
    // Преобразуем объект порта в массив ключ-значение, исключая 'interface_type'
    const details = Object.entries(port)
      .filter(([key]) => key !== 'interface_type')
      .map(([key, value]) => (
        <div key={key} className="text-xs">
          <span className="font-semibold text-gray-600 dark:text-gray-400">{key}: </span>
          <span className="text-gray-700 dark:text-gray-300">{String(value)}</span>
        </div>
      ));
    return <div className="mt-1 space-y-0.5">{details}</div>;
  };


  return (
    <div className="p-6 space-y-6">
      <div className="flex justify-between items-center">
        <h1 className="text-3xl font-semibold text-gray-800 dark:text-white">
          <IconPlugConnected size={32} className="inline-block mr-3 text-primary" />
          Состояние Портов и Интерфейсов
        </h1>
        <button
          onClick={fetchPorts}
          disabled={isLoading}
          className="bg-blue-500 hover:bg-blue-600 text-white font-medium py-2 px-4 rounded-md flex items-center transition-colors disabled:opacity-50"
        >
          {isLoading ? <Spinner size="h-5 w-5 mr-2" /> : <IconRefresh size={18} className="mr-2" />}
          {isLoading ? 'Обновление...' : 'Обновить список'}
        </button>
      </div>

      {/* Доступные порты/интерфейсы */}
      <div className="bg-white dark:bg-gray-800 shadow-lg rounded-lg p-6">
        <h2 className="text-2xl font-semibold text-gray-700 dark:text-gray-200 mb-4 border-b border-gray-200 dark:border-gray-700 pb-2">Доступные порты/интерфейсы</h2>
        {Object.keys(portsData.available).length === 0 ? (
          <p className="text-gray-500 dark:text-gray-400">Нет доступных портов или информация не загружена.</p>
        ) : (
          <div className="space-y-4">
            {Object.entries(portsData.available).map(([type, portList]) => (
              portList.length > 0 && (
                <div key={type}>
                  <h3 className="text-lg font-medium text-primary dark:text-primary-light mb-2">{type}</h3>
                  <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                    {portList.map((port, index) => (
                      <div key={`${type}-${index}-${port.path || port.pin || port.bus}`} className="p-3 bg-gray-50 dark:bg-gray-700 rounded-md border border-gray-200 dark:border-gray-600">
                        <p className="text-sm font-semibold text-gray-800 dark:text-gray-100">
                          {port.path || port.name || `Pin ${port.pin}` || `Bus ${port.bus}`}
                        </p>
                        {renderAvailablePortDetails(port, type)}
                      </div>
                    ))}
                  </div>
                </div>
              )
            ))}
          </div>
        )}
      </div>

      {/* Занятые порты/интерфейсы */}
      <div className="bg-white dark:bg-gray-800 shadow-lg rounded-lg p-6">
        <h2 className="text-2xl font-semibold text-gray-700 dark:text-gray-200 mb-4 border-b border-gray-200 dark:border-gray-700 pb-2">Занятые порты/интерфейсы</h2>
        {portsData.occupied.length === 0 ? (
          <p className="text-gray-500 dark:text-gray-400">Нет занятых портов или информация не загружена.</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="min-w-full divide-y divide-gray-200 dark:divide-gray-700">
              <thead className="bg-gray-50 dark:bg-gray-700">
                <tr>
                  <th className="px-4 py-2 text-left text-xs font-medium text-gray-500 dark:text-gray-300 uppercase">Устройство</th>
                  <th className="px-4 py-2 text-left text-xs font-medium text-gray-500 dark:text-gray-300 uppercase">Тип Интерфейса</th>
                  <th className="px-4 py-2 text-left text-xs font-medium text-gray-500 dark:text-gray-300 uppercase">Занятый Ресурс</th>
                </tr>
              </thead>
              <tbody className="bg-white dark:bg-gray-800 divide-y divide-gray-200 dark:divide-gray-700">
                {portsData.occupied.map(device => (
                  <tr key={device.id}>
                    <td className="px-4 py-2 text-sm">
                      <RouterLink to={`/devices/${device.id}`} className="text-primary hover:underline font-medium flex items-center">
                         <IconDeviceDesktop size={16} className="mr-1.5 flex-shrink-0" />
                         {device.name}
                      </RouterLink>
                       <div className="text-xs text-gray-500 dark:text-gray-400">ID: {device.id}</div>
                    </td>
                    <td className="px-4 py-2 text-sm text-gray-600 dark:text-gray-300">{device.interface_type}</td>
                    <td className="px-4 py-2 text-sm text-gray-600 dark:text-gray-300">
                      {device.path || (device.pin ? `GPIO Pin: ${device.pin}` : '') || (device.address ? `Address: ${device.address}` : '') || (device.ip ? `IP: ${device.ip}` : 'Не указан')}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
};

export default PortScannerPage;