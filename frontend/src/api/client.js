import axios from 'axios';

const API_BASE_URL = process.env.REACT_APP_API_URL || 'http://localhost:8080/api';

const client = axios.create({
  baseURL: API_BASE_URL,
  headers: {
    'Content-Type': 'application/json'
  }
});

// Sync Configurations API
export const syncConfigApi = {
  list: (page = 0, size = 10) =>
    client.get(`/v1/sync-configs?page=${page}&size=${size}`),

  get: (id) =>
    client.get(`/v1/sync-configs/${id}`),

  create: (data) =>
    client.post('/v1/sync-configs', data),

  update: (id, data) =>
    client.put(`/v1/sync-configs/${id}`, data),

  delete: (id) =>
    client.delete(`/v1/sync-configs/${id}`),

  enable: (id) =>
    client.put(`/v1/sync-configs/${id}/enable`),

  disable: (id) =>
    client.put(`/v1/sync-configs/${id}/disable`),

  getActive: () =>
    client.get('/v1/sync-configs/active')
};

// Sync Jobs API
export const syncJobApi = {
  list: (page = 0, size = 10) =>
    client.get(`/v1/sync-jobs?page=${page}&size=${size}&sort=createdAt,desc`),

  get: (id) =>
    client.get(`/v1/sync-jobs/${id}`),

  getByConfig: (configId, page = 0, size = 10) =>
    client.get(`/v1/sync-jobs/config/${configId}?page=${page}&size=${size}&sort=createdAt,desc`),

  getLatest: (configId) =>
    client.get(`/v1/sync-jobs/latest/${configId}`),

  trigger: (configId) =>
    client.post(`/v1/sync-jobs/trigger/${configId}`)
};

export default client;
