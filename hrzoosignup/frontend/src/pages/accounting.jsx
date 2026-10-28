import React, { useContext, useEffect, useState } from "react";
import { useQuery } from '@tanstack/react-query';
import { AuthContext } from 'Components/AuthContextProvider';
import {
  fetchAccountingData,
  fetchProjectUserAccountingData,
  fetchProjectAccountingData
} from "Api/accounting";
import {
  Button,
  ButtonGroup,
  Col,
  Row,
  Dropdown,
  Nav,
  Spinner,
  Form,
  Card,
  OverlayTrigger,
  Tooltip as BsTooltip
} from "react-bootstrap";
import { useNavigate, NavLink } from 'react-router';
import { PageTitle } from 'Components/PageTitle';
import {
  XAxis, YAxis, CartesianGrid, Bar, BarChart, Tooltip,
  ResponsiveContainer
} from 'recharts';
import { toast } from 'react-toastify';
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import { faSquare } from "@fortawesome/free-solid-svg-icons";
import { useIntl, FormattedMessage } from 'react-intl'
import { defaultUnAuthnRedirect } from 'Config/default-redirect';
import { MiniButton } from 'Components/MiniButton';
import { copyToClipboard } from 'Utils/copy-clipboard';
import { faCopy} from "@fortawesome/free-solid-svg-icons";
import { usePageTitle } from 'Hooks/pagetitle';


const colors = ["#12436D", "#28A197", "#801650", "#F46A25", "#3D3D3D", "#A285D1", '#e8827a', '#b04c46','#d71635', '#510707', '#7e191e',  '#df7f1b', '#e8827a', '#b04c46','#d71635', '#510707', '#7e191e',  '#df7f1b','#fcaf26', '#b4bbc0', '#929597', '#606365']

const cumulativeDisplay = <FormattedMessage
  description="myaccounting-cumulative-button"
  defaultMessage="Kumulativno"
/>

const accountingPageTitle = (pageTitle, intl, showCumulative, showWeekly = false) => {
  const view = showCumulative
    ? showWeekly
      ? intl.formatMessage({ defaultMessage: "kumulativno tjedno", description: "accounting-title-cumulative-weekly" })
      : intl.formatMessage({ defaultMessage: "kumulativno mjesečno", description: "accounting-title-cumulative-monthly" })
    : showWeekly
      ? intl.formatMessage({ defaultMessage: "tjedno", description: "accounting-title-weekly" })
      : intl.formatMessage({ defaultMessage: "mjesečno", description: "accounting-title-monthly" })
  return pageTitle ? `${pageTitle} - ${view}` : pageTitle
}

const projectsButtonText = <FormattedMessage
  description="myaccounting-projects-button"
  defaultMessage="Projekti"
/>

const usersButtonText = <FormattedMessage
  description="myaccounting-users-button"
  defaultMessage="Korisnici"
/>


const get_past_12_months = () => {
  const today = new Date()

  const year = today.getFullYear()
  const month = today.getMonth()

  let dates = []

  for (var i=month+2; i <= 12; i++) {
    if (i.toString().length == 1)
      dates.push(`0${i}/${year-1}`)

    else
      dates.push(`${i}/${year-1}`)
  }

  for (var j=1; j<= month + 1; j++) {
    if (j.toString().length == 1)
      dates.push(`0${j}/${year}`)

    else
      dates.push(`${j}/${year}`)
  }

  return dates
}


const IsLead = () => {
  const { userDetails } = useContext(AuthContext);

  if (userDetails && "userproject_set" in userDetails)
    return userDetails.userproject_set.map(item => item.role.name).includes("lead")

  else
    return false
}


const Navigation = () => {
  const activeBgColor = '#6C757D';

  return (
    <Nav tabs id="hzsi-navlinks" className="d-flex sticky-top">
      <Nav.Item key='project-accounting' className='ms-3 mt-1'>
        <NavLink
          style={({isActive}) => isActive ? {'backgroundColor': activeBgColor} : {}}
          className={({isActive}) => isActive ? "nav-link rounded-top active text-white" : "nav-link text-dark"}
          to='/ui/project-accounting'
        >
          <FormattedMessage
            description="project-lead-accounting"
            defaultMessage="Voditelj - projekti"
          />
        </NavLink>
      </Nav.Item>
      <Nav.Item key='project-users-accounting' className='ms-3 mt-1'>
        <NavLink
          style={({isActive}) => isActive ? {'backgroundColor': activeBgColor} : {}}
          className={({isActive}) => isActive ? "nav-link active rounded-top text-white" : "nav-link text-dark"}
          to='/ui/project-users-accounting'
        >
          <FormattedMessage
            description="project-lead-accounting"
            defaultMessage="Voditelj - korisnici"
          />
        </NavLink>
      </Nav.Item>
      <Nav.Item key="personal-accounting" className="mt-1">
        <NavLink
          style={({isActive}) => isActive ? {'backgroundColor': activeBgColor} : {}}
          className={({isActive}) => isActive ? "nav-link active rounded-top text-white" : "nav-link text-dark"}
          to='/ui/my-accounting'
        >
          <FormattedMessage
            description="project-my-accounting"
            defaultMessage="Osobna potrošnja"
          />
        </NavLink>
      </Nav.Item>
    </Nav>
  )
}


const getColor = (entity, listEntities) => {
  if (entity == "total_project_usage")
    return colors[listEntities.length]

  else
    return colors[listEntities.indexOf(entity)]
}


const Legend = ({ entities, subset, mapping}) => {
  return (
    <Row className="mt-3">
      <Col md={3}></Col>
      <Col md={6} className="d-flex align-items-center justify-content-center">
        <div>
          {
            subset.length > 0 ?
              subset.map((item) => (
                <p key={ item }>
                  <FontAwesomeIcon
                    icon={ faSquare }
                    key={ item }
                    className="mt-1"
                    color={ getColor(item, entities) }
                  />
                  { " " }{ mapping && item in mapping ? `${mapping[item]} (${item})` : item }
                </p>
              ))
            :
              entities.map((item) => (
                <p key={ item }>
                  <FontAwesomeIcon
                    icon={ faSquare }
                    key={ item }
                    className="mt-1"
                    color={ getColor(item, entities) }
                  />
                  { " " }{ mapping && item in mapping ? `${mapping[item]} (${item})` : item }
                </p>
              ))
          }
        </div>
      </Col>
    </Row>
  )
}


const UsageBarChart = ({ data, entities, listEntities, stackId, timeKey = "month" }) => {
  return (
    <div style={{ width: "100%", height: 300 }}>
      <ResponsiveContainer width="100%" height="100%">
        <BarChart
          data={ data }
          margin={{
            top: 5,
            right: 30,
            left: 20,
            bottom: 5
          }}
        >
          <CartesianGrid strokeDasharray="3 3" />
          <Tooltip />
          <XAxis dataKey={ timeKey } />
          <YAxis padding={{ top: 10 }} />
          {
            entities.map((item, index) =>
              (index === entities.length - 1) ?
                <Bar
                  key={ item }
                  dataKey={ item }
                  stackId={ stackId }
                  label={timeKey === "week" ? false : {
                    position: "top",
                    fontSize: 11,
                    fill: "#666"
                  }}
                  fill={ getColor(item, listEntities) }
                />
              :
                <Bar
                  key={ item }
                  dataKey={ item }
                  stackId={ stackId }
                  fill={ getColor(item, listEntities) }
                />
            )
          }
        </BarChart>
      </ResponsiveContainer>
    </div>
  )
}


const filterTime = ( data = [], selectedYear, useDefaultTimeRange ) => {
  let result = data
  if (selectedYear) {
    result = data.filter((item) => {
      return item.month.endsWith(selectedYear)
    })
  }

  if (useDefaultTimeRange) {
    result = data.filter((item) => {
      return get_past_12_months().includes(item.month)
    })
  }
  return result
}


const storageByPeriod = (rows, field, weekly) => {
  const months = new Map()
  const sortedRows = [...rows].sort((a, b) => a.date.localeCompare(b.date))
  // Storage is a snapshot: keep the last available value, including zero.
  sortedRows.forEach(row => {
    if (row[field] != null) {
      if (weekly) {
        const start = new Date(`${row.date}T00:00:00Z`)
        start.setUTCDate(start.getUTCDate() - (start.getUTCDay() + 6) % 7)
        const week = start.toISOString().substring(0, 10)
        months.set(week, { week, month: `${week.substring(5, 7)}/${week.substring(0, 4)}`, [field]: row[field] })
      } else {
        months.set(row.month, { month: row.month, [field]: row[field] })
      }
    }
  })
  return Array.from(months.values())
}


const StorageGraphs = ({ storage, selectedYear, useDefaultTimeRange, weekly = false }) => {
  const intl = useIntl()
  const metrics = [
    {
      field: "storage_user_mb",
      label: intl.formatMessage({ defaultMessage: "Zauzeće pohrane (GB)", description: "accounting-storage-gb" }),
      unit: "GB",
      divisor: 1024
    },
    {
      field: "storage_user_nfiles",
      label: intl.formatMessage({ defaultMessage: "Broj datoteka", description: "accounting-storage-nfiles" }),
      unit: undefined
    }
  ]
  const formatValue = (value, unit) => intl.formatNumber(value, { maximumFractionDigits: unit ? 2 : 0 })
  const resourceNames = { supek: "Supek", cloud: "Vrančić", padobran: "Padobran", jupyter: "Jupyter", galaxy: "Galaxy" }

  return (
    <>
      <p className="text-muted mt-3">
        <FormattedMessage
          defaultMessage="Korisnička pohrana: posljednja dostupna snimka u odabranom razdoblju. Tjedni počinju ponedjeljkom. Prikaz je neovisan o odabiru projekata i kumulativnom prikazu."
          description="accounting-storage-snapshots"
        />
      </p>
      { Object.entries(storage).map(([resource, rows]) => metrics.map(({ field, label, unit, divisor = 1 }) => (
        rows.some(row => row[field] != null) &&
          <Row key={ `${resource}-${field}` } className="mb-4">
            <h4>{ resourceNames[resource] || resource } — { label }</h4>
            <div style={{ width: "100%", height: 300 }}>
              <ResponsiveContainer width="100%" height="100%">
                <BarChart
                  data={ filterTime(storageByPeriod(rows, field, weekly), selectedYear, useDefaultTimeRange).map(row => (
                    { ...row, [field]: row[field] / divisor }
                  )) }
                  margin={{ top: 10, right: 30, left: 30, bottom: 5 }}
                >
                  <CartesianGrid strokeDasharray="3 3" />
                  <XAxis dataKey={ weekly ? "week" : "month" } minTickGap={ 30 } />
                  <YAxis
                    domain={ [0, "auto"] }
                    padding={{ top: 10 }}
                    tickFormatter={ value => intl.formatNumber(value, { notation: "compact" }) }
                  />
                  <Tooltip formatter={ value => unit ? `${formatValue(value, unit)} ${unit}` : formatValue(value, unit) } />
                  <Bar
                    dataKey={ field }
                    name={ label }
                    fill="#12436D"
                    label={weekly ? false : { position: "top", fontSize: 11, fill: "#666", formatter: value => formatValue(value, unit) }}
                  />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </Row>
      ))) }
    </>
  )
}


const newestFirst = items => [...items].sort((a, b) =>
  String(b).localeCompare(String(a), undefined, { numeric: true })
)


const SelectYearButton = ({ years, isOpenYear, setIsOpenYear, selectedYear, setSelectedYear, useDefaultTimeRange, setUseDefaultTimeRange }) => {
  return (
    <Dropdown
      show={ isOpenYear }
      className="me-2"
      onToggle={ () => setIsOpenYear(!isOpenYear) }
    >
      <Dropdown.Toggle variant="secondary">
        <FormattedMessage
          description="myaccounting-year-dropdown"
          defaultMessage="Godine"
        />
      </Dropdown.Toggle>
      <Dropdown.Menu>
        {
          newestFirst(years).map((year) =>
            <Dropdown.Item
              key={ year }
              onClick={ () => {
                setSelectedYear(year)
                setUseDefaultTimeRange(false)
                setIsOpenYear(!isOpenYear)
              }}
              style={{
                backgroundColor: year == selectedYear ? "#e8e9ea" : "white"
              }}
            >
              { year }
            </Dropdown.Item>
          )
        }
        <Dropdown.Item
          key="default"
          onClick={ () => {
            setSelectedYear(undefined)
            setUseDefaultTimeRange(true)
            setIsOpenYear(!isOpenYear)
          }}
          style={{
            backgroundColor: useDefaultTimeRange ? "#e8e9ea" : "white"
          }}
        >
          <FormattedMessage
            description="myaccounting-year-default"
            defaultMessage="Prikaži zadnjih 12 mjeseci"
          />
        </Dropdown.Item>
        <Dropdown.Item
          key="show-all"
          onClick={ () => {
            setSelectedYear(undefined)
            setUseDefaultTimeRange(false)
            setIsOpenYear(!isOpenYear)
          }}
          style={{
            backgroundColor: !selectedYear && !useDefaultTimeRange ? "#e8e9ea" : "white"
          }}
        >
          <FormattedMessage
            description="myaccounting-year-showall"
            defaultMessage="Prikaži sve"
          />
        </Dropdown.Item>
      </Dropdown.Menu>
    </Dropdown>
  )
}


const SelectProjectButton = ({ projects, subsetProjects, isOpen, setIsOpen, onSelect, intl, projectsMapping }) => {
  return (
    <Dropdown
      show={ isOpen }
      className="me-2"
      onToggle={ () => setIsOpen(!isOpen) }
    >
      <Dropdown.Toggle variant="secondary">
        { projectsButtonText }
      </Dropdown.Toggle>
      <Dropdown.Menu>
        {
          newestFirst(projects).map((project, index) =>
            <Dropdown.Item
              key={ project }
            >
              <OverlayTrigger
                placement="left"
                overlay={<BsTooltip>{ projectsMapping[project] }</BsTooltip>}
              >
                <span className="d-flex justify-content-left flex-row">
                  <Form.Check
                    type="checkbox"
                    className="mr-1"
                    checked={ subsetProjects.indexOf(project) >= 0 }
                    onClick={ () => onSelect(project) }
                    label={ project }
                  />
                  <MiniButton
                    color="light"
                    onClick={(e) => copyToClipboard(
                      e, project,
                      intl.formatMessage({
                        defaultMessage: "Šifra projekta kopirana u međuspremnik",
                        description: "memberships-clipboard-ok"
                      }),
                      intl.formatMessage({
                        defaultMessage: "Greška prilikom kopiranja šifre projekta u međuspremnik",
                        description: "memberships-clipboard-fail"
                      }),
                      "id-request"
                    )}
                  >
                    <FontAwesomeIcon size="xs" icon={faCopy} />
                  </MiniButton>
                </span>
              </OverlayTrigger>
            </Dropdown.Item>
          )
        }
      </Dropdown.Menu>
    </Dropdown>
  )
}


const AccountingSpinner = ({ pageTitle }) => (
  <>
    <PageTitle pageTitle={ pageTitle } />
    {
      IsLead() &&
        <Row className="mb-3">
          <Col md={ 6 } className="border-bottom border-opacity-25">
            <Navigation />
          </Col>
        </Row>
    }
    <Card.Body className="mb-1 bg-white">
      <Row>
        <Col className="d-flex justify-content-center align-items-center p-5">
          <Spinner
            animation="border"
            style={{
              height: '25rem',
              width: '25rem',
              borderColor: '#b04c46',
              borderRightColor: 'transparent'
            }}
          />
        </Col>
      </Row>
    </Card.Body>
  </>
)


export const MyAccounting = () => {
  const pageTitle = usePageTitle(location)
  const { userDetails } = useContext(AuthContext);
  const [padobranProjects, setPadobranProjects] = useState([])
  const [supekCPUProjects, setSupekCPUProjects] = useState([])
  const [supekGPUProjects, setSupekGPUProjects] = useState([])
  const [galaxyProjects, setGalaxyProjects] = useState([])
  const [jupyterCPUProjects, setJupyterCPUProjects] = useState([])
  const [jupyterGPUProjects, setJupyterGPUProjects] = useState([])
  const [showCumulative, setShowCumulative] = useState(false)
  const [showWeekly, setShowWeekly] = useState(false)
  const mode = showWeekly ? (showCumulative ? "weekly_cumulative" : "weekly") : (showCumulative ? "cumulative" : "monthly")
  const [listProjects, setListProjects] = useState([])
  const [subsetOfProjects, setSubsetOfProjects] = useState([])
  const [isOpen, setIsOpen] = useState(false)
  const [years, setYears] = useState([])
  const [selectedYear, setSelectedYear] = useState(undefined)
  const [useDefaultTimeRange, setUseDefaultTimeRange] = useState(true)
  const [isOpenYear, setIsOpenYear] = useState(false)
  const [ projectsMapping, setProjectsMapping ] = useState(new Object())
  const [ popoverOpen, setPopoverOpen ] = useState(false)

  const intl = useIntl()
  const displayTitle = accountingPageTitle(pageTitle, intl, showCumulative, showWeekly)
  let navigate = useNavigate()

  const { status, data, error } = useQuery({
    queryKey: ["graph-data", userDetails.username],
    queryFn: () => fetchAccountingData()
  })

  useEffect(() => {
    if (status === 'error' && error.message.includes('403'))
      navigate(defaultUnAuthnRedirect)
  }, [status])

  const onProjectSelect = (selected) => {
    let index = subsetOfProjects.indexOf(selected)
    if (index < 0) {
      subsetOfProjects.push(selected)
    } else {
      subsetOfProjects.splice(index, 1)
    }

    setSubsetOfProjects([...subsetOfProjects])
  }

  useEffect(() => {
    if (status == "success" && data) {
      const projects = new Set()
      const availableYears = new Set()
      const charts = [
        ["supek", "cpuh", setSupekCPUProjects],
        ["supek", "gpuh", setSupekGPUProjects],
        ["padobran", "cpuh", setPadobranProjects],
        ["galaxy", "cpuh", setGalaxyProjects],
        ["jupyter", "cpuh", setJupyterCPUProjects],
        ["jupyter", "gpuh", setJupyterGPUProjects]
      ]
      charts.forEach(([resource, metric, setProjects]) => {
        const rows = data[resource]?.[mode]?.[metric] || []
        const entities = new Set(rows.flatMap(row => Object.keys(row)))
        entities.delete("month")
        entities.delete("week")
        entities.forEach(project => projects.add(project))
        rows.forEach(row => availableYears.add(row.month.substring(3)))
        setProjects(Array.from(entities).filter(project =>
          subsetOfProjects.length === 0 || subsetOfProjects.includes(project)
        ).sort())
      })
      Object.values(data.storage || {}).forEach(rows => {
        ["storage_user_mb", "storage_user_nfiles"].forEach(field => {
          storageByPeriod(rows, field, showWeekly).forEach(row => availableYears.add(row.month.substring(3)))
        })
      })
      setListProjects(Array.from(projects).sort())
      setYears(Array.from(availableYears).sort())
      setProjectsMapping(data.projects_mapping || {})
    }
  }, [status, data, subsetOfProjects, mode, showWeekly])

  if (error) {
    toast.error(
      <span className="font-monospace">
        { error.message }
      </span>, {
        theme: "colored",
        toastId: "accounting-record-error",
        autoClose: 2500,
        delay: 1000
      }
    )
  }

  if (status === "success") {
    if (data) {
      let groups = []

      if (supekCPUProjects.length > 0)
        groups.push(
          <Row>
            <h4>Supek CPUH</h4>
            <UsageBarChart
              data={
                "supek" in data ?
                  filterTime(data["supek"][mode]?.["cpuh"], selectedYear, useDefaultTimeRange)
                :
                  []
              }
              entities={ supekCPUProjects }
              listEntities={ listProjects }
              timeKey={ showWeekly ? "week" : "month" }
              stackId="supek-cpuh"
            />
          </Row>
        )

      if (supekGPUProjects.length > 0)
        groups.push(
          <Row>
            <h4>Supek GPUH</h4>
            <UsageBarChart
              data={
                "supek" in data ?
                  filterTime(data["supek"][mode]?.["gpuh"], selectedYear, useDefaultTimeRange)
                :
                  []
              }
              entities={ supekGPUProjects }
              listEntities={ listProjects }
              timeKey={ showWeekly ? "week" : "month" }
              stackId="supek-gpuh"
            />
          </Row>
        )

      if (padobranProjects.length > 0)
        groups.push(
          <Row>
            <h4>Padobran CPUH</h4>
            <UsageBarChart
              data={
                "padobran" in data ?
                  filterTime(data["padobran"][mode]?.["cpuh"], selectedYear, useDefaultTimeRange)
                :
                  []
              }
              entities={ padobranProjects }
              listEntities={ listProjects }
              timeKey={ showWeekly ? "week" : "month" }
              stackId="padobran"
            />
          </Row>
        )

      if (galaxyProjects.length > 0)
        groups.push(
          <Row>
            <h4>Galaxy CPUH</h4>
            <UsageBarChart
              data={
                "galaxy" in data ?
                  filterTime(data["galaxy"][mode]?.["cpuh"], selectedYear, useDefaultTimeRange)
                :
                []
              }
              entities={ galaxyProjects }
              listEntities={ listProjects }
              timeKey={ showWeekly ? "week" : "month" }
              stackId="galaxy"
            />
          </Row>
        )

      if (jupyterCPUProjects.length > 0)
        groups.push(
          <Row>
            <h4>Jupyter CPUH</h4>
            <UsageBarChart
              data={
                "jupyter" in data ?
                  filterTime(data["jupyter"][mode]?.["cpuh"], selectedYear, useDefaultTimeRange)
                :
                  []
              }
              entities={ jupyterCPUProjects }
              listEntities={ listProjects }
              timeKey={ showWeekly ? "week" : "month" }
              stackId="jupyter-cpuh"
            />
          </Row>
        )

      if (jupyterGPUProjects.length > 0)
        groups.push(
          <Row>
            <h4>Jupyter GPUH</h4>
            <UsageBarChart
              data={
                "jupyter" in data ?
                  filterTime(data["jupyter"][mode]?.["gpuh"], selectedYear, useDefaultTimeRange)
                :
                  []
              }
              entities={ jupyterGPUProjects }
              listEntities={ listProjects }
              timeKey={ showWeekly ? "week" : "month" }
              stackId="jupyter-gpuh"
            />
          </Row>
        )

      if (Object.values(data.storage || {}).some(rows => rows.length > 0))
        groups.push(
          <StorageGraphs
            key="storage"
            storage={ data.storage }
            weekly={ showWeekly }
            selectedYear={ selectedYear }
            useDefaultTimeRange={ useDefaultTimeRange }
          />
        )

      if (groups.length === 0 && Object.keys(data).some(key => key !== "storage" && key !== "projects_mapping"))
        groups.push(
          <Row key="empty-period" className="my-3">
            <Col className="text-center text-muted p-3">
              <FormattedMessage
                description="myaccounting-emptygraphs"
                defaultMessage="Nema zabilježenog iskorištenja resursa"
              />
            </Col>
          </Row>
        )

      if (groups.length == 0)
        return (
          <>
            <Row>
              <PageTitle pageTitle={ displayTitle } />
            </Row>
            {
              IsLead() &&
                <Row className="mb-3">
                  <Col md={ 6 } className="border-bottom border-opacity-25">
                    <Navigation />
                  </Col>
                </Row>
            }
            <Row className="mt-3 mb-3">
              <Col className="d-flex align-items-center justify-content-center shadow-sm bg-light border border-danger rounded text-muted text-center p-3 fs-3" style={{height: '400px'}} md={{offset: 1, span: 10}}>
                <FormattedMessage
                  description="myaccounting-emptygraphs"
                  defaultMessage="Nema zabilježenog iskorištenja resursa"
                />
              </Col>
            </Row>
          </>
        )
      else
        return (
          <>
            <Row>
              <PageTitle pageTitle={ displayTitle }>
                <ButtonGroup
                  className="d-flex align-items-center justify-content-between"
                >
                  <Form.Select
                    className="me-2 w-auto"
                    aria-label={ intl.formatMessage({ defaultMessage: "Razdoblje prikaza", description: "accounting-period-label" }) }
                    value={ showWeekly ? "weekly" : "monthly" }
                    onChange={ event => setShowWeekly(event.target.value === "weekly") }
                  >
                    <option value="monthly">{ intl.formatMessage({ defaultMessage: "Mjesečno", description: "accounting-period-monthly" }) }</option>
                    <option value="weekly">{ intl.formatMessage({ defaultMessage: "Tjedno", description: "accounting-period-weekly" }) }</option>
                  </Form.Select>
                  { listProjects.length > 0 && <Button
                    variant={ showCumulative ? "secondary" : "outline-secondary" }
                    active={ showCumulative }
                    aria-pressed={ showCumulative }
                    className="me-2 rounded"
                    onClick={ () => setShowCumulative(!showCumulative) }
                  >
                    { cumulativeDisplay }
                  </Button> }
                  <SelectYearButton
                    years={ years }
                    isOpenYear={ isOpenYear }
                    setIsOpenYear={ setIsOpenYear }
                    selectedYear={ selectedYear }
                    setSelectedYear={ setSelectedYear }
                    useDefaultTimeRange={ useDefaultTimeRange }
                    setUseDefaultTimeRange={ setUseDefaultTimeRange }
                  />
                  { listProjects.length > 0 && <SelectProjectButton
                    projects={ listProjects }
                    subsetProjects={ subsetOfProjects }
                    isOpen={ isOpen }
                    setIsOpen={ setIsOpen }
                    onSelect={ onProjectSelect }
                    popoverOpen={ popoverOpen }
                    setPopoverOpen={ setPopoverOpen }
                    intl={ intl }
                    projectsMapping={ projectsMapping }
                  /> }
                </ButtonGroup>
              </PageTitle>
            </Row>
            {
              IsLead() &&
              <Row className="mb-3">
                <Col md={ 6 } className="border-bottom border-opacity-25">
                  <Navigation />
                </Col>
              </Row>
            }
            {
              groups.map(row => row)
            }
            <Legend
              entities={ listProjects }
              subset={ subsetOfProjects }
              mapping={ projectsMapping }
            />
          </>
        )
    }
  } else {
    return (
      <AccountingSpinner pageTitle={ displayTitle } />
    )
  }
}


export const ProjectUsersAccounting = () => {
  const pageTitle = usePageTitle(location)
  const { userDetails } = useContext(AuthContext);
  const [ years, setYears ] = useState([])
  const [ selectedYear, setSelectedYear ] = useState(undefined)
  const [ isOpenYear, setIsOpenYear ] = useState(false)
  const [ useDefaultTimeRange, setUseDefaultTimeRange ] = useState(true)
  const [ showCumulative, setShowCumulative ] = useState(false)
  const [ isOpen, setIsOpen ] = useState(false)
  const [ isOpenUsers, setIsOpenUsers ] = useState(false)
  const [ listProjects, setListProjects ] = useState([])
  const [ selectedProject, setSelectedProject ] = useState(undefined)
  const [ subsetUsers, setSubsetUsers ] = useState([])
  const [ listUsers, setListUsers ] = useState(new Object())
  const [ padobran, setPadobran ] = useState(new Object())
  const [ supekCPU, setSupekCPU ] = useState(new Object())
  const [ supekGPU, setSupekGPU ] = useState(new Object())
  const [ vrancicCPU, setVrancicCPU ] = useState(new Object())
  const [ vrancicGPU, setVrancicGPU ] = useState(new Object())
  const [ projectsMapping, setProjectsMapping ] = useState(new Object())

  const intl = useIntl()
  const displayTitle = accountingPageTitle(pageTitle, intl, showCumulative)
  let navigate = useNavigate()

  const { status, data, error } = useQuery({
    queryKey: ["lead-project-users-data", userDetails.username],
    queryFn: () => fetchProjectUserAccountingData()
  })

  useEffect(() => {
    if (status === 'error' && error.message.includes('403'))
      navigate(defaultUnAuthnRedirect)
  }, [status, selectedProject])

  const onUserSelect = (selected) => {
    let index = subsetUsers.indexOf(selected)

    if (index < 0) {
      subsetUsers.push(selected)
    } else {
      subsetUsers.splice(index, 1)
    }

    setSubsetUsers([...subsetUsers])
  }

  useEffect(() => {
    if (status == "success" && data) {
      let _listProjects = newestFirst(Object.keys(data).filter(key => key !== "projects_mapping"))
      if (!selectedProject)
        setSelectedProject(_listProjects[0])

      let _years = new Set()
      for (let index = 0; index <= _listProjects.length; index++) {
        let project = _listProjects[index]
        let _supekCPUsers = new Set()
        let _supekGPUsers = new Set()
        let _padobranUsers = new Set()
        let _vrancicCPUsers = new Set()
        let _vrancicGPUsers = new Set()
        let _supekCPU = supekCPU
        let _supekGPU = supekGPU
        let _padobran = padobran
        let _vrancicCPU = vrancicCPU
        let _vrancicGPU = vrancicGPU
        let _listUsers = listUsers
        if (project in data && "supek" in data[project]) {
          if ("cpuh" in data[project]["supek"][`${showCumulative ? "cumulative" : "monthly"}`]) {
            _supekCPUsers = new Set(data[project]["supek"][`${showCumulative ? "cumulative" : "monthly"}`]["cpuh"].map(item => Object.keys(item)).flat())
            _supekCPUsers.delete("month")
            _years = new Set([..._years, ...data[project]["supek"][`${showCumulative ? "cumulative" : "monthly"}`]["cpuh"].map(item => item["month"].substring(3))])
            if (subsetUsers.length > 0)
              _supekCPU[project] = [..._supekCPUsers].filter(user => subsetUsers.indexOf(user) >= 0).sort()

            else
              _supekCPU[project] = Array.from(_supekCPUsers).sort()

            setSupekCPU(_supekCPU)
          }
          if ("gpuh" in data[project]["supek"][`${showCumulative ? "cumulative" : "monthly"}`]) {
            _supekGPUsers = new Set(data[project]["supek"][`${showCumulative ? "cumulative" : "monthly"}`]["gpuh"].map(item => Object.keys(item)).flat())
            _supekGPUsers.delete("month")
            _years = new Set([..._years, ...data[project]["supek"][`${showCumulative ? "cumulative" : "monthly"}`]["gpuh"].map(item => item["month"].substring(3))])
            if (subsetUsers.length > 0)
              _supekGPU[project] = [..._supekGPUsers].filter(user => subsetUsers.indexOf(user) >= 0).sort()

            else
              _supekGPU[project] = Array.from(_supekGPUsers).sort()

            setSupekGPU(_supekGPU)
          }
        }
        if (project in data && "padobran" in data[project]) {
          _padobranUsers = new Set(data[project]["padobran"][`${showCumulative ? "cumulative" : "monthly"}`]["cpuh"].map(item => Object.keys(item)).flat())
          _years = new Set([..._years, ...data[project]["padobran"][`${showCumulative ? "cumulative" : "monthly"}`]["cpuh"].map(item => item["month"].substring(3))])
          _padobranUsers.delete("month")
          if (subsetUsers.length > 0)
            _padobran[project] = [..._padobranUsers].filter(user => subsetUsers.indexOf(user) >= 0).sort()
          else
            _padobran[project] = Array.from(_padobranUsers).sort()
          setPadobran(_padobran)
        }
        if (project in data && "cloud" in data[project]) {
          if ("cpuh" in data[project]["cloud"][`${showCumulative ? "cumulative" : "monthly"}`]) {
            _vrancicCPUsers = new Set(data[project]["cloud"][`${showCumulative ? "cumulative" : "monthly"}`]["cpuh"].map(item => Object.keys(item)).flat())
            _years = new Set([..._years, ...data[project]["cloud"][`${showCumulative ? "cumulative" : "monthly"}`]["cpuh"].map(item => item["month"].substring(3))])
            _vrancicCPUsers.delete("month")

            if (subsetUsers.length > 0)
              _vrancicCPU[project] = [..._vrancicCPUsers].filter(user => subsetUsers.indexOf(user) >= 0).sort()

            else
              _vrancicCPU[project] = Array.from(_vrancicCPUsers).sort()

            setVrancicCPU(_vrancicCPU)
          }
          if ("gpuh" in data[project]["cloud"][`${showCumulative ? "cumulative" : "monthly"}`]) {
            _vrancicGPUsers = new Set(data[project]["cloud"][`${showCumulative ? "cumulative" : "monthly"}`]["gpuh"].map(item => Object.keys(item)).flat())
            _years = new Set([..._years, ...data[project]["cloud"][`${showCumulative ? "cumulative" : "monthly"}`]["gpuh"].map(item => item["month"].substring(3))])
            _vrancicGPUsers.delete("month")
            if (subsetUsers.length > 0)
              _vrancicGPU[project] = [..._vrancicGPUsers].filter(user => subsetUsers.indexOf(user) >= 0).sort()

            else
              _vrancicGPU[project] = Array.from(_vrancicGPUsers).sort()
            }
            setVrancicGPU(_vrancicGPU)
          }
        let _allUsers = Array.from(new Set([ ..._supekCPUsers, ..._supekGPUsers, ..._padobranUsers, ..._vrancicCPUsers, ..._vrancicGPUsers ])).sort()
        if (_allUsers.includes("total_project_usage"))
          _allUsers.splice(_allUsers.indexOf("total_project_usage"), 1)

        _listUsers[project] = _allUsers

        setListUsers(_listUsers)
        setProjectsMapping(data["projects_mapping"])
      }
      setYears(Array.from(_years))
      setListProjects(_listProjects)
    }
  }, [status, data, showCumulative, subsetUsers, selectedProject])

  if (error) {
    toast.error(
      <span className="font-monospace">
        { error.message }
      </span>, {
        theme: "colored",
        toastId: "accounting-record-error",
        autoClose: 2500,
        delay: 1000
      }
    )
  }

  const ProjectButton = () => (
    <Dropdown
      show={ isOpen }
      className="ml-2"
      onToggle={ () => setIsOpen(!isOpen) }
    >
      <Dropdown.Toggle variant="secondary">
        { projectsButtonText }
      </Dropdown.Toggle>
      <Dropdown.Menu>
        {
          newestFirst(listProjects).map((proj, index) =>
            <>
              <Dropdown.Item
                key={ proj }
                onClick={ () => {
                  setSelectedProject(proj)
                  setSubsetUsers([])
                }}
                style={{
                  backgroundColor: proj == selectedProject ? "#e8e9ea" : "white"
                }}
              >
                <OverlayTrigger
                  placement="left"
                  overlay={<BsTooltip>{ projectsMapping[proj] }</BsTooltip>}
                >
                  <span className="d-flex justify-content-left align-items-middle">
                    { proj }
                    <MiniButton
                      color="light"
                      onClick={(e) => copyToClipboard(
                        e, proj,
                        intl.formatMessage({
                          defaultMessage: "Šifra projekta kopirana u međuspremnik",
                          description: "memberships-clipboard-ok"
                        }),
                        intl.formatMessage({
                          defaultMessage: "Greška prilikom kopiranja šifre projekta u međuspremnik",
                          description: "memberships-clipboard-fail"
                        }),
                        "id-request"
                      )}
                    >
                      <FontAwesomeIcon size="xs" icon={faCopy} />
                    </MiniButton>
                  </span>
                </OverlayTrigger>
              </Dropdown.Item>
            </>
          )
        }
      </Dropdown.Menu>
    </Dropdown>
  )

  const UsersButton = () => (
    <Dropdown
      show={ isOpenUsers }
      className="me-2 rounded"
      onToggle={ () => setIsOpenUsers(!isOpenUsers) }
      hidden={ listUsers[selectedProject].length == 0 }
    >
      <Dropdown.Toggle variant="secondary">
        { usersButtonText }
      </Dropdown.Toggle>
      <Dropdown.Menu>
        {
          listUsers[selectedProject].map((user) =>
            <Dropdown.Item key={ user }>
              <Form.Check
                type="checkbox"
                className="mr-2"
                checked={ subsetUsers.indexOf(user) >= 0 }
                onClick={ () => onUserSelect(user) }
                label={ user }
              />
            </Dropdown.Item>
          )
        }
      </Dropdown.Menu>
    </Dropdown>

  )

  if (status === "success") {
    if (data) {
      let groups = []

      if (selectedProject in supekCPU && supekCPU[selectedProject].length > 0)
        groups.push(
          <Row>
            <h4>Supek CPUH</h4>
            <UsageBarChart
              data={
                filterTime(data[selectedProject]["supek"][`${showCumulative ? "cumulative" : "monthly"}`]["cpuh"], selectedYear, useDefaultTimeRange)
              }
              entities={ supekCPU[selectedProject] }
              listEntities={ listUsers[selectedProject] }
              stackId="supek-cpuh"
            />
          </Row>
        )

      if (selectedProject in supekGPU && supekGPU[selectedProject].length > 0)
        groups.push(
          <Row>
            <h4>Supek GPUH</h4>
            <UsageBarChart
              data={ filterTime(data[selectedProject]["supek"][`${showCumulative ? "cumulative" : "monthly"}`]["gpuh"], selectedYear, useDefaultTimeRange) }
              entities={ supekGPU[selectedProject] }
              listEntities={ listUsers[selectedProject] }
              stackId="supek-gpuh"
            />
          </Row>
        )

      if (selectedProject in padobran && padobran[selectedProject].length > 0)
        groups.push(
          <Row>
            <h4>Padobran</h4>
            <UsageBarChart
              data={ filterTime(data[selectedProject]["padobran"][`${showCumulative ? "cumulative" : "monthly"}`]["cpuh"], selectedYear, useDefaultTimeRange) }
              entities={ padobran[selectedProject] }
              listEntities={ listUsers[selectedProject] }
              stackId="padobran"
            />
          </Row>
        )

      if (selectedProject in vrancicCPU && vrancicCPU[selectedProject].length > 0)
        groups.push(
          <Row>
            <h4>Vrančić CPUH</h4>
            <UsageBarChart
              data={ filterTime(data[selectedProject]["cloud"][`${showCumulative ? "cumulative" : "monthly"}`]["cpuh"], selectedYear, useDefaultTimeRange) }
              entities={ vrancicCPU[selectedProject] }
              listEntities={ listUsers[selectedProject] }
              stackId="vrancic-cpuh"
            />
          </Row>
        )

      if (selectedProject in vrancicGPU && vrancicGPU[selectedProject].length > 0)
        groups.push(
          <Row>
            <h4>Vrančić GPUH</h4>
            <UsageBarChart
              data={ filterTime(data[selectedProject]["cloud"][`${showCumulative ? "cumulative" : "monthly"}`]["gpuh"], selectedYear, useDefaultTimeRange) }
              entities={ vrancicGPU[selectedProject] }
              listEntities={ listUsers[selectedProject] }
              stackId="vrancic-gpuh"
            />
          </Row>
        )

      if ( groups.length == 0 )
        return (
          <>
            <Row>
              <PageTitle pageTitle={ displayTitle }>
                <ButtonGroup
                  className="d-flex align-items-center justify-content-between"
                >
                  {
                    selectedProject in listUsers && listUsers[selectedProject].length > 0 &&
                      <UsersButton />
                  }
                  <SelectYearButton
                    years={ years }
                    isOpenYear={ isOpenYear }
                    setIsOpenYear={ setIsOpenYear }
                    selectedYear={ selectedYear }
                    setSelectedYear={ setSelectedYear }
                    useDefaultTimeRange={ useDefaultTimeRange }
                    setUseDefaultTimeRange={ setUseDefaultTimeRange }
                  />
                  <ProjectButton />
                </ButtonGroup>
              </PageTitle>
            </Row>
            {
              IsLead() &&
                <Row className="mb-3">
                  <Col md={ 6 } className="border-bottom border-opacity-25">
                    <Navigation />
                  </Col>
                  {
                    selectedProject &&
                      <Col md={ 6 } className="border-bottom border-opacity-25">
                        { projectsMapping[selectedProject] }
                      </Col>
                  }
                </Row>
            }
            <Row className="mt-3 mb-3">
              <Col className="d-flex align-items-center justify-content-center shadow-sm bg-light border border-danger rounded text-muted text-center p-3 fs-3" style={{height: '400px'}} md={{offset: 1, span: 10}}>
                <FormattedMessage
                  description="myaccounting-emptygraphs"
                  defaultMessage="Nema zabilježenog iskorištenja resursa"
                />
              </Col>
            </Row>
          </>
        )

      else
        return (
          <>
            <Row>
              <PageTitle pageTitle={ displayTitle }>
                <ButtonGroup
                  className="d-flex align-items-center justify-content-between"
                >
                  <Button
                    variant={ showCumulative ? "secondary" : "outline-secondary" }
                    active={ showCumulative }
                    aria-pressed={ showCumulative }
                    className="me-2 rounded"
                    onClick={ () => setShowCumulative(!showCumulative) }
                  >
                    { cumulativeDisplay }
                  </Button>
                  <UsersButton />
                  <SelectYearButton
                    years={ years }
                    isOpenYear={ isOpenYear }
                    setIsOpenYear={ setIsOpenYear }
                    selectedYear={ selectedYear }
                    setSelectedYear={ setSelectedYear }
                    useDefaultTimeRange={ useDefaultTimeRange }
                    setUseDefaultTimeRange={ setUseDefaultTimeRange }
                  />
                  <ProjectButton />
                </ButtonGroup>
              </PageTitle>
            </Row>
            {
              IsLead() &&
                <Row className="mb-3">
                  <Col md={ 6 } className="border-bottom border-opacity-25">
                    <Navigation />
                  </Col>
                  <Col md={ 2 }></Col>
                  {
                    selectedProject &&
                      <Col md={ 4 }>
                        <p className="text-sm-end text-muted">
                          { projectsMapping[selectedProject] }
                        </p>
                      </Col>
                  }
                </Row>
            }
            {
              groups.map(row => row)
            }
            <Legend
              entities={ listUsers[selectedProject] }
              subset={ subsetUsers }
              mapping={ projectsMapping }
            />
          </>
        )
    }
  } else
    return (
      <AccountingSpinner pageTitle={ displayTitle } />
    )
}


export const ProjectAccounting = () => {
  const pageTitle = usePageTitle(location)
  const { userDetails } = useContext(AuthContext);
  const [ years, setYears ] = useState([])
  const [ selectedYear, setSelectedYear ] = useState(undefined)
  const [ isOpenYear, setIsOpenYear ] = useState(false)
  const [ useDefaultTimeRange, setUseDefaultTimeRange ] = useState(true)
  const [ showCumulative, setShowCumulative ] = useState(false)
  const [ isOpen, setIsOpen ] = useState(false)
  const [ listProjects, setListProjects ] = useState([])
  const [ subsetProjects, setSubsetProjects ] = useState([])
  const [ padobran, setPadobran ] = useState(new Object())
  const [ supekCPU, setSupekCPU ] = useState(new Object())
  const [ supekGPU, setSupekGPU ] = useState(new Object())
  const [ vrancicCPU, setVrancicCPU ] = useState(new Object())
  const [ vrancicGPU, setVrancicGPU ] = useState(new Object())
  const [ projectsMapping, setProjectsMapping ] = useState(new Object())
  const [ popoverOpen, setPopoverOpen ] = useState(false)

  const intl = useIntl()
  const displayTitle = accountingPageTitle(pageTitle, intl, showCumulative)
  let navigate = useNavigate()

  const { status, data, error } = useQuery({
    queryKey: ["lead-project-data", userDetails.username],
    queryFn: () => fetchProjectAccountingData()
  })

  useEffect(() => {
    if (status === 'error' && error.message.includes('403'))
      navigate(defaultUnAuthnRedirect)
  }, [status])

  const onProjectSelect = (selected) => {
    let index = subsetProjects.indexOf(selected)

    if (index < 0) {
      subsetProjects.push(selected)
    } else {
      subsetProjects.splice(index, 1)
    }

    setSubsetProjects([...subsetProjects])
  }

  useEffect(() => {
    if (status == "success" && data) {
      let _supekCPU = new Set()
      let _supekGPU = new Set()
      let _years = new Set()
      let _padobran = new Set()
      let _cloudCPU = new Set()
      let _cloudGPU = new Set()
      if ("supek" in data) {
        if ("cpuh" in data["supek"][`${showCumulative ? "cumulative" : "monthly"}`]) {
          _supekCPU = new Set(data["supek"][`${showCumulative ? "cumulative" : "monthly"}`]["cpuh"].map(item => Object.keys(item)).flat())
          _supekCPU.delete("month")
          _years = new Set([ ..._years, ...data["supek"][`${showCumulative ? "cumulative" : "monthly"}`]["cpuh"].map(item => item["month"].substring(3)) ])
          if (subsetProjects.length > 0)
            setSupekCPU([..._supekCPU].filter(proj => subsetProjects.indexOf(proj) >= 0).sort())

          else
            setSupekCPU(Array.from(_supekCPU).sort())
        }

        if ("gpuh" in data["supek"][`${showCumulative ? "cumulative" : "monthly"}`]) {
          _supekGPU = new Set(data["supek"][`${showCumulative ? "cumulative" : "monthly"}`]["gpuh"].map(item => Object.keys(item)).flat())
          _supekGPU.delete("month")
          _years = new Set([ ..._years, ...data["supek"][`${showCumulative ? "cumulative" : "monthly"}`]["gpuh"].map(item => item["month"].substring(3)) ])
          if (subsetProjects.length > 0)
            setSupekGPU([..._supekGPU].filter(proj => subsetProjects.indexOf(proj) >= 0).sort())

          else
            setSupekGPU(Array.from(_supekGPU).sort())
        }
      }

      if ("padobran" in data) {
        _padobran = new Set(data["padobran"][`${showCumulative ? "cumulative" : "monthly"}`]["cpuh"].map(item => Object.keys(item)).flat())
        _padobran.delete("month")
        _years = new Set([ ..._years, ...data["padobran"][`${showCumulative ? "cumulative" : "monthly"}`]["cpuh"].map(item => item["month"].substring(3)) ])
        if (subsetProjects.length > 0)
          setPadobran([..._padobran].filter(proj => subsetProjects.indexOf(proj) >= 0).sort())

        else
          setPadobran(Array.from(_padobran).sort())
      }

      if ("cloud" in data) {
        if ("cpuh" in data["cloud"][`${showCumulative ? "cumulative" : "monthly"}`]) {
          _cloudCPU = new Set(data["cloud"][`${showCumulative ? "cumulative" : "monthly"}`]["cpuh"].map(item => Object.keys(item)).flat())
          _cloudCPU.delete("month")
          _years = new Set([ ..._years, ...data["cloud"][`${showCumulative ? "cumulative" : "monthly"}`]["cpuh"].map(item => item["month"].substring(3)) ])
          if (subsetProjects.length > 0)
            setVrancicCPU([..._cloudCPU].filter(proj => subsetProjects.indexOf(proj) >= 0).sort())

          else
            setVrancicCPU(Array.from(_cloudCPU).sort())
        }

        if ("gpuh" in data["cloud"][`${showCumulative ? "cumulative" : "monthly"}`]) {
          _cloudGPU = new Set(data["cloud"][`${showCumulative ? "cumulative" : "monthly"}`]["gpuh"].map(item => Object.keys(item)).flat())
          _cloudGPU.delete("month")
          _years = new Set([ ..._years, ...data["cloud"][`${showCumulative ? "cumulative" : "monthly"}`]["gpuh"].map(item => item["month"].substring(3)) ])
          if (subsetProjects.length > 0)
            setVrancicGPU([..._cloudGPU].filter(proj => subsetProjects.indexOf(proj) >= 0).sort())

          else
            setVrancicGPU(Array.from(_cloudGPU).sort())
        }
      }
      setListProjects(Array.from(new Set([..._supekCPU, ..._supekGPU, ..._padobran, ..._cloudCPU, ..._cloudGPU])).sort())
      setYears(Array.from(_years))
      setProjectsMapping(data["projects_mapping"])
    }
  }, [status, data, subsetProjects, showCumulative])

  if (error) {
    toast.error(
      <span className="font-monospace">
        { error.message }
      </span>, {
        theme: "colored",
        toastId: "accounting-record-error",
        autoClose: 2500,
        delay: 1000
      }
    )
  }

  if (status === "success") {
    if (data) {
      let groups = []

      if (supekCPU.length > 0)
        groups.push(
          <Row>
            <h4>Supek CPUH</h4>
            <UsageBarChart
              data={
                "supek" in data ?
                  filterTime(data["supek"][`${showCumulative ? "cumulative" : "monthly"}`]["cpuh"], selectedYear, useDefaultTimeRange)
                :
                  []
              }
              entities={ supekCPU }
              listEntities={ listProjects }
              stackId="supek-cpuh"
            />
          </Row>
        )

      if (supekGPU.length > 0)
        groups.push(
          <Row>
            <h4>Supek GPUH</h4>
            <UsageBarChart
              data={
                "supek" in data ?
                  filterTime(data["supek"][`${showCumulative ? "cumulative" : "monthly"}`]["gpuh"], selectedYear, useDefaultTimeRange)
                :
                 []
              }
              entities={ supekGPU }
              listEntities={ listProjects }
              stackId="supek-gpuh"
            />
          </Row>
        )

      if (padobran.length > 0)
        groups.push(
          <Row>
            <h4>Padobran</h4>
            <UsageBarChart
              data={
                "padobran" in data ?
                  filterTime(data["padobran"][`${showCumulative ? "cumulative" : "monthly"}`]["cpuh"], selectedYear, useDefaultTimeRange)
                :
                  []
              }
              entities={ padobran }
              listEntities={ listProjects }
              stackId="padobran"
            />
          </Row>
        )

      if (vrancicCPU.length > 0)
        groups.push(
          <Row>
            <h4>Vrančić CPUH</h4>
            <UsageBarChart
              data={
                "cloud" in data ?
                  filterTime(data["cloud"][`${showCumulative ? "cumulative" : "monthly"}`]["cpuh"], selectedYear, useDefaultTimeRange)
                :
                  []
              }
              entities={ vrancicCPU }
              listEntities={ listProjects }
              stackId="vrancic-cpuh"
            />
          </Row>
        )

      if (vrancicGPU.length > 0)
        groups.push(
          <Row>
            <h4>Vrančić GPUH</h4>
            <UsageBarChart
              data={
                "cloud" in data ?
                  filterTime(data["cloud"][`${showCumulative ? "cumulative" : "monthly"}`]["gpuh"], selectedYear, useDefaultTimeRange)
                :
                  []
              }
              entities={ vrancicGPU }
              listEntities={ listProjects }
              stackId="vrancic-gpuh"
            />
          </Row>
        )

      if ( groups.length == 0 )
        return (
          <>
            <Row>
              <PageTitle pageTitle={ displayTitle }>
                <ButtonGroup
                  className="d-flex align-items-center justify-content-between"
                >
                  <Button
                    variant={ showCumulative ? "secondary" : "outline-secondary" }
                    active={ showCumulative }
                    aria-pressed={ showCumulative }
                    className="me-2 rounded"
                    onClick={ () => setShowCumulative(!showCumulative) }
                  >
                    { cumulativeDisplay }
                  </Button>
                  <SelectYearButton
                    years={ years }
                    isOpenYear={ isOpenYear }
                    setIsOpenYear={ setIsOpenYear }
                    selectedYear={ selectedYear }
                    setSelectedYear={ setSelectedYear }
                    useDefaultTimeRange={ useDefaultTimeRange }
                    setUseDefaultTimeRange={ setUseDefaultTimeRange }
                  />
                  <SelectProjectButton
                    projects={ listProjects }
                    subsetProjects={ subsetProjects }
                    isOpen={ isOpen }
                    setIsOpen={ setIsOpen }
                    onSelect={ onProjectSelect }
                    popoverOpen={ popoverOpen }
                    setPopoverOpen={ setPopoverOpen }
                    intl={ intl }
                    projectsMapping={ projectsMapping }
                  />
                </ButtonGroup>
              </PageTitle>
            </Row>
            {
              IsLead() &&
                <Row className="mb-3">
                  <Col md={ 6 } className="border-bottom border-opacity-25">
                    <Navigation />
                  </Col>
                </Row>
            }
            <Row className="mt-3 mb-3">
              <Col className="d-flex align-items-center justify-content-center shadow-sm bg-light border border-danger rounded text-muted text-center p-3 fs-3" style={{height: '400px'}} md={{offset: 1, span: 10}}>
                <FormattedMessage
                  description="myaccounting-emptygraphs"
                  defaultMessage="Nema zabilježenog iskorištenja resursa"
                />
              </Col>
            </Row>
          </>
        )

      else
        return (
          <>
            <Row>
              <PageTitle pageTitle={ displayTitle }>
                <ButtonGroup
                  className="d-flex align-items-center justify-content-between"
                >
                  <Button
                    variant={ showCumulative ? "secondary" : "outline-secondary" }
                    active={ showCumulative }
                    aria-pressed={ showCumulative }
                    className="me-2 rounded"
                    onClick={ () => setShowCumulative(!showCumulative) }
                  >
                    { cumulativeDisplay }
                  </Button>
                  <SelectYearButton
                    years={ years }
                    isOpenYear={ isOpenYear }
                    setIsOpenYear={ setIsOpenYear }
                    selectedYear={ selectedYear }
                    setSelectedYear={ setSelectedYear }
                    useDefaultTimeRange={ useDefaultTimeRange }
                    setUseDefaultTimeRange={ setUseDefaultTimeRange }
                  />
                  <SelectProjectButton
                    projects={ listProjects }
                    subsetProjects={ subsetProjects }
                    isOpen={ isOpen }
                    setIsOpen={ setIsOpen }
                    onSelect={ onProjectSelect }
                    popoverOpen={ popoverOpen }
                    setPopoverOpen={ setPopoverOpen }
                    intl={ intl }
                    projectsMapping={ projectsMapping }
                  />
                </ButtonGroup>
              </PageTitle>
            </Row>
            {
              IsLead() &&
                <Row className="mb-3">
                  <Col md={ 6 } className="border-bottom border-opacity-25">
                    <Navigation />
                  </Col>
                </Row>
            }
            {
              groups.map(row => row)
            }
            <Legend
              entities={ listProjects }
              subset={ subsetProjects }
              mapping={ projectsMapping }
            />
          </>
        )
    }
  } else
    return (
      <AccountingSpinner pageTitle={ displayTitle } />
    )
}
