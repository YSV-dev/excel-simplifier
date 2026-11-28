module.exports = {
  testEnvironment: 'node',
  testMatch: ['<rootDir>/tests/**/*.test.cjs'],
  modulePaths: [
    '<rootDir>/node_modules/.pnpm/xlsx@0.18.5/node_modules',
    '<rootDir>/node_modules/.pnpm/sql.js@1.14.2/node_modules',
  ],
  transform: { '^.+\\.ts$': '<rootDir>/jest-transformer.cjs' },
  moduleNameMapper: { '^(\\.{1,2}/.*)\\.js$': '$1' },
};
