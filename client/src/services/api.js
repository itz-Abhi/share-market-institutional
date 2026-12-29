import axios from 'axios';

const api = axios.create({
  baseURL: import.meta.env.VITE_API_BASE_URL || '/api',
  withCredentials: true,
  headers: {
    'Content-Type': 'application/json',
  },
});

// Interceptor to attach Authorization header if token is in localStorage
api.interceptors.request.use((config) => {
  const token = localStorage.getItem('finvexa_token');
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
}, (error) => {
  return Promise.reject(error);
});

// Response interceptor for centralized error message formatting
api.interceptors.response.use(
  (response) => response.data,
  (error) => {
    const message = error.response?.data?.message || error.message || 'Network request failed';
    const errors = error.response?.data?.errors || null;
    const data = error.response?.data?.data || null;
    return Promise.reject({ message, errors, data, status: error.response?.status });
  }
);

export default api;
