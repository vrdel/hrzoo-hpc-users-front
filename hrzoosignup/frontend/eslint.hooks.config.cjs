const babelParser = require('@babel/eslint-parser');
const reactHooks = require('eslint-plugin-react-hooks');

module.exports = [{
  files: ['src/**/*.{js,jsx}'],
  languageOptions: {
    parser: babelParser,
    ecmaVersion: 'latest',
    sourceType: 'module',
  },
  plugins: { 'react-hooks': reactHooks },
  rules: {
    'react-hooks/rules-of-hooks': 'error',
    'react-hooks/exhaustive-deps': 'warn',
  },
}];
