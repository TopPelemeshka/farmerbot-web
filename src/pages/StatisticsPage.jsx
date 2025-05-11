// src/pages/StatisticsPage.jsx
import React, { useState, useEffect, useCallback, useMemo } from 'react';
import { toast } from 'react-hot-toast';
import * as api from '../services/api';
import Spinner from '../components/Spinner';
import { IconChartLine, IconFilter, IconCalendarEvent, IconLoader } from '@tabler/icons-react';
import {
  LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, Legend, ResponsiveContainer
} from 'recharts';

const DATA_TYPE_OPTIONS = [
  { value: 'temperature', label: 'Температура (°C)' },
  { value: 'humidity', label: 'Влажность (%)' },
  { value: 'co2', label: 'CO2 (ppm)' },
  { value: 'light_intensity', label: 'Освещенность (lux)' },
  { value: 'soil_moisture', label: 'Влажность почвы (%)' },
  { value: 'soil_ph', label: 'pH почвы' },
  { value: 'pressure', label: 'Давление (hPa)' },
  { value: 'oxygen', label: 'Кислород (%)' },
  { value: 'uv_index', label: 'УФ Индекс' },
];

const GROUP_BY_OPTIONS = [
  { value: 'minute', label: 'По минутам' },
  { value: 'hour', label: 'По часам' },
  { value: 'day', label: 'По дням' },
];

// Функция для генерации случайных цветов для графиков
const generateRandomColor = (index) => {
    const colors = [
      '#8884d8', '#82ca9d', '#ffc658', '#ff7300', '#00C49F', 
      '#0088FE', '#FFBB28', '#FF8042', '#A28D00', '#C400C4'
    ];
    return colors[index % colors.length];
};


const StatisticsPage = () => {
  const [statisticsData, setStatisticsData] = useState([]);
  const [isLoading, setIsLoading] = useState(false);
  const [filters, setFilters] = useState({
    type: DATA_TYPE_OPTIONS[0].value,
    group_by: GROUP_BY_OPTIONS[1].value, // По умолчанию 'hour'
    start_date: new Date(new Date().setDate(new Date().getDate() - 7)).toISOString().split('T')[0], // Неделю назад
    end_date: new Date().toISOString().split('T')[0], // Сегодня
  });

  const handleFilterChange = (e) => {
    const { name, value } = e.target;
    setFilters(prev => ({ ...prev, [name]: value }));
  };

  const fetchStatistics = useCallback(async (currentFilters) => {
    if (!currentFilters.type || !currentFilters.group_by || !currentFilters.start_date || !currentFilters.end_date) {
      toast.error("Пожалуйста, заполните все обязательные поля фильтра.");
      return;
    }
    
    if (new Date(currentFilters.start_date) > new Date(currentFilters.end_date)) {
        toast.error("Начальная дата не может быть позже конечной даты.");
        return;
    }

    setIsLoading(true);
    setStatisticsData([]); 
    try {
      const params = {
        ...currentFilters,
        start_date: `${currentFilters.start_date}T00:00:00Z`,
        end_date: `${currentFilters.end_date}T23:59:59Z`,
      };
      const response = await api.getStatistics(params);
      if (response.data && response.data.length > 0) {
        setStatisticsData(response.data);
        toast.success("Статистика загружена.");
      } else {
        setStatisticsData([]);
        toast.info("Нет данных по указанным параметрам.");
      }
    } catch (error) {
      console.error("Ошибка загрузки статистики:", error.response?.data || error.message);
      const errorMsg = error.response?.data?.message || "Не удалось загрузить статистику.";
      if (error.response?.status === 404 && errorMsg.toLowerCase().includes("нет данных")) {
         setStatisticsData([]);
         toast.info("Нет данных по указанным параметрам.");
      } else {
         toast.error(errorMsg);
      }
    } finally {
      setIsLoading(false);
    }
  }, []);

  const handleSubmit = (e) => {
    e.preventDefault();
    fetchStatistics(filters);
  };
  
  // Форматирование данных для Recharts
  const chartData = useMemo(() => {
    if (!statisticsData || statisticsData.length === 0) return [];

    const allTimestamps = new Set();
    statisticsData.forEach(sensor => {
      sensor.data.forEach(point => allTimestamps.add(point.timestamp));
    });

    const sortedTimestamps = Array.from(allTimestamps).sort((a, b) => new Date(a) - new Date(b));
    
    const dataMap = new Map();
    sortedTimestamps.forEach(ts => {
        let label;
        const dateObj = new Date(ts);
        if (filters.group_by === 'minute') label = dateObj.toLocaleTimeString('ru-RU', { hour: '2-digit', minute: '2-digit' });
        else if (filters.group_by === 'hour') label = dateObj.toLocaleTimeString('ru-RU', { day: '2-digit', month: 'short', hour: '2-digit', minute:'2-digit' });
        else label = dateObj.toLocaleDateString('ru-RU'); // day
        dataMap.set(ts, { timestampLabel: label });
    });

    statisticsData.forEach(sensor => {
      sensor.data.forEach(point => {
        if (dataMap.has(point.timestamp)) {
          const entry = dataMap.get(point.timestamp);
          // Используем ID устройства как ключ, чтобы избежать проблем с одинаковыми именами
          entry[`sensor_${sensor.device_id}`] = point.value; 
        }
      });
    });
    return Array.from(dataMap.values());
  }, [statisticsData, filters.group_by]);

  // Для легенды и ключей линий
  const sensorLines = useMemo(() => {
    return statisticsData.map((sensor, index) => ({
      id: sensor.device_id,
      name: `${sensor.name} (${sensor.location || 'N/A'})`,
      dataKey: `sensor_${sensor.device_id}`,
      color: generateRandomColor(index)
    }));
  }, [statisticsData]);

  const CustomTooltip = ({ active, payload, label }) => {
    if (active && payload && payload.length) {
      return (
        <div className="bg-white dark:bg-gray-800 p-3 shadow-lg rounded-md border dark:border-gray-700 text-sm">
          <p className="font-semibold text-gray-800 dark:text-white mb-1">Время: {label}</p>
          {payload.map(pld => (
            <div key={pld.dataKey} style={{ color: pld.stroke }}>
              {`${pld.name}: ${pld.value !== undefined ? pld.value.toFixed(2) : 'N/A'}`}
            </div>
          ))}
        </div>
      );
    }
    return null;
  };


  return (
    <div className="p-4 md:p-6">
      <h1 className="text-2xl md:text-3xl font-semibold text-gray-800 dark:text-white mb-6 flex items-center">
        <IconChartLine size={30} className="mr-3 text-primary" /> Статистика Сенсоров
      </h1>

      {/* Форма фильтров */}
      <form onSubmit={handleSubmit} className="bg-white dark:bg-gray-800 p-4 rounded-lg shadow-md mb-6 space-y-4">
        <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-2 lg:grid-cols-5 gap-4 items-end">
          <div>
            <label htmlFor="type" className="block text-xs font-medium text-gray-700 dark:text-gray-300">Тип данных*</label>
            <select id="type" name="type" value={filters.type} onChange={handleFilterChange} required className="mt-1 form-select text-sm">
              {DATA_TYPE_OPTIONS.map(opt => <option key={opt.value} value={opt.value}>{opt.label}</option>)}
            </select>
          </div>
          <div>
            <label htmlFor="group_by" className="block text-xs font-medium text-gray-700 dark:text-gray-300">Группировка*</label>
            <select id="group_by" name="group_by" value={filters.group_by} onChange={handleFilterChange} required className="mt-1 form-select text-sm">
              {GROUP_BY_OPTIONS.map(opt => <option key={opt.value} value={opt.value}>{opt.label}</option>)}
            </select>
          </div>
          <div>
            <label htmlFor="start_date" className="block text-xs font-medium text-gray-700 dark:text-gray-300">С даты*</label>
            <input type="date" id="start_date" name="start_date" value={filters.start_date} onChange={handleFilterChange} required className="mt-1 form-input text-sm"/>
          </div>
          <div>
            <label htmlFor="end_date" className="block text-xs font-medium text-gray-700 dark:text-gray-300">По дату*</label>
            <input type="date" id="end_date" name="end_date" value={filters.end_date} onChange={handleFilterChange} required className="mt-1 form-input text-sm"/>
          </div>
          <button type="submit" disabled={isLoading} className="w-full bg-primary hover:bg-primary-dark text-white font-medium py-2 px-3 rounded-md flex items-center justify-center text-sm transition-colors disabled:opacity-70 h-9 sm:h-auto">
            {isLoading ? <Spinner size="h-4 w-4 mr-1.5" /> : <IconFilter size={16} className="mr-1.5" />}
            {isLoading ? 'Загрузка...' : 'Загрузить'}
          </button>
        </div>
      </form>

      {/* Область графика */}
      <div className="bg-white dark:bg-gray-800 p-4 rounded-lg shadow-md min-h-[400px] flex flex-col justify-center items-center">
        {isLoading && statisticsData.length === 0 && ( // Показываем спиннер только если нет старых данных
            <div className="text-center">
                <Spinner size="h-10 w-10" />
                <p className="mt-2 text-gray-600 dark:text-gray-400">Загрузка статистики...</p>
            </div>
        )}
        {!isLoading && chartData.length === 0 && (
             <div className="text-center text-gray-500 dark:text-gray-400">
                <IconCalendarEvent size={48} className="mx-auto mb-2" />
                <p className="text-lg">Нет данных для отображения.</p>
                <p>Выберите параметры и нажмите "Загрузить".</p>
            </div>
        )}
        {chartData.length > 0 && (
          <ResponsiveContainer width="100%" height={400}>
            <LineChart data={chartData} margin={{ top: 5, right: 20, left: -20, bottom: 5 }}>
              <CartesianGrid strokeDasharray="3 3" className="stroke-gray-200 dark:stroke-gray-700" />
              <XAxis dataKey="timestampLabel" 
                tick={{ fontSize: 10, fill: 'currentColor' }} 
                className="text-gray-600 dark:text-gray-400"
                angle={chartData.length > 30 && filters.group_by !== 'day' ? -30 : 0} // Наклон меток если много точек
                dy={chartData.length > 30 && filters.group_by !== 'day' ? 10 : 0}
                interval="preserveStartEnd" // Показываем первую и последнюю метку
              />
              <YAxis tick={{ fontSize: 10, fill: 'currentColor' }} className="text-gray-600 dark:text-gray-400" />
              <Tooltip content={<CustomTooltip />} />
              <Legend wrapperStyle={{ fontSize: '12px', paddingTop: '10px' }} />
              {sensorLines.map(line => (
                <Line 
                  key={line.id} 
                  type="monotone" 
                  dataKey={line.dataKey} 
                  name={line.name} 
                  stroke={line.color} 
                  strokeWidth={2}
                  dot={{ r: 2 }}
                  activeDot={{ r: 5 }}
                  connectNulls // Соединять через null значения (если есть пропуски)
                />
              ))}
            </LineChart>
          </ResponsiveContainer>
        )}
      </div>
    </div>
  );
};

export default StatisticsPage;