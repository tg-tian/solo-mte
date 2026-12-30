jest.mock('axios', () => ({ get: jest.fn() }));

let identity: typeof import('./current-user');
let get: jest.Mock;

beforeEach(async () => {
  jest.resetModules();
  get = (await import('axios')).default.get as jest.Mock;
  identity = await import('./current-user');
});

test('tenant and account share a single iGIX request', async () => {
  get.mockResolvedValue({ data: { userInfo: { id: 'other', userId: 'admin', tenantId: 10000 } } });
  await expect(Promise.all([identity.getCurrentUserId(), identity.getCurrentTenantId()]))
    .resolves.toEqual(['admin', '10000']);
  expect(get).toHaveBeenCalledTimes(1);
  expect(get).toHaveBeenCalledWith('/api/runtime/sys/v1.0/userinfos/data', {
    timeout: 15000, withCredentials: true
  });
});

test.each([undefined, '', ' ', '0', 0, -1, 1.5, 'admin', '01', '9223372036854775808', true, ['10000']])
('rejects invalid tenantId: %s', async (tenantId) => {
  get.mockResolvedValue({ data: { userInfo: { userId: 'same-id', tenantId } } });
  await expect(identity.withCurrentTenant({} as any)).rejects.toThrow('获取当前用户或租户失败');
});

test.each([undefined, '', '   ', 10000, 'a'.repeat(129)])('rejects invalid userId: %s', async (userId) => {
  get.mockResolvedValue({ data: { userInfo: { userId, tenantId: 110000 } } });
  await expect(identity.getCurrentUser()).rejects.toThrow('获取当前用户或租户失败');
});

test.each(['100000', '110000'])('uses the session tenant %s even when the same userId exists in other tenants', async tenantId => {
  get.mockResolvedValue({ data: { userInfo: { userId: 'same-id', tenantId } } });
  const config = await identity.withCurrentTenant({ params: { domainId: 42, tenantId: '999', userId: 'admin' } } as any);
  expect(config.params).toEqual({ domainId: 42, tenantId });
});

test('a failed session lookup can be retried', async () => {
  get.mockRejectedValueOnce(new Error('network')).mockResolvedValueOnce({ data: { userInfo: { userId: 'admin', tenantId: 10000 } } });
  await expect(identity.getCurrentTenantId()).rejects.toThrow('获取当前用户或租户失败');
  await expect(identity.getCurrentTenantId()).resolves.toBe('10000');
});

test('an ordinary account does not call the management endpoint', async () => {
  get.mockResolvedValue({ data: { userInfo: { userId: '001', tenantId: 10000 } } });
  await expect(identity.canManageTenants()).resolves.toBe(false);
  expect(get).toHaveBeenCalledTimes(1);
});

test.each([true, false])('admin must be confirmed by the management tenant (%s)', async allowed => {
  get.mockResolvedValueOnce({ data: { userInfo: { userId: 'admin', tenantId: 10000 } } });
  get.mockResolvedValueOnce({ data: allowed });
  await expect(identity.canManageTenants()).resolves.toBe(allowed);
  expect(get).toHaveBeenLastCalledWith('/solo-mte-8080/tenant-resources/admin', { timeout: 8000 });
});
