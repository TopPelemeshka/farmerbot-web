// src/pages/system/ModuleListPage.jsx
import React, { useState, useEffect } from 'react';
import { toast } from 'react-hot-toast';
import * as api from '../../services/api';
import Spinner from '../../components/Spinner';
import { 
    IconChevronDown, 
    IconChevronUp, 
    IconCode, 
    IconTool,
    IconAssembly // <--- ДОБАВЛЕН ЭТОТ ИМПОРТ
} from '@tabler/icons-react';

const ModuleListPage = () => {
  const [moduleDefinitions, setModuleDefinitions] = useState({});
  const [isLoading, setIsLoading] = useState(true);
  const [expandedModules, setExpandedModules] = useState({}); // { "sensor_moduleName": true }

  useEffect(() => {
    const fetchModules = async () => {
      setIsLoading(true);
      try {
        const response = await api.getModuleDefinitions();
        setModuleDefinitions(response.data || {});
      } catch (error) {
        toast.error("Ошибка загрузки определений модулей.");
        console.error("Ошибка загрузки модулей:", error);
      } finally {
        setIsLoading(false);
      }
    };
    fetchModules();
  }, []);

  const toggleModuleExpansion = (typeKey, moduleName) => {
    const key = `${typeKey}_${moduleName}`;
    setExpandedModules(prev => ({ ...prev, [key]: !prev[key] }));
  };

  if (isLoading) return <div className="flex justify-center items-center h-64"><Spinner size="h-12 w-12" /> <p className="ml-4 text-xl">Загрузка модулей...</p></div>;
  if (Object.keys(moduleDefinitions).length === 0) return <p className="p-4 text-center text-gray-500 dark:text-gray-400">Определения модулей не найдены.</p>;

  return (
    <div className="p-6 space-y-8">
      <h1 className="text-3xl font-semibold text-gray-800 dark:text-white mb-6">
        <IconAssembly size={32} className="inline-block mr-3 text-primary" />
        Модули Устройств
      </h1>

      {Object.entries(moduleDefinitions).map(([typeKey, modules]) => (
        <div key={typeKey} className="bg-white dark:bg-gray-800 shadow-lg rounded-lg p-6">
          <h2 className="text-2xl font-semibold text-gray-700 dark:text-gray-200 mb-4 capitalize border-b border-gray-200 dark:border-gray-700 pb-2">
            Тип устройства: {typeKey}
          </h2>
          {Object.keys(modules).length === 0 ? (
            <p className="text-gray-500 dark:text-gray-400">Нет модулей для этого типа устройств.</p>
          ) : (
            <div className="space-y-4">
              {Object.entries(modules).map(([moduleName, moduleDef]) => (
                <div key={moduleName} className="border border-gray-200 dark:border-gray-700 rounded-md">
                  <button
                    onClick={() => toggleModuleExpansion(typeKey, moduleName)}
                    className="w-full flex justify-between items-center p-4 bg-gray-50 dark:bg-gray-700 hover:bg-gray-100 dark:hover:bg-gray-600 transition-colors rounded-t-md"
                  >
                    <div>
                      <h3 className="text-lg font-medium text-primary dark:text-primary-light">{moduleName}</h3>
                      <p className="text-sm text-gray-600 dark:text-gray-400 text-left mt-1">{moduleDef.description}</p>
                    </div>
                    {expandedModules[`${typeKey}_${moduleName}`] ? <IconChevronUp size={20} /> : <IconChevronDown size={20} />}
                  </button>
                  {expandedModules[`${typeKey}_${moduleName}`] && (
                    <div className="p-4 border-t border-gray-200 dark:border-gray-700">
                      <h4 className="text-md font-semibold text-gray-700 dark:text-gray-300 mb-2 flex items-center">
                        <IconTool size={18} className="mr-2 text-gray-500" /> Команды:
                      </h4>
                      {Object.keys(moduleDef.commands).length === 0 ? (
                        <p className="text-sm text-gray-500 dark:text-gray-400">Нет доступных команд.</p>
                      ) : (
                        <ul className="space-y-3">
                          {Object.entries(moduleDef.commands).map(([commandName, commandDef]) => (
                            <li key={commandName} className="p-3 bg-gray-50 dark:bg-gray-700 rounded-md border border-gray-100 dark:border-gray-600">
                              <p className="text-sm font-medium text-gray-800 dark:text-gray-100">{commandName}</p>
                              <p className="text-xs text-gray-600 dark:text-gray-400 mt-0.5 mb-1">{commandDef.description}</p>
                              {commandDef.parameters && commandDef.parameters.length > 0 && (
                                <>
                                  <p className="text-xs font-semibold text-gray-500 dark:text-gray-300 mt-1.5">Параметры:</p>
                                  <ul className="list-disc list-inside ml-2 mt-1 space-y-0.5">
                                    {commandDef.parameters.map(param => (
                                      <li key={param.name} className="text-xs text-gray-600 dark:text-gray-400">
                                        <span className="font-medium">{param.name}</span> ({param.type})
                                        {param.required && <span className="text-red-500">*</span>}
                                        {param.description && ` - ${param.description}`}
                                        {param.default !== undefined && ` (по умолч.: ${param.default})`}
                                      </li>
                                    ))}
                                  </ul>
                                </>
                              )}
                            </li>
                          ))}
                        </ul>
                      )}
                    </div>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>
      ))}
    </div>
  );
};

export default ModuleListPage;