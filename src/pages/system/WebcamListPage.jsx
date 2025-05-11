// src/pages/system/WebcamListPage.jsx
import React, { useState, useEffect } from 'react';
import { useNavigate, Link as RouterLink } from 'react-router-dom';
import { toast } from 'react-hot-toast';
import * as api from '../../services/api';
import Spinner from '../../components/Spinner';
import useAuthStore from '../../store/authStore';
import { IconCamera, IconPlugConnected, IconPlugX, IconInfoCircle, IconDeviceDesktopPlus, IconExternalLink, IconAlertTriangle } from '@tabler/icons-react';

const WebcamListPage = () => {
  const [webcamsData, setWebcamsData] = useState({ total: 0, cameras: [] });
  const [isLoading, setIsLoading] = useState(true);
  const navigate = useNavigate();
  const user = useAuthStore((state) => state.user);
  const canManage = user?.role === 'admin' || user?.role === 'management';

  useEffect(() => {
    const fetchWebcams = async () => {
      setIsLoading(true);
      try {
        const response = await api.getWebcams();
        setWebcamsData(response.data || { total: 0, cameras: [] });
      } catch (error) {
        toast.error("Ошибка загрузки списка веб-камер.");
        console.error("Ошибка загрузки веб-камер:", error);
      } finally {
        setIsLoading(false);
      }
    };
    fetchWebcams();
  }, []);

  const handleAddAsDevice = (webcam) => {
    const prefillData = {
      type: 'camera',
      name: webcam.name || `Веб-камера ${webcam.index}`,
      module: 'usbWebcam', // Предполагаем usbWebcam
      interface_type: 'USB', // Для usbWebcam это USB
      interface_config: {
        deviceIndex: webcam.index,
        resolution: webcam.current_config?.resolution || webcam.default_config?.resolution || '1280x720',
        format: webcam.current_config?.format || webcam.default_config?.format || 'JPEG',
        quality: webcam.current_config?.quality || webcam.default_config?.quality || 90,
        delay: webcam.current_config?.delay || webcam.default_config?.delay || 5, // Дефолтный delay 5
      },
      // Передаем поддерживаемые разрешения и форматы для выбранной камеры
      _supportedResolutions: webcam.supported_resolutions || [],
      _supportedFormats: webcam.supported_formats || [{ format: "JPEG", mime: "image/jpeg", quality: true }], // Дефолтный формат
    };
    navigate('/devices/new', { state: { prefillDevice: prefillData } });
  };
  
  // В DeviceCreatePage.jsx нужно будет добавить логику для приема prefillDevice из location.state

  if (isLoading) return <div className="flex justify-center items-center h-64"><Spinner size="h-12 w-12" /> <p className="ml-4 text-xl">Загрузка веб-камер...</p></div>;

  return (
    <div className="p-6">
      <h1 className="text-3xl font-semibold text-gray-800 dark:text-white mb-6">
        <IconCamera size={32} className="inline-block mr-3 text-primary" />
        Доступные USB Веб-камеры ({webcamsData.total})
      </h1>

      {webcamsData.cameras.length === 0 ? (
        <p className="text-center text-gray-500 dark:text-gray-400 py-8">Веб-камеры не обнаружены.</p>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {webcamsData.cameras.map(cam => (
            <div key={cam.index} className="bg-white dark:bg-gray-800 shadow-lg rounded-lg overflow-hidden">
              <div className={`p-5 border-l-4 ${cam.is_connected ? 'border-green-500' : 'border-red-500'}`}>
                <div className="flex items-center justify-between mb-3">
                  <h2 className="text-xl font-semibold text-gray-800 dark:text-white">{cam.name} (Индекс: {cam.index})</h2>
                  {cam.is_connected 
                    ? <IconPlugConnected size={24} className="text-green-500" title="Подключена" /> 
                    : <IconPlugX size={24} className="text-red-500" title="Отключена или недоступна" />
                  }
                </div>
                <p className="text-xs text-gray-500 dark:text-gray-400 mb-1">Источник: {cam.source} ({cam.platform})</p>
                 {cam.device_info && Object.keys(cam.device_info).length > 0 && (
                    <details className="text-xs mb-2">
                        <summary className="cursor-pointer text-gray-500 dark:text-gray-400 hover:text-primary">Техническая информация</summary>
                        <pre className="mt-1 bg-gray-100 dark:bg-gray-700 p-2 rounded text-gray-600 dark:text-gray-300 overflow-x-auto text-[10px] leading-tight">
                           {JSON.stringify(cam.device_info, null, 1)}
                        </pre>
                    </details>
                )}


                {cam.is_registered ? (
                  <div className="mt-3 p-3 bg-emerald-50 dark:bg-emerald-900 rounded-md border border-emerald-200 dark:border-emerald-700">
                    <p className="text-sm font-medium text-emerald-700 dark:text-emerald-300">Зарегистрирована как устройство:</p>
                    <p className="text-xs text-emerald-600 dark:text-emerald-400">
                      <strong>Имя:</strong> {cam.device_name} ({cam.is_active ? 'Активна' : 'Неактивна'})
                    </p>
                    <p className="text-xs text-emerald-600 dark:text-emerald-400"><strong>Расположение:</strong> {cam.device_location || '-'}</p>
                     {cam.current_config && (
                        <p className="text-xs text-emerald-600 dark:text-emerald-400 mt-1">
                            <strong>Конфиг:</strong> {cam.current_config.resolution}, {cam.current_config.format} Q{cam.current_config.quality}, Delay: {cam.current_config.delay}s
                        </p>
                    )}
                    {cam.resolution_warning && (
                        <p className="mt-1 text-xs text-yellow-600 dark:text-yellow-400 flex items-center">
                            <IconAlertTriangle size={14} className="mr-1 flex-shrink-0"/> {cam.resolution_warning}
                        </p>
                    )}
                    <RouterLink 
                      to={`/devices/${cam.device_id}`} 
                      className="mt-2 inline-flex items-center text-xs text-primary hover:text-primary-dark dark:text-primary-light dark:hover:text-primary font-medium"
                    >
                      Перейти к устройству <IconExternalLink size={12} className="ml-1"/>
                    </RouterLink>
                  </div>
                ) : (
                  <div className="mt-3 p-3 bg-yellow-50 dark:bg-gray-700 rounded-md border border-yellow-200 dark:border-gray-600">
                     <p className="text-sm font-medium text-yellow-700 dark:text-yellow-300">Камера не зарегистрирована в системе.</p>
                     {cam.default_config && (
                        <p className="text-xs text-yellow-600 dark:text-yellow-400 mt-1">
                            <strong>Конфиг по умолч.:</strong> {cam.default_config.resolution}, {cam.default_config.format} Q{cam.default_config.quality}, Delay: {cam.default_config.delay}s
                        </p>
                    )}
                      {canManage && cam.is_connected && !cam.is_registered && ( // Добавил !cam.is_registered
                        <button 
                          onClick={() => handleAddAsDevice(cam)}
                          className="mt-3 bg-primary hover:bg-primary-dark text-white text-xs font-medium py-1.5 px-3 rounded-md flex items-center transition-colors"
                        >
                          <IconDeviceDesktopPlus size={16} className="mr-1.5" /> Добавить как устройство
                        </button>
                      )}
                  </div>
                )}
              </div>

              <div className="px-5 py-3 bg-gray-50 dark:bg-gray-700/50 border-t border-gray-200 dark:border-gray-700">
                <div className="mb-2">
                    <p className="text-xs font-semibold text-gray-600 dark:text-gray-300">Поддерживаемые разрешения:</p>
                    <ul className="text-xs text-gray-500 dark:text-gray-400 list-disc list-inside">
                        {(cam.supported_resolutions || []).map(res => <li key={res.name}>{res.name}</li>)}
                         {(cam.supported_resolutions || []).length === 0 && <li>Не указаны</li>}
                    </ul>
                </div>
                 <div>
                    <p className="text-xs font-semibold text-gray-600 dark:text-gray-300">Поддерживаемые форматы:</p>
                    <ul className="text-xs text-gray-500 dark:text-gray-400 list-disc list-inside">
                        {(cam.supported_formats || []).map(fmt => <li key={fmt.format}>{fmt.format} (MIME: {fmt.mime}, Качество: {fmt.quality ? 'Да' : 'Нет'})</li>)}
                        {(cam.supported_formats || []).length === 0 && <li>Не указаны</li>}
                    </ul>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};

export default WebcamListPage;

// В DeviceCreatePage.jsx, в useEffect:
// import { useLocation } from 'react-router-dom';
// ...
// const location = useLocation();
// ...
// useEffect(() => {
//   const { prefillDevice } = location.state || {};
//   if (prefillDevice) {
//     setFormData(prev => ({
//       ...prev, // Сохраняем возможные другие значения по умолчанию
//       ...prefillDevice, // Перезаписываем значениями из prefill
//       interface_config: { // Гарантируем, что interface_config является объектом
//         ...(prev.interface_config || {}),
//         ...(prefillDevice.interface_config || {})
//       }
//     }));
//     // Очищаем state, чтобы не использовать его повторно при возврате на страницу
//     navigate(location.pathname, { replace: true, state: {} }); 
//   }
//   // ... остальная логика useEffect ...
// }, [location, navigate]); // Добавьте зависимости