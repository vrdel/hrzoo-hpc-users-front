// Start the real Django app with a prebuilt Webpack bundle and isolated state.
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { spawn } = require('node:child_process');
const webpack = require('webpack');
const BundleTracker = require('webpack-bundle-tracker');
const frontend = path.resolve(__dirname, '../..');
const application = path.resolve(frontend, '..');
const state = fs.mkdtempSync(path.join(os.tmpdir(), 'hzsi-e2e-'));
const python = process.env.HZSI_E2E_PYTHON || 'python3';
const env = { ...process.env, HZSI_E2E: '1', HZSI_E2E_STATE_DIR: state,
  DJANGO_SETTINGS_MODULE: 'hrzoosignup.e2e_settings', PYTHONPATH: application,
  PYTHONUNBUFFERED: '1' };
delete env.PYTHONHOME;
let child;
let stopping = false;
function stop() {
  stopping = true;
  if (child && child.exitCode === null) child.kill('SIGTERM');
  else process.exit();
}
process.on('exit', () => fs.rmSync(state, { recursive: true, force: true }));
process.on('SIGTERM', stop);
process.on('SIGINT', stop);
const run = args => new Promise((resolve, reject) => {
  child = spawn(python, args, { cwd: application, env, stdio: 'inherit' });
  child.once('error', reject);
  child.once('exit', code => code === 0 || stopping ? resolve() : reject(new Error(`Python exited with ${code}`)));
});
(async () => {
  const config = require('../../webpack.config');
  config.mode = 'production';
  config.output = { ...config.output, path: path.join(state, 'bundles'), publicPath: '/e2e-assets/' };
  config.plugins = [new BundleTracker({ filename: 'webpack-stats.json', path: config.output.path })];
  await new Promise((resolve, reject) => {
    const compiler = webpack(config);
    compiler.run((error, stats) => compiler.close(() => {
      if (error) return reject(error);
      if (stats.hasErrors()) return reject(new Error(stats.toString({ all: false, errors: true })));
      console.log('Browser-test production bundle compiled');
      resolve();
    }));
  });
  await run([path.join(__dirname, 'fixtures/seed.py')]);
  await run(['manage.py', 'runserver', '127.0.0.1:8001', '--noreload']);
})().catch(error => { console.error(error); process.exitCode = 1; });
