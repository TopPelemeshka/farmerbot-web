// src/pages/devices/DeviceCreatePage.jsx
import React, { useState, useEffect, useMemo } from 'react';
import { useNavigate, Link, useLocation } from 'react-router-dom';
import { toast } from 'react-hot-toast';
import * as api from '../../services/api';
import Spinner from '../../components/Spinner';
import { IconDeviceFloppy, IconArrowLeft, IconInfoCircle } from '@tabler/icons-react';

const REQUIRED_PERFORMANCE_TYPES = ['lamp', 'irrigation', 'ventilation'];

const DeviceCreatePage = () => {
  const [formData, setFormData] = useState({
    type: '',
    name: '',
    location: '',
    module: '',
    interface_type: '',
    interface_config: {},
    performance: null,
    port: null,
  });
  const [isLoading, setIsLoading] = useState(false);
  const [definitions, setDefinitions] = useState({ modules: {}, interfaces: {} });
  const [isDefsLoading, setIsDefsLoading] = useState(true);
  
  const navigate = useNavigate();
  const location = useLocation(); // Для получения prefill данных

  useEffect(() => {
    const fetchDefinitions = async () => {
      setIsDefsLoading(true);
      try {
        const [modulesRes, interfacesRes] = await Promise.all([
          api.getModuleDefinitions(),
          api.getInterfaces(),
        ]);
        setDefinitions({
          modules: modulesRes.data || {},
          interfaces: interfacesRes.data || {},
        });
      } catch (error) {
        toast.error("Ошибка загрузки определений для формы.");
        console.error("Ошибка загрузки определений:", error);
      } finally {
        setIsDefsLoading(false);
      }
    };
    fetchDefinitions();

    // Логика для prefill из WebcamListPage
    const { prefillDevice } = location.state || {};
    if (prefillDevice) {
      console.log("[DeviceCreatePage] Получены данные для предзаполнения:", prefillDevice);
      setFormData(prev => {
        const updatedFormData = {
          ...prev,
          ...prefillDevice,
          interface_config: {
            ...(prev.interface_config || {}),
            ...(prefillDevice.interface_config || {})
          },
          performance: prefillDevice.performance === '' || prefillDevice.performance === undefined ? null : Number(prefillDevice.performance),
          port: prefillDevice.port === '' || prefillDevice.port === undefined ? null : Number(prefillDevice.port),
        };
        console.log("[DeviceCreatePage] Форма после предзаполнения:", updatedFormData);
        return updatedFormData;
      });
      // Очищаем state, чтобы не использовать его повторно при возврате на страницу или обновлении
      navigate(location.pathname, { replace: true, state: {} }); 
    }

  }, [location, navigate]); // Добавили location и navigate в зависимости

  const availableModules = useMemo(() => {
    if (formData.type && definitions.modules[formData.type]) {
      return Object.keys(definitions.modules[formData.type]);
    }
    return [];
  }, [formData.type, definitions.modules]);

  const selectedModuleInfo = useMemo(() => {
    if (formData.type && formData.module && definitions.modules[formData.type]?.[formData.module]) {
        return definitions.modules[formData.type][formData.module];
    }
    return null;
  }, [formData.type, formData.module, definitions.modules]);

  const interfaceConfigFields = useMemo(() => {
    if (formData.interface_type && definitions.interfaces[formData.interface_type]) {
      return definitions.interfaces[formData.interface_type].configFields || [];
    }
    return [];
  }, [formData.interface_type, definitions.interfaces]);

  const handleInputChange = (e) => {
    const { name, value, type, checked } = e.target;
    let processedValue = type === 'checkbox' ? checked : value;

    if (name === "type") {
        setFormData(prev => ({ ...prev, [name]: processedValue, module: '', interface_config: {} }));
    } else if (name === "interface_type") {
         setFormData(prev => ({ ...prev, [name]: processedValue, interface_config: {} }));
    } else if (name === 'performance' || name === 'port') {
        processedValue = value === '' ? null : Number(value); // Преобразуем в число или null
        setFormData(prev => ({ ...prev, [name]: processedValue }));
    }
     else {
        setFormData(prev => ({ ...prev, [name]: processedValue }));
    }
  };

  const handleInterfaceConfigChange = (fieldName, value) => {
    let parsedValue = value;
    const fieldDef = interfaceConfigFields.find(f => f.name === fieldName);
    
    if (fieldDef) {
        if (fieldDef.type === 'number') {
            parsedValue = value === '' ? (fieldDef.default !== undefined ? fieldDef.default : null) : parseFloat(value);
        } else if (fieldDef.type === 'boolean') {
            // Для select 'true'/'false'
            if (value === 'true') parsedValue = true;
            else if (value === 'false') parsedValue = false;
            else parsedValue = (fieldDef.default !== undefined ? fieldDef.default : null); // если пустое значение
        }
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

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (isPerformanceRequired && (formData.performance === null || formData.performance === '' || Number(formData.performance) < 0)) {
        toast.error(`Поле "Производительность" обязательно и должно быть >= 0 для типа устройства "${formData.type}".`);
        return;
    }

    setIsLoading(true);
    try {
      const cleanInterfaceConfig = { ...formData.interface_config };
      interfaceConfigFields.forEach(field => {
        // Удаляем пустые/null значения из interface_config, если они не обязательны И не были явно установлены (т.е. равны дефолту или пустые)
        // Оставляем поле, если оно обязательно, или если оно было изменено от значения по умолчанию (даже на пустую строку, если это разрешено типом)
        // API должен сам обработать дефолты, если поля не переданы
        if (!field.required && (cleanInterfaceConfig[field.name] === null || cleanInterfaceConfig[field.name] === '')) {
             // Если было значение по умолчанию и оно не пустая строка, и текущее значение пустая строка - это явное удаление
             if (!(field.default !== undefined && field.default !== '' && cleanInterfaceConfig[field.name] === '')) {
                delete cleanInterfaceConfig[field.name];
             }
        }
      });

      const payload = { 
        ...formData, 
        interface_config: cleanInterfaceConfig,
        // Убедимся, что числовые поля отправляются как числа или null
        performance: formData.performance === null || formData.performance === '' ? null : Number(formData.performance),
        port: formData.port === null || formData.port === '' ? null : Number(formData.port),
       };

      await api.createDevice(payload);
      toast.success('Устройство успешно создано!');
      navigate('/devices');
    } catch (err) {
      console.error("Ошибка создания устройства:", err.response?.data || err.message);
      const errorMsg = err.response?.data?.errors 
        ? err.response.data.errors.map(e => e.msg || e).join(', ') 
        : err.response?.data?.message || 'Не удалось создать устройство.';
      toast.error(`Ошибка: ${errorMsg}`);
    } finally {
      setIsLoading(false);
    }
  };

  if (isDefsLoading) return <div className="flex justify-center items-center h-64"><Spinner size="h-12 w-12" /> <p className="ml-4 text-xl">Загрузка определений...</p></div>;

  return (
    <div className="p-6">
      <Link to="/devices" className="flex items-center text-primary hover:underline mb-6">
        <IconArrowLeft size={20} className="mr-1" />
        Назад к списку устройств
      </Link>
      <h1 className="text-3xl font-semibold text-gray-800 dark:text-white mb-6">Создание нового устройства</h1>
      
      <form onSubmit={handleSubmit} className="bg-white dark:bg-gray-800 shadow-xl rounded-lg p-6 space-y-6">
        {/* Основные поля */}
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
            <div>
                <label htmlFor="type" className="block text-sm font-medium text-gray-700 dark:text-gray-300">Тип устройства*</label>
                <select name="type" id="type" value={formData.type} onChange={handleInputChange} required
                className="mt-1 block w-full pl-3 pr-10 py-2 text-base border-gray-300 dark:border-gray-600 dark:bg-gray-700 focus:outline-none focus:ring-primary-light focus:border-primary-light sm:text-sm rounded-md">
                    <option value="">Выберите тип...</option>
                    {Object.keys(definitions.modules).map(typeKey => <option key={typeKey} value={typeKey}>{typeKey}</option>)}
                </select>
            </div>
            <div>
                <label htmlFor="module" className="block text-sm font-medium text-gray-700 dark:text-gray-300">Модуль*</label>
                <select name="module" id="module" value={formData.module} onChange={handleInputChange} required disabled={!formData.type || availableModules.length === 0}
                className="mt-1 block w-full pl-3 pr-10 py-2 text-base border-gray-300 dark:border-gray-600 dark:bg-gray-700 focus:outline-none focus:ring-primary-light focus:border-primary-light sm:text-sm rounded-md disabled:bg-gray-200 dark:disabled:bg-gray-700">
                    <option value="">{formData.type ? 'Выберите модуль...' : 'Сначала выберите тип'}</option>
                    {availableModules.map(modKey => <option key={modKey} value={modKey}>{modKey}</option>)}
                </select>
                 {selectedModuleInfo && (
                    <p className="mt-1 text-xs text-gray-500 dark:text-gray-400 flex items-center">
                        <IconInfoCircle size={14} className="mr-1 flex-shrink-0" />
                        {selectedModuleInfo.description}
                    </p>
                )}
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
            <div>
                <label htmlFor="interface_type" className="block text-sm font-medium text-gray-700 dark:text-gray-300">Тип интерфейса*</label>
                <select name="interface_type" id="interface_type" value={formData.interface_type} onChange={handleInputChange} required
                className="mt-1 block w-full pl-3 pr-10 py-2 text-base border-gray-300 dark:border-gray-600 dark:bg-gray-700 focus:outline-none focus:ring-primary-light focus:border-primary-light sm:text-sm rounded-md">
                    <option value="">Выберите интерфейс...</option>
                    {Object.keys(definitions.interfaces).map(ifaceKey => <option key={ifaceKey} value={ifaceKey}>{ifaceKey} - {definitions.interfaces[ifaceKey].description.substring(0,30)}...</option>)}
                </select>
            </div>
             <div>
                <label htmlFor="port" className="block text-sm font-medium text-gray-700 dark:text-gray-300">Порт (опционально)</label>
                <input type="number" name="port" id="port" value={formData.port ?? ''} onChange={handleInputChange}
                className="mt-1 block w-full px-3 py-2 border border-gray-300 dark:border-gray-600 dark:bg-gray-700 rounded-md shadow-sm focus:outline-none focus:ring-primary-light focus:border-primary-light sm:text-sm"/>
                 {definitions.interfaces[formData.interface_type]?.hasPort === false && formData.interface_type &&
                    <p className="mt-1 text-xs text-gray-500 dark:text-gray-400">Поле "Порт" обычно не используется для интерфейса {formData.interface_type}.</p>
                 }
            </div>
        </div>

        {/* Динамические поля конфигурации интерфейса */}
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
                        // required={field.required} // select не очень хорошо работает с required HTML5, валидация при сабмите
                        className="mt-1 block w-full pl-3 pr-10 py-2 text-base border-gray-300 dark:border-gray-600 dark:bg-gray-700 focus:outline-none focus:ring-primary-light focus:border-primary-light sm:text-sm rounded-md"
                    >
                        <option value="">{field.default !== undefined ? `По умолчанию: ${String(field.default)}` : '(не указано)'}</option>
                        <option value="true">Да (true)</option>
                        <option value="false">Нет (false)</option>
                    </select>
                   ) : field.options && field.options.length > 0 ? (
                    <select
                        name={`iface-${field.name}`}
                        id={`iface-${field.name}`}
                        value={formData.interface_config[field.name] === undefined ? (field.default !== undefined ? field.default : '') : formData.interface_config[field.name]}
                        onChange={(e) => handleInterfaceConfigChange(field.name, e.target.value)}
                        // required={field.required}
                        className="mt-1 block w-full pl-3 pr-10 py-2 text-base border-gray-300 dark:border-gray-600 dark:bg-gray-700 focus:outline-none focus:ring-primary-light focus:border-primary-light sm:text-sm rounded-md"
                    >
                         <option value="">{field.default !== undefined ? `По умолчанию: ${field.default}` : '(не указано)'}</option>
                         {field.options.map(opt => <option key={String(opt)} value={String(opt)}>{String(opt)}</option>)}
                    </select>
                   ) : (
                    <input
                        type={field.type === 'number' ? 'number' : 'text'}
                        name={`iface-${field.name}`}
                        id={`iface-${field.name}`}
                        value={formData.interface_config[field.name] === undefined ? (field.default !== undefined ? field.default : '') : formData.interface_config[field.name]}
                        onChange={(e) => handleInterfaceConfigChange(field.name, e.target.value)}
                        // required={field.required}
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
            disabled={isLoading || isDefsLoading}
            className="bg-primary hover:bg-primary-dark text-white font-medium py-2 px-4 rounded-md flex items-center transition-colors disabled:opacity-50"
          >
            {isLoading ? <Spinner size="h-5 w-5 mr-2"/> : <IconDeviceFloppy size={20} className="mr-2" />}
            {isLoading ? 'Сохранение...' : 'Создать устройство'}
          </button>
        </div>
      </form>
    </div>
  );
};

export default DeviceCreatePage;