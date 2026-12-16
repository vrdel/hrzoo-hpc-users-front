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

const chartTooltipProps = {
  contentStyle: { backgroundColor: 'var(--bs-body-bg)', color: 'var(--bs-body-color)', borderColor: 'var(--bs-border-color)' },
  labelStyle: { color: 'var(--bs-body-color)' },
  cursor: { fill: 'var(--hzsi-chart-cursor)' }
}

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


const useIsProjectLeader = () => {
  const { userDetails } = useContext(AuthContext);
  return Boolean(userDetails?.userproject_set?.some(item => item.role?.name === "lead"))
}

const useAccountingError = (error) => {
  useEffect(() => {
    if (!error) return
    toast.error(
      <span className="font-monospace">{error.message}</span>, {
        theme: "colored",
        toastId: "accounting-record-error",
        autoClose: 2500,
        delay: 1000
      }
    )
  }, [error])
}

const Navigation = () => {
  const activeBgColor = '#6C757D';
  const isLead = useIsProjectLeader()

  if (!isLead)
    return null

  return (
    <Nav variant="tabs" id="hzsi-navlinks" className="d-flex sticky-top">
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
  const index = entity === "total_project_usage" ? listEntities.length : listEntities.indexOf(entity)
  const colorIndex = Math.max(0, index) % colors.length
  return `var(--hzsi-chart-${colorIndex + 1}, ${colors[colorIndex]})`
}


const Legend = ({ entities, listEntities = entities, mapping }) => (
  <Row className="mt-3">
    <Col md={3}></Col>
    <Col md={6} className="d-flex align-items-center justify-content-center">
      <div>
        { entities.map(item => (
          <p key={ item }>
            <FontAwesomeIcon icon={ faSquare } className="mt-1" color={ getColor(item, listEntities) } />
            { " " }{ mapping && item in mapping ? `${mapping[item]} (${item})` : item }
          </p>
        )) }
      </div>
    </Col>
  </Row>
)


const ResourceGraphs = ({ name, children, entities = [], listEntities, mapping }) => (
  <Card as="section" aria-label={ name } className="border-0 shadow-sm mb-4">
    <Card.Header className="border-0 bg-light py-3">
      <h3 className="mb-0 fs-4">{ name }</h3>
    </Card.Header>
    <Card.Body className="pb-0">
      { children }
      { entities.length > 0 && <Legend entities={ entities } listEntities={ listEntities } mapping={ mapping } /> }
    </Card.Body>
  </Card>
)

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
          <CartesianGrid strokeDasharray="3 3" stroke="var(--hzsi-chart-grid)" />
          <Tooltip {...chartTooltipProps} />
          <XAxis tick={{ fill: "var(--hzsi-chart-label)" }} stroke="var(--hzsi-chart-grid)" dataKey={ timeKey } />
          <YAxis tick={{ fill: "var(--hzsi-chart-label)" }} stroke="var(--hzsi-chart-grid)" padding={{ top: 10 }} />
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
                    fill: "var(--hzsi-chart-label)"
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


const visibleResourceEntities = (metrics, usage, mode, selectedYear, useDefaultTimeRange) => {
  const visible = new Set()
  metrics.forEach(([metric, entities]) => {
    const rows = filterTime(usage?.[mode]?.[metric], selectedYear, useDefaultTimeRange)
    entities.forEach(entity => {
      if (rows.some(row => typeof row[entity] === "number"))
        visible.add(entity)
    })
  })
  return Array.from(visible).sort()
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

  return (
    <>
      { Object.entries(storage).map(([resource, rows]) => metrics.map(({ field, label, unit, divisor = 1 }) => (
        rows.some(row => row[field] != null) &&
          <Row key={ `${resource}-${field}` } className="mb-4">
            <h4 className="fs-5 text-secondary">{ label }</h4>
            <div style={{ width: "100%", height: 300 }}>
              <ResponsiveContainer width="100%" height="100%">
                <BarChart
                  data={ filterTime(storageByPeriod(rows, field, weekly), selectedYear, useDefaultTimeRange).map(row => (
                    { ...row, [field]: row[field] / divisor }
                  )) }
                  margin={{ top: 10, right: 30, left: 30, bottom: 5 }}
                >
                  <CartesianGrid strokeDasharray="3 3" stroke="var(--hzsi-chart-grid)" />
                  <XAxis tick={{ fill: "var(--hzsi-chart-label)" }} stroke="var(--hzsi-chart-grid)" dataKey={ weekly ? "week" : "month" } minTickGap={ 30 } />
                  <YAxis tick={{ fill: "var(--hzsi-chart-label)" }} stroke="var(--hzsi-chart-grid)"
                    domain={ [0, "auto"] }
                    padding={{ top: 10 }}
                    tickFormatter={ value => intl.formatNumber(value, { notation: "compact" }) }
                  />
                  <Tooltip {...chartTooltipProps} formatter={ value => unit ? `${formatValue(value, unit)} ${unit}` : formatValue(value, unit) } />
                  <Bar
                    dataKey={ field }
                    name={ label }
                    fill="#B54A5A"
                    label={weekly ? false : { position: "top", fontSize: 11, fill: "var(--hzsi-chart-label)", formatter: value => formatValue(value, unit) }}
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


const SelectInterval = ({ weekly, onChange }) => {
  const intl = useIntl()
  return (
    <Form.Select
      className="me-2 w-auto"
      aria-label={ intl.formatMessage({ defaultMessage: "Razdoblje prikaza", description: "accounting-period-label" }) }
      value={ weekly ? "weekly" : "monthly" }
      onChange={ event => onChange(event.target.value === "weekly") }
    >
      <option value="monthly">{ intl.formatMessage({ defaultMessage: "Mjesečno", description: "accounting-period-monthly" }) }</option>
      <option value="weekly">{ intl.formatMessage({ defaultMessage: "Tjedno", description: "accounting-period-weekly" }) }</option>
    </Form.Select>
  )
}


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
                backgroundColor: year == selectedYear ? "var(--bs-tertiary-bg)" : "var(--bs-body-bg)"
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
            backgroundColor: useDefaultTimeRange ? "var(--bs-tertiary-bg)" : "var(--bs-body-bg)"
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
            backgroundColor: !selectedYear && !useDefaultTimeRange ? "var(--bs-tertiary-bg)" : "var(--bs-body-bg)"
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


const AccountingSpinner = ({ pageTitle }) => {
  const isLead = useIsProjectLeader()
  return (
  <>
    <PageTitle pageTitle={ pageTitle } />
    {
      isLead &&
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
}


export const MyAccounting = () => {
  const isLead = useIsProjectLeader()
  const pageTitle = usePageTitle(location)
  const { userDetails, backendConfig } = useContext(AuthContext);
  const showStorageGraphs = backendConfig?.enable_storage_accounting ?? false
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
  }, [status, error, navigate])

  const onProjectSelect = (selected) => {
    setSubsetOfProjects(previous => previous.includes(selected)
      ? previous.filter(item => item !== selected)
      : [...previous, selected])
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
      Object.values(showStorageGraphs ? data.storage || {} : {}).forEach(rows => {
        ["storage_user_mb", "storage_user_nfiles"].forEach(field => {
          storageByPeriod(rows, field, showWeekly).forEach(row => availableYears.add(row.month.substring(3)))
        })
      })
      setListProjects(Array.from(projects).sort())
      setYears(Array.from(availableYears).sort())
      setProjectsMapping(data.projects_mapping || {})
    }
  }, [status, data, subsetOfProjects, mode, showWeekly, showStorageGraphs])

  useAccountingError(error)

  if (status === "success") {
    if (data) {
      let groups = []

      const resourceCharts = [
        ["supek", "Supek", [["cpuh", supekCPUProjects], ["gpuh", supekGPUProjects]]],
        ["jupyter", "Jupyter", [["cpuh", jupyterCPUProjects], ["gpuh", jupyterGPUProjects]]],
        ["padobran", "Padobran", [["cpuh", padobranProjects]]],
        ["galaxy", "Galaxy", [["cpuh", galaxyProjects]]],
        ["cloud", "Vrančić", []]
      ]
      Object.keys(showStorageGraphs ? data.storage || {} : {}).forEach(resource => {
        if (!resourceCharts.some(([key]) => key === resource))
          resourceCharts.push([resource, resource, []])
      })
      resourceCharts.forEach(([resource, name, metrics]) => {
        const charts = metrics.filter(([, projects]) => projects.length > 0).map(([metric, projects]) => (
          <Row key={ `${resource}-${metric}` } className="mb-4">
            <h4 className="fs-5 text-secondary">{ metric.toUpperCase() }</h4>
            <UsageBarChart
              data={ filterTime(data[resource]?.[mode]?.[metric], selectedYear, useDefaultTimeRange) }
              entities={ projects }
              listEntities={ listProjects }
              timeKey={ showWeekly ? "week" : "month" }
              stackId={ `${resource}-${metric}` }
            />
          </Row>
        ))
        const storage = showStorageGraphs ? data.storage?.[resource] || [] : []
        if (storage.some(row => row.storage_user_mb != null || row.storage_user_nfiles != null))
          charts.push(
            <StorageGraphs
              key={ `${resource}-storage` }
              storage={{ [resource]: storage }}
              weekly={ showWeekly }
              selectedYear={ selectedYear }
              useDefaultTimeRange={ useDefaultTimeRange }
            />
          )
        if (charts.length > 0)
          groups.push(
            <ResourceGraphs
              key={ resource }
              name={ name }
              entities={ visibleResourceEntities(metrics, data[resource], mode, selectedYear, useDefaultTimeRange) }
              listEntities={ listProjects }
              mapping={ projectsMapping }
            >
              { charts }
            </ResourceGraphs>
          )
      })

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
              isLead &&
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
                  <SelectInterval weekly={ showWeekly } onChange={ setShowWeekly } />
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
              isLead &&
              <Row className="mb-3">
                <Col md={ 6 } className="border-bottom border-opacity-25">
                  <Navigation />
                </Col>
              </Row>
            }
            {
              groups.map(row => row)
            }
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
  const isLead = useIsProjectLeader()
  const pageTitle = usePageTitle(location)
  const { userDetails } = useContext(AuthContext);
  const [ years, setYears ] = useState([])
  const [ selectedYear, setSelectedYear ] = useState(undefined)
  const [ isOpenYear, setIsOpenYear ] = useState(false)
  const [ useDefaultTimeRange, setUseDefaultTimeRange ] = useState(true)
  const [ showCumulative, setShowCumulative ] = useState(false)
  const [ showWeekly, setShowWeekly ] = useState(false)
  const mode = showWeekly ? (showCumulative ? "weekly_cumulative" : "weekly") : (showCumulative ? "cumulative" : "monthly")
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
  const displayTitle = accountingPageTitle(pageTitle, intl, showCumulative, showWeekly)
  let navigate = useNavigate()

  const { status, data, error } = useQuery({
    queryKey: ["lead-project-users-data", userDetails.username],
    queryFn: () => fetchProjectUserAccountingData()
  })

  useEffect(() => {
    if (status === 'error' && error.message.includes('403'))
      navigate(defaultUnAuthnRedirect)
  }, [status, error, navigate])

  const onUserSelect = (selected) => {
    setSubsetUsers(previous => previous.includes(selected)
      ? previous.filter(item => item !== selected)
      : [...previous, selected])
  }

  useEffect(() => {
    if (status === "success" && data) {
      const projects = newestFirst(Object.keys(data).filter(key => key !== "projects_mapping"))
      if (!projects.includes(selectedProject))
        setSelectedProject(projects[0])
      const availableYears = new Set()
      const usersByProject = Object.fromEntries(projects.map(project => [project, new Set()]))
      const charts = [
        ["supek", "cpuh", setSupekCPU],
        ["supek", "gpuh", setSupekGPU],
        ["padobran", "cpuh", setPadobran],
        ["cloud", "cpuh", setVrancicCPU],
        ["cloud", "gpuh", setVrancicGPU]
      ]
      charts.forEach(([resource, metric, setEntities]) => {
        const entitiesByProject = {}
        projects.forEach(project => {
          const rows = data[project]?.[resource]?.[mode]?.[metric] || []
          const entities = new Set(rows.flatMap(row => Object.keys(row)))
          entities.delete("month")
          entities.delete("week")
          entities.forEach(user => {
            if (user !== "total_project_usage") usersByProject[project].add(user)
          })
          rows.forEach(row => availableYears.add(row.month.substring(3)))
          entitiesByProject[project] = Array.from(entities).filter(user =>
            subsetUsers.length === 0 || subsetUsers.includes(user)
          ).sort()
        })
        setEntities(entitiesByProject)
      })
      setListUsers(Object.fromEntries(projects.map(project => [project, Array.from(usersByProject[project]).sort()])))
      setProjectsMapping(data.projects_mapping || {})
      setYears(Array.from(availableYears).sort())
      setListProjects(projects)
    }
  }, [status, data, mode, subsetUsers, selectedProject])

  useAccountingError(error)

  const ProjectButton = () => (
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
          newestFirst(listProjects).map((proj, index) =>
            <>
              <Dropdown.Item
                key={ proj }
                onClick={ () => {
                  setSelectedProject(proj)
                  setSubsetUsers([])
                }}
                style={{
                  backgroundColor: proj == selectedProject ? "var(--bs-tertiary-bg)" : "var(--bs-body-bg)"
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
      hidden={ (listUsers[selectedProject] || []).length == 0 }
    >
      <Dropdown.Toggle variant="secondary">
        { usersButtonText }
      </Dropdown.Toggle>
      <Dropdown.Menu>
        {
          (listUsers[selectedProject] || []).map((user) =>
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

  const controls = (
    <ButtonGroup className="d-flex align-items-center justify-content-between">
      <SelectInterval weekly={ showWeekly } onChange={ setShowWeekly } />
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
      <ProjectButton />
      { selectedProject in listUsers && listUsers[selectedProject].length > 0 && <UsersButton /> }
    </ButtonGroup>
  )

  if (status === "success") {
    if (data) {
      let groups = []

      const resourceCharts = [
        ["supek", "Supek", [["cpuh", supekCPU[selectedProject] || []], ["gpuh", supekGPU[selectedProject] || []]]],
        ["padobran", "Padobran", [["cpuh", padobran[selectedProject] || []]]],
        ["cloud", "Vrančić", [["cpuh", vrancicCPU[selectedProject] || []], ["gpuh", vrancicGPU[selectedProject] || []]]]
      ]
      resourceCharts.forEach(([resource, name, metrics]) => {
        const charts = metrics.filter(([, entities]) => entities.length > 0).map(([metric, entities]) => (
          <Row key={ `${resource}-${metric}` } className="mb-4">
            <h4 className="fs-5 text-secondary">{ metric.toUpperCase() }</h4>
            <UsageBarChart
              data={ filterTime(data[selectedProject]?.[resource]?.[mode]?.[metric], selectedYear, useDefaultTimeRange) }
              entities={ entities }
              listEntities={ listUsers[selectedProject] || [] }
              timeKey={ showWeekly ? "week" : "month" }
              stackId={ `${resource}-${metric}` }
            />
          </Row>
        ))
        if (charts.length > 0)
          groups.push(
            <ResourceGraphs
              key={ resource }
              name={ name }
              entities={ visibleResourceEntities(metrics, data[selectedProject]?.[resource], mode, selectedYear, useDefaultTimeRange) }
              listEntities={ listUsers[selectedProject] || [] }
            >
              { charts }
            </ResourceGraphs>
          )
      })

      if ( groups.length == 0 )
        return (
          <>
            <Row>
              <PageTitle pageTitle={ displayTitle }>
                { controls }
              </PageTitle>
            </Row>
            {
              isLead &&
                <Row className="mb-3 align-items-start">
                  <Col md={ 6 } className="border-bottom border-opacity-25">
                    <Navigation />
                  </Col>
                  {
                    selectedProject &&
                      <Col md={ 6 }>
                        <p className="text-sm-end text-muted mb-0 text-break">
                          { projectsMapping[selectedProject] }
                        </p>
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
                { controls }
              </PageTitle>
            </Row>
            {
              isLead &&
                <Row className="mb-3 align-items-start">
                  <Col md={ 6 } className="border-bottom border-opacity-25">
                    <Navigation />
                  </Col>
                  <Col md={ 2 }></Col>
                  {
                    selectedProject &&
                      <Col md={ 4 }>
                        <p className="text-sm-end text-muted mb-0 text-break">
                          { projectsMapping[selectedProject] }
                        </p>
                      </Col>
                  }
                </Row>
            }
            {
              groups.map(row => row)
            }
          </>
        )
    }
  } else
    return (
      <AccountingSpinner pageTitle={ displayTitle } />
    )
}


export const ProjectAccounting = () => {
  const isLead = useIsProjectLeader()
  const pageTitle = usePageTitle(location)
  const { userDetails } = useContext(AuthContext);
  const [ years, setYears ] = useState([])
  const [ selectedYear, setSelectedYear ] = useState(undefined)
  const [ isOpenYear, setIsOpenYear ] = useState(false)
  const [ useDefaultTimeRange, setUseDefaultTimeRange ] = useState(true)
  const [ showCumulative, setShowCumulative ] = useState(false)
  const [ showWeekly, setShowWeekly ] = useState(false)
  const mode = showWeekly ? (showCumulative ? "weekly_cumulative" : "weekly") : (showCumulative ? "cumulative" : "monthly")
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
  const displayTitle = accountingPageTitle(pageTitle, intl, showCumulative, showWeekly)
  let navigate = useNavigate()

  const { status, data, error } = useQuery({
    queryKey: ["lead-project-data", userDetails.username],
    queryFn: () => fetchProjectAccountingData()
  })

  useEffect(() => {
    if (status === 'error' && error.message.includes('403'))
      navigate(defaultUnAuthnRedirect)
  }, [status, error, navigate])

  const onProjectSelect = (selected) => {
    setSubsetProjects(previous => previous.includes(selected)
      ? previous.filter(item => item !== selected)
      : [...previous, selected])
  }

  useEffect(() => {
    if (status === "success" && data) {
      const projects = new Set()
      const availableYears = new Set()
      const charts = [
        ["supek", "cpuh", setSupekCPU],
        ["supek", "gpuh", setSupekGPU],
        ["padobran", "cpuh", setPadobran],
        ["cloud", "cpuh", setVrancicCPU],
        ["cloud", "gpuh", setVrancicGPU]
      ]
      charts.forEach(([resource, metric, setEntities]) => {
        const rows = data[resource]?.[mode]?.[metric] || []
        const entities = new Set(rows.flatMap(row => Object.keys(row)))
        entities.delete("month")
        entities.delete("week")
        entities.forEach(project => projects.add(project))
        rows.forEach(row => availableYears.add(row.month.substring(3)))
        setEntities(Array.from(entities).filter(project =>
          subsetProjects.length === 0 || subsetProjects.includes(project)
        ).sort())
      })
      setListProjects(Array.from(projects).sort())
      setYears(Array.from(availableYears).sort())
      setProjectsMapping(data.projects_mapping || {})
    }
  }, [status, data, subsetProjects, mode])

  useAccountingError(error)

  const controls = (
    <ButtonGroup className="d-flex align-items-center justify-content-between">
      <SelectInterval weekly={ showWeekly } onChange={ setShowWeekly } />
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
        intl={ intl }
        projectsMapping={ projectsMapping }
      />
    </ButtonGroup>
  )

  if (status === "success") {
    if (data) {
      let groups = []

      const resourceCharts = [
        ["supek", "Supek", [["cpuh", supekCPU], ["gpuh", supekGPU]]],
        ["padobran", "Padobran", [["cpuh", padobran]]],
        ["cloud", "Vrančić", [["cpuh", vrancicCPU], ["gpuh", vrancicGPU]]]
      ]
      resourceCharts.forEach(([resource, name, metrics]) => {
        const charts = metrics.filter(([, entities]) => entities.length > 0).map(([metric, entities]) => (
          <Row key={ `${resource}-${metric}` } className="mb-4">
            <h4 className="fs-5 text-secondary">{ metric.toUpperCase() }</h4>
            <UsageBarChart
              data={ filterTime(data[resource]?.[mode]?.[metric], selectedYear, useDefaultTimeRange) }
              entities={ entities }
              listEntities={ listProjects }
              timeKey={ showWeekly ? "week" : "month" }
              stackId={ `${resource}-${metric}` }
            />
          </Row>
        ))
        if (charts.length > 0)
          groups.push(
            <ResourceGraphs
              key={ resource }
              name={ name }
              entities={ visibleResourceEntities(metrics, data[resource], mode, selectedYear, useDefaultTimeRange) }
              listEntities={ listProjects }
              mapping={ projectsMapping }
            >
              { charts }
            </ResourceGraphs>
          )
      })

      if ( groups.length == 0 )
        return (
          <>
            <Row>
              <PageTitle pageTitle={ displayTitle }>
                { controls }
              </PageTitle>
            </Row>
            {
              isLead &&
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
                { controls }
              </PageTitle>
            </Row>
            {
              isLead &&
                <Row className="mb-3">
                  <Col md={ 6 } className="border-bottom border-opacity-25">
                    <Navigation />
                  </Col>
                </Row>
            }
            {
              groups.map(row => row)
            }
          </>
        )
    }
  } else
    return (
      <AccountingSpinner pageTitle={ displayTitle } />
    )
}
