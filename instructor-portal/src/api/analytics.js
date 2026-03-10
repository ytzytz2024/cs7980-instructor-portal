import { api } from './client';

export const analyticsApi = {
  dashboard: () => api.get('/analytics/dashboard'),
  scenarios: (scenarioId) => {
    const qs = scenarioId ? `?scenario_id=${scenarioId}` : '';
    return api.get(`/analytics/scenarios${qs}`);
  }
};
