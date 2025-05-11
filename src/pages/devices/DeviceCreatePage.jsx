// src/pages/devices/DeviceCreatePage.jsx
import React, { useState, useEffect, useMemo, useCallback } from 'react';
import { useNavigate, Link as RouterLink, useLocation } from 'react-router-dom';
import { toast } from 'react-hot-toast';
import * as api from '../../services/api';
import Spinner from '../../components/Spinner';
import { IconDeviceFloppy, IconArrowLeft, IconInfoCircle, IconCamera } from '@tabler/icons-react';

const REQUIRED_PERFORMANCE_TYPES = ['lamp', 'irrigation', 'ventilation'];
const DEFAULT_CAMERA_RESOLUTIONS = [
    { name: "VGA (640x480)", width: 640, height: 480 },
    { name: "HD (1280x720)", width: 1280, height: 720 },
    { name: "Full HD (1920x1080)", width: 1920, height: 1080 },
    { name: "Custom", custom: true }
];
const DEFAULT_CAMERA_FORMATS = [{ format: "JPEG", mime: "image/jpeg", quality: true }];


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
    status_poll_interval_minutes: null, 
    data_poll_interval_minutes: null,
  });
  const [isLoading, setIsLoading] = useState(false);
  const [definitions, setDefinitions] = useState({ modules: {}, interfaces: {} });
  const [isDefsLoading, setIsDefsLoading] = useState(true);
  const navigate = useNavigate();
  const location = useLocation();

  const [globalEngineSettings, setGlobalEngineSettings] = useState(null); // <-- НОВОЕ СОСТОЯНИЕ
  const [availableWebcams, setAvailableWebcams] = useState([]);
  const [selectedWebcamDetails, setSelectedWebcamDetails] = useState(null);
  const [customResolution, setCustomResolution] = useState({ width: '', height: ''});

  const isCameraUsbModule = useMemo(() => 
    formData.type === 'camera' && formData.module === 'usbWebcam',
    [formData.type, formData.module]
  );

  useEffect(() => {
    const fetchInitialData = async () => {
      setIsDefsLoading(true);
      try {
        const [modulesRes, interfacesRes, webcamsRes, engineSettingsRes] = await Promise.allSettled([ // <-- ДОБАВЛЕН ЗАПРОС НАСТРОЕК ДВИЖКА
          api.getModuleDefinitions(),
          api.getInterfaces(),
          api.getWebcams(), 
          api.getEngineSettings(), // <-- ЗАПРОС НАСТРОЕК ДВИЖКА
        ]);

        setDefinitions({
          modules: modulesRes.status === 'fulfilled' ? modulesRes.value.data || {} : {},
          interfaces: interfacesRes.status === 'fulfilled' ? interfacesRes.value.data || {} : {},
        });
        if (webcamsRes.status === 'fulfilled' && webcamsRes.value.data) {
            setAvailableWebcams(webcamsRes.value.data.cameras.filter(cam => !cam.is_registered && cam.is_connected) || []);
        }
        if (engineSettingsRes.status === 'fulfilled' && engineSettingsRes.value.data) {
          setGlobalEngineSettings(engineSettingsRes.value.data); // <-- СОХРАНЕНИЕ НАСТРОЕК ДВИЖКА
        } else {
          console.warn("Не удалось загрузить глобальные настройки движка для подсказок.");
        }

      } catch (error) {
        toast.error("Ошибка загрузки начальных данных для формы.");
        console.error("Ошибка загрузки определений/веб-камер:", error);
      } finally {
        setIsDefsLoading(false);
      }
    };
    fetchInitialData();
  }, []);
  
  useEffect(() => {
    const { prefillDevice } = location.state || {};
    if (prefillDevice) {
      setFormData(prev => {
        const updatedConfig = {
          ...(prev.interface_config || {}),
          ...(prefillDevice.interface_config || {})
        };
        if (updatedConfig.delay !== undefined && Number(updatedConfig.delay) < 5) {
            updatedConfig.delay = 5;
        }

        const newFormData = {
          ...prev,
          ...prefillDevice,
          interface_config: updatedConfig,
          performance: prefillDevice.performance === '' || prefillDevice.performance === undefined ? null : Number(prefillDevice.performance),
          port: prefillDevice.port === '' || prefillDevice.port === undefined ? null : Number(prefillDevice.port),
          // Интервалы тоже могут быть предзаполнены, если нужно
          status_poll_interval_minutes: prefillDevice.status_poll_interval_minutes === undefined ? null : (prefillDevice.status_poll_interval_minutes === '' ? null : Number(prefillDevice.status_poll_interval_minutes)),
          data_poll_interval_minutes: prefillDevice.data_poll_interval_minutes === undefined ? null : (prefillDevice.data_poll_interval_minutes === '' ? null : Number(prefillDevice.data_poll_interval_minutes)),
        };
        delete newFormData._supportedResolutions;
        delete newFormData._supportedFormats;

        if (prefillDevice._supportedResolutions || prefillDevice._supportedFormats) {
            setSelectedWebcamDetails({
                supported_resolutions: prefillDevice._supportedResolutions || [],
                supported_formats: prefillDevice._supportedFormats || DEFAULT_CAMERA_FORMATS,
            });
        }
        return newFormData;
      });
      navigate(location.pathname, { replace: true, state: {} }); 
    }
  }, [location, navigate]);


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

  const cameraResolutions = useMemo(() => {
      if (selectedWebcamDetails && selectedWebcamDetails.supported_resolutions && selectedWebcamDetails.supported_resolutions.length > 0) {
          return [...selectedWebcamDetails.supported_resolutions.map(r => ({ ...r, name: r.name || `${r.width}x${r.height}`})), {name: "Custom", custom: true}];
      }
      return DEFAULT_CAMERA_RESOLUTIONS;
  }, [selectedWebcamDetails]);

  const cameraFormats = useMemo(() => {
      if (selectedWebcamDetails && selectedWebcamDetails.supported_formats && selectedWebcamDetails.supported_formats.length > 0) {
          return selectedWebcamDetails.supported_formats;
      }
      return DEFAULT_CAMERA_FORMATS;
  }, [selectedWebcamDetails]);


  const handleInputChange = (e) => {
    const { name, value } = e.target;
    setFormData(prev => {
        const newState = { ...prev };
        if (name === "type") {
            newState.type = value;
            newState.module = '';
            newState.interface_config = {};
            setSelectedWebcamDetails(null);
            newState.status_poll_interval_minutes = null;
            newState.data_poll_interval_minutes = null;
        } else if (name === "interface_type") {
            newState.interface_type = value;
            newState.interface_config = {};
        } else if (name === 'performance' || name === 'port' || name === 'status_poll_interval_minutes' || name === 'data_poll_interval_minutes') {
            newState[name] = value === '' ? null : Number(value);
        } else {
            newState[name] = value;
        }
        return newState;
    });
  };

  const handleInterfaceConfigChange = (fieldName, value) => {
    let parsedValue = value;
    if (isCameraUsbModule) {
        if (fieldName === 'deviceIndex') {
            parsedValue = value === '' ? null : parseInt(value, 10);
            const cam = availableWebcams.find(c => c.index === parsedValue);
            setSelectedWebcamDetails(cam || null);
            
            const newResolution = cam?.current_config?.resolution || cam?.default_config?.resolution || (cam?.supported_resolutions?.[0] ? `${cam.supported_resolutions[0].width}x${cam.supported_resolutions[0].height}` : '1280x720');
            const newFormat = cam?.current_config?.format || cam?.default_config?.format || 'JPEG';
            const newQuality = cam?.current_config?.quality || cam?.default_config?.quality || 90;
            const newDelay = Math.max(5, cam?.current_config?.delay || cam?.default_config?.delay || 5);

            setFormData(prev => ({
                ...prev,
                interface_config: {
                    ...prev.interface_config,
                    deviceIndex: parsedValue,
                    resolution: newResolution,
                    format: newFormat,
                    quality: newQuality,
                    delay: newDelay,
                }
            }));
            return; 
        }
        if (fieldName === 'resolution') {
            if (value === 'Custom') {
                 // Не меняем resolution сразу, ждем applyCustomResolution
            } else {
                parsedValue = value; 
            }
        }
        if (fieldName === 'quality' || fieldName === 'delay') {
            parsedValue = value === '' ? null : parseInt(value, 10);
            if (fieldName === 'delay' && parsedValue !== null && parsedValue < 5) {
                toast.error("Задержка для камеры не может быть меньше 5 секунд.");
                parsedValue = 5;
            }
        }
    } else { 
        const fieldDef = interfaceConfigFields.find(f => f.name === fieldName);
        if (fieldDef) {
            if (fieldDef.type === 'number') parsedValue = value === '' ? (fieldDef.default !== undefined ? fieldDef.default : null) : parseFloat(value);
            else if (fieldDef.type === 'boolean') {
                if (value === 'true') parsedValue = true;
                else if (value === 'false') parsedValue = false;
                else parsedValue = (fieldDef.default !== undefined ? fieldDef.default : null);
            }
        }
    }

    setFormData(prev => ({
      ...prev,
      interface_config: { ...prev.interface_config, [fieldName]: parsedValue },
    }));
  };
  
  const handleCustomResolutionChange = (e) => {
    const {name, value} = e.target;
    setCustomResolution(prev => ({...prev, [name]: value === '' ? '' : parseInt(value, 10)}));
  };

  const applyCustomResolution = () => {
    if (customResolution.width > 0 && customResolution.height > 0) {
        const resString = `${customResolution.width}x${customResolution.height}`;
        setFormData(prev => ({
            ...prev,
            interface_config: { ...prev.interface_config, resolution: resString },
        }));
        toast.success(`Кастомное разрешение ${resString} установлено. Не забудьте сохранить устройство.`);
    } else {
        toast.error("Укажите корректные ширину и высоту для кастомного разрешения.");
    }
  };


  const isPerformanceRequired = REQUIRED_PERFORMANCE_TYPES.includes(formData.type);

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (isPerformanceRequired && (formData.performance === null || formData.performance === '' || Number(formData.performance) < 0)) {
        toast.error(`Поле "Производительность" обязательно и должно быть >= 0 для типа "${formData.type}".`);
        return;
    }
    if (isCameraUsbModule) {
        const cfg = formData.interface_config;
        if (cfg.delay === null || Number(cfg.delay) < 5) {
            toast.error("Задержка для камеры (delay) не может быть меньше 5 секунд.");
            return;
        }
        if (cfg.deviceIndex === null || cfg.deviceIndex === undefined) {
            toast.error("Необходимо выбрать индекс USB камеры (deviceIndex).");
            return;
        }
        if (!cfg.resolution || (cfg.resolution === 'Custom' && !(customResolution.width > 0 && customResolution.height > 0)) ) {
             toast.error("Необходимо выбрать или установить корректное разрешение для камеры.");
            return;
        }
        if (!cfg.format) {
            toast.error("Необходимо выбрать формат изображения для камеры.");
            return;
        }
        if (cfg.quality === null || Number(cfg.quality) < 1 || Number(cfg.quality) > 100) {
            toast.error("Качество JPEG должно быть от 1 до 100.");
            return;
        }
    }
     if (formData.status_poll_interval_minutes !== null && Number(formData.status_poll_interval_minutes) < 1) {
        toast.error("Интервал опроса статуса должен быть не менее 1 минуты или не указан.");
        return;
    }
    if (formData.data_poll_interval_minutes !== null && Number(formData.data_poll_interval_minutes) < 1) {
        toast.error("Интервал опроса данных должен быть не менее 1 минуты или не указан.");
        return;
    }

    setIsLoading(true);
    try {
      let payload = { ...formData };
      
      payload.performance = payload.performance === null || payload.performance === '' ? null : Number(payload.performance);
      payload.port = payload.port === null || payload.port === '' ? null : Number(payload.port);
      
      payload.status_poll_interval_minutes = payload.status_poll_interval_minutes === null || payload.status_poll_interval_minutes === '' ? null : Number(payload.status_poll_interval_minutes);
      payload.data_poll_interval_minutes = payload.data_poll_interval_minutes === null || payload.data_poll_interval_minutes === '' ? null : Number(payload.data_poll_interval_minutes);
      
      if (payload.type !== 'sensor' && payload.data_poll_interval_minutes !== null) {
          payload.data_poll_interval_minutes = null;
      }

      if (payload.interface_config) {
          const newConfig = { ...payload.interface_config };
          if (newConfig.deviceIndex !== undefined && newConfig.deviceIndex !== null) {
              newConfig.deviceIndex = parseInt(newConfig.deviceIndex, 10);
          } else if (newConfig.deviceIndex === null) {
              delete newConfig.deviceIndex;
          }
          if (newConfig.quality !== undefined && newConfig.quality !== null) {
              newConfig.quality = parseInt(newConfig.quality, 10);
          }
          if (newConfig.delay !== undefined && newConfig.delay !== null) {
              newConfig.delay = parseInt(newConfig.delay, 10);
          }
          // Если разрешение 'Custom', но кастомные значения не применены в formData, это ошибка (уже проверено выше)
          // Если применено, то в formData.interface_config.resolution уже будет "ШиринаxВысота"
          payload.interface_config = newConfig;
      }
      
      await api.createDevice(payload);
      toast.success('Устройство успешно создано!');
      navigate('/devices');
    } catch (err) {
      console.error("Ошибка создания устройства:", err.response?.data || err.message);
      const errorMsg = err.response?.data?.errors?.map(e => e.msg || e).join(', ') 
        || err.response?.data?.message || 'Не удалось создать устройство.';
      toast.error(`Ошибка: ${errorMsg}`);
    } finally {
      setIsLoading(false);
    }
  };
  
  const renderCameraUsbConfigFields = () => {
    return (
        <>
            <div>
                <label htmlFor="deviceIndex" className="block text-sm font-medium text-gray-700 dark:text-gray-300">Индекс USB Камеры*</label>
                <select name="deviceIndex" id="deviceIndex" 
                        value={formData.interface_config.deviceIndex ?? ''} 
                        onChange={(e) => handleInterfaceConfigChange('deviceIndex', e.target.value)} required
                        className="mt-1 form-select">
                    <option value="">Выберите камеру...</option>
                    {availableWebcams.map(cam => (
                        <option key={cam.index} value={cam.index}>{cam.index}: {cam.name} {cam.is_registered ? '(Уже доб.)' : ''}</option>
                    ))}
                    {availableWebcams.length === 0 && <option disabled>Доступные USB камеры не найдены или все добавлены</option>}
                </select>
            </div>
            <div>
                <label htmlFor="resolution" className="block text-sm font-medium text-gray-700 dark:text-gray-300">Разрешение*</label>
                <select name="resolution" id="resolution" 
                        value={formData.interface_config.resolution || ''} 
                        onChange={(e) => handleInterfaceConfigChange('resolution', e.target.value)} required
                        className="mt-1 form-select">
                    <option value="">Выберите разрешение...</option>
                    {cameraResolutions.map(res => (
                        <option key={res.name} value={res.custom ? 'Custom' : `${res.width}x${res.height}`}>{res.name}</option>
                    ))}
                </select>
            </div>
            {formData.interface_config.resolution === 'Custom' && (
                <div className="md:col-span-2 grid grid-cols-3 gap-2 items-end p-2 border dark:border-gray-600 rounded-md">
                     <input type="number" name="width" placeholder="Ширина (px)" value={customResolution.width} onChange={handleCustomResolutionChange} className="form-input text-sm"/>
                     <input type="number" name="height" placeholder="Высота (px)" value={customResolution.height} onChange={handleCustomResolutionChange} className="form-input text-sm"/>
                     <button type="button" onClick={applyCustomResolution} className="bg-gray-200 dark:bg-gray-700 hover:bg-gray-300 dark:hover:bg-gray-600 text-xs px-2 py-1.5 rounded-md h-full">Применить Кастомное</button>
                </div>
            )}
            <div>
                <label htmlFor="format" className="block text-sm font-medium text-gray-700 dark:text-gray-300">Формат*</label>
                 <select name="format" id="format" 
                        value={formData.interface_config.format || 'JPEG'} 
                        onChange={(e) => handleInterfaceConfigChange('format', e.target.value)} required
                        className="mt-1 form-select">
                    {cameraFormats.map(fmt => (
                        <option key={fmt.format} value={fmt.format}>{fmt.format}</option>
                    ))}
                </select>
            </div>
             <div>
                <label htmlFor="quality" className="block text-sm font-medium text-gray-700 dark:text-gray-300">Качество (JPEG, 1-100)*</label>
                <input type="number" name="quality" id="quality" min="1" max="100"
                       value={formData.interface_config.quality ?? 90} 
                       onChange={(e) => handleInterfaceConfigChange('quality', e.target.value)} required
                       className="mt-1 form-input"/>
            </div>
             <div>
                <label htmlFor="delay" className="block text-sm font-medium text-gray-700 dark:text-gray-300">Задержка захвата (сек, мин. 5)*</label>
                <input type="number" name="delay" id="delay" min="5"
                       value={formData.interface_config.delay ?? 5} 
                       onChange={(e) => handleInterfaceConfigChange('delay', e.target.value)} required
                       className="mt-1 form-input"/>
            </div>
        </>
    );
  };

  const renderGenericInterfaceConfigFields = () => {
    return interfaceConfigFields.map(field => (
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
                    className="mt-1 form-select"
                >
                    <option value="">{field.default !== undefined ? `По умолчанию: ${String(field.default)}` : (field.required ? 'Выберите...' : '(не указано)')}</option>
                    <option value="true">Да (true)</option>
                    <option value="false">Нет (false)</option>
                </select>
            ) : field.options && field.options.length > 0 ? (
                <select
                    name={`iface-${field.name}`}
                    id={`iface-${field.name}`}
                    value={formData.interface_config[field.name] === undefined ? (field.default !== undefined ? field.default : '') : formData.interface_config[field.name]}
                    onChange={(e) => handleInterfaceConfigChange(field.name, e.target.value)}
                    className="mt-1 form-select"
                >
                     <option value="">{field.default !== undefined ? `По умолчанию: ${field.default}` : (field.required ? 'Выберите...' : '(не указано)')}</option>
                     {field.options.map(opt => <option key={String(opt)} value={String(opt)}>{String(opt)}</option>)}
                </select>
            ) : (
                <input
                    type={field.type === 'number' ? 'number' : 'text'}
                    name={`iface-${field.name}`}
                    id={`iface-${field.name}`}
                    value={formData.interface_config[field.name] === undefined ? (field.default !== undefined ? field.default : '') : formData.interface_config[field.name]}
                    onChange={(e) => handleInterfaceConfigChange(field.name, e.target.value)}
                    min={field.min}
                    max={field.max}
                    step={field.type === 'number' ? 'any' : undefined}
                    className="mt-1 form-input"
                    placeholder={field.default !== undefined ? `По умолчанию: ${field.default}` : (field.comment || '')}
                    required={field.required}
                />
            )}
            {field.comment && <p className="mt-1 text-xs text-gray-500 dark:text-gray-400">{field.comment}</p>}
        </div>
    ));
  };


  if (isDefsLoading) return <div className="flex justify-center items-center h-64"><Spinner size="h-12 w-12" /> <p className="ml-4 text-xl">Загрузка данных...</p></div>;

  return (
    <div className="p-6">
      <RouterLink to="/devices" className="flex items-center text-primary hover:underline mb-6">
        <IconArrowLeft size={20} className="mr-1" />
        Назад к списку устройств
      </RouterLink>
      <h1 className="text-3xl font-semibold text-gray-800 dark:text-white mb-6 flex items-center">
        <IconCamera size={28} className="mr-2 text-primary" /> Создание нового устройства
      </h1>
      
      <form onSubmit={handleSubmit} className="bg-white dark:bg-gray-800 shadow-xl rounded-lg p-6 space-y-6">
        {/* Основные поля устройства */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <div>
                <label htmlFor="name" className="block text-sm font-medium text-gray-700 dark:text-gray-300">Имя устройства*</label>
                <input type="text" name="name" id="name" value={formData.name} onChange={handleInputChange} required 
                className="mt-1 form-input"/>
            </div>
            <div>
                <label htmlFor="location" className="block text-sm font-medium text-gray-700 dark:text-gray-300">Расположение</label>
                <input type="text" name="location" id="location" value={formData.location} onChange={handleInputChange}
                className="mt-1 form-input"/>
            </div>
            <div>
                <label htmlFor="type" className="block text-sm font-medium text-gray-700 dark:text-gray-300">Тип устройства*</label>
                <select name="type" id="type" value={formData.type} onChange={handleInputChange} required
                className="mt-1 form-select">
                    <option value="">Выберите тип...</option>
                    {Object.keys(definitions.modules).map(typeKey => <option key={typeKey} value={typeKey}>{typeKey}</option>)}
                </select>
            </div>
            <div>
                <label htmlFor="module" className="block text-sm font-medium text-gray-700 dark:text-gray-300">Модуль*</label>
                <select name="module" id="module" value={formData.module} onChange={handleInputChange} required disabled={!formData.type || availableModules.length === 0}
                className="mt-1 form-select disabled:bg-gray-200 dark:disabled:bg-gray-700">
                    <option value="">{formData.type ? 'Выберите модуль...' : 'Сначала выберите тип'}</option>
                    {availableModules.map(modKey => <option key={modKey} value={modKey}>{modKey}</option>)}
                </select>
                 {selectedModuleInfo && (
                    <p className="mt-1 text-xs text-gray-500 dark:text-gray-400 flex items-start">
                        <IconInfoCircle size={16} className="mr-1 flex-shrink-0 mt-0.5" />
                        <span>{selectedModuleInfo.description}</span>
                    </p>
                )}
            </div>
            {isPerformanceRequired && (
                 <div>
                    <label htmlFor="performance" className="block text-sm font-medium text-gray-700 dark:text-gray-300">Производительность*</label>
                    <input type="number" name="performance" id="performance" value={formData.performance ?? ''} onChange={handleInputChange} required={isPerformanceRequired} min="0" step="any"
                    className="mt-1 form-input"/>
                </div>
            )}
             {!isPerformanceRequired && formData.type && ( 
                 <div>
                    <label htmlFor="performance" className="block text-sm font-medium text-gray-700 dark:text-gray-300">Производительность (опционально)</label>
                    <input type="number" name="performance" id="performance" value={formData.performance ?? ''} onChange={handleInputChange} min="0" step="any"
                    className="mt-1 form-input"/>
                </div>
            )}
            <div>
                <label htmlFor="interface_type" className="block text-sm font-medium text-gray-700 dark:text-gray-300">Тип интерфейса*</label>
                <select name="interface_type" id="interface_type" value={formData.interface_type} onChange={handleInputChange} required
                className="mt-1 form-select">
                    <option value="">Выберите интерфейс...</option>
                    {Object.keys(definitions.interfaces).map(ifaceKey => <option key={ifaceKey} value={ifaceKey}>{ifaceKey} - {definitions.interfaces[ifaceKey].description.substring(0,40)}...</option>)}
                </select>
            </div>
             <div>
                <label htmlFor="port" className="block text-sm font-medium text-gray-700 dark:text-gray-300">Порт (опционально)</label>
                <input type="number" name="port" id="port" value={formData.port ?? ''} onChange={handleInputChange}
                className="mt-1 form-input"/>
                 {definitions.interfaces[formData.interface_type]?.hasPort === false && formData.interface_type &&
                    <p className="mt-1 text-xs text-gray-500 dark:text-gray-400">Поле "Порт" обычно не используется для интерфейса {formData.interface_type}.</p>
                 }
            </div>
            <div>
                <label htmlFor="status_poll_interval_minutes" className="block text-sm font-medium text-gray-700 dark:text-gray-300">Интервал опроса статуса (мин)</label>
                <input 
                    type="number" 
                    name="status_poll_interval_minutes" 
                    id="status_poll_interval_minutes" 
                    value={formData.status_poll_interval_minutes ?? ''} 
                    onChange={handleInputChange} 
                    min="1"
                    placeholder={globalEngineSettings ? `По умолч: ${globalEngineSettings.globalStatusPollIntervalMinutes}` : "Глобальное значение"}
                    className="mt-1 form-input"
                />
                <p className="mt-1 text-xs text-gray-500 dark:text-gray-400">
                    Оставьте пустым для глобального значения 
                    {globalEngineSettings ? ` (${globalEngineSettings.globalStatusPollIntervalMinutes} мин).` : '.'}
                </p>
            </div>
            {formData.type === 'sensor' && (
                <div>
                    <label htmlFor="data_poll_interval_minutes" className="block text-sm font-medium text-gray-700 dark:text-gray-300">Интервал опроса данных (мин)</label>
                    <input 
                        type="number" 
                        name="data_poll_interval_minutes" 
                        id="data_poll_interval_minutes" 
                        value={formData.data_poll_interval_minutes ?? ''} 
                        onChange={handleInputChange} 
                        min="1"
                        placeholder={globalEngineSettings ? `По умолч: ${globalEngineSettings.globalDataPollIntervalMinutes}` : "Глобальное значение"}
                        className="mt-1 form-input"
                    />
                     <p className="mt-1 text-xs text-gray-500 dark:text-gray-400">
                        Оставьте пустым для глобального значения 
                        {globalEngineSettings ? ` (${globalEngineSettings.globalDataPollIntervalMinutes} мин).` : '.'}
                     </p>
                </div>
            )}
        </div>

        {(isCameraUsbModule || interfaceConfigFields.length > 0) && (
          <div className="pt-6 border-t border-gray-200 dark:border-gray-700">
            <h3 className="text-lg font-semibold text-gray-700 dark:text-gray-200 mb-3">Конфигурация интерфейса ({formData.interface_type || 'не выбран'})</h3>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-x-6 gap-y-4">
              {isCameraUsbModule ? renderCameraUsbConfigFields() : renderGenericInterfaceConfigFields()}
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
            Создать устройство
          </button>
        </div>
      </form>
    </div>
  );
};

export default DeviceCreatePage;