import axios from 'axios';
import { withCurrentTenant } from './current-user';

const request = axios.create({ timeout: 15000 });
request.interceptors.request.use(withCurrentTenant);

export default request;
