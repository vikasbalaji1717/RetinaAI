import axios from 'axios';

const API_BASE_URL = (import.meta.env.VITE_API_BASE_URL || '').replace(/\/+$/, '');

export const apiClient = axios.create({
  baseURL: API_BASE_URL,
  timeout: 30000,
});

export function extractApiError(error, fallback = 'An unexpected server error occurred.') {
  if (axios.isAxiosError(error)) {
    const detail = error.response?.data?.detail;
    if (typeof detail === 'string' && detail.trim()) {
      return detail;
    }
    if (error.code === 'ECONNABORTED') {
      return 'The request timed out while waiting for the analysis server.';
    }
    if (!error.response) {
      return 'Unable to reach the RetinaAI backend service. Verify that the FastAPI server is running.';
    }
    return `Server returned status ${error.response.status}.`;
  }
  return error instanceof Error ? error.message : fallback;
}

export async function fetchHealth() {
  const { data } = await apiClient.get('/api/health');
  return data;
}

export async function fetchOverview() {
  const { data } = await apiClient.get('/api/overview');
  return data;
}

export async function fetchAnalytics() {
  const { data } = await apiClient.get('/api/analytics');
  return data;
}

export async function fetchModelInfo() {
  const { data } = await apiClient.get('/api/model-info');
  return data;
}

export async function analyzeRetinalImage(file) {
  const formData = new FormData();
  formData.append('file', file);
  const { data } = await apiClient.post('/api/screenings/analyze', formData, {
    headers: { 'Content-Type': 'multipart/form-data' },
    timeout: 60000,
  });
  return data;
}

export async function fetchScreenings(params = {}) {
  const cleanParams = Object.fromEntries(
    Object.entries(params).filter(([, v]) => v !== '' && v !== null && v !== undefined)
  );
  const { data } = await apiClient.get('/api/screenings', { params: cleanParams });
  return data;
}

export async function fetchScreeningById(id) {
  const { data } = await apiClient.get(`/api/screenings/${encodeURIComponent(id)}`);
  return data;
}

export async function deleteScreening(id) {
  const { data } = await apiClient.delete(`/api/screenings/${encodeURIComponent(id)}`);
  return data;
}

export async function clearAllScreenings() {
  const { data } = await apiClient.delete('/api/screenings');
  return data;
}

export function getScreeningThumbnailUrl(id) {
  return `${API_BASE_URL}/api/screenings/${encodeURIComponent(id)}/image`;
}

export function getExportUrl(format = 'csv') {
  return `${API_BASE_URL}/api/screenings/export?format=${encodeURIComponent(format)}`;
}
