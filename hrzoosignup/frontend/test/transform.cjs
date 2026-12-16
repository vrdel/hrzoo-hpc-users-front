// Transform FormatJS' ESM distribution as well as application JSX in Jest.
const babel = JSON.parse(require('node:fs').readFileSync(require('node:path').join(__dirname, '../.babelrc'), 'utf8'));
module.exports = require('babel-jest').createTransformer({
  babelrc: false,
  presets: [
    ['@babel/preset-env', { targets: { node: 'current' } }],
    ['@babel/preset-react', { runtime: 'automatic' }]
  ],
  plugins: babel.plugins
});
