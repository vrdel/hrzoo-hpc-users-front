// A focused migration gate; the full style lint has existing unrelated findings.
module.exports = {
  root: true,
  parser: '@babel/eslint-parser',
  plugins: ['react-hooks'],
  parserOptions: { ecmaVersion: 'latest', sourceType: 'module' },
  rules: {
    'react-hooks/rules-of-hooks': 'error',
    'react-hooks/exhaustive-deps': 'warn'
  }
}
