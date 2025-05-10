// src/pages/photos/PhotoGalleryPage.jsx
import React, { useState, useEffect, useCallback, useMemo } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { toast } from 'react-hot-toast';
import * as api from '../../services/api';
import Spinner from '../../components/Spinner';
import PhotoDetailModal from '../../components/photos/PhotoDetailModal'; // Создадим позже
import { IconCamera, IconFilter, IconRefresh, IconSortAscending, IconSortDescending, IconCalendar, IconX } from '@tabler/icons-react';

const PHOTO_LIMIT_PER_PAGE = 24; // Количество фото на странице

const PhotoGalleryPage = () => {
  const [photos, setPhotos] = useState([]);
  const [cameras, setCameras] = useState([]); // Для фильтра
  const [isLoading, setIsLoading] = useState(true);
  const [pagination, setPagination] = useState({ page: 1, limit: PHOTO_LIMIT_PER_PAGE, total: 0, total_pages: 1 });
  
  // Фильтры и сортировка
  const [filters, setFilters] = useState({
    device_id: '',
    start_date: '',
    end_date: '',
    sort: 'newest', // newest, oldest, size_asc, size_desc
  });

  const [selectedPhoto, setSelectedPhoto] = useState(null); // Для модального окна

  const location = useLocation();
  const navigate = useNavigate();

  // Загрузка камер для фильтра
  useEffect(() => {
    const fetchCameras = async () => {
      try {
        const response = await api.getDevices({ type: 'camera' }); // Фильтруем устройства по типу 'camera'
        setCameras(response.data || []);
      } catch (error) {
        console.error("Ошибка загрузки списка камер:", error);
        toast.error("Не удалось загрузить список камер для фильтра.");
      }
    };
    fetchCameras();
  }, []);

  // Функция загрузки фотографий
  const fetchPhotos = useCallback(async (page = 1, currentFilters) => {
    setIsLoading(true);
    const params = {
      page,
      limit: PHOTO_LIMIT_PER_PAGE,
      ...currentFilters,
    };
    // Удаляем пустые фильтры, чтобы не отправлять их
    if (!params.device_id) delete params.device_id;
    if (!params.start_date) delete params.start_date;
    if (!params.end_date) delete params.end_date;
    
    try {
      const response = await api.getPhotos(params);
      setPhotos(response.data.photos || []);
      setPagination({
        page: response.data.page,
        limit: response.data.limit,
        total: response.data.total,
        totalPages: response.data.total_pages,
      });
    } catch (error) {
      console.error("Ошибка загрузки фотографий:", error);
      toast.error("Не удалось загрузить фотографии.");
      setPhotos([]); // Очищаем в случае ошибки
      setPagination({ page: 1, limit: PHOTO_LIMIT_PER_PAGE, total: 0, total_pages: 1 });
    } finally {
      setIsLoading(false);
    }
  }, []);

  // Первоначальная загрузка и при изменении фильтров
  useEffect(() => {
    fetchPhotos(1, filters); // Сбрасываем на 1 страницу при смене фильтров
  }, [filters, fetchPhotos]);

  // При изменении страницы пагинации
  const handlePageChange = (newPage) => {
    if (newPage >= 1 && newPage <= pagination.totalPages) {
      fetchPhotos(newPage, filters);
    }
  };
  
  const handleFilterChange = (e) => {
    const { name, value } = e.target;
    setFilters(prev => ({ ...prev, [name]: value }));
  };

  const handleResetFilters = () => {
    setFilters({ device_id: '', start_date: '', end_date: '', sort: 'newest' });
  };

  const handlePhotoDeleted = (deletedPhotoId) => {
    setPhotos(prevPhotos => prevPhotos.filter(p => p.id !== deletedPhotoId));
    // Можно добавить логику для перезагрузки текущей страницы, если это последнее фото на ней
    if (photos.length === 1 && pagination.page > 1) {
        fetchPhotos(pagination.page - 1, filters);
    } else {
        fetchPhotos(pagination.page, filters); // или просто уменьшить total
    }
  };


  return (
    <div className="p-4 md:p-6">
      <h1 className="text-2xl md:text-3xl font-semibold text-gray-800 dark:text-white mb-6 flex items-center">
        <IconCamera size={30} className="mr-3 text-primary" /> Фотогалерея
      </h1>

      {/* Панель фильтров */}
      <div className="bg-white dark:bg-gray-800 p-4 rounded-lg shadow-md mb-6">
        <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-5 gap-4 items-end">
          <div>
            <label htmlFor="device_id" className="block text-xs font-medium text-gray-700 dark:text-gray-300">Камера</label>
            <select id="device_id" name="device_id" value={filters.device_id} onChange={handleFilterChange} className="mt-1 form-select text-sm">
              <option value="">Все камеры</option>
              {cameras.map(cam => <option key={cam.id} value={cam.id}>{cam.name}</option>)}
            </select>
          </div>
          <div>
            <label htmlFor="start_date" className="block text-xs font-medium text-gray-700 dark:text-gray-300">С даты</label>
            <input type="date" id="start_date" name="start_date" value={filters.start_date} onChange={handleFilterChange} className="mt-1 form-input text-sm"/>
          </div>
          <div>
            <label htmlFor="end_date" className="block text-xs font-medium text-gray-700 dark:text-gray-300">По дату</label>
            <input type="date" id="end_date" name="end_date" value={filters.end_date} onChange={handleFilterChange} className="mt-1 form-input text-sm"/>
          </div>
          <div>
            <label htmlFor="sort" className="block text-xs font-medium text-gray-700 dark:text-gray-300">Сортировка</label>
            <select id="sort" name="sort" value={filters.sort} onChange={handleFilterChange} className="mt-1 form-select text-sm">
              <option value="newest">Сначала новые</option>
              <option value="oldest">Сначала старые</option>
              <option value="size_asc">Размер (возр.)</option>
              <option value="size_desc">Размер (убыв.)</option>
            </select>
          </div>
          <div className="flex space-x-2">
            <button onClick={handleResetFilters} className="w-full bg-gray-200 hover:bg-gray-300 dark:bg-gray-700 dark:hover:bg-gray-600 text-gray-700 dark:text-gray-200 font-medium py-2 px-3 rounded-md flex items-center justify-center text-sm transition-colors">
              <IconX size={16} className="mr-1.5" /> Сброс
            </button>
             <button onClick={() => fetchPhotos(1, filters)} disabled={isLoading} className="w-full bg-primary hover:bg-primary-dark text-white font-medium py-2 px-3 rounded-md flex items-center justify-center text-sm transition-colors">
                {isLoading && filters === location.state?.prevFilters ? <Spinner size="h-4 w-4 mr-1.5" /> : <IconFilter size={16} className="mr-1.5" />}
                Фильтр
            </button>
          </div>
        </div>
      </div>

      {isLoading && photos.length === 0 ? (
        <div className="flex justify-center items-center h-64"><Spinner size="h-10 w-10" /><p className="ml-3 text-lg">Загрузка фотографий...</p></div>
      ) : photos.length === 0 ? (
        <p className="text-center text-gray-500 dark:text-gray-400 py-10 text-lg">Фотографии не найдены по заданным фильтрам.</p>
      ) : (
        <>
          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6 gap-3 md:gap-4">
            {photos.map(photo => (
              <div 
                key={photo.id} 
                className="aspect-[3/2] bg-gray-200 dark:bg-gray-700 rounded-lg overflow-hidden shadow-sm hover:shadow-xl transition-shadow duration-200 cursor-pointer group relative"
                onClick={() => setSelectedPhoto(photo)}
              >
                <img 
                  src={api.getPhotoThumbnailUrl(photo.id)} 
                  alt={photo.description || `Фото от ${new Date(photo.timestamp).toLocaleDateString()}`} 
                  className="w-full h-full object-cover"
                  loading="lazy"
                />
                <div className="absolute inset-0 bg-black bg-opacity-0 group-hover:bg-opacity-40 transition-opacity duration-200 flex flex-col justify-end p-2">
                  <p className="text-xs text-white opacity-0 group-hover:opacity-100 transition-opacity duration-200 truncate" title={photo.device?.name}>
                    {photo.device?.name || 'Камера'}
                  </p>
                  <p className="text-xs text-gray-200 opacity-0 group-hover:opacity-100 transition-opacity duration-200">
                    {new Date(photo.timestamp).toLocaleString('ru-RU', { day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit' })}
                  </p>
                </div>
              </div>
            ))}
          </div>

          {/* Пагинация */}
          {pagination.totalPages > 1 && (
            <div className="mt-8 flex justify-center items-center space-x-2">
              <button onClick={() => handlePageChange(pagination.page - 1)} disabled={pagination.page <= 1 || isLoading} className="px-3 py-1.5 border border-gray-300 dark:border-gray-600 rounded-md text-sm hover:bg-gray-100 dark:hover:bg-gray-700 disabled:opacity-50">
                Назад
              </button>
              <span className="text-sm text-gray-700 dark:text-gray-300">
                Страница {pagination.page} из {pagination.totalPages} (Всего: {pagination.total})
              </span>
              <button onClick={() => handlePageChange(pagination.page + 1)} disabled={pagination.page >= pagination.totalPages || isLoading} className="px-3 py-1.5 border border-gray-300 dark:border-gray-600 rounded-md text-sm hover:bg-gray-100 dark:hover:bg-gray-700 disabled:opacity-50">
                Вперед
              </button>
            </div>
          )}
        </>
      )}

      {selectedPhoto && (
        <PhotoDetailModal 
          photoId={selectedPhoto.id}
          isOpen={!!selectedPhoto}
          onClose={() => setSelectedPhoto(null)}
          onPhotoDeleted={handlePhotoDeleted}
        />
      )}
    </div>
  );
};

export default PhotoGalleryPage;