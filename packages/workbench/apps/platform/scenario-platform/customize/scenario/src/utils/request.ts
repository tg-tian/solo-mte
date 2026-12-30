import { withCurrentTenant } from '../../../../../../../src/utils/current-user';
import axios from 'axios';

const service = axios.create({
  timeout: 15000
});

service.interceptors.request.use(
  withCurrentTenant,
  (error) => Promise.reject(error)
);

service.interceptors.response.use(
  (response) => response,
  (error) => Promise.reject(error)
);

export default service;
