import { api } from './client';

export const scenariosApi = {
  list:   (params = {}) => {
    const qs = new URLSearchParams(params).toString();
    return api.get(`/scenarios${qs ? '?' + qs : ''}`);
  },
  get:    (id)           => api.get(`/scenarios/${id}`),
  create: (body)         => api.post('/scenarios', body),
  batch:  (body)         => api.post('/scenarios/batch', body),
  update: (id, body)     => api.put(`/scenarios/${id}`, body),
  delete: (id)           => api.delete(`/scenarios/${id}`),

  generate:       (id) => api.post(`/scenarios/${id}/generate`),
  regenerate:     (id) => api.post(`/scenarios/${id}/regenerate`),
  publish:        (id) => api.post(`/scenarios/${id}/publish`),
  archive:        (id) => api.post(`/scenarios/${id}/archive`),
  restore:        (id) => api.post(`/scenarios/${id}/restore`),
  saveAsTemplate: (id, body) => api.post(`/scenarios/${id}/save-as-template`, body),

  listTemplates:   ()       => api.get('/templates'),
  createTemplate:  (body)   => api.post('/templates', body),
};
