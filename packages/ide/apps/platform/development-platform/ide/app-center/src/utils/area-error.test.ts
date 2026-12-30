import { areaErrorMessage } from './area-error';

test('shows server validation reasons for duplicate ids and invalid relations', () => {
  expect(areaErrorMessage({ response: { status: 409, data: '区域ID 101 已存在，请使用其他ID' } }, '区域创建失败'))
    .toBe('区域ID 101 已存在，请使用其他ID');
  expect(areaErrorMessage({ response: { status: 404, data: { message: '父区域不存在' } } }, '区域创建失败'))
    .toBe('父区域不存在');
});

test('explains network and timeout failures and suppresses server details', () => {
  expect(areaErrorMessage({ code: 'ECONNABORTED' }, '区域创建失败')).toContain('确认是否已保存');
  expect(areaErrorMessage({ code: 'ERR_NETWORK' }, '区域创建失败')).toContain('网络连接失败');
  expect(areaErrorMessage({ response: { status: 500, data: 'SQL private details' } }, '区域创建失败'))
    .toBe('区域创建失败，服务暂时异常，请稍后重试');
  expect(areaErrorMessage({ response: { status: 400, data: '<html>proxy error</html>' } }, '区域创建失败'))
    .toContain('请检查区域ID');
});
