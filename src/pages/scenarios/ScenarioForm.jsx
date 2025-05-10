// src/pages/scenarios/ScenarioForm.jsx
import React, { useState, useEffect, useCallback, useMemo } from 'react';
import { useParams, useNavigate, Link as RouterLink, useLocation } from 'react-router-dom';
import { toast } from 'react-hot-toast';
import * as api from '../../services/api';
import Spinner from '../../components/Spinner';
import {
  IconDeviceFloppy, IconArrowLeft, IconPlus, IconTrash, IconCopy, IconArrowUp, IconArrowDown, IconX, IconGripVertical,
  IconDeviceAnalytics, IconAlarm, IconRepeat, IconCode, IconHourglassHigh, IconSearch, IconChevronRight, IconSettings, IconCaretDown, IconCaretUp
  // IconLogicAnd, IconLogicOr, - УБРАЛИ
} from '@tabler/icons-react';

// --- Вспомогательные функции и константы (без изменений) ---
const generateClientSideId = () => `client_${Math.random().toString(36).substring(2, 11)}`;

const CONDITION_TYPES = [
    { value: 'device_data', label: 'Данные устройства', description: 'Срабатывает, когда значение с датчика соответствует условию.' },
    { value: 'time', label: 'Время', description: 'Срабатывает в определенное время или до/после указанного времени.' },
    { value: 'interval', label: 'Интервал', description: 'Срабатывает периодически после последнего выполнения.' },
];

const ACTION_TYPES = [
    { value: 'command', label: 'Команда устройству', description: 'Отправляет команду выбранному устройству.' },
    { value: 'delay', label: 'Задержка', description: 'Приостанавливает выполнение сценария на указанное время.' },
];

const defaultTriggerCondition = (type = 'device_data') => {
    const base = { client_id: generateClientSideId(), type };
    if (type === 'device_data') return { ...base, device_id: '', data_field: '', operator: '>', value: '' };
    if (type === 'time') return { ...base, time_operator: 'at', time_value: '12:00', days_of_week: [] };
    if (type === 'interval') return { ...base, interval_minutes: 60 };
    return base; 
};

const defaultGroupCondition = (operator = 'AND') => ({
    client_id: generateClientSideId(),
    operator,
    conditions: [defaultTriggerCondition()]
});

const defaultAction = (type = 'command') => {
    const base = { client_id: generateClientSideId(), type };
    if (type === 'command') return { ...base, device_id: '', command_type: '', parameters: {} };
    if (type === 'delay') return { ...base, duration_seconds: 60 };
    return base;
};


// --- Компонент Модального Окна для Выбора (PickerModal) (без изменений) ---
const PickerModal = ({ isOpen, onClose, title, items, renderItem, onSelect, searchTerm, setSearchTerm, searchPlaceholder, selectedId }) => {
    if (!isOpen) return null;

    const filteredItems = searchTerm
        ? items.filter(item => 
            (item.name && item.name.toLowerCase().includes(searchTerm.toLowerCase())) ||
            (item.description && item.description.toLowerCase().includes(searchTerm.toLowerCase())) ||
            (item.label && item.label.toLowerCase().includes(searchTerm.toLowerCase())) || 
            (item.type && item.type.toLowerCase().includes(searchTerm.toLowerCase())) || 
            (item.location && item.location.toLowerCase().includes(searchTerm.toLowerCase())) 
          )
        : items;

    return (
        <div className="fixed inset-0 bg-gray-800 bg-opacity-75 flex items-center justify-center p-4 z-50">
            <div className="bg-white dark:bg-gray-900 p-5 rounded-lg shadow-xl w-full max-w-lg max-h-[80vh] flex flex-col">
                <div className="flex justify-between items-center mb-4">
                    <h3 className="text-xl font-semibold text-gray-800 dark:text-white">{title}</h3>
                    <button onClick={onClose} className="text-gray-500 hover:text-gray-700 dark:hover:text-gray-300"><IconX size={24} /></button>
                </div>
                <input
                    type="text"
                    placeholder={searchPlaceholder || "Поиск..."}
                    value={searchTerm}
                    onChange={(e) => setSearchTerm(e.target.value)}
                    className="form-input w-full mb-3 dark:bg-gray-800 dark:border-gray-700 text-sm"
                />
                <ul className="overflow-y-auto space-y-1 flex-grow pr-1">
                    {filteredItems.length > 0 ? filteredItems.map(item => (
                        <li key={item.id || item.value || item.name} 
                            onClick={() => { onSelect(item); onClose(); }}
                            className={`p-2.5 hover:bg-gray-100 dark:hover:bg-gray-700 rounded-md cursor-pointer text-sm ${ (item.id === selectedId || item.value === selectedId) ? 'bg-primary-light dark:bg-primary-dark text-white font-medium' : 'text-gray-700 dark:text-gray-300'}`}
                        >
                            {renderItem(item)}
                        </li>
                    )) : <p className="text-sm text-gray-500 dark:text-gray-400 text-center py-4">Ничего не найдено.</p>}
                </ul>
            </div>
        </div>
    );
};


const ScenarioForm = () => {
  const { id: scenarioId } = useParams();
  const navigate = useNavigate();
  const location = useLocation();
  const isEditMode = Boolean(scenarioId);

  const [formData, setFormData] = useState({
    name: '',
    description: '',
    is_active: false,
    trigger_conditions: defaultGroupCondition(), 
    action_sequence: [defaultAction()],
  });

  const [allDevices, setAllDevices] = useState([]);
  const [dataFieldsCache, setDataFieldsCache] = useState({}); 
  const [commandsCache, setCommandsCache] = useState({}); 

  const [isLoadingInitialData, setIsLoadingInitialData] = useState(isEditMode || !!location.state?.prefillScenario);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const [pickerState, setPickerState] = useState({
    isOpen: false, type: null, context: null, searchTerm: '',
    title: '', items: [], renderItem: () => null,
    onSelect: () => null, searchPlaceholder: '', selectedId: null,
  });

  // --- Загрузка данных (без изменений) ---
  useEffect(() => {
    const fetchAllDevices = async () => {
      try {
        const response = await api.getDevices();
        setAllDevices(response.data || []);
      } catch (error) {
        toast.error("Ошибка загрузки списка устройств.");
      }
    };
    fetchAllDevices();
  }, []);

  const addClientIdsRecursively = useCallback((obj) => {
    if (typeof obj !== 'object' || obj === null) return obj;
    let newObj = Array.isArray(obj) ? [] : {};
    newObj.client_id = generateClientSideId();
    for (const key in obj) {
        if (key === 'client_id') continue;
        if (key === 'conditions' && Array.isArray(obj[key])) {
            newObj[key] = obj[key].map(item => addClientIdsRecursively(item));
        } else if (key === 'action_sequence' && Array.isArray(obj[key])) {
             newObj[key] = obj[key].map(item => addClientIdsRecursively(item));
        } else if (obj.hasOwnProperty(key)){ 
            newObj[key] = obj[key]; 
        }
    }
    return newObj;
  }, []);

  useEffect(() => {
    const { prefillScenario } = location.state || {};
    const loadScenario = async (dataToLoad) => {
        // Убедимся, что trigger_conditions всегда является группой
        let triggerConditionsData = dataToLoad.trigger_conditions;
        if (!triggerConditionsData || (triggerConditionsData.type && !triggerConditionsData.operator)) {
            // Если это одиночное условие или пусто, оборачиваем в группу
            triggerConditionsData = { operator: 'AND', conditions: triggerConditionsData ? [triggerConditionsData] : [] };
        }
        if (triggerConditionsData.conditions && triggerConditionsData.conditions.length === 0) {
             triggerConditionsData.conditions.push(defaultTriggerCondition()); // Добавляем условие по умолчанию, если группа пуста
        }


        const conditionsWithIds = addClientIdsRecursively(triggerConditionsData);
        const actionsWithIds = (dataToLoad.action_sequence && dataToLoad.action_sequence.length > 0 ? dataToLoad.action_sequence : [defaultAction()]).map(a => addClientIdsRecursively(a));

        setFormData({
            name: dataToLoad.name || '',
            description: dataToLoad.description || '',
            is_active: dataToLoad.is_active || false,
            trigger_conditions: conditionsWithIds,
            action_sequence: actionsWithIds,
        });
        
        const preloadPromises = [];
        actionsWithIds.forEach(action => {
            if (action.type === 'command' && action.device_id) {
              preloadPromises.push(fetchCommandsForDevice(action.device_id));
            }
        });
        
        const preloadDataFieldsRecursive = (condition) => {
            if (!condition) return;
            if (condition.type === 'device_data' && condition.device_id) {
               preloadPromises.push(fetchDataFieldsForDevice(condition.device_id));
            }
            if (condition.conditions && Array.isArray(condition.conditions)) {
                condition.conditions.forEach(preloadDataFieldsRecursive);
            }
        };
        preloadDataFieldsRecursive(conditionsWithIds);

        if(preloadPromises.length > 0) {
            await Promise.all(preloadPromises);
        }
    };

    if (prefillScenario) { 
        setIsLoadingInitialData(true);
        loadScenario(prefillScenario).finally(() => setIsLoadingInitialData(false));
        navigate(location.pathname, { replace: true, state: {} }); 
    } else if (isEditMode && scenarioId) { 
        setIsLoadingInitialData(true);
        api.getScenarioById(scenarioId)
            .then(response => loadScenario(response.data))
            .catch(error => {
                toast.error("Ошибка загрузки данных сценария для редактирования.");
                navigate('/scenarios');
            })
            .finally(() => setIsLoadingInitialData(false));
    } else { 
        setFormData(prev => ({...prev, trigger_conditions: addClientIdsRecursively(prev.trigger_conditions)})); // Добавляем ID для нового
        setIsLoadingInitialData(false);
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isEditMode, scenarioId, navigate, addClientIdsRecursively]);

  // --- Общие изменения формы (без изменений) ---
  const handleFormInputChange = (e) => {
    const { name, value, type, checked } = e.target;
    setFormData(prev => ({ ...prev, [name]: type === 'checkbox' ? checked : value }));
  };

  // --- Логика Условий (без изменений в основной логике, только рендер) ---
  const updateConditionNodeByPath = (rootConditions, path, updateFn) => {
    if (path.length === 0) { // Обновление корневого узла (если он не группа или если это его оператор)
        return updateFn(rootConditions);
    }

    let newRoot = { ...rootConditions };
    let currentLevelConditions = newRoot.conditions;
    let parentRef = newRoot;

    for (let i = 0; i < path.length -1; i++) {
        const segmentId = path[i];
        const parentIndex = currentLevelConditions.findIndex(c => c.client_id === segmentId);
        if (parentIndex === -1 || !currentLevelConditions[parentIndex].conditions) {
             console.error("Неверный путь для обновления условия:", path); return rootConditions;
        }
        parentRef = currentLevelConditions[parentIndex];
        currentLevelConditions = parentRef.conditions;
    }
    
    const targetId = path[path.length - 1];
    const targetIndex = currentLevelConditions.findIndex(c => c.client_id === targetId);
    if (targetIndex === -1) {
        console.error("Целевое условие не найдено:", targetId, "в пути", path); return rootConditions;
    }

    const updatedNode = updateFn(currentLevelConditions[targetIndex]);
    currentLevelConditions = [
        ...currentLevelConditions.slice(0, targetIndex),
        updatedNode,
        ...currentLevelConditions.slice(targetIndex + 1)
    ];
    parentRef.conditions = currentLevelConditions;
    return newRoot;
  };
  
  const handleConditionChange = (path, field, value) => {
    setFormData(prev => {
        const updateFn = (node) => {
            const newNode = { ...node, [field]: value };
            if (field === 'type') { 
                if (value === 'device_data') return { ...defaultTriggerCondition('device_data'), client_id: node.client_id, type: 'device_data' };
                if (value === 'time') return { ...defaultTriggerCondition('time'), client_id: node.client_id, type: 'time' };
                if (value === 'interval') return { ...defaultTriggerCondition('interval'), client_id: node.client_id, type: 'interval' };
            }
            if (field === 'device_id' && node.type === 'device_data') {
                newNode.data_field = ''; 
                if (value) fetchDataFieldsForDevice(value); 
            }
             if (field === 'data_field' && node.type === 'device_data') { 
                const fields = dataFieldsCache[node.device_id] || [];
                const fieldDef = fields.find(f => f.name === value);
                if (fieldDef) {
                    if (fieldDef.type === 'boolean') newNode.value = true;
                    else if (fieldDef.type === 'number') newNode.value = 0;
                    else newNode.value = '';
                }
            }
            return newNode;
        };
        const newTriggerConditions = updateConditionNodeByPath(prev.trigger_conditions, path, updateFn);
        return { ...prev, trigger_conditions: newTriggerConditions };
    });
  };

  const addConditionOrGroupToPath = (path, isGroup = false) => {
    setFormData(prev => {
        const newItem = isGroup ? defaultGroupCondition() : defaultTriggerCondition();
        const updateFn = (parentNode) => {
            if (!parentNode.conditions) { // Если это одиночное условие (не должно быть для корневого)
                 console.warn("Попытка добавить в одиночное условие, которое должно быть группой. Путь:", path, parentNode);
                 // Преобразуем его в группу с этим элементом и новым
                 return { client_id: parentNode.client_id, operator: 'AND', conditions: [parentNode, newItem]};
            }
            return { ...parentNode, conditions: [...parentNode.conditions, newItem] };
        };
        const newTriggerConditions = path.length === 0 
            ? updateFn(prev.trigger_conditions) // Добавление в корневую группу
            : updateConditionNodeByPath(prev.trigger_conditions, path, updateFn); // Добавление во вложенную группу
        return { ...prev, trigger_conditions: newTriggerConditions };
    });
  };
  
  const removeConditionOrGroupFromPath = (path) => {
    setFormData(prev => {
        if (path.length === 0) { 
            return { ...prev, trigger_conditions: defaultGroupCondition() }; // Сброс корневой группы
        }
        const parentPath = path.slice(0, -1);
        const targetId = path[path.length - 1];
        
        const updateParentFn = (parentNode) => {
            if (!parentNode.conditions) return parentNode;
            const newConditions = parentNode.conditions.filter(c => c.client_id !== targetId);
            // Если после удаления в группе не осталось условий, добавляем одно по умолчанию
            if (newConditions.length === 0) {
                newConditions.push(defaultTriggerCondition());
            }
            return { ...parentNode, conditions: newConditions };
        };

        const newTriggerConditions = parentPath.length === 0
            ? updateParentFn(prev.trigger_conditions) // Удаление из корневой группы
            : updateConditionNodeByPath(prev.trigger_conditions, parentPath, updateParentFn);

        return { ...prev, trigger_conditions: newTriggerConditions };
    });
  };
  
  const convertConditionToGroup = (path, operator = 'AND') => {
    setFormData(prev => {
        const updateFn = (nodeToConvert) => {
            if (nodeToConvert.operator && nodeToConvert.conditions) return nodeToConvert; 
            const newGroup = defaultGroupCondition(operator);
            newGroup.conditions = [{...nodeToConvert}]; // Старое условие становится первым в группе
            newGroup.client_id = nodeToConvert.client_id; // Сохраняем ID
            return newGroup;
        };
         const newTriggerConditions = updateConditionNodeByPath(prev.trigger_conditions, path, updateFn);
        return { ...prev, trigger_conditions: newTriggerConditions };
    });
  };

  // --- Загрузка данных для селекторов (без изменений) ---
  const fetchDataFieldsForDevice = async (deviceId) => {
    if (!deviceId || dataFieldsCache[deviceId]) return; 
    try {
      const response = await api.getDeviceDataFields(deviceId);
      setDataFieldsCache(prev => ({ ...prev, [deviceId]: response.data || [] }));
    } catch (error) {
      toast.error(`Ошибка загрузки полей данных для устр-ва ${deviceId.substring(0,8)}...`);
    }
  };

  const fetchCommandsForDevice = async (deviceId) => {
    if (!deviceId || commandsCache[deviceId]) return;
    try {
      const response = await api.getAvailableCommands(deviceId);
      setCommandsCache(prev => ({ ...prev, [deviceId]: response.data || {} }));
    } catch (error) {
      toast.error(`Ошибка загрузки команд для устр-ва ${deviceId.substring(0,8)}...`);
    }
  };
  
  // --- Функции открытия пикеров (без изменений) ---
  const openConditionTypePicker = (path) => {
    let currentType = formData.trigger_conditions.type; // Для корневого
    if (path.length > 0) {
        let node = formData.trigger_conditions;
        for (const segmentId of path) {
            node = node.conditions?.find(c => c.client_id === segmentId);
            if (!node) break;
        }
        currentType = node?.type;
    }

    setPickerState({
        isOpen: true, type: 'conditionType', context: { path },
        title: "Выберите тип условия", items: CONDITION_TYPES,
        renderItem: (item) => <div><p className="font-medium">{item.label}</p><p className="text-xs text-gray-500 dark:text-gray-400">{item.description}</p></div>,
        onSelect: (selected) => handleConditionChange(path, 'type', selected.value),
        searchTerm: '', searchPlaceholder: 'Поиск типа условия...',
        selectedId: currentType
    });
  };
  const openDevicePicker = (contextType, pickerContext, currentDeviceId) => { 
    setPickerState({
        isOpen: true, type: 'device', context: pickerContext,
        title: "Выберите устройство", items: allDevices,
        renderItem: (item) => <div><p className="font-medium">{item.name}</p><p className="text-xs text-gray-500 dark:text-gray-400">{item.type} - {item.location || 'N/A'}</p></div>,
        onSelect: (selected) => {
            if (contextType === 'condition') {
                handleConditionChange(pickerContext.path, 'device_id', selected.id);
            } else if (contextType === 'action') {
                handleActionChange(pickerContext.actionClientId, 'device_id', selected.id);
            }
        },
        searchTerm: '', searchPlaceholder: 'Поиск устройства по имени, типу, расположению...',
        selectedId: currentDeviceId
    });
  };
  const openDataFieldPicker = (path, deviceId, currentField) => {
    if (!deviceId) { toast.error("Сначала выберите устройство."); return; }
    const fields = dataFieldsCache[deviceId] || [];
    if (fields.length === 0 && deviceId) { 
        fetchDataFieldsForDevice(deviceId).then(() => {
             const updatedFields = dataFieldsCache[deviceId] || []; 
             if(updatedFields.length > 0) {
                setPickerState({
                    isOpen: true, type: 'dataField', context: { path },
                    title: `Выберите поле для устр-ва ${allDevices.find(d=>d.id === deviceId)?.name.substring(0,15) || deviceId.substring(0,8)}...`, items: updatedFields,
                    renderItem: (item) => <div><p className="font-medium">{item.name}</p><p className="text-xs text-gray-500 dark:text-gray-400">{item.description} ({item.type}{item.unit ? `, ${item.unit}` : ''})</p></div>,
                    onSelect: (selected) => handleConditionChange(path, 'data_field', selected.name),
                    searchTerm: '', searchPlaceholder: 'Поиск поля данных...', selectedId: currentField
                });
             } else {
                 toast.info(`Для устройства ${deviceId.substring(0,8)}... нет доступных полей данных или они еще загружаются.`);
             }
        });
        return;
    }
    setPickerState({
        isOpen: true, type: 'dataField', context: { path },
        title: `Выберите поле для устр-ва ${allDevices.find(d=>d.id === deviceId)?.name.substring(0,15) || deviceId.substring(0,8)}...`, items: fields,
        renderItem: (item) => <div><p className="font-medium">{item.name}</p><p className="text-xs text-gray-500 dark:text-gray-400">{item.description} ({item.type}{item.unit ? `, ${item.unit}` : ''})</p></div>,
        onSelect: (selected) => handleConditionChange(path, 'data_field', selected.name),
        searchTerm: '', searchPlaceholder: 'Поиск поля данных...', selectedId: currentField
    });
  };

   const openActionTypePicker = (actionClientId, currentType) => {
    setPickerState({
        isOpen: true, type: 'actionType', context: { actionClientId },
        title: "Выберите тип действия", items: ACTION_TYPES,
        renderItem: (item) => <div><p className="font-medium">{item.label}</p><p className="text-xs text-gray-500 dark:text-gray-400">{item.description}</p></div>,
        onSelect: (selected) => handleActionChange(actionClientId, 'type', selected.value),
        searchTerm: '', searchPlaceholder: 'Поиск типа действия...', selectedId: currentType
    });
  };

  const openCommandPicker = (actionClientId, deviceId, currentCommand) => {
    if (!deviceId) { toast.error("Сначала выберите устройство для команды."); return; }
    const deviceCommandsObj = commandsCache[deviceId] || {};
    const commandList = Object.entries(deviceCommandsObj).map(([name, def]) => ({ name, ...def }));

    if (commandList.length === 0 && deviceId) { 
        fetchCommandsForDevice(deviceId).then(() => {
            const updatedCommandsObj = commandsCache[deviceId] || {};
            const updatedCommandList = Object.entries(updatedCommandsObj).map(([name, def]) => ({ name, ...def }));
            if (updatedCommandList.length > 0) {
                 setPickerState({
                    isOpen: true, type: 'command', context: { actionClientId },
                    title: `Выберите команду для ${allDevices.find(d=>d.id === deviceId)?.name.substring(0,15) || deviceId.substring(0,8)}...`, items: updatedCommandList,
                    renderItem: (item) => <div><p className="font-medium">{item.name}</p><p className="text-xs text-gray-500 dark:text-gray-400">{item.description.substring(0,100)}...</p></div>,
                    onSelect: (selected) => handleActionChange(actionClientId, 'command_type', selected.name),
                    searchTerm: '', searchPlaceholder: 'Поиск команды...', selectedId: currentCommand
                });
            } else {
                toast.info(`Для устройства ${deviceId.substring(0,8)}... нет доступных команд или они еще загружаются.`);
            }
        });
        return;
    }
    setPickerState({
        isOpen: true, type: 'command', context: { actionClientId },
        title: `Выберите команду для ${allDevices.find(d=>d.id === deviceId)?.name.substring(0,15) || deviceId.substring(0,8)}...`, items: commandList,
        renderItem: (item) => <div><p className="font-medium">{item.name}</p><p className="text-xs text-gray-500 dark:text-gray-400">{item.description.substring(0,100)}...</p></div>,
        onSelect: (selected) => handleActionChange(actionClientId, 'command_type', selected.name),
        searchTerm: '', searchPlaceholder: 'Поиск команды...', selectedId: currentCommand
    });
  };

  // --- Логика Действий (без изменений) ---
  const handleAddAction = () => {
    setFormData(prev => ({ ...prev, action_sequence: [...prev.action_sequence, defaultAction()] }));
  };
  const handleActionChange = (actionClientId, field, value) => {
    setFormData(prev => ({
      ...prev,
      action_sequence: prev.action_sequence.map(act => {
        if (act.client_id === actionClientId) {
          const updatedAction = { ...act, [field]: value };
          if (field === 'type') { 
            if (value === 'command') return { ...defaultAction('command'), client_id: act.client_id };
            if (value === 'delay') return { ...defaultAction('delay'), client_id: act.client_id };
          }
          if (field === 'device_id' && updatedAction.type === 'command') {
             updatedAction.command_type = ''; updatedAction.parameters = {};
             if (value) fetchCommandsForDevice(value);
          }
          if (field === 'command_type' && updatedAction.type === 'command') {
             updatedAction.parameters = {}; 
          }
          return updatedAction;
        }
        return act;
      })
    }));
  };
  const handleActionParamChange = (actionClientId, paramName, paramValue) => {
    setFormData(prev => ({
        ...prev,
        action_sequence: prev.action_sequence.map(act => {
            if (act.client_id === actionClientId && act.type === 'command') {
                 const cmdDef = commandsCache[act.device_id]?.[act.command_type];
                 const paramDef = cmdDef?.parameters.find(p => p.name === paramName);
                 let castValue = paramValue;
                 if (paramDef) {
                     if(paramDef.type === 'number') castValue = paramValue === '' ? null : Number(paramValue);
                     if(paramDef.type === 'boolean') castValue = String(paramValue).toLowerCase() === 'true'; 
                 }
                return { ...act, parameters: { ...act.parameters, [paramName]: castValue } };
            }
            return act;
        })
    }));
  };
  const handleRemoveAction = (clientId) => {
    setFormData(prev => ({ ...prev, action_sequence: prev.action_sequence.filter(act => act.client_id !== clientId) }));
  };
  const moveAction = (index, direction) => {
    setFormData(prev => {
        const newSequence = [...prev.action_sequence];
        const targetIndex = index + direction;
        if (targetIndex < 0 || targetIndex >= newSequence.length) return prev;
        [newSequence[index], newSequence[targetIndex]] = [newSequence[targetIndex], newSequence[index]];
        return { ...prev, action_sequence: newSequence };
    });
  };

  // --- Отправка формы (без изменений) ---
  const cleanupClientIdsBeforeSubmit = (obj) => {
    if (typeof obj !== 'object' || obj === null) return obj;
    if (Array.isArray(obj)) return obj.map(cleanupClientIdsBeforeSubmit);
    const { client_id, ...rest } = obj; 
    for (const key in rest) {
        if (rest.hasOwnProperty(key)) { 
            rest[key] = cleanupClientIdsBeforeSubmit(rest[key]);
        }
    }
    return rest;
  };
  const handleSubmit = async (e) => {
    e.preventDefault();
    setIsSubmitting(true);
    const cleanedConditions = cleanupClientIdsBeforeSubmit(formData.trigger_conditions);
    const cleanedActions = formData.action_sequence.map(act => cleanupClientIdsBeforeSubmit(act));
    const payload = {
      name: formData.name, description: formData.description, is_active: formData.is_active,
      trigger_conditions: cleanedConditions, action_sequence: cleanedActions,
    };
    try {
      if (isEditMode) {
        await api.updateScenario(scenarioId, payload);
        toast.success('Сценарий успешно обновлен!');
      } else {
        await api.createScenario(payload);
        toast.success('Сценарий успешно создан!');
      }
      navigate('/scenarios');
    } catch (err) {
      const errorData = err.response?.data;
      let errorMsg = `Не удалось ${isEditMode ? 'обновить' : 'создать'} сценарий.`;
      if (errorData?.errors && Array.isArray(errorData.errors)) {
        errorMsg = errorData.errors.map(e => e.msg || e.message || JSON.stringify(e)).join('\n');
      } else if (errorData?.message) {
        errorMsg = errorData.message;
      }
      toast.error(<div>Ошибка: <pre className="whitespace-pre-wrap text-xs">{errorMsg}</pre></div>, { duration: 7000 });
      console.error("Ошибка сохранения сценария:", errorData || err);
    } finally {
      setIsSubmitting(false);
    }
  };

  // --- Рендер Компонентов Формы (Условия и Действия) ---
  const renderConditionNodeUI = (conditionNode, currentPath = [], level = 0) => {
    if (!conditionNode || !conditionNode.client_id) return null;
    const nodeId = conditionNode.client_id;
    const indentClass = level > 0 ? `ml-${Math.min(level * 2, 12)}` : ''; // Ограничиваем максимальный отступ Tailwind

    if (conditionNode.operator === 'AND' || conditionNode.operator === 'OR') {
      return (
        <div key={nodeId} className={`condition-node condition-node-group ${indentClass}`}>
          <div className="flex items-center justify-between mb-3 pb-2 border-b dark:border-gray-700">
            <select
              value={conditionNode.operator}
              onChange={(e) => handleConditionChange(currentPath, 'operator', e.target.value)}
              className="form-select text-sm py-1.5 dark:bg-gray-700 dark:border-gray-600 font-semibold"
            >
              <option value="AND">И (Все условия)</option>
              <option value="OR">ИЛИ (Любое из условий)</option>
            </select>
            <div className="flex items-center space-x-1">
              <button type="button" onClick={() => addConditionOrGroupToPath(currentPath)} className="p-1 text-green-600 hover:text-green-700" title="Добавить условие в эту группу"><IconPlus size={18}/></button>
              <button type="button" onClick={() => addConditionOrGroupToPath(currentPath, true)} className="p-1 text-blue-600 hover:text-blue-700" title="Добавить подгруппу"><IconPlus size={18}/><span className="text-xs"> Группа</span></button>
              {/* Удаление корневой группы не разрешаем напрямую, только через очистку */}
              {(currentPath.length > 0 || (conditionNode.conditions && conditionNode.conditions.length > 1) || (conditionNode.conditions && conditionNode.conditions.length === 1 && (conditionNode.conditions[0].conditions || conditionNode.conditions[0].type !== 'device_data'))) && 
                <button type="button" onClick={() => removeConditionOrGroupFromPath(currentPath)} className="p-1 text-red-600 hover:text-red-700" title="Удалить эту группу/условие"><IconTrash size={18}/></button>
              }
            </div>
          </div>
          <div className="space-y-2">
            {(conditionNode.conditions || []).map((subCond) => renderConditionNodeUI(subCond, [...currentPath, subCond.client_id], level + 1))}
          </div>
          {(!conditionNode.conditions || conditionNode.conditions.length === 0) && <p className="text-xs text-gray-400 dark:text-gray-500 italic text-center py-2">В этой группе нет условий. Нажмите "+" чтобы добавить.</p>}
        </div>
      );
    }

    const currentDeviceDataFields = dataFieldsCache[conditionNode.device_id] || [];
    const selectedFieldDef = currentDeviceDataFields.find(f => f.name === conditionNode.data_field);

    return (
      <div key={nodeId} className={`condition-node condition-node-single ${indentClass}`}>
        <div className="flex items-center justify-between mb-2">
            <button type="button" onClick={() => openConditionTypePicker(currentPath)} className="form-input-like text-sm py-1.5 px-2.5 text-left w-auto dark:bg-gray-700 dark:border-gray-600 hover:border-primary-light">
               Тип: {CONDITION_TYPES.find(ct => ct.value === conditionNode.type)?.label || 'Не выбран'} <IconCaretDown size={14} className="inline ml-1"/>
            </button>
          <div className="flex items-center space-x-1">
            <button type="button" onClick={() => convertConditionToGroup(currentPath, 'AND')} className="p-1 text-blue-600 hover:text-blue-700 text-xs" title="Превратить в группу И (AND)">В группу</button>
            {/* <button type="button" onClick={() => convertConditionToGroup(currentPath, 'OR')} className="p-1 text-purple-500 hover:text-purple-700 text-xs" title="Превратить в группу ИЛИ (OR)"><IconLogicOr size={16}/></button> */}
            <button type="button" onClick={() => removeConditionOrGroupFromPath(currentPath)} className="p-1 text-red-600 hover:text-red-700" title="Удалить это условие"><IconTrash size={18}/></button>
          </div>
        </div>

        {conditionNode.type === 'device_data' && (
          <>
            <button type="button" onClick={() => openDevicePicker('condition', { path: currentPath }, conditionNode.device_id)} className="form-input-like w-full text-left text-sm py-1.5 px-2.5 dark:bg-gray-700 dark:border-gray-600 hover:border-primary-light">
                Устройство: {allDevices.find(d=>d.id === conditionNode.device_id)?.name || 'Не выбрано'} <IconCaretDown size={14} className="inline ml-1 float-right"/>
            </button>
            {conditionNode.device_id && (
                <button type="button" onClick={() => openDataFieldPicker(currentPath, conditionNode.device_id, conditionNode.data_field)} className="form-input-like w-full text-left text-sm py-1.5 px-2.5 dark:bg-gray-700 dark:border-gray-600 hover:border-primary-light mt-1.5">
                    Поле: {(dataFieldsCache[conditionNode.device_id]?.find(f => f.name === conditionNode.data_field)?.name) || 'Не выбрано'} <IconCaretDown size={14} className="inline ml-1 float-right"/>
                </button>
            )}
            <div className="flex space-x-1.5 mt-1.5">
              <select value={conditionNode.operator || '>'} onChange={(e) => handleConditionChange(currentPath, 'operator', e.target.value)} className="form-select grow dark:bg-gray-700 dark:border-gray-600 text-sm py-1.5">
                {['>', '<', '>=', '<=', '==', '!='].map(op => <option key={op} value={op}>{op}</option>)}
              </select>
              {selectedFieldDef?.type === 'boolean' ? (
                <select 
                    value={String(conditionNode.value ?? 'true')} 
                    onChange={(e) => handleConditionChange(currentPath, 'value', e.target.value === 'true')} 
                    className="form-select grow dark:bg-gray-700 dark:border-gray-600 text-sm py-1.5"
                >
                    <option value="true">Истина (True)</option>
                    <option value="false">Ложь (False)</option>
                </select>
              ) : (
                <input 
                    type={selectedFieldDef?.type === 'number' ? 'number' : 'text'} 
                    placeholder="Значение" 
                    value={conditionNode.value ?? ''} 
                    onChange={(e) => handleConditionChange(currentPath, 'value', e.target.value)} 
                    className="form-input grow dark:bg-gray-700 dark:border-gray-600 text-sm py-1.5" 
                    step={selectedFieldDef?.type === 'number' ? 'any' : undefined}
                />
              )}
            </div>
          </>
        )}
        {conditionNode.type === 'time' && (
          <>
            <div className="grid grid-cols-2 gap-1.5">
              <select value={conditionNode.time_operator || 'at'} onChange={(e) => handleConditionChange(currentPath, 'time_operator', e.target.value)} className="form-select dark:bg-gray-700 dark:border-gray-600 text-sm py-1.5">
                <option value="at">Точно в</option><option value="before">До (не включая)</option><option value="after">После (не включая)</option>
              </select>
              <input type="time" value={conditionNode.time_value || '12:00'} onChange={(e) => handleConditionChange(currentPath, 'time_value', e.target.value)} className="form-input dark:bg-gray-700 dark:border-gray-600 text-sm py-1.5" />
            </div>
            <div className="mt-1.5">
                <label className="block text-xs text-gray-500 dark:text-gray-400 mb-1">Дни недели (пусто = каждый день):</label>
                <div className="flex flex-wrap gap-x-3 gap-y-1.5">
                    {['Вс', 'Пн', 'Вт', 'Ср', 'Чт', 'Пт', 'Сб'].map((dayName, dayIndex) => (
                        <label key={dayIndex} className="flex items-center space-x-1.5 text-xs cursor-pointer">
                            <input 
                                type="checkbox" 
                                className="form-checkbox h-3.5 w-3.5 text-primary-dark dark:bg-gray-700 dark:border-gray-600 focus:ring-primary-light"
                                checked={(conditionNode.days_of_week || []).includes(dayIndex)}
                                onChange={(e) => {
                                    const currentDays = conditionNode.days_of_week || [];
                                    const newDays = e.target.checked ? [...currentDays, dayIndex] : currentDays.filter(d => d !== dayIndex);
                                    handleConditionChange(currentPath, 'days_of_week', newDays.sort((a,b) => a-b));
                                }}
                            />
                            <span className="text-gray-700 dark:text-gray-300">{dayName}</span>
                        </label>
                    ))}
                </div>
            </div>
          </>
        )}
        {conditionNode.type === 'interval' && (
            <div>
                <label htmlFor={`interval-${nodeId}`} className="block text-xs text-gray-500 dark:text-gray-400 mb-0.5">Интервал (минуты):</label>
                <input id={`interval-${nodeId}`} type="number" placeholder="Интервал в минутах" value={conditionNode.interval_minutes || 60} onChange={(e) => handleConditionChange(currentPath, 'interval_minutes', parseInt(e.target.value) || 0)} min="1" className="form-input w-full dark:bg-gray-700 dark:border-gray-600 text-sm py-1.5" />
            </div>
        )}
      </div>
    );
  };

  const renderActionItemUI = (action, index) => {
    const actionCommandsObj = commandsCache[action.device_id] || {};
    const cmdDef = action.type === 'command' && action.command_type ? actionCommandsObj[action.command_type] : null;

    return (
        <div key={action.client_id} className="condition-node condition-node-single"> {/* Используем тот же стиль для единообразия */}
            <div className="flex justify-between items-center mb-2">
                <div className="flex items-center">
                    {/* <IconGripVertical size={18} className="mr-1.5 text-gray-400 cursor-grab" title="Перетащить"/> */}
                    <span className="font-medium text-sm text-gray-700 dark:text-gray-300">Действие #{index + 1}</span>
                </div>
                <div className="flex items-center space-x-1">
                    <button type="button" onClick={() => moveAction(index, -1)} disabled={index === 0} className="p-1 text-gray-500 hover:text-blue-600 disabled:opacity-50 disabled:cursor-not-allowed" title="Переместить вверх"><IconArrowUp size={18}/></button>
                    <button type="button" onClick={() => moveAction(index, 1)} disabled={index === formData.action_sequence.length - 1} className="p-1 text-gray-500 hover:text-blue-600 disabled:opacity-50 disabled:cursor-not-allowed" title="Переместить вниз"><IconArrowDown size={18}/></button>
                    <button type="button" onClick={() => handleRemoveAction(action.client_id)} className="p-1 text-red-600 hover:text-red-700" title="Удалить действие"><IconTrash size={18}/></button>
                </div>
            </div>
            
            <button type="button" onClick={() => openActionTypePicker(action.client_id, action.type)} className="form-input-like w-full text-left text-sm py-1.5 px-2.5 dark:bg-gray-700 dark:border-gray-600 hover:border-primary-light">
                Тип: {ACTION_TYPES.find(at => at.value === action.type)?.label || 'Не выбран'} <IconCaretDown size={14} className="inline ml-1 float-right"/>
            </button>

            {action.type === 'command' && (
                <>
                    <button type="button" onClick={() => openDevicePicker('action', {actionClientId: action.client_id}, action.device_id)} className="form-input-like w-full text-left text-sm py-1.5 px-2.5 dark:bg-gray-700 dark:border-gray-600 hover:border-primary-light mt-1.5">
                        Устройство: {allDevices.find(d=>d.id === action.device_id)?.name || 'Не выбрано'} <IconCaretDown size={14} className="inline ml-1 float-right"/>
                    </button>
                    {action.device_id && (
                        <button type="button" onClick={() => openCommandPicker(action.client_id, action.device_id, action.command_type)} className="form-input-like w-full text-left text-sm py-1.5 px-2.5 dark:bg-gray-700 dark:border-gray-600 hover:border-primary-light mt-1.5">
                            Команда: {commandsCache[action.device_id]?.[action.command_type]?.name || action.command_type || 'Не выбрана'} <IconCaretDown size={14} className="inline ml-1 float-right"/>
                        </button>
                    )}
                    {cmdDef && cmdDef.parameters && cmdDef.parameters.length > 0 && (
                        <div className="pl-3 mt-2 space-y-2 border-l-2 border-gray-300 dark:border-gray-600 py-2">
                            <p className="text-xs font-medium text-gray-600 dark:text-gray-400">Параметры команды "{action.command_type}":</p>
                            {cmdDef.parameters.map(param => (
                                <div key={param.name}>
                                    <label htmlFor={`${action.client_id}-${param.name}`} className="block text-xs text-gray-500 dark:text-gray-300 mb-0.5">
                                        {param.description || param.name} ({param.type}){param.required ? <span className="text-red-500">*</span> : ''}
                                    </label>
                                    {param.type === 'boolean' ? (
                                        <select 
                                            id={`${action.client_id}-${param.name}`}
                                            value={action.parameters?.[param.name] === undefined ? (param.default !== undefined ? String(param.default) : 'false') : String(action.parameters?.[param.name])}
                                            onChange={e => handleActionParamChange(action.client_id, param.name, e.target.value)}
                                            className="form-select w-full text-xs py-1 dark:bg-gray-700 dark:border-gray-500"
                                        >
                                             <option value="true">Да (true)</option>
                                             <option value="false">Нет (false)</option>
                                        </select>
                                    ) : (
                                        <input 
                                            type={param.type === 'number' ? 'number' : 'text'}
                                            id={`${action.client_id}-${param.name}`}
                                            value={action.parameters?.[param.name] === undefined ? (param.default !== undefined ? param.default : '') : action.parameters?.[param.name]}
                                            onChange={e => handleActionParamChange(action.client_id, param.name, e.target.value)}
                                            placeholder={param.default !== undefined ? `По умолч.: ${param.default}` : (param.description || '')}
                                            step={param.type === 'number' ? 'any' : undefined}
                                            required={param.required}
                                            className="form-input w-full text-xs py-1 dark:bg-gray-700 dark:border-gray-500"
                                        />
                                    )}
                                </div>
                            ))}
                        </div>
                    )}
                </>
            )}
            {action.type === 'delay' && (
                 <div>
                    <label htmlFor={`delay-${action.client_id}`} className="block text-xs text-gray-500 dark:text-gray-400 mb-0.5">Длительность задержки (секунды):</label>
                    <input id={`delay-${action.client_id}`} type="number" value={action.duration_seconds || 60} onChange={(e) => handleActionChange(action.client_id, 'duration_seconds', parseInt(e.target.value) || 0)} 
                    min="1" className="form-input w-full dark:bg-gray-700 dark:border-gray-600 text-sm py-1.5 mt-1" placeholder="Секунды"/>
                </div>
            )}
        </div>
    )
  };


  // --- Основной рендер формы ---
  if (isLoadingInitialData) return <div className="flex justify-center items-center h-64"><Spinner size="h-12 w-12" /><p className="ml-4 text-xl">Загрузка данных сценария...</p></div>;
  
  return (
    <div className="p-4 md:p-6">
      <RouterLink to="/scenarios" className="flex items-center text-primary hover:underline mb-6">
        <IconArrowLeft size={20} className="mr-1" />
        Назад к списку сценариев
      </RouterLink>
      <h1 className="text-2xl md:text-3xl font-semibold text-gray-800 dark:text-white mb-6">
        {isEditMode ? 'Редактирование сценария' : 'Создание нового сценария'}
      </h1>
      
      <form onSubmit={handleSubmit} className="bg-white dark:bg-gray-900 shadow-xl rounded-lg p-4 md:p-6 space-y-6">
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label htmlFor="name" className="block text-sm font-medium text-gray-700 dark:text-gray-300">Имя сценария*</label>
              <input type="text" name="name" id="name" value={formData.name} onChange={handleFormInputChange} required 
              className="mt-1 form-input"/>
            </div>
            <div className="flex items-center pt-2 md:pt-6">
              <input type="checkbox" name="is_active" id="is_active" checked={formData.is_active} onChange={handleFormInputChange} 
              className="form-checkbox h-5 w-5 text-primary focus:ring-primary-light"/>
              <label htmlFor="is_active" className="ml-2 block text-sm text-gray-900 dark:text-gray-100">Активен</label>
            </div>
        </div>
        <div>
          <label htmlFor="description" className="block text-sm font-medium text-gray-700 dark:text-gray-300">Описание</label>
          <textarea name="description" id="description" value={formData.description} onChange={handleFormInputChange} rows="2"
          className="mt-1 form-textarea"></textarea>
        </div>
        
        <div className="pt-4 border-t border-gray-200 dark:border-gray-700">
            <h3 className="text-lg font-semibold text-gray-700 dark:text-gray-200 mb-2">Условия срабатывания (Триггеры)</h3>
            {formData.trigger_conditions ? renderConditionNodeUI(formData.trigger_conditions) : <p>Загрузка условий...</p>}
        </div>

        <div className="pt-4 border-t border-gray-200 dark:border-gray-700">
            <h3 className="text-lg font-semibold text-gray-700 dark:text-gray-200 mb-2">Последовательность действий</h3>
            <div className="space-y-3">
                {formData.action_sequence.map((action, index) => renderActionItemUI(action, index))}
            </div>
            <button type="button" onClick={handleAddAction} className="mt-3 text-sm text-primary hover:underline flex items-center">
                <IconPlus size={16} className="mr-1"/> Добавить действие
            </button>
        </div>

        <div className="pt-6 border-t border-gray-200 dark:border-gray-700 flex flex-col sm:flex-row justify-end gap-3">
          <RouterLink to="/scenarios" className="px-4 py-2 text-sm font-medium text-gray-700 dark:text-gray-300 bg-gray-100 dark:bg-gray-700 hover:bg-gray-200 dark:hover:bg-gray-600 rounded-md border border-gray-300 dark:border-gray-500 text-center">
            Отмена
          </RouterLink>
          <button
            type="submit"
            disabled={isSubmitting || isLoadingInitialData}
            className="bg-primary hover:bg-primary-dark text-white font-medium py-2 px-4 rounded-md flex items-center justify-center transition-colors disabled:opacity-50"
          >
            {isSubmitting ? <Spinner size="h-5 w-5 mr-2"/> : <IconDeviceFloppy size={20} className="mr-2" />}
            {isSubmitting ? 'Сохранение...' : (isEditMode ? 'Сохранить изменения' : 'Создать сценарий')}
          </button>
        </div>
      </form>

      <PickerModal 
        isOpen={pickerState.isOpen}
        onClose={() => setPickerState(prev => ({ ...prev, isOpen: false, searchTerm: '' }))}
        title={pickerState.title}
        items={pickerState.items}
        renderItem={pickerState.renderItem}
        onSelect={pickerState.onSelect}
        searchTerm={pickerState.searchTerm}
        setSearchTerm={(term) => setPickerState(prev => ({ ...prev, searchTerm: term }))}
        searchPlaceholder={pickerState.searchPlaceholder}
        selectedId={pickerState.selectedId}
      />
    </div>
  );
};

export default ScenarioForm;