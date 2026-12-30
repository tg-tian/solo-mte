module.exports = {
  testEnvironment: 'node',
  testMatch: ['**/src/utils/current-user.test.ts', '**/src/utils/scene-change.test.ts', '**/src/utils/error-message.test.ts'],
  transform: {
    '^.+\\.ts$': ['babel-jest', {
      presets: [['@babel/preset-env', { targets: { node: 'current' } }], '@babel/preset-typescript']
    }]
  }
};
