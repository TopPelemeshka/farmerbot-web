// src/pages/devices/DeviceEditPage.jsx
import React, { useState, useEffect, useMemo, useCallback } from 'react';
import { useParams, useNavigate, Link } from 'react-router-dom';
import { toast } from 'react-hot-toast';
import * as api from '../../services/api';
import Spinner from '../../components/Spinner';
import { IconDeviceFloppy, IconArrowLeft, IconInfoCircle } from '@tabler/icons-react';

const REQUIRED_PERFORMANCE_TYPES = ['lamp', 'irrigation', 'ventilation'];

const DeviceEditPage = () => {
  const { id: deviceId } = useParams();
  const [formData, setFormData] = useState({
    name: '',
    location: '',
    interface_config: {},
    performance: null,
    port: null,
    // type и module не изменяются, но нужны для логики
    type: '', 
    module: '',
    interface_type: ''
  });
  const [originalDevice, setOriginalDevice] = useState(null); // Для сравнения изменений
  const [isLoading, setIsLoading] = useState(false);
  const [isFetching, setIsFetching] = useState(true);
  const [definitions, setDefinitions] = useState({ interfaces: {} }); // Только интерфейсы нужны для редактирования
  const [isDefsLoading, setIsDefsLoading] = useState(true);
  const navigate = useNavigate();

  useEffect(() => {
    const fetchInitialData = async () => {
      setIsFetching(true);
      setIsDefsLoading(true);
      try {
        const deviceRes = await api.getDeviceById(deviceId);
        const deviceData = deviceRes.data;
        setFormData({
          name: deviceData.name,
          location: deviceData.location || '',
          interface_config: deviceData.interface_config || {},
          performance: deviceData.performance,
          port: deviceData.port,
          type: deviceData.type, // Сохраняем для логики
          module: deviceData.module, // Сохраняем для информации
          interface_type: deviceData.interface_type, // Сохраняем для рендера полей конфига
        });
        setOriginalDevice(deviceData); // Сохраняем исходные данные
        setIsFetching(false);

        const interfacesRes = await api.getInterfaces();
        setDefinitions({ interfaces: interfacesRes.data || {} });

      } catch (error) {
        toast.error("Ошибка загрузки данных устройства.");
        console.error("Ошибка загрузки:", error);
        navigate('/devices');
      } finally {
        setIsDefsLoading(false);
        setIsFetching(false);
      }
    };
    fetchInitialData();
  }, [deviceId, navigate]);

  const interfaceConfigFields = useMemo(() => {
    if (formData.interface_type && definitions.interfaces[formData.interface_type]) {
      return definitions.interfaces[formData.interface_type].configFields || [];
    }
    return [];
  }, [formData.interface_type, definitions.interfaces]);

  const handleInputChange = (e) => {
    const { name, value, type, checked } = e.target;
     setFormData(prev => ({
      ...prev,
      [name]: type === 'checkbox' ? checked : (name === 'performance' || name === 'port') && value === '' ? null : value,
    }));
  };

  const handleInterfaceConfigChange = (fieldName, value) => {
    let parsedValue = value;
    const fieldDef = interfaceConfigFields.find(f => f.name === fieldName);
    if (fieldDef) {
        if (fieldDef.type === 'number') parsedValue = value === '' ? null : parseFloat(value);
        if (fieldDef.type === 'boolean') parsedValue = value === 'true';
    }
    setFormData(prev => ({
      ...prev,
      interface_config: {
        ...prev.interface_config,
        [fieldName]: parsedValue,
      },
    }));
  };
  
  const isPerformanceRequired = REQUIRED_PERFORMANCE_TYPES.includes(formData.type);

  const getChangedData = useCallback(() => {
    if (!originalDevice) return {};
    const changed = {};
    if (formData.name !== originalDevice.name) changed.name = formData.name;
    if (formData.location !== (originalDevice.location || '')) changed.location = formData.location;
    if (formData.port !== originalDevice.port) changed.port = formData.port === '' ? null : formData.port;
    
    // Производительность: если было null, а стало число (или наоборот), или изменилось число
    if (formData.performance !== originalDevice.performance) {
        changed.performance = formData.performance === '' ? null : formData.performance;
    }

    // Сравнение interface_config (поверхностное, для глубокого нужно JSON.stringify или deep-equal)
    // Отправляем всегда, если interface_type не менялся (а он не должен)
    // API должен уметь обрабатывать не измененные конфиги или делать diff на своей стороне
    // Упрощенный вариант: если хоть что-то изменилось в форме - отправляем весь interface_config
    let configChanged = false;
    if (Object.keys(formData.interface_config).length !== Object.keys(originalDevice.interface_config || {}).length) {
        configChanged = true;
    } else {
        for (const key in formData.interface_config) {
            if (formData.interface_config[key] !== (originalDevice.interface_config || {})[key]) {
                configChanged = true;
                break;
            }
        }
    }
    if(configChanged) {
        changed.interface_config = formData.interface_config;
    }

    return changed;
  }, [formData, originalDevice]);


  const handleSubmit = async (e) => {
    e.preventDefault();
    if (isPerformanceRequired && (formData.performance === null || formData.performance === '')) {
        toast.error(`Поле "Производительность" обязательно для типа устройства "${formData.type}".`);
        return;
    }

    const changedData = getChangedData();
    if (Object.keys(changedData).length === 0) {
        toast.info("Нет изменений для сохранения.");
        return;
    }

    setIsLoading(true);
    try {
      await api.updateDevice(deviceId, changedData);
      toast.success('Устройство успешно обновлено!');
      navigate(`/devices/${deviceId}`);
    } catch (err) {
      const errorMsg = err.response?.data?.errors 
        ? err.response.data.errors.map(e => e.msg || e).join(', ') 
        : err.response?.data?.message || 'Не удалось обновить устройство.';
      toast.error(`Ошибка: ${errorMsg}`);
    } finally {
      setIsLoading(false);
    }
  };

  if (isFetching || isDefsLoading) return <div className="flex justify-center items-center h-64"><Spinner size="h-12 w-12" /> <p className="ml-4 text-xl">Загрузка данных...</p></div>;
  if (!originalDevice) return <div className="p-4 text-xl text-center">Устройство не найдено.</div>;

  return (
    <div className="p-6">
      <Link to={`/devices/${deviceId}`} className="flex items-center text-primary hover:underline mb-6">
        <IconArrowLeft size={20} className="mr-1" />
        Назад к деталям устройства
      </Link>
      <h1 className="text-3xl font-semibold text-gray-800 dark:text-white mb-2">Редактирование устройства</h1>
      <p className="text-sm text-gray-500 dark:text-gray-400 mb-6">Тип: {formData.type}, Модуль: {formData.module} (не изменяются)</p>
      
      <form onSubmit={handleSubmit} className="bg-white dark:bg-gray-800 shadow-xl rounded-lg p-6 space-y-6">
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <div>
                <label htmlFor="name" className="block text-sm font-medium text-gray-700 dark:text-gray-300">Имя устройства*</label>
                <input type="text" name="name" id="name" value={formData.name} onChange={handleInputChange} required 
                className="mt-1 block w-full px-3 py-2 border border-gray-300 dark:border-gray-600 dark:bg-gray-700 rounded-md shadow-sm focus:outline-none focus:ring-primary-light focus:border-primary-light sm:text-sm"/>
            </div>
            <div>
                <label htmlFor="location" className="block text-sm font-medium text-gray-700 dark:text-gray-300">Расположение</label>
                <input type="text" name="location" id="location" value={formData.location} onChange={handleInputChange}
                className="mt-1 block w-full px-3 py-2 border border-gray-300 dark:border-gray-600 dark:bg-gray-700 rounded-md shadow-sm focus:outline-none focus:ring-primary-light focus:border-primary-light sm:text-sm"/>
            </div>
            {isPerformanceRequired && (
                 <div>
                    <label htmlFor="performance" className="block text-sm font-medium text-gray-700 dark:text-gray-300">Производительность*</label>
                    <input type="number" name="performance" id="performance" value={formData.performance ?? ''} onChange={handleInputChange} required={isPerformanceRequired} min="0" step="any"
                    className="mt-1 block w-full px-3 py-2 border border-gray-300 dark:border-gray-600 dark:bg-gray-700 rounded-md shadow-sm focus:outline-none focus:ring-primary-light focus:border-primary-light sm:text-sm"/>
                </div>
            )}
             {!isPerformanceRequired && formData.type && (
                 <div>
                    <label htmlFor="performance" className="block text-sm font-medium text-gray-700 dark:text-gray-300">Производительность (опционально)</label>
                    <input type="number" name="performance" id="performance" value={formData.performance ?? ''} onChange={handleInputChange} min="0" step="any"
                    className="mt-1 block w-full px-3 py-2 border border-gray-300 dark:border-gray-600 dark:bg-gray-700 rounded-md shadow-sm focus:outline-none focus:ring-primary-light focus:border-primary-light sm:text-sm"/>
                </div>
            )}
             <div> {/* Тип интерфейса не меняем, только показываем */}
                <label className="block text-sm font-medium text-gray-700 dark:text-gray-300">Тип интерфейса</label>
                <p className="mt-1 text-sm text-gray-900 dark:text-gray-100 p-2 bg-gray-100 dark:bg-gray-700 rounded-md">{formData.interface_type}</p>
            </div>
             <div>
                <label htmlFor="port" className="block text-sm font-medium text-gray-700 dark:text-gray-300">Порт (опционально)</label>
                <input type="number" name="port" id="port" value={formData.port ?? ''} onChange={handleInputChange}
                className="mt-1 block w-full px-3 py-2 border border-gray-300 dark:border-gray-600 dark:bg-gray-700 rounded-md shadow-sm focus:outline-none focus:ring-primary-light focus:border-primary-light sm:text-sm"/>
            </div>
        </div>
        
        {interfaceConfigFields.length > 0 && (
          <div className="pt-6 border-t border-gray-200 dark:border-gray-700">
            <h3 className="text-lg font-semibold text-gray-700 dark:text-gray-200 mb-3">Конфигурация интерфейса ({formData.interface_type})</h3>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-x-6 gap-y-4">
              {interfaceConfigFields.map(field => (
                 <div key={field.name}>
                  <label htmlFor={`iface-${field.name}`} className="block text-sm font-medium text-gray-700 dark:text-gray-300">
                    {field.description || field.name}
                    {field.required ? '*' : ''}
                    <span className="text-xs text-gray-500 dark:text-gray-400 ml-1">({field.name}, {field.type})</span>
                  </label>
                   {field.type === 'boolean' ? (
                    <select
                        name={`iface-${field.name}`}
                        id={`iface-${field.name}`}
                        value={formData.interface_config[field.name] === undefined ? (field.default !== undefined ? String(field.default) : '') : String(formData.interface_config[field.name])}
                        onChange={(e) => handleInterfaceConfigChange(field.name, e.target.value)}
                        required={field.required}
                        className="mt-1 block w-full pl-3 pr-10 py-2 text-base border-gray-300 dark:border-gray-600 dark:bg-gray-700 focus:outline-none focus:ring-primary-light focus:border-primary-light sm:text-sm rounded-md"
                    >
                        <option value="">{field.required ? 'Выберите...' : (field.default !== undefined ? `По умолчанию: ${field.default}` : '(не указано)')}</option>
                        <option value="true">Да (true)</option>
                        <option value="false">Нет (false)</option>
                    </select>
                   ) : field.options && field.options.length > 0 ? (
                    <select
                        name={`iface-${field.name}`}
                        id={`iface-${field.name}`}
                        value={formData.interface_config[field.name] === undefined ? (field.default !== undefined ? field.default : '') : formData.interface_config[field.name]}
                        onChange={(e) => handleInterfaceConfigChange(field.name, e.target.value)}
                        required={field.required}
                        className="mt-1 block w-full pl-3 pr-10 py-2 text-base border-gray-300 dark:border-gray-600 dark:bg-gray-700 focus:outline-none focus:ring-primary-light focus:border-primary-light sm:text-sm rounded-md"
                    >
                         <option value="">{field.required ? 'Выберите...' : (field.default !== undefined ? `По умолчанию: ${field.default}` : '(не указано)')}</option>
                         {field.options.map(opt => <option key={opt} value={opt}>{opt}</option>)}
                    </select>
                   ) : (
                    <input
                        type={field.type === 'number' ? 'number' : 'text'}
                        name={`iface-${field.name}`}
                        id={`iface-${field.name}`}
                        value={formData.interface_config[field.name] === undefined ? (field.default !== undefined ? field.default : '') : formData.interface_config[field.name]}
                        onChange={(e) => handleInterfaceConfigChange(field.name, e.target.value)}
                        required={field.required}
                        min={field.min}
                        max={field.max}
                        step={field.type === 'number' ? 'any' : undefined}
                        className="mt-1 block w-full px-3 py-2 border border-gray-300 dark:border-gray-600 dark:bg-gray-700 rounded-md shadow-sm focus:outline-none focus:ring-primary-light focus:border-primary-light sm:text-sm"
                        placeholder={field.default !== undefined ? `По умолчанию: ${field.default}` : (field.comment || '')}
                    />
                   )}
                  {field.comment && <p className="mt-1 text-xs text-gray-500 dark:text-gray-400">{field.comment}</p>}
                </div>
              ))}
            </div>
          </div>
        )}

        <div className="pt-6 border-t border-gray-200 dark:border-gray-700 flex justify-end">
          <button
            type="submit"
            disabled={isLoading}
            className="bg-primary hover:bg-primary-dark text-white font-medium py-2 px-4 rounded-md flex items-center transition-colors disabled:opacity-50"
          >
            {isLoading ? <Spinner size="h-5 w-5 mr-2"/> : <IconDeviceFloppy size={20} className="mr-2" />}
            {isLoading ? 'Сохранение...' : 'Сохранить изменения'}
          </button>
        </div>
      </form>
    </div>
  );
};

export default DeviceEditPage;