module.exports = {
  preset: 'ts-jest',
  testEnvironment: 'node',
  roots: ['<rootDir>/tests'],
  clearMocks: true,
  watchman: false,
  moduleNameMapper: { '^(\\.{1,2}/.*)\\.js$': '$1' },
};
