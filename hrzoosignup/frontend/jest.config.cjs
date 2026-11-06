const aliases = ['Api', 'Assets', 'Components', 'Config', 'Hooks', 'Pages', 'Styles', 'Utils'];
module.exports = {
  testEnvironment: 'jsdom',
  testMatch: ['<rootDir>/test/**/*.test.jsx'],
  setupFilesAfterEnv: ['<rootDir>/test/setup.cjs'],
  transform: { '^.+\\.[jt]sx?$': '<rootDir>/test/transform.cjs' },
  transformIgnorePatterns: ['/node_modules/(?!(react-intl|intl-messageformat|@formatjs|react-date-picker|react-calendar|react-fit|@wojtekmaj|make-event-props|get-user-locale|update-input-width|memoize|mimic-function|detect-element-overflow)/)'],
  moduleNameMapper: {
    '\\.(css|s[ac]ss)$': '<rootDir>/test/style-mock.cjs',
    '\\.(png|jpg|gif|svg|woff2?|ttf|eot|otf)$': '<rootDir>/test/asset-mock.cjs',
    ...Object.fromEntries(aliases.map(alias => [`^${alias}/(.*)$`, `<rootDir>/src/${alias.toLowerCase()}/$1`]))
  },
  coverageDirectory: 'coverage',
  reporters: ['default', ['jest-junit', { outputDirectory: 'coverage' }]],
  clearMocks: true
};
