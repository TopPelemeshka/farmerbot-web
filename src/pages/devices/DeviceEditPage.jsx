// src/pages/devices/DeviceEditPage.jsx
import React, { useState, useEffect, useMemo, useCallback } from 'react';
import { useParams, useNavigate, Link as RouterLink } from 'react-router-dom';
import { toast } from 'react-hot-toast';
import * as api from '../../services/api';
import Spinner from '../../components/Spinner';
import { IconDeviceFloppy, IconArrowLeft, IconInfoCircle, IconCamera } from '@tabler/icons-react';

const REQUIRED_PERFORMANCE_TYPES = ['lamp', 'irrigation', 'ventilation'];
const DEFAULT_CAMERA_RESOLUTIONS_EDIT = [
    { name: "VGA (640x480)", width: 640, height: 480 },
    { name: "HD (1280x720)", width: 1280, height: 720 },
    { name: "Full HD (1920x1080)", width: 1920, height: 1080 },
    { name: "Custom", custom: true }
];
const DEFAULT_CAMERA_FORMATS_EDIT = [{ format: "JPEG", mime: "image/jpeg", quality: true }];


const DeviceEditPage = () => {
  const { id: deviceId } = useParams();
  const [formData, setFormData] = useState(null);
  const [originalDevice, setOriginalDevice] = useState(null);
  const [isLoading, setIsLoading] = useState(false);
  const [isFetching, setIsFetching] = useState(true);
  const [definitions, setDefinitions] = useState({ interfaces: {} });
  const [isDefsLoading, setIsDefsLoading] = useState(true);
  const navigate = useNavigate();

  const [webcamCapabilities, setWebcamCapabilities] = useState(null);
  const [customResolution, setCustomResolution] = useState({ width: '', height: ''});
  const [globalEngineSettings, setGlobalEngineSettings] = useState(null);
  
  const isCameraUsbModule = useMemo(() => 
    formData?.type === 'camera' && formData?.module === 'usbWebcam',
    [formData]
  );

  useEffect(() => {
    const fetchInitialData = async () => {
      setIsFetching(true);
      setIsDefsLoading(true); // Ставим в true перед всеми запросами
      try {
        const [deviceRes, interfacesRes, engineSettingsRes, webcamsResOpt] = await Promise.allSettled([
            api.getDeviceById(deviceId),
            api.getInterfaces(),
            api.getEngineSettings(),
            // Запрос веб-камер делаем только если это возможно, чтобы не падать, если это не камера
            (async () => {
                // Сначала получим тип устройства, чтобы решить, нужен ли getWebcams
                const tempDeviceRes = await api.getDeviceById(deviceId); // Повторный запрос, но быстрый
                if (tempDeviceRes.data?.type === 'camera' && tempDeviceRes.data?.module === 'usbWebcam' && tempDeviceRes.data?.interface_config?.deviceIndex !== undefined) {
                    return api.getWebcams();
                }
                return Promise.resolve({ status: 'skipped', value: null }); // Пропускаем запрос
            })()
        ]);

        if (deviceRes.status === 'rejected' || !deviceRes.value.data) {
            throw deviceRes.reason || new Error("Устройство не найдено");
        }
        const deviceData = deviceRes.value.data;
        
        setDefinitions({ interfaces: interfacesRes.status === 'fulfilled' ? interfacesRes.value.data || {} : {} });
        if (engineSettingsRes.status === 'fulfilled' && engineSettingsRes.value.data) {
            setGlobalEngineSettings(engineSettingsRes.value.data);
        } else {
            console.warn("Не удалось загрузить глоб. настройки движка для подсказок.");
        }
        
        const initialFormData = {
          name: deviceData.name,
          location: deviceData.location || '',
          interface_config: { ...(deviceData.interface_config || {}) },
          performance: deviceData.performance,
          port: deviceData.port,
          type: deviceData.type,
          module: deviceData.module,
          interface_type: deviceData.interface_type,
          status_poll_interval_minutes: deviceData.status_poll_interval_minutes,
          data_poll_interval_minutes: deviceData.data_poll_interval_minutes,
        };
        
        if (initialFormData.type === 'camera' && initialFormData.module === 'usbWebcam' && initialFormData.interface_config.resolution) {
            let tempWebcamCaps = { supported_resolutions: [], supported_formats: DEFAULT_CAMERA_FORMATS_EDIT };
            if (webcamsResOpt.status === 'fulfilled' && webcamsResOpt.value?.data) {
                 const cam = webcamsResOpt.value.data.cameras?.find(c => c.index === deviceData.interface_config.deviceIndex);
                 if(cam) {
                    tempWebcamCaps = {
                        supported_resolutions: cam.supported_resolutions || [],
                        supported_formats: cam.supported_formats || DEFAULT_CAMERA_FORMATS_EDIT,
                    };
                 }
            }
            setWebcamCapabilities(tempWebcamCaps);

            const currentRes = String(initialFormData.interface_config.resolution);
            const allPossibleResolutions = [...DEFAULT_CAMERA_RESOLUTIONS_EDIT.filter(r=>!r.custom), ...(tempWebcamCaps.supported_resolutions || [])];
            const standardRes = allPossibleResolutions.find(r => (`${r.width}x${r.height}` === currentRes || r.name === currentRes));

            if (!standardRes && currentRes !== 'Custom') {
                const resParts = currentRes.split('x');
                if (resParts.length === 2) {
                     const w = parseInt(resParts[0], 10);
                     const h = parseInt(resParts[1], 10);
                     if (!isNaN(w) && !isNaN(h)) {
                         setCustomResolution({ width: w, height: h });
                         initialFormData.interface_config.resolution = 'Custom';
                     }
                }
            } else if (standardRes) {
                 setCustomResolution({ width: '', height: '' });
            }
        }
        setFormData(initialFormData);
        setOriginalDevice(deviceData);
        
      } catch (error) {
        toast.error("Ошибка загрузки данных устройства.");
        console.error("Ошибка загрузки:", error);
        navigate('/devices');
      } finally {
        setIsFetching(false);
        setIsDefsLoading(false); 
      }
    };
    fetchInitialData();
  }, [deviceId, navigate]);

  const interfaceConfigFields = useMemo(() => {
    if (formData?.interface_type && definitions.interfaces[formData.interface_type]) {
      return definitions.interfaces[formData.interface_type].configFields || [];
    }
    return [];
  }, [formData?.interface_type, definitions.interfaces]);

  const cameraResolutions = useMemo(() => {
      const baseResolutions = webcamCapabilities?.supported_resolutions && webcamCapabilities.supported_resolutions.length > 0 
          ? webcamCapabilities.supported_resolutions 
          : DEFAULT_CAMERA_RESOLUTIONS_EDIT.filter(r => !r.custom);

      const formattedBase = baseResolutions.map(r => ({ ...r, name: r.name || `${r.width}x${r.height}`}));
      
      let currentActualResolution = null;
      if(formData?.interface_config?.resolution && formData.interface_config.resolution !== 'Custom'){
          const parts = String(formData.interface_config.resolution).split('x');
          if(parts.length === 2 && !isNaN(parseInt(parts[0])) && !isNaN(parseInt(parts[1]))){
              currentActualResolution = { name: formData.interface_config.resolution, width: parseInt(parts[0]), height: parseInt(parts[1]) };
          }
      }
      if(currentActualResolution && !formattedBase.some(r => `${r.width}x${r.height}` === `${currentActualResolution.width}x${currentActualResolution.height}`)) {
          formattedBase.push(currentActualResolution);
      }
      const customOptionExists = formattedBase.some(r => r.custom);
      return customOptionExists ? formattedBase : [...formattedBase, {name: "Custom", custom: true}];
  }, [webcamCapabilities, formData?.interface_config?.resolution]);

  const cameraFormats = useMemo(() => {
      return webcamCapabilities?.supported_formats && webcamCapabilities.supported_formats.length > 0 
             ? webcamCapabilities.supported_formats 
             : DEFAULT_CAMERA_FORMATS_EDIT;
  }, [webcamCapabilities]);


  const handleInputChange = (e) => {
    const { name, value } = e.target;
     setFormData(prev => ({
      ...prev,
      [name]: (name === 'performance' || name === 'port' || name === 'status_poll_interval_minutes' || name === 'data_poll_interval_minutes') && value === '' ? null : value,
    }));
  };

  const handleInterfaceConfigChange = (fieldName, value) => {
    let parsedValue = value;
    if (isCameraUsbModule) {
        if (fieldName === 'resolution') {
             if (value === 'Custom') {
                // parsedValue остается 'Custom'
             } else {
                parsedValue = value; 
                setCustomResolution({width: '', height: ''}); 
             }
        } else if (fieldName === 'quality' || fieldName === 'delay') {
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
        toast.success(`Кастомное разрешение ${resString} установлено. Сохраните изменения устройства.`);
    } else {
        toast.error("Укажите корректные ширину и высоту для кастомного разрешения.");
    }
  };

  const isPerformanceRequired = REQUIRED_PERFORMANCE_TYPES.includes(formData?.type);

  const getChangedData = useCallback(() => {
    if (!originalDevice || !formData) return {};
    const changed = {};
    
    const simpleFields = ['name', 'location'];
    simpleFields.forEach(field => {
        if (formData[field] !== (originalDevice[field] || (field === 'location' ? '' : undefined))) {
            changed[field] = formData[field];
        }
    });

    const numericNullableFields = ['port', 'performance', 'status_poll_interval_minutes', 'data_poll_interval_minutes'];
    numericNullableFields.forEach(field => {
        const originalVal = originalDevice[field] === null || originalDevice[field] === undefined ? null : Number(originalDevice[field]);
        const formVal = formData[field] === null || formData[field] === '' || formData[field] === undefined ? null : Number(formData[field]);
        if (formVal !== originalVal) {
            changed[field] = formVal;
        }
    });
    
    let configChanged = false;
    const originalConfig = originalDevice.interface_config || {};
    const formConfig = formData.interface_config || {};
    const allConfigKeys = new Set([...Object.keys(originalConfig), ...Object.keys(formConfig)]);

    for (const key of allConfigKeys) {
        let originalValComparable = originalConfig[key];
        let formValComparable = formConfig[key];

        if (typeof originalValComparable !== 'boolean' && originalValComparable !== null && originalValComparable !== undefined) {
            originalValComparable = String(originalValComparable);
        }
        if (typeof formValComparable !== 'boolean' && formValComparable !== null && formValComparable !== undefined) {
            formValComparable = String(formValComparable);
        }
        if ((originalValComparable === null || originalValComparable === undefined || originalValComparable === '') !== 
            (formValComparable === null || formValComparable === undefined || formValComparable === '') || 
            originalValComparable !== formValComparable) {
            configChanged = true;
            break;
        }
    }

    if(configChanged) {
        changed.interface_config = { ...formConfig }; 
        Object.keys(changed.interface_config).forEach(key => {
            const cameraFieldDefs = [{name: 'deviceIndex', type: 'number'}, {name: 'quality', type: 'number'}, {name: 'delay', type: 'number'}];
            const fieldDef = isCameraUsbModule 
                ? cameraFieldDefs.find(f => f.name === key)
                : interfaceConfigFields.find(f => f.name === key);
            
            if (fieldDef && fieldDef.type === 'number' && changed.interface_config[key] !== null && changed.interface_config[key] !== undefined) {
                const numVal = Number(changed.interface_config[key]);
                if (!isNaN(numVal)) {
                    changed.interface_config[key] = numVal;
                }
            }
        });
    }
    return changed;
  }, [formData, originalDevice, isCameraUsbModule, interfaceConfigFields]);


  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!formData) return;
    if (isPerformanceRequired && (formData.performance === null || formData.performance === '')) {
        toast.error(`Поле "Производительность" обязательно для типа устройства "${formData.type}".`);
        return;
    }
     if (isCameraUsbModule) {
        const cfg = formData.interface_config;
        if (cfg.delay === null || Number(cfg.delay) < 5) {
            toast.error("Задержка для камеры (delay) не может быть меньше 5 секунд.");
            return;
        }
         if (!cfg.resolution || (cfg.resolution === 'Custom' && !(customResolution.width > 0 && customResolution.height > 0 && `${customResolution.width}x${customResolution.height}` === cfg.resolution) ) ) {
             // Если в селекте "Custom", но фактическое разрешение в cfg.resolution уже кастомная строка (из applyCustomResolution), то это ОК
             if (cfg.resolution === 'Custom' && !(cfg.resolution.includes('x'))) {
                toast.error("Для 'Custom' разрешения введите и примените ширину и высоту, или выберите стандартное разрешение.");
                return;
             }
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
    if (formData.type === 'sensor' && formData.data_poll_interval_minutes !== null && Number(formData.data_poll_interval_minutes) < 1) {
        toast.error("Интервал опроса данных (для сенсора) должен быть не менее 1 минуты или не указан.");
        return;
    }

    const changedData = getChangedData();
    if (Object.keys(changedData).length === 0) {
        toast.info("Нет изменений для сохранения.");
        return;
    }
        
    if (formData.type !== 'sensor' && changedData.hasOwnProperty('data_poll_interval_minutes')) {
        changedData.data_poll_interval_minutes = null;
    }

    setIsLoading(true);
    try {
      await api.updateDevice(deviceId, changedData);
      toast.success('Устройство успешно обновлено!');
      navigate(`/devices/${deviceId}`);
    } catch (err) {
      const errorMsg = err.response?.data?.errors?.map(e => e.msg || e).join(', ') 
        || err.response?.data?.message || 'Не удалось обновить устройство.';
      toast.error(`Ошибка: ${errorMsg}`);
      console.error("Ошибка обновления:", err.response?.data || err)
    } finally {
      setIsLoading(false);
    }
  };

  const renderCameraUsbConfigFieldsForEdit = () => {
    if (!formData || !formData.interface_config) return null;
    
    let currentSelectedResolutionValueInSelect = formData.interface_config.resolution;
    const isCurrentValueAConcreteCustomString = formData.interface_config.resolution && 
                                                formData.interface_config.resolution !== 'Custom' &&
                                                !cameraResolutions.some(r => !r.custom && (`${r.width}x${r.height}` === formData.interface_config.resolution || r.name === formData.interface_config.resolution) );

    if (isCurrentValueAConcreteCustomString) {
        currentSelectedResolutionValueInSelect = 'Custom';
    }

    return (
        <>
            <div>
                <label className="block text-sm font-medium text-gray-700 dark:text-gray-300">Индекс USB Камеры</label>
                <p className="mt-1 text-sm p-2 bg-gray-100 dark:bg-gray-700 rounded-md">{formData.interface_config.deviceIndex ?? 'Не указан'} (не изменяется)</p>
            </div>
            <div>
                <label htmlFor="resolution" className="block text-sm font-medium text-gray-700 dark:text-gray-300">Разрешение*</label>
                <select name="resolution" id="resolution" 
                        value={currentSelectedResolutionValueInSelect || ''} 
                        onChange={(e) => handleInterfaceConfigChange('resolution', e.target.value)} required
                        className="mt-1 form-select">
                    <option value="">Выберите...</option>
                    {cameraResolutions.map(res => (
                        <option key={res.name} value={res.custom ? 'Custom' : `${res.width}x${res.height}`}>{res.name}</option>
                    ))}
                </select>
            </div>
            {(currentSelectedResolutionValueInSelect === 'Custom') && (
                 <div className="md:col-span-2 grid grid-cols-3 gap-2 items-end p-2 border dark:border-gray-600 rounded-md">
                     <input type="number" name="width" placeholder="Ширина (px)" value={customResolution.width} onChange={handleCustomResolutionChange} className="form-input text-sm"/>
                     <input type="number" name="height" placeholder="Высота (px)" value={customResolution.height} onChange={handleCustomResolutionChange} className="form-input text-sm"/>
                     <button type="button" onClick={applyCustomResolution} className="bg-gray-200 dark:bg-gray-700 hover:bg-gray-300 dark:hover:bg-gray-600 text-xs px-2 py-1.5 rounded-md h-full">Применить Кастомное</button>
                </div>
            )}
             {isCurrentValueAConcreteCustomString && (
                <div className="md:col-span-2">
                    <p className="text-xs text-gray-500 dark:text-gray-400 mt-1">Текущее (кастомное): {formData.interface_config.resolution}</p>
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
    if (!formData || !formData.interface_config) return null;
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

  if (isFetching || isDefsLoading || !formData) return <div className="flex justify-center items-center h-64"><Spinner size="h-12 w-12" /> <p className="ml-4 text-xl">Загрузка данных устройства...</p></div>;

  return (
    <div className="p-6">
      <RouterLink to={`/devices/${deviceId}`} className="flex items-center text-primary hover:underline mb-6">
        <IconArrowLeft size={20} className="mr-1" />
        Назад к деталям устройства
      </RouterLink>
      <h1 className="text-3xl font-semibold text-gray-800 dark:text-white mb-2 flex items-center">
        <IconCamera size={28} className="mr-2 text-primary" /> Редактирование устройства
      </h1>
      <p className="text-sm text-gray-500 dark:text-gray-400 mb-6">Тип: {formData.type}, Модуль: {formData.module} (не изменяются)</p>
      
      <form onSubmit={handleSubmit} className="bg-white dark:bg-gray-800 shadow-xl rounded-lg p-6 space-y-6">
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
                <label className="block text-sm font-medium text-gray-700 dark:text-gray-300">Тип интерфейса</label>
                <p className="mt-1 text-sm p-2 bg-gray-100 dark:bg-gray-700 rounded-md">{formData.interface_type} (не изменяется)</p>
            </div>
             <div>
                <label htmlFor="port" className="block text-sm font-medium text-gray-700 dark:text-gray-300">Порт (опционально)</label>
                <input type="number" name="port" id="port" value={formData.port ?? ''} onChange={handleInputChange}
                className="mt-1 form-input"/>
            </div>
            <div>
                <label htmlFor="status_poll_interval_minutes_edit" className="block text-sm font-medium text-gray-700 dark:text-gray-300">Интервал опроса статуса (мин)</label>
                <input 
                    type="number" 
                    name="status_poll_interval_minutes" 
                    id="status_poll_interval_minutes_edit" 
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
                    <label htmlFor="data_poll_interval_minutes_edit" className="block text-sm font-medium text-gray-700 dark:text-gray-300">Интервал опроса данных (мин)</label>
                    <input 
                        type="number" 
                        name="data_poll_interval_minutes" 
                        id="data_poll_interval_minutes_edit" 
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
            <h3 className="text-lg font-semibold text-gray-700 dark:text-gray-200 mb-3">Конфигурация интерфейса ({formData.interface_type})</h3>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-x-6 gap-y-4">
              {isCameraUsbModule ? renderCameraUsbConfigFieldsForEdit() : renderGenericInterfaceConfigFields()}
            </div>
          </div>
        )}

        <div className="pt-6 border-t border-gray-200 dark:border-gray-700 flex justify-end">
          <button
            type="submit"
            disabled={isLoading || isFetching || isDefsLoading}
            className="bg-primary hover:bg-primary-dark text-white font-medium py-2 px-4 rounded-md flex items-center transition-colors disabled:opacity-50"
          >
            {isLoading ? <Spinner size="h-5 w-5 mr-2"/> : <IconDeviceFloppy size={20} className="mr-2" />}
            Сохранить изменения
          </button>
        </div>
      </form>
    </div>
  );
};

export default DeviceEditPage;