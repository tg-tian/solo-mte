import { errorMessage } from './error-message';

test('always returns visible text for backend errors', () => {
  expect(errorMessage({ response: { data: { message: '区域ID不能为空' } } }, '失败')).toBe('区域ID不能为空');
  expect(errorMessage({ response: { data: { status: 500 } } }, '保存失败')).toBe('保存失败');
  expect(errorMessage({ response: { data: '不支持该供应商' } }, '失败')).toBe('不支持该供应商');
  expect(errorMessage({ response: { data: '<html>login</html>' } }, '请重新登录')).toBe('请重新登录');
});
