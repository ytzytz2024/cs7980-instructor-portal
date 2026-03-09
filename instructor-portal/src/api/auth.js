import { api } from './client';

export const authApi = {
  login:    (username, password) => api.post('/instructor/login',    { username, password }),
  register: (username, password, name) => api.post('/instructor/register', { username, password, name })
};
