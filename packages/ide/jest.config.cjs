module.exports = {
    testEnvironment: 'node',
    roots: ['<rootDir>/src', '<rootDir>/apps/platform/development-platform/ide/app-center/src'],
    testMatch: ['**/src/composition/use-app-config.test.ts', '**/src/utils/current-user.test.ts', '**/src/utils/area-error.test.ts', '**/src/store/device.test.ts'],
    transform: {
        '^.+\\.ts$': ['babel-jest', {
            presets: [['@babel/preset-env', { targets: { node: 'current' } }], '@babel/preset-typescript']
        }]
    }
};
