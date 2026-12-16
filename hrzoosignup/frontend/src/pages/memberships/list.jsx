import React, { useContext, useState, useEffect } from 'react';
import {
  Col,
  Row,
  Card,
  Badge,
  Overlay,
  Tooltip
} from 'react-bootstrap';
import Form from 'react-bootstrap/Form';
import { PageTitle } from 'Components/PageTitle';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { fetchNrProjects } from 'Api/projects';
import { addInvite, fetchMyInvites, delInvite } from 'Api/invite';
import { removeUserFromProject, addUserToInternalProject } from 'Api/usersprojects';
import { ProjectTypeLabel, TypeColor } from 'Config/map-projecttypes';
import ModalAreYouSure from 'Components/ModalAreYouSure';
import { convertToEuropean } from 'Utils/dates';
import { AuthContext } from 'Components/AuthContextProvider';
import { toast } from 'react-toastify';
import { EmptyTableSpinner } from 'Components/EmptyTableSpinner';
import { UsersTableCroris } from 'Components/membership/UsersTableCroris';
import { UsersTableGeneral } from 'Components/membership/UsersTableGeneral';
import { StateIcons, StateStringUser } from "Config/map-states";
import { MiniButton } from 'Components/MiniButton';
import { copyToClipboard } from 'Utils/copy-clipboard';
import { extractUsers } from 'Utils/invites-extracts';
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import { useIntl } from 'react-intl'
import { faCopy} from "@fortawesome/free-solid-svg-icons";
import { FormattedMessage } from 'react-intl';
import ButtonGroupActiveInactive from 'Components/ButtonGroupActiveInactive';
import { useOpenedIndexMap } from 'Hooks/indexed-map'
import { usePageTitle } from 'Hooks/pagetitle';
import _ from "lodash";


export const BriefSummary = ({project, isSubmitted}) => {
  return (
    <>
      <Col md={{span: 12}}>
        <Form.Label
          htmlFor="projectSummary"
          aria-label="projectSummary"
          className="mr-1 mt-2 form-label">
          Opis:
        </Form.Label>
      </Col>
      <Col md={{span: 12}} className="mb-3">
        <textarea
          id="projectSummary"
          className="form-control fst-italic"
          rows="3"
          disabled={isSubmitted}
          style={{backgroundColor: "rgba(255, 255, 255, 0)"}}
          defaultValue={
            project.project_type.name === 'research-croris' ?
              project.croris_summary
            :
              project.reason
          }
        />
      </Col>
    </>
  )
}

const BriefProjectInfo = ({project}) => {
  const { isOpen, toggleIndex } = useOpenedIndexMap()

  return (
    <>
      <Col className="ms-4 text-left" md={{span: 1}} >
        <FormattedMessage
          defaultMessage="Stanje:"
          description="memberships-project-state"
        />
        <div className="p-2 mt-2" id={`Tooltip-${project.identifier.replace(/\/| |\.|:/g, '-')}`}>
          {
            StateIcons(project.state.name)
          }
        </div>
        <Overlay
          placement='bottom'
          show={isOpen(project.identifier)}
          target={document.getElementById('Tooltip-' + project.identifier.replace(/\/| |\.|:/g, '-'))}
        >
          {(props) => <Tooltip {...props}>{ StateStringUser(project.state.name) }</Tooltip>}
        </Overlay>
      </Col>
      <Col md={{span: 3}} className="ms-4 ms-sm-4 ms-md-0">
        <Form.Label
          htmlFor="projectTime"
          aria-label="projectTime"
          className="mr-1">
          <FormattedMessage
            defaultMessage="Trajanje:"
            description="memberships-project-duration"
          />
        </Form.Label>
        <div className="p-2 fs-5 font-monospace">
          { convertToEuropean(project.date_start) } &minus; { convertToEuropean(project.date_end) }
        </div>
      </Col>
      <Col md={{span: 2}} className="ms-4 ms-sm-4 ms-md-0">
        <Form.Label
          htmlFor="projectTime"
          aria-label="projectTime"
          className="mr-1">
          <FormattedMessage
            defaultMessage="Odobren:"
            description="memberships-project-approved"
          />
        </Form.Label>
        <div className="p-2 fs-5 font-monospace">
          { convertToEuropean(project.date_changed) }
        </div>
      </Col>
      <Col md={{span: 1}} className="ms-4 ms-sm-4 ms-md-0">
        <Form.Label
          htmlFor="projectType"
          aria-label="projectType"
          className="mr-1">
          <FormattedMessage
            defaultMessage="Tip:"
            description="memberships-project-type"
          />
        </Form.Label>
        <br/>
        <span className={`badge fw-normal position-relative ${TypeColor(project.project_type.name)}`} >
          <ProjectTypeLabel type={project.project_type.name} />
          {
            _.findIndex(project.croris_finance, (fin) => fin.name?.toLowerCase().includes('euro')) > -1 &&
            <span className="position-absolute fw-normal top-100 start-100 translate-middle badge rounded-pill bg-danger">
              EU
              <span className="visually-hidden">EU</span>
            </span>
          }
          {
            project.uses_ai_tech &&
            <span className="position-absolute fw-normal top-100 start-0 translate-middle badge rounded-pill bg-danger">
              AI
              <span className="visually-hidden">AI</span>
            </span>
          }
          {
            project.approved_by?.username === 'merlin@srce.hr' &&
            <span className="position-absolute fw-normal top-100 start-100 translate-middle badge rounded-pill bg-danger">
              Merlin
              <span className="visually-hidden">Merlin</span>
            </span>
          }
        </span>
      </Col>
      <Col md={{span: 4}} className="ms-4 ms-sm-4 ms-md-0 me-0">
        <Form.Label
          htmlFor="projectType"
          aria-label="projectType"
          className="mr-1">
          <FormattedMessage
            defaultMessage="Resursi:"
            description="memberships-project-resources"
          />
        </Form.Label>
        <br/>
        {
          project.staff_resources_type.map((rtype, i) =>
            <React.Fragment key={i}>
              <span className="me-1 p-1 fw-normal border border-light border-2 rounded" key={i}
                style={{
                  backgroundColor: '#feb272',
                  color: '#303030',
                  fontSize: '0.83rem'
                }}>
                {rtype.value}
              </span>
            </React.Fragment>
          )
        }
      </Col>
    </>
  )
}

const Memberships = ({inactive=false}) => {
  const [invitesSent, setInvitesSent] = useState(undefined);
  const pageTitle = usePageTitle(location)

  const [areYouSureModal, setAreYouSureModal] = useState(false)
  const [modalTitle, setModalTitle] = useState(undefined)
  const [modalMsg, setModalMsg] = useState(undefined)
  const [onYesCall, setOnYesCall] = useState(undefined)
  const [onYesCallArg, setOnYesCallArg] = useState(undefined)
  const { csrfToken, userDetails } = useContext(AuthContext);
  const intl = useIntl()

  const queryClient = useQueryClient();

  const {status: nrStatus, data: nrProjects} = useQuery({
      queryKey: ['projects'],
      queryFn: fetchNrProjects
  })

  const {status: invitesStatus, data: myInvites} = useQuery({
      queryKey: ['invites'],
      queryFn: fetchMyInvites
  })

  const onSubmit = (data) => {
    if (data['type'] === 'add') {
      setAreYouSureModal(!areYouSureModal)
      setModalTitle( intl.formatMessage({
        defaultMessage: "Slanje pozivnica za istraživački projekt",
        description: "memberships-modaltitle-research"
      }) )
      setModalMsg( intl.formatMessage({
        defaultMessage: "Da li ste sigurni da želite poslati pozivnice na navedene email adrese?",
        description: "memberships-modalmsg-invite"
      }) )
      setOnYesCall('doaddinvite')
      setOnYesCallArg(data)
    }
    else if (data['type'] === 'add_internal') {
      setAreYouSureModal(!areYouSureModal)
      setModalTitle( intl.formatMessage({
        defaultMessage: "Dodavanje suradnika na interni projekt",
        description: "memberships-modaltitle-internal"
      }) )
      setModalMsg( intl.formatMessage({
        defaultMessage: "Da li ste sigurni da želite dodati navedene suradnike na projekt?",
        description: "memberships-modalmsg-internal"
      }) )
      setOnYesCall('doaddinternal')
      setOnYesCallArg(data)
    }
    else if (data['type'] === 'signoff') {
      setAreYouSureModal(!areYouSureModal)
      setModalTitle( intl.formatMessage({
        defaultMessage: "Odjava suradnika sa istraživačkog projekta",
        description: "memberships-modaltitle-signoff"
      }) )
      setModalMsg( intl.formatMessage({
        defaultMessage: "Da li ste sigurni da želite odjaviti označene suradnike?",
        description: "memberships-modalmsg-signoff"
      }) )
      setOnYesCall('dosignoff')
      setOnYesCallArg(data)
    }
    else if (data['type'] === 'inviterem') {
      setAreYouSureModal(!areYouSureModal)
      setModalTitle( intl.formatMessage({
        defaultMessage: "Otkazivanje pozivnice",
        description: "memberships-modaltitle-inviteoff"
      }) )
      setModalMsg( intl.formatMessage({
        defaultMessage: "Da li ste sigurni da želite otkazati pozivnicu?",
        description: "memberships-modalmsg-inviteoff"
      }) )
      setOnYesCall('doinviterem')
      setOnYesCallArg(data)
    }
  }

  const doAdd = async (data) => {
    try {
      const ret = await addInvite(data, csrfToken)
      queryClient.invalidateQueries({ queryKey: ['invites'] })
      toast.success(
        <span className="font-monospace text-dark">
          <FormattedMessage
            defaultMessage="Pozivnice su uspješno poslane"
            description="memberships-toast-invitesok"
          />
        </span>, {
          toastId: 'invit-ok-sent',
          autoClose: 2500,
          delay: 500
        }
      )
    }
    catch (err) {
      toast.error(
        <span className="font-monospace text-white">
          <FormattedMessage
            defaultMessage="Pozivnice nije bilo moguće poslati: {br} { error }"
            description="memberships-toast-invitefail"
            values={{
              error: err.message,
              br: <br/>
            }}
          />
        </span>, {
          theme: 'colored',
          toastId: 'invit-fail-sent',
          autoClose: 2500,
          delay: 1000
        }
      )
    }
  }

  const doAddInternal = async (data) => {
    try {
      const ret = await addUserToInternalProject(data['projectid'], data['collaboratorUids'], csrfToken)
      queryClient.invalidateQueries({ queryKey: ['projects'] })
      toast.success(
        <span className="font-monospace text-dark">
          <FormattedMessage
            defaultMessage="Suradnici su uspješno dodani"
            description="memberships-toast-internal-collaboratorsok"
          />
        </span>, {
          toastId: 'addint-ok',
          autoClose: 2500,
          delay: 500
        }
      )
    }
    catch (err) {
      if (err.message.includes('already added'))
        toast.warn(
          <span className="font-monospace text-dark">
            <FormattedMessage
              defaultMessage="Neki suradnici su već dodani na projekt: {br} { error }"
              description="memberships-toast-internal-alreadyadded"
              values={{
                error: err.message,
                br: <br/>
              }}
            />
          </span>, {
            theme: 'colored',
            toastId: 'addint-warn',
            autoClose: 2500,
            delay: 1000
          }
        )
      else
        toast.error(
          <span className="font-monospace text-white">
            <FormattedMessage
              defaultMessage="Suradnike nije bilo moguće dodati: {br} { error }"
              description="memberships-toast-internal-collaboratorsfail"
              values={{
                error: err.message,
                br: <br/>
              }}
            />
          </span>, {
            theme: 'colored',
            toastId: 'addint-fail',
            autoClose: 2500,
            delay: 1000
          }
        )
    }
  }

  const doSignoff = async (data) => {
    try {
      const ret = await removeUserFromProject(data['project'], data['remove_users'], csrfToken)
      queryClient.invalidateQueries({ queryKey: ['projects'] })
      toast.success(
        <span className="font-monospace text-dark">
          <FormattedMessage
            defaultMessage="Suradnici su uspješno odjavljeni"
            description="memberships-toast-signoff-ok"
          />
        </span>, {
          toastId: 'signoff-ok',
          autoClose: 2500,
          delay: 500
        }
      )
    }
    catch (err) {
      toast.error(
        <span className="font-monospace text-white">
          <FormattedMessage
            defaultMessage="Suradnike nije bilo moguće odjaviti: {br} { error }"
            description="memberships-toast-signoff-fail"
            values={{
              error: err.message,
              br: <br/>
            }}
          />
        </span>, {
          theme: 'colored',
          toastId: 'signoff-fail',
          autoClose: 2500,
          delay: 1000
        }
      )
    }
  }

  const doInviteRemove = async (data) => {
    try {
      const ret = await delInvite(data, csrfToken)
      queryClient.invalidateQueries({ queryKey: ['invites'] })
      toast.success(
        <span className="font-monospace text-dark">
          <FormattedMessage
            defaultMessage="Pozivnica uspješno otkazana"
            description="memberships-toast-invitecancel-ok"
          />
        </span>, {
          toastId: 'inviterem-ok',
          autoClose: 2500,
          delay: 500
        }
      )
    }
    catch (err) {
      toast.error(
        <span className="font-monospace text-white">
          <FormattedMessage
            defaultMessage="Pozivnicu nije bilo moguće otkazati: {br} { error }"
            description="memberships-toast-invitecancel-fail"
            values={{
              error: err.message,
              br: <br/>
            }}
          />
        </span>, {
          theme: 'colored',
          toastId: 'inviterem-fail',
          autoClose: 2500,
          delay: 1000
        }
      )
    }
  }

  function onYesCallback() {
    if (onYesCall == 'doaddinvite')
      doAdd(onYesCallArg)
    if (onYesCall == 'dosignoff')
      doSignoff(onYesCallArg)
    if (onYesCall == 'doinviterem')
      doInviteRemove(onYesCallArg)
    if (onYesCall == 'doaddinternal')
      doAddInternal(onYesCallArg)
  }

  useEffect(() => {
    setInvitesSent(myInvites)
  }, [myInvites])

  if (nrStatus === 'success'
    && invitesStatus === 'success'
    && nrProjects && pageTitle) {
    let projectsApproved = undefined
    let anyProjectInactive = false

    for (var nrProject of nrProjects)
      if (!nrProject.is_active) {
        anyProjectInactive = true
        break
      }

    if (!inactive)
      projectsApproved = nrProjects.filter(project =>
        project.state.name !== 'deny' && project.state.name !== 'submit' && project.is_active
      )
    else
      projectsApproved = nrProjects.filter(project =>
        project.state.name !== 'deny' && project.state.name !== 'submit' && !project.is_active
      )

    return (
      <>
        <Row className="mb-5">
          <PageTitle pageTitle={pageTitle}>
            {
              anyProjectInactive &&
                <ButtonGroupActiveInactive activeList={!inactive} urls={{active: '/ui/memberships', inactive: '/ui/memberships/inactive'}} />
            }
          </PageTitle>
        </Row>
        <ModalAreYouSure
          isOpen={areYouSureModal}
          toggle={() => setAreYouSureModal(!areYouSureModal)}
          title={modalTitle}
          msg={modalMsg}
          onYes={onYesCallback} />
        {
          projectsApproved.length > 0 ?
            projectsApproved.map((project, i) => {
              const projectLead = extractUsers(project.userproject_set, 'lead')[0]
              const amIProjectLead = projectLead?.['user']?.['person_oib'] === userDetails?.person_oib
              const cardBg = amIProjectLead ? 'rgba(25, 135, 84, 0.05)' : 'rgba(255, 193, 7, 0.05)'
              const cardHeaderBgClass = amIProjectLead ? 'bg-success-subtle' : 'bg-warning-subtle'
              return <React.Fragment key={`projects-${i}`}>
                <Row className="mb-5" key={`row-${i}`}>
                  <Col key={`col-${i}`}>
                    <Card className="ms-3 me-3 shadow-sm" style={{backgroundColor: cardBg}} key={`card-${i}`}>
                      <Card.Header className={`d-flex align-items-center flex-column flex-md-row justify-content-between ${cardHeaderBgClass}`}>
                        <span className="fs-5 fw-bold text-dark flex-grow-1">
                          { project?.name }
                        </span>
                        <span className="d-flex justify-content-center flex-row">
                          <Badge bg={"secondary fw-normal"}>
                            { project.identifier }
                          </Badge>
                          <MiniButton
                            color="light"
                            onClick={(e) => copyToClipboard(
                              e, project.identifier,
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
                      </Card.Header>
                      <Card.Body className="mb-1 p-0 m-0">
                        {
                          project.project_type.name === 'research-croris' ?
                            <UsersTableCroris project={project}
                              invites={invitesSent?.filter(inv =>
                                inv.project.identifier === project.identifier
                                && !inv.accepted
                              )}
                              onSubmit={onSubmit} />
                          :
                            <UsersTableGeneral
                              project={project}
                              invites={invitesSent?.filter(inv =>
                                inv.project.identifier === project.identifier
                                && !inv.accepted
                              )}
                              onSubmit={onSubmit} />
                        }
                        <Row>
                          <BriefProjectInfo project={project} />
                        </Row>
                        <Row>
                          {
                            // <BriefSummary project={project}/>
                          }
                        </Row>
                      </Card.Body>
                    </Card>
                  </Col>
                </Row>
                <Row style={{height: '100px'}}/>
              </React.Fragment>
            })
          :
            <Row className="mt-3 mb-3">
              <Col className="d-flex align-items-center justify-content-center shadow-sm bg-light border border-danger rounded text-muted text-center p-3 fs-3" style={{height: '400px'}} md={{offset: 1, span: 10}}>
                <FormattedMessage
                  defaultMessage="Nemate prijavljenih sudjelovanja na odobrenim projektima"
                  description="memberships-no-assignments"
                />
              </Col>
            </Row>
        }
      </>
    )
  }

  else if (nrStatus === 'pending' || invitesStatus === 'pending' && pageTitle)
    return (
      <React.Fragment>
        <Row className="mb-5">
          <PageTitle pageTitle={pageTitle}/>
        </Row>
        <Row className="mb-5">
          <Col>
            <Card className="ms-3 bg-light me-3 shadow-sm">
              <Card.Header className="d-flex justify-content-between">
                <span className="fs-5 fw-bold text-dark">
                  <FormattedMessage
                    defaultMessage="Ime projekta"
                    description="memberships-project-name"
                  />
                </span>
              </Card.Header>
              <Card.Body className="mb-1 bg-light p-0 m-0">
                <EmptyTableSpinner colSpan={6} rowClass="ms-2 me-2 mb-2">
                  <thead id="hzsi-thead" className="align-middle text-center text-white">
                    <tr>
                      <th className="fw-normal">
                        <FormattedMessage
                          defaultMessage="Ime"
                          description="memberships-user-firstname"
                        />
                      </th>
                      <th className="fw-normal">
                        <FormattedMessage
                          defaultMessage="Prezime"
                          description="memberships-user-lastname"
                        />
                      </th>
                      <th className="fw-normal">
                        <FormattedMessage
                          defaultMessage="Uloga"
                          description="memberships-user-role"
                        />
                      </th>
                      <th className="fw-normal">
                        <FormattedMessage
                          defaultMessage="Email"
                          description="memberships-user-email"
                        />
                      </th>
                      <th className="fw-normal">
                        <FormattedMessage
                          defaultMessage="CroRIS registracija"
                          description="memberships-user-crorisreg"
                        />
                      </th>
                      <th className="fw-normal">
                        <FormattedMessage
                          defaultMessage="Prijavljen"
                          description="memberships-user-registered"
                        />
                      </th>
                    </tr>
                  </thead>
                </EmptyTableSpinner>
                <Row>
                  <BriefProjectInfo project={{
                    'identifier': 'šifra',
                    'date_start': '2023-01-01',
                    'date_end': '2027-01-01',
                    'state': {
                      'name': 'approve'
                    },
                    'staff_resources_type': [{
                      'label': 'CPU',
                      'value': 'CPU'
                    }],
                    'date_changed': '2026-01-01',
                    'project_type': Object({'name': 'research-croris'})
                  }} />
                </Row>
              </Card.Body>
            </Card>
          </Col>
        </Row>
        <Row style={{height: '100px'}}/>
      </React.Fragment>
    )
};

export default Memberships;
