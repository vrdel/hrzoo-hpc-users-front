# hrzoo-hpc-users-front

## SQL execution logging

To enable database query logging, set the following in
`/opt/hrzoo-signup/etc/hrzoosignup/hzsi.conf` and restart the application:

```ini
[DATABASE]
LogSQL = True
```

The option defaults to `False` when omitted and is supported by both production
and development settings. Logs are written to
`/opt/hrzoo-signup/var/log/sql.log`, independently of `GENERAL.Debug`.
The execution hook covers Django cursor `execute` and `executemany` calls in
requests and management commands, recording SQL, database alias, elapsed
milliseconds, batch mode, and success/error status. Query results and exceptions
are passed through unchanged. It does not record transaction operations issued
directly by the database driver.

Bound parameters are not logged, but SQL containing literal values may still
expose sensitive information. Enable only when needed: logging every query adds
I/O overhead and can generate substantial output. The packaged `logsql`
logrotate rule handles rotation. Set `LogSQL = False` and restart to disable.

## Development

### Container environment

Development environment is based on Docker containers and building procedure and helper scripts are provided in `docker/` folder. Environment is implemented as multi-container Docker application that is bootstrapped with `docker compose` utility. Application is built from two containers:
* `web-hzsi` - container based on Rocky Linux 8 that will have preinstalled supervisord, Node.js 24 LTS, Python 3.12 and virtual environment
* `db-hzsi` - PostgreSQL 15 container pulled from Docker hub `postgres:15`

`web-hzsi` needs to be manually built so once code from Github repository is cloned, one should be pointed to `docker/` folder, edit the `compose.env` to tweak the settings (mainly IMAGE and PSQLDATA) and run:
```
docker build . -t <registry>/hrzoo-web
```
Name of the image specified on `docker build` should be the same as one defined in `IMAGE` environment variable as it will be passed to `docker compose` bootstrap context.

Afterward, it's ready to bootstrap Docker application multi-container:
```
docker/$ docker compose up
```

#### Application dependencies installation

Application dependencies are not installed during bootstrap of development container enviroment and need to be installed separately, both backend Python/Django and frontend ReactJS dependencies.

Dependencies of backend Python code is handled with `poetry`. Application code is mapped from host into created virtual environment emulating its installation in virtual environment, but for successfull application run, all of its dependencies need to be part of virtual environment as well. For the backend Python code, that can be done with:
```
docker exec -t -u user -i hzsi-web /bin/zsh
cd ~/hrzoosignup-source
sudo sh -c '. /opt/hrzoo-signup/bin/activate; /usr/local/bin/poetry sync --no-root --with devel'
sudo mkdir -p /opt/hrzoo-signup/var/log
```
So commands are run in the context of container. `Makefile` targets will be introduced shortly after to simplify this step.

#### Python dependency audit

`safety.sh` uses OSV-Scanner from `PATH` or from
`~/.local/bin/osv-scanner` to scan `poetry.lock`. If neither is available, it
downloads the current release with `wget` and installs it at that user-local path.
To refresh a copy installed by the helper, remove that copy and rerun the script.
The helper returns the scanner's exit code and requires no image rebuild.

```bash
docker exec -u user hzsi-web bash /home/user/safety.sh
```

To run it locally with `wget`, use `./docker/safety.sh .` from the repository root.

Save the changes of virtual enviroment in container:
```
docker commit hzsi-web <registry>/hrzoo-web
```

Dependencies of frontend ReactJS code are as well and they can be installed from host source tree:

```
cd hrzoo-hpc-front/hrzoosignup/frontend
make npm ARGS="install"
```
`npm install` is called in the `web-hzsi` container context using Node.js installation there. Generated `node_modules/` is stored and mapped from host so `docker commit` is not needed here.

### Django development server and webpack-dev-server

During the development of the application, backend code is run on Django's development server (`runserver`) and frontend is served via `webpack-dev-server`. Both have hot module reload (HMR) functionality enabled ensuring that code is recompiled and transpiled as changes have been made to it so developer always sees the latest changes in browser.

Both can be easily started with provided `Makefile` targets:
```
cd hrzoo-hpc-front/hrzoosignup/frontend
make devel-django-server
make devel-webpack-server-hmr
```

Development web application is now served at: http://localhost:8001


### Accessibility widget

The Sienna accessibility widget is bundled locally from
`hrzoosignup/frontend/src/vendor/sienna-pristupacnost-v2.js`. Its floating button
is available at the bottom right on login and authenticated pages. The React
adapter follows the application's Croatian/English language selection and
reapplies font preferences when page content changes. Settings are saved in the
`asw` cookie for one year; resetting the widget keeps the application's selected
light/dark mode. The supplied optional dyslexia-font feature loads OpenDyslexic3
from `website-widgets.pages.dev` when enabled.

### Frontend verification

Use Node 24 LTS (`nvm use` in `hrzoosignup/frontend`), then run `npm ci`,
`npm test -- --runInBand`, and `npm run lint:hooks`. DOM tests run under
React StrictMode; coverage and JUnit output are written to `coverage/`.

After `npm run build-prod`, `npm run test:browser` launches an isolated headless
Chrome session and checks the production application with synthetic API data.
Set `CHROME_BIN` if Chrome is not available as `google-chrome`. Perform live
authentication and API acceptance checks against the deployment environment.

### Playwright with Django

Install the Python/Node dependencies and Chromium once, then run the browser tests:

```bash
./scripts/test-e2e.sh --install
./scripts/test-e2e.sh
```

The runner builds the real Webpack production bundle into a temporary directory,
starts Django on `http://127.0.0.1:8001`, migrates an isolated SQLite database, and
seeds a regular user, a staff user, and one project. Both users authenticate through
`/ui/login-priv`; tests use the real session, CSRF middleware, and backend APIs.
No API interception or authentication bypass is involved. The test settings do not
read deployment configuration, and fixture users have no CroRIS identifier, so
these flows do not contact external services. Leave port 8001 free; an existing
server is deliberately never reused.

To use a dedicated PostgreSQL database instead, set `HZSI_E2E_DB_NAME` (which must
start with `hzsi_e2e`), plus `HZSI_E2E_DB_HOST`, `HZSI_E2E_DB_PORT`,
`HZSI_E2E_DB_USER`, and `HZSI_E2E_DB_PASSWORD`. CI provisions PostgreSQL 15 and runs
the same command. Temporary bundles and the default SQLite database are cleaned
up when the runner exits. Production settings, databases, and bundle manifests
are untouched.

From `hrzoosignup/frontend`, the additional commands are `npm run test:e2e:ui`,
`npm run test:e2e:headed`, and `npm run test:e2e:report`. Run them inside the project
Python environment (`poetry run -- npm run test:e2e:ui`, for example), or supply
`HZSI_E2E_PYTHON` as an absolute Python interpreter path. `CHROME_BIN` optionally
selects a system Chrome executable; Playwright's video encoder must still be
installed. On Linux, browser system libraries can be installed with
`npx playwright install --with-deps chromium`.

Failure screenshots, video, and traces are saved under
`hrzoosignup/frontend/test-results/`; the HTML report is under
`hrzoosignup/frontend/playwright-report/`. GitHub Actions uploads both directories.
The suite covers private login/CSRF, unauthenticated redirects, personal
information, staff request management, selecting/editing a new-request form,
theme switching, and accessibility widget settings, language and keyboard controls.


### Storage accounting graphs

Set the storage graph visibility in `hzsi.conf`:

```ini
[ACCOUNTING]
ShowGraphs = True
ShowStorageGraphs = False
```

`ShowStorageGraphs` defaults to `False` when omitted. Set it to `True` to show
storage usage and file-count graphs on the personal accounting page. CPU/GPU
graphs follow the existing `ShowGraphs` option. Storage records are still ingested
and retained. The session endpoint passes this flag to the frontend as
`config.enable_storage_accounting`.

Restart Django after changing the configuration, then reload the browser page.
