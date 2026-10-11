import React, { useContext, useState, useEffect } from 'react';
import { RequestHorizontalRulerRed } from 'Components/RequestHorizontalRuler';
import GeneralFields, { CroRisDescription } from 'Components/fields-request/GeneralFields';
import { SharedData } from '../root';
import { Col, Row, Button, Form, Table } from 'react-bootstrap';
import { PageTitle } from 'Components/PageTitle';
import { fetchNrSpecificProject, fetchAllNrProjects, changeProject, deleteProject, fetchExtendSpecificProject } from 'Api/projects';
import { fetchUsers, fetchUsersInactive } from 'Api/users';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import {
  faSave,
  faCopy,
} from '@fortawesome/free-solid-svg-icons';
import { useParams, useNavigate } from 'react-router';
import {
  useForm,
  useFormContext,
  FormProvider,
  Controller,
} from "react-hook-form";
import ResourceFields from 'Components/fields-request/ResourceFields';
import { StateShortString } from 'Config/map-states';
import { CustomReactSelect } from 'Components/CustomReactSelect';
import { toast } from 'react-toastify'
import ModalAreYouSure from 'Components/ModalAreYouSure';
import { url_ui_prefix } from 'Config/general';
import { extractLeaderName } from 'Utils/users_help';
import { defaultUnAuthnRedirect} from 'Config/default-redirect';
import 'Styles/staff-change-disabled.css';
import { AuthContext } from 'Components/AuthContextProvider.jsx';
import { convertToAmerican } from "Utils/dates";
import { copyToClipboard } from 'Utils/copy-clipboard';
import { MiniButton } from 'Components/MiniButton';
import { useIntl, FormattedMessage } from 'react-intl'
import {
  Approve,
  ApproveExpire,
  Deny,
  Expire,
  Extend,
  Submit,
} from "Components/StateIcons"
import { ProjectExtendTable } from 'Components/ProjectExtend';
import { IntlContext } from 'Components/IntlContextProvider';
import { buildYesNoValue } from 'Utils/select-tools';
import { extractYesNoValue } from 'Utils/select-tools';
import { usePageTitle } from 'Hooks/pagetitle';


function setInitialState() {
  let newState = new Object(
    {
      'submit': false,
      'approve': false,
      'deny': false,
      'extend': false,
      'expire': false,
      'approve-expire': false,
      'submit-extend': false
    }
  )
  return newState
}


function findTrueState(request_state) {
  let target = null

  for (var state in request_state)
    if (request_state[state] === true)
      target = state

  return target
}


function ToggleState(request_state, which) {
  let old = request_state[which]
  let newState = setInitialState()
  newState[which] = !old
  return JSON.parse(JSON.stringify(newState))
}

const LeadBasicInfo = ({leadInfo}) => {
  const intl = useIntl()

  const user = leadInfo['user']
  return (
    <>
      <Row>
        <Col>
          <h4 className="ms-4 mb-3 mt-4">
            <FormattedMessage
              defaultMessage="Voditelj"
              description="managereq-change-title-lead"
            />
          </h4><br/>
        </Col>
      </Row>
      <Row className="gx-0">
        <Col md={{span: 10, offset: 1}}>
          <Table borderless responsive className="text-left">
            <thead>
              <tr>
                <th className="ms-0 ps-0 fw-bold" style={{width: '20%'}}>
                  <FormattedMessage
                    defaultMessage="Ime"
                    description="managereq-change-firstname"
                  />
                </th>
                <th className="ms-0 ps-0 fw-bold" style={{width: '20%'}}>
                  <FormattedMessage
                    defaultMessage="Prezime"
                    description="managereq-change-lastname"
                  />
                </th>
                <th className="ms-0 ps-0 fw-bold" style={{width: '30%'}}>
                  <FormattedMessage
                    defaultMessage="Email"
                    description="managereq-change-email"
                  />
                </th>
                <th className="ms-0 ps-0 fw-bold">
                  <FormattedMessage
                    defaultMessage="Korisnička oznaka"
                    description="managereq-change-userident"
                  />
                </th>
              </tr>
            </thead>
            <tbody>
              <tr>
                <td className="ms-0 ps-0">
                  { user.first_name ? user.first_name : '\u2212' }
                </td>
                <td className="ms-0 ps-0">
                  { user.last_name ? user.last_name :  '\u2212' }
                </td>
                <td className="ms-0 ps-0 font-monospace align-middle">
                  <Row className="g-0 d-flex justify-content-left">
                    <Col className="d-flex justify-content-left align-items-center align-self-center">
                      { user.person_mail ? user.person_mail : '\u2212' }
                      <MiniButton
                        childClassName="me-3"
                        onClick={(e) => copyToClipboard(
                          e, user.person_mail,
                          intl.formatMessage({
                            defaultMessage: "Email korisnika kopiran u međuspremnik",
                            description: "managereq-change-minibutton-title-1"
                          }),
                          intl.formatMessage({
                            defaultMessage: "Greška prilikom kopiranja emaila korisnika u međuspremnik",
                            description: "managereq-change-minibutton-msg-1"
                          }),
                          "id-email"
                        )}
                      >
                        <FontAwesomeIcon size="xs" icon={faCopy} />
                      </MiniButton>
                    </Col>
                  </Row>
                </td>
                <td className="ms-0 ps-0 font-monospace align-middle">
                  <Row className="g-0 d-flex justify-content-left">
                    <Col className="d-flex justify-content-left align-items-center align-self-center">
                      { user.person_uniqueid ? user.person_uniqueid :  '\u2212' }
                      <MiniButton
                        childClassName="me-3"
                        onClick={(e) => copyToClipboard(
                          e, user.person_uniqueid,
                          intl.formatMessage({
                            defaultMessage: "Korisnička oznaka kopirana u međuspremnik",
                            description: "managereq-change-minibutton-title-2"
                          }),
                          intl.formatMessage({
                            defaultMessage: "Greška prilikom kopiranja korisničke oznake u međuspremnik",
                            description: "managereq-change-minibutton-msg-2"
                          }),
                          "id-uid"
                        )}
                      >
                        <FontAwesomeIcon size="xs" icon={faCopy} />
                      </MiniButton>
                    </Col>
                  </Row>
                </td>
              </tr>
            </tbody>
          </Table>
        </Col>
      </Row>
      <Row className="gx-0">
        <Col md={{span: 10, offset: 1}}>
          <Table borderless responsive className="text-left">
            <thead>
              <tr>
                <th className="ms-0 ps-0 fw-bold" style={{width: '20%'}}>
                  <FormattedMessage
                    defaultMessage="Povezanost"
                    description="managereq-change-affiliation"
                  />
                </th>
                <th className="ms-0 ps-0 fw-bold" style={{width: '20%'}}>
                  <FormattedMessage
                    defaultMessage="Naziv ustanove"
                    description="managereq-change-institution"
                  />
                </th>
                <th className="ms-0 ps-0 fw-bold" style={{width: '30%'}}>
                </th>
                <th className="ms-0 ps-0 fw-bold" style={{width: '30%'}}>
                  <FormattedMessage
                    defaultMessage="Organizacijska jedinica"
                    description="managereq-change-orgunit"
                  />
                </th>
              </tr>
            </thead>
            <tbody>
              <tr>
                <td className="ms-0 ps-0">
                  { user.person_affiliation ? user.person_affiliation :  '\u2212'}
                </td>
                <td className="ms-0 ps-0" colSpan="2">
                  { user.person_institution ? user.person_institution : '\u2212'}
                </td>
                <td className="ms-0 ps-0">
                  { user.person_organisation ? user.person_organisation : '\u2212'}
                </td>
              </tr>
            </tbody>
          </Table>
        </Col>
      </Row>
    </>
  )
}


export const ManageRequestsChange = ({manageProject=false}) => {
  const pageTitle = usePageTitle(location)
  const [commentDisabled, setCommentDisabled] = useState(undefined);
  const { projId } = useParams()
  const [disabledFields, setDisabledFields] = useState(true)
  const [requestState, setRequestState] = useState(undefined)
  const { csrfToken, userDetails } = useContext(AuthContext)
  const intl = useIntl()
  const { locale } = useContext(IntlContext)

  const [areYouSureModal, setAreYouSureModal] = useState(false)
  const [modalTitle, setModalTitle] = useState(undefined)
  const [modalMsg, setModalMsg] = useState(undefined)
  const [onYesCall, setOnYesCall] = useState(undefined)
  const [onYesCallArg, setOnYesCallArg] = useState(undefined)

  const navigate = useNavigate()
  const queryClient = useQueryClient()

  const {status, data: nrProject, error} = useQuery({
      queryKey: ['change-project', projId],
      queryFn: () => fetchNrSpecificProject(projId),
  })

  function checkAmericanDateAndConvert(checkDate) {
    if (typeof(checkDate) === 'string' &&
      checkDate.match(/[0-9][0-9][0-9][0-9]-[0-9][0-9]-[0-9][0-9]/))
        return checkDate
    return convertToAmerican(checkDate)
  }

  const changeMutation = useMutation({
    mutationFn: (data) => {
      data['identifier'] = projId
      data['is_active'] = true
      data['name'] = data['requestName']
      data['reason'] = data['requestExplain']
      data['uses_ai_tech'] = extractYesNoValue(data['requestUsesAI'])
      data['date_start'] = checkAmericanDateAndConvert(data['startDate'])
      data['date_end'] = checkAmericanDateAndConvert(data['endDate'])

      if (!disabledFields)
        data['staff_emailSend'] = false

      data['resources_numbers'] = {
        'HPCnSlotsCPU': data['HPCnSlotsCPU'],
        'HPCnSlotsGPU': data['HPCnSlotsGPU'],
        'HPCnSlotsRAM': data['HPCnRAM'],
        'HPCnTempGB': data['HPCnTempGB'],
        'HPCnDiskGB': data['HPCnDiskGB'],
        'CLOUDnVM': data['CLOUDnVM'],
        'CLOUDnSlotsCPU': data['CLOUDnSlotsCPU'],
        'CLOUDnRAM': data['CLOUDnRAM'],
        'CLOUDnRAMVM': data['CLOUDnRAMVM'],
        'CLOUDnDiskGB': data['CLOUDnDiskGB'],
        'CLOUDnFastDiskGB': data['CLOUDnFastDiskGB'],
        'CLOUDnIPs': data['CLOUDnIPs'],
      }

      return changeProject(projId, data, csrfToken)
    },
    onSuccess: () => {
      const prefetchAllProjects = ({
        queryKey: ['all-projects'],
        queryFn: fetchAllNrProjects
      })
      const prefetchUsersInactive = ({
        queryKey: ['inactive-users'],
        queryFn: fetchUsersInactive
      })
      const prefetchActiveUsers = ({
        queryKey: ['active-users'],
        queryFn: fetchUsers
      })
      queryClient.prefetchQuery(prefetchAllProjects)
      queryClient.prefetchQuery(prefetchActiveUsers)
      queryClient.prefetchQuery(prefetchUsersInactive)
    }
  })

  const deleteMutation = useMutation({
    mutationFn: (projId) => {
      return deleteProject(projId, csrfToken)
    }
  })

  const rhfProps = useForm({
    defaultValues: {
      requestCroRisId: '',
      requestName: '',
      requestExplain: '',
      requestUsesAI: '',
      startDate: '',
      endDate: '',
      requestResourceType: '',
      HPCnSlotsCPU: '', HPCnSlotsGPU: '', HPCnRAM: '', HPCnTempGB: '', HPCnDiskGB: '',
      CLOUDnVM: '', CLOUDnSlotsCPU: '', CLOUDnRAM: '', CLOUDnRAMVM: '',
      CLOUDnFastDiskGB: '', CLOUDnDiskGB: '', CLOUDnIPs: '',
      scientificDomain: [
        {
          'name': '',
          'percent': '',
          'scientificfields': [
            {
              'name': '', 'percent': ''
            }
          ]
        },
      ],
      staff_requestResourceType: '',
      staff_comment: '',
      staff_emailSend: true,
    }
  });

  useEffect(() => {
    if (status === 'success' && nrProject) {
      rhfProps.setValue('requestCroRisId', nrProject.croris_id)
      rhfProps.setValue('requestCroRisFinance', nrProject.croris_finance)
      rhfProps.setValue('requestIdentifier', nrProject.identifier)
      rhfProps.setValue('requestName', nrProject.name)
      rhfProps.setValue('requestSummary', nrProject.croris_summary)
      rhfProps.setValue('requestExplain', nrProject.reason)
      rhfProps.setValue('requestUsesAI', buildYesNoValue(nrProject.uses_ai_tech, locale))
      rhfProps.setValue('startDate', nrProject.date_start)
      rhfProps.setValue('endDate', nrProject.date_end)
      rhfProps.setValue('scientificDomain', nrProject.science_field)
      rhfProps.setValue('HPCnSlotsCPU', nrProject.resources_numbers.HPCnSlotsCPU)
      rhfProps.setValue('HPCnSlotsGPU', nrProject.resources_numbers.HPCnSlotsGPU)
      rhfProps.setValue('HPCnRAM', nrProject.resources_numbers.HPCnSlotsRAM)
      rhfProps.setValue('HPCnTempGB', nrProject.resources_numbers.HPCnTempGB)
      rhfProps.setValue('HPCnDiskGB', nrProject.resources_numbers.HPCnDiskGB)
      rhfProps.setValue('CLOUDnVM', nrProject.resources_numbers.CLOUDnVM)
      rhfProps.setValue('CLOUDnSlotsCPU', nrProject.resources_numbers.CLOUDnSlotsCPU)
      rhfProps.setValue('CLOUDnRAM', nrProject.resources_numbers.CLOUDnRAM)
      rhfProps.setValue('CLOUDnRAMVM', nrProject.resources_numbers.CLOUDnRAMVM)
      rhfProps.setValue('CLOUDnDiskGB', nrProject.resources_numbers.CLOUDnDiskGB)
      rhfProps.setValue('CLOUDnFastDiskGB', nrProject.resources_numbers.CLOUDnFastDiskGB)
      rhfProps.setValue('CLOUDnIPs', nrProject.resources_numbers.CLOUDnIPs)
      rhfProps.setValue('requestResourceType', nrProject.resources_type)
      rhfProps.setValue('staff_requestResourceType', nrProject.staff_resources_type)
      rhfProps.setValue('staff_emailSend', true)

      rhfProps.setValue('approved_by', nrProject.approved_by)
      rhfProps.setValue('changed_by', nrProject.changed_by)
      rhfProps.setValue('denied_by', nrProject.denied_by)

      if (nrProject.staffcomment_set?.length > 0
        && nrProject.state.name === 'deny') {
        let lenPr = nrProject.staffcomment_set.length
        let last = nrProject.staffcomment_set[lenPr - 1]
        rhfProps.setValue('staff_comment', last.comment)
      }
      setCommentDisabled(true)

      let newState = setInitialState()
      newState[nrProject.state.name] = true,
      setRequestState(newState)
    }

    if (status === 'error' && error.message.includes('403'))
      navigate(defaultUnAuthnRedirect)
  }, [nrProject, status])

  const onSubmit = (data) => {
    data['requestState'] = requestState
    let whichState = findTrueState(data['requestState'])
    if (whichState === 'approve'
      && (!data['staff_requestResourceType'] || data['staff_requestResourceType'].length === 0)) {
      toast.error(
        <span className="font-monospace text-dark">
          {
            manageProject
              ? intl.formatMessage({
                defaultMessage: "Pri odobravanju projekta morate se izjasniti o dodijeljenom tipu resursa.",
                description: "managereq-change-toast-msg1"
              })
              : intl.formatMessage({
                defaultMessage: "Pri odobravanju zahtjeva morate se izjasniti o dodijeljenom tipu resursa.",
                description: "managereq-change-toast-msg2"
              })
          }
        </span>, {
          autoClose: false,
          toastId: 'manreq-change-no-reqtype',
        }
      )
      return null
    }

    if (whichState === 'deny' && !data['staff_comment']) {
      toast.error(
        <span className="font-monospace text-dark">
          {
            manageProject
              ?
                intl.formatMessage({
                  defaultMessage: "Pri odbijanju projekta morate se izjasniti o razlogu.",
                  description: "managereq-change-toast-msg3"
                })
              :
                intl.formatMessage({
                  defaultMessage: "Pri odbijanju zahtjeva morate se izjasniti o razlogu.",
                  description: "managereq-change-toast-msg4"
                })
          }
        </span>, {
          autoClose: false,
          toastId: 'manreq-change-no-reqcomment',
        }
      )
      return null
    }

    setAreYouSureModal(!areYouSureModal)
    setModalTitle(
      `${manageProject ?
          intl.formatMessage({
            defaultMessage: 'Obrada projekta',
            description: "managereq-change-modal-title-1"
          })
        :
          intl.formatMessage({
            defaultMessage: 'Obrada korisničkog zahtjeva',
            description: "managereq-change-modal-title-2"
          })
      }`
    )
    setModalMsg(`Da li ste sigurni da želite mijenjati ${manageProject ? 'projekt' : 'korisnički zahtjev?'}`)
    setOnYesCall('dochangereq')
    setOnYesCallArg(data)
    // alert(JSON.stringify(data, null, 2));
  }

  function onYesCallback() {
    if (onYesCall == 'dochangereq') {
      doChange(onYesCallArg)
    }
    if (onYesCall == 'dodeletereq') {
      doDelete()
    }
  }

  const doDelete = () => {
    deleteMutation.mutate(projId, {
      onSuccess: () => {
        queryClient.invalidateQueries({ queryKey: ['all-projects'] })
        toast.success(
          <span className="font-monospace text-dark">
            {
              manageProject ?
                intl.formatMessage({
                  defaultMessage: "Projekt je uspješno obrisan",
                  description: "managereq-change-delete-1"
                })
              :
                intl.formatMessage({
                  defaultMessage: "Zahtjev je uspješno obrisan",
                  description: "managereq-change-delete-2"
                })
            }
          </span>, {
            toastId: 'manreq-ok-delete',
            autoClose: 2500,
            delay: 500,
            onClose: () => {navigate(url_ui_prefix + `${manageProject ? '/projects' : '/requests'}`)}
          }
        )
      },
      onError: (error) => {
        toast.error(
          <span className="font-monospace text-dark">
            {
              manageProject ?
                intl.formatMessage({
                  defaultMessage: "Projekt nije bilo moguće obrisati:",
                  description: "managereq-change-delete-fail-1"
                })
              :
                intl.formatMessage({
                  defaultMessage: "Zahtjev nije bilo moguće obrisati:",
                  description: "managereq-change-delete-fail-2"
                })
            }
            { error.message }
          </span>, {
            toastId: 'manreq-ok-delete',
            autoClose: 2500,
            delay: 1000
          }
        )
      },
    })
  }

  const doChange = (data) => {
    // alert(JSON.stringify(data, null, 2))
    changeMutation.mutate(data, {
      onSuccess: () => {
        queryClient.invalidateQueries({ queryKey: ['change-project'] })
        toast.success(
          <span className="font-monospace text-dark">
            {
              manageProject ?
                intl.formatMessage({
                  defaultMessage: "Projekt je uspješno promijenjen",
                  description: "managereq-change-changed-1"
                })
              :
                intl.formatMessage({
                  defaultMessage: "Zahtjev je uspješno promijenjen",
                  description: "managereq-change-changed-2"
                })
            }
          </span>, {
            toastId: 'manreq-ok-change',
            autoClose: 2500,
            delay: 500,
            onClose: () => {navigate(url_ui_prefix + `${manageProject ? '/projects' : '/requests'}`)}
          }
        )
      },
      onError: (error) => {
        toast.error(
          <span className="font-monospace text-dark">
            {
              manageProject ?
                intl.formatMessage({
                  defaultMessage: "Projekt nije bilo moguće promijeniti:",
                  description: "managereq-change-changefail-1"
                })
              :
                intl.formatMessage({
                  defaultMessage: "Zahtjev nije bilo moguće promijeniti:",
                  description: "managereq-change-changefail-2"
                })
            }
            { error.message }
          </span>, {
            toastId: 'manreq-ok-change',
            autoClose: 2500,
            delay: 1000
          }
        )
      },
    })
  }

  if (nrProject && requestState) {
    return (
      <>
        <Row>
          <PageTitle pageTitle={pageTitle} isEditing={!disabledFields} intl={intl}/>
        </Row>
        <ModalAreYouSure
          isOpen={areYouSureModal}
          toggle={() => setAreYouSureModal(!areYouSureModal)}
          title={modalTitle}
          msg={modalMsg}
          onYes={onYesCallback} />
        <Row>
          <Col>
            <FormProvider {...rhfProps}>
              <Form onSubmit={rhfProps.handleSubmit(onSubmit)} className="needs-validation">
                <div className={!disabledFields ? 'staff-change-editing' : ''}>
                  <LeadBasicInfo leadInfo={ extractLeaderName(nrProject.userproject_set) } />
                  {
                    nrProject.project_type.name === 'research-croris' &&
                      <CroRisDescription fieldsDisabled={
                        nrProject.project_type['name'] === 'research-croris'
                          && !disabledFields
                          ? true
                          : disabledFields
                        }
                      />
                  }
                  <GeneralFields fieldsDisabled={disabledFields}
                    projectInfo={nrProject} manageProject={manageProject}
                    isResearch={nrProject.project_type['name'] === 'research-croris'}
                    allowExtendedStartDate={userDetails?.is_staff || userDetails?.is_superuser}
                    allowExtendedEndDate={userDetails?.is_staff || userDetails?.is_superuser}
                  />
                  <ResourceFields fieldsDisabled={disabledFields} />
                  <Row style={{height: '50px'}}>
                  </Row>
                </div>
                <RequestHorizontalRulerRed />
                <ProcessRequest
                  disabledFields={disabledFields}
                  setDisabledFields={setDisabledFields}
                  requestState={requestState}
                  setRequestState={setRequestState}
                  initialProjectState={nrProject.state.name}
                  commentDisabled={commentDisabled}
                  setCommentDisabled={setCommentDisabled}
                  modalProps={{setAreYouSureModal, setModalTitle, setModalMsg,
                    setOnYesCall, areYouSureModal}}
                  manageProject={manageProject}
                />
              </Form>
            </FormProvider>
          </Col>
        </Row>
      </>
    )
  }
};


const ProjectState = ({requestState, setCommentDisabled, setRequestState, initialProjectState}) => {
  let currentState = findTrueState(requestState)

  return (
    <>
      {
        (currentState === 'submit-extend' || initialProjectState === 'submit-extend') ?
          <Col md={{span: 2}}/>
        :
          <Col md={{span: 3}}/>
      }
      {
        (currentState == 'submit-extend' || currentState == 'extend') ?
          <Col md={{span: 2}}>
            <Extend/>
            <br/>
            <p className="fs-5">
              <FormattedMessage
                defaultMessage="Produljen"
                description="managereq-change-extend"
              />
            </p>
            <Button
              style={{height: '30px', width: '30px'}}
              variant={!requestState['extend'] ? "outline-success" : "success"}
              onClick={() => {
                setCommentDisabled(true)
                setRequestState(ToggleState(requestState, 'extend'))
              }}
            />
          </Col>
        :
          currentState == 'approve-expire' ?
            <Col md={{span: 2}}>
              <ApproveExpire/>
              <br/>
              <p className="fs-5">
                <FormattedMessage
                  defaultMessage="Pred istekom"
                  description="managereq-change-approveexpire"
                />
              </p>
              <Button
                style={{height: '30px', width: '30px'}}
                variant={!requestState['approve-expire'] ? "outline-success" : "success"}
                onClick={() => {
                  setCommentDisabled(true)
                  setRequestState(ToggleState(requestState, 'approve-expire'))
                }}
              />
            </Col>
          :
            <Col md={{span: 2}}>
              <Approve/>{' '}
              <br/>
              <p className="fs-5">
                <FormattedMessage
                  defaultMessage="Odobren"
                  description="managereq-change-approve"
                />
              </p>
              <Button
                style={{height: '30px', width: '30px'}}
                variant={!requestState['approve'] ? "outline-success" : "success"}
                onClick={() => {
                  setCommentDisabled(true)
                  setRequestState(ToggleState(requestState, 'approve'))
                }}
              />
            </Col>
      }
      {
        (currentState === 'submit-extend' || initialProjectState === 'submit-extend') &&
          <Col md={{span: 2}} className="mt-sm-4 mt-lg-0 mt-md-0 mt-4">
            <Submit/>{' '}
            <br/>
            <p className="fs-5">
              <FormattedMessage
                defaultMessage="Obrada"
                description="managereq-change-process"
              />
            </p>
            <Button
              style={{height: '30px', width: '30px'}}
              variant={!requestState['submit-extend'] ? "outline-success" : "success"}
              onClick={() => {
                setCommentDisabled(true)
                setRequestState(ToggleState(requestState, 'submit-extend'))
              }}
            />
          </Col>
      }
      <Col md={{span: 2}} className="mt-sm-4 mt-lg-0 mt-md-0 mt-4">
        <Expire/>{' '}
        <br/>
        <p className="fs-5">
          <FormattedMessage
            defaultMessage="Završen"
            description="managereq-change-expire"
          />
        </p>
        <Button
          variant={!requestState['expire'] ? "outline-success" : "success"}
          style={{height: '30px', width: '30px'}}
          onClick={() => {
            setCommentDisabled(true)
            setRequestState(ToggleState(requestState, 'expire'))
          }}
        />
      </Col>
    </>
  )
}


const RequestState = ({requestState, setCommentDisabled, setRequestState}) => {
  let currentState = findTrueState(requestState)

  return (
    <>
      <Col md={{span: 1}}/>
      {
        (currentState == 'submit-extend' || currentState == 'extend') ?
          <Col md={{span: 2}}>
            <Extend/>
            <br/>
            <p className="fs-5">
              <FormattedMessage
                defaultMessage="Produljen"
                description="managereq-change-extend"
              />
            </p>
            <Button
              style={{height: '30px', width: '30px'}}
              variant={!requestState['extend'] ? "outline-success" : "success"}
              onClick={() => {
                setCommentDisabled(true)
                setRequestState(ToggleState(requestState, 'extend'))
              }}
            />
          </Col>
        :
          currentState == 'approve-expire' ?
            <Col md={{span: 2}}>
              <ApproveExpire/>
              <br/>
              <p className="fs-5">
                <FormattedMessage
                  defaultMessage="Pred istekom"
                  description="managereq-change-approveexpire"
                />
              </p>
              <Button
                style={{height: '30px', width: '30px'}}
                variant={!requestState['approve-expire'] ? "outline-success" : "success"}
                onClick={() => {
                  setCommentDisabled(true)
                  setRequestState(ToggleState(requestState, 'approve-expire'))
                }}
              />
            </Col>
          :
            <Col md={{span: 2}}>
              <Approve/>{' '}
              <br/>
              <p className="fs-5">
                <FormattedMessage
                  defaultMessage="Odobren"
                  description="managereq-change-approve"
                />
              </p>
              <Button
                style={{height: '30px', width: '30px'}}
                variant={!requestState['approve'] ? "outline-success" : "success"}
                onClick={() => {
                  setCommentDisabled(true)
                  setRequestState(ToggleState(requestState, 'approve'))
                }}
              />
            </Col>
      }
      {
        (currentState == 'submit-extend' || currentState == 'extend') ?
          <Col md={{span: 2}} className="mt-sm-4 mt-lg-0 mt-md-0 mt-4">
            <Submit/>{' '}
            <br/>
            <p className="fs-5">
              <FormattedMessage
                defaultMessage="Obrada"
                description="managereq-change-process"
              />
            </p>
            <Button
              style={{height: '30px', width: '30px'}}
              variant={!requestState['submit-extend'] ? "outline-success" : "success"}
              onClick={() => {
                setCommentDisabled(true)
                setRequestState(ToggleState(requestState, 'submit-extend'))
              }}
            />
          </Col>
        :
          <Col md={{span: 2}} className="mt-sm-4 mt-lg-0 mt-md-0 mt-4">
            <Submit/>{' '}
            <br/>
            <p className="fs-5">
              <FormattedMessage
                defaultMessage="Obrada"
                description="managereq-change-process"
              />
            </p>
            <Button
              style={{height: '30px', width: '30px'}}
              variant={!requestState['submit'] ? "outline-success" : "success"}
              onClick={() => {
                setCommentDisabled(true)
                setRequestState(ToggleState(requestState, 'submit'))
              }}
            />
          </Col>
      }
      <Col md={{span: 2}} className="mt-sm-4 mt-lg-0 mt-md-0 mt-4">
        <Deny/>{' '}
        <br/>
        <p className="fs-5">
          <FormattedMessage
            defaultMessage="Odbijen"
            description="managereq-change-deny"
          />
        </p>
        <Button
          variant={!requestState['deny'] ? "outline-success" : "success"}
          style={{height: '30px', width: '30px'}}
          onClick={() => {
            setCommentDisabled(false)
            setRequestState(ToggleState(requestState, 'deny'))
          }}
        />
      </Col>
      <Col md={{span: 2}} className="mt-sm-4 mt-lg-0 mt-md-0 mt-4">
        <Expire/>{' '}
        <br/>
        <p className="fs-5">
          <FormattedMessage
            defaultMessage="Završen"
            description="managereq-change-expire"
          />
        </p>
        <Button
          variant={!requestState['expire'] ? "outline-success" : "success"}
          style={{height: '30px', width: '30px'}}
          onClick={() => {
            setCommentDisabled(true)
            setRequestState(ToggleState(requestState, 'expire'))
          }}
        />
      </Col>
    </>
  )
}


const ProcessRequest = ({disabledFields, setDisabledFields, requestState,
  setRequestState, initialProjectState, commentDisabled, setCommentDisabled,
  modalProps, manageProject}) => {
  const { control, getValues, setValue, formState: {errors} } = useFormContext();
  const { ResourceTypesToSelectAdmin } = useContext(SharedData);

  const deniedBy = getValues('denied_by')
  const approvedBy = getValues('approved_by')
  const changedBy = getValues('changed_by')

  const {status: statusPE, data: projectsExtends} = useQuery({
      queryKey: ['change-projectsextends-lead'],
      queryFn: () => fetchExtendSpecificProject(getValues('requestIdentifier'))
  })

  const intl = useIntl()

  let sendEmailDisabled = true
  setValue('staff_emailSend', false)

  if (initialProjectState === 'submit' && requestState['deny'])
    setValue('staff_requestResourceType', '')

  if (initialProjectState === 'approve' && requestState['approve']) {
    sendEmailDisabled = false
    setValue('staff_emailSend', false)
  }
  else if (requestState['approve']) {
    sendEmailDisabled = false
    setValue('staff_emailSend', true)
    if (!getValues('staff_requestResourceType'))
      setValue('staff_requestResourceType', [
        {
          "label": "JUPYTER",
          "value": "JUPYTER"
        }
    ])
  }
  else if (requestState['deny']) {
    sendEmailDisabled = false
    setValue('staff_emailSend', true)
  }

  return (
    <>
      <Row>
        <Col md={{span: 12}} className="me-0">
          <span className="ps-2 pe-2 pt-1 pb-1 text-white fs-3 ms-4 mb-4 mt-4" style={{backgroundColor: "#b04c46"}}>
            {
              manageProject ?
                intl.formatMessage({
                  defaultMessage: "Promjena",
                  description: "managereq-change-process-title-1"
                })
              :
                intl.formatMessage({
                  defaultMessage: "Obrada",
                  description: "managereq-change-process-title-2"
                })
            }
          </span>
        </Col>
      </Row>
      <Row className="d-flex flex-row justify-content-end">
        <Col md={{span: 6}} lg={{span: 5}} xl={{span: 3}} className="d-flex flex-row mt-md-3 mt-sm-3 ms-sm-4 mt-lg-0 mt-3 justify-content-center">
          <Button variant="danger" className="me-lg-1 me-md-1 me-sm-1 me-1" onClick={() => {
            modalProps.setAreYouSureModal(!modalProps.areYouSureModal)
            modalProps.setModalTitle(intl.formatMessage({
              defaultMessage: 'Brisanje korisničkog zahtjeva',
              description: "managereq-change-modaldelete-title"
            }))
            modalProps.setModalMsg(intl.formatMessage({
              defaultMessage: 'Da li ste sigurni da želite brisati korisnički zahtjev?',
              description: "managereq-change-modaldelete-msg"
            }))
            modalProps.setOnYesCall('dodeletereq')}}
          >
            {
              manageProject
                ?
                  intl.formatMessage({
                    defaultMessage: "Obriši projekt" ,
                    description: "managereq-change-buttonlabel-delete-1"
                  })
                :
                  intl.formatMessage({
                    defaultMessage: "Obriši zahtjev",
                    description: "managereq-change-buttonlabel-delete-2"
                  })
            }
          </Button>
          <Button variant="danger"
            className="me-lg-1 me-md-3 me-sm-3"
            onClick={() => setDisabledFields(!disabledFields)}
            active={!disabledFields}
          >
            {
              manageProject
                ?
                  intl.formatMessage({
                    defaultMessage: "Uredi projekt" ,
                    description: "managereq-change-buttonlabel-edit-1"
                  })
                :
                  intl.formatMessage({
                    defaultMessage: "Uredi zahtjev",
                    description: "managereq-change-buttonlabel-edit-2"
                  })
            }
          </Button>
        </Col>
      </Row>
      <Row>
        <Col className="text-left" md={{span: 10}}>
          <Form.Label
            htmlFor="projectTitle"
            aria-label="projectTitle">
          </Form.Label>
        </Col>
      </Row>
      <Row style={{'height': '10px'}}/>
      <Row>
        <Col md={{span: 1}}>
        </Col>
        <Col md={{offset: 2, span: 8}} className="ps-2 pe-2 pt-1 pb-3 mb-3 fw-bold fs-5 ms-5">
          <span >
            {
              manageProject
                ?
                  intl.formatMessage({
                    defaultMessage: "Stanje projekta:" ,
                    description: "managereq-change-process-title-3"
                  })
                :
                  intl.formatMessage({
                    defaultMessage: "Stanje zahtjeva:",
                    description: "managereq-change-process-title-4"
                  })
            }
          </span>
        </Col>
      </Row>
      <Row style={{'height': '30px'}}/>
      <Row className="mt-2 mb-5 text-center">
        <Col md={{span: 1}}>
        </Col>
        {
          manageProject ?
            <ProjectState
              requestState={requestState}
              setCommentDisabled={setCommentDisabled}
              setRequestState={setRequestState}
              initialProjectState={initialProjectState}
            />
          :
            <RequestState
              requestState={requestState}
              setCommentDisabled={setCommentDisabled}
              setRequestState={setRequestState}
            />
        }
      </Row>
      {
        !manageProject &&
        <Row>
          <Col className="d-flex justify-content-center fst-italic">
            <p className="fw-bold">
              <FormattedMessage
                defaultMessage="Napomena:"
                description="managereq-change-remark"
              />
            </p>&nbsp;
            <p>
              <FormattedMessage
                defaultMessage="Inicijalno stanje zahtjeva:"
                description="managereq-change-remark-initialstate"
              />
              {' '}
              <span className="text-decoration-underline">
                { StateShortString(initialProjectState) }
              </span>
              <br/>
              {
                initialProjectState === 'approve-expire' ?
                  <FormattedMessage
                    defaultMessage='Voditelj je dužan podnijeti zahtjev za produljenjem'
                    description="managereq-change-remark-msg-1"
                  />
                :
                  initialProjectState === 'submit-extend' ?
                    <FormattedMessage
                      defaultMessage='Voditelj će biti obaviješten emailom o promjeni stanja u "Produljen" ili "Odbijen".'
                      description="managereq-change-remark-msg-2"
                    />
                  :
                    <FormattedMessage
                      defaultMessage='Voditelj će biti obaviješten emailom o promjeni stanja u "Odobren" ili "Odbijen".'
                      description="managereq-change-remark-msg"
                    />
              }
            </p>
          </Col>
        </Row>
      }
      {
        (requestState['extend'] || requestState['submit-extend']) && projectsExtends &&
        <Row className="ms-1 mt-3">
          <Col md={{span: 10, offset: 1}}>
            <ProjectExtendTable projectsExtends={projectsExtends} myView={false} />
          </Col>
        </Row>
      }
      <Row className="mt-4">
        <Col style={{width: '150px'}} md={{span: 1}}/>
        <Col md={{span: 8}}>
          <Form.Label
            htmlFor="staff_requestResourceType"
            aria-label="staff_requestResourceType"
            className="fw-bold mt-3 fs-5 text-right form-label">
            <FormattedMessage
              defaultMessage="Dodijeljeni tip resursa:"
              description="managereq-change-resource-given"
            />
          </Form.Label>
          <Controller
            name="staff_requestResourceType"
            control={control}
            render={ ({field}) =>
              <CustomReactSelect
                aria-label="staff_requestResourceType"
                closeMenuOnSelect={false}
                forwardedRef={field.ref}
                id="staff_requestResourceType"
                isMulti
                options={ResourceTypesToSelectAdmin}
                placeholder={ intl.formatMessage({
                  defaultMessage: "Odaberi",
                  description: "managereq-change-choose"
                })}
                value={getValues('staff_requestResourceType')}
                onChange={(e) => setValue('staff_requestResourceType', e)}
                resourceTypeMultiValue={true}
              />
            }
          />
        </Col>
      </Row>
      {
        !manageProject &&
        <>
          <Row className="mt-3">
            <Col style={{width: '150px'}} md={{span: 1}}/>
            <Col md={{span: 10}}>
              <Form.Label
                htmlFor="staff_comment"
                className="fw-bold mt-3 fs-5 form-label"
                aria-label="staff_comment">
                <FormattedMessage
                  defaultMessage="Dodatni komentar prilikom <u><i>odbijanja</i></u> zahtjeva:"
                  description="managereq-change-extra-comment"
                  values={{
                    u: (chunks) => <u>{chunks}</u>,
                    i: (chunks) => <i>{chunks}</i>
                  }}
                />
              </Form.Label>
              <Controller
                name="staff_comment"
                control={control}
                render={ ({field}) =>
                  <textarea
                    id="staff_comment"
                    {...field}
                    aria-label="staff_comment"
                    disabled={commentDisabled}
                    type="text"
                    placeholder={intl.formatMessage({
                      defaultMessage: "Komentar ide bez persiranja i potpisa jer će oni biti automatski dodani",
                      description: "managereq-change-staff-comment"
                    })}
                    className="form-control"
                    rows="10"
                  />
                }
              />
            </Col>
          </Row>
          <Row className="mt-3">
            <Col style={{width: '150px'}} md={{span: 1}}/>
            <Col md={{span: 9}}>
              <Controller
                name="staff_emailSend"
                control={control}
                render={({field}) =>
                  <Form.Check
                    {...field}
                    type="switch"
                    role="switch"
                    disabled={sendEmailDisabled}
                    checked={disabledFields ? getValues('staff_emailSend') : false}
                    className="fw-bold fst-italic"
                    label={
                      <FormattedMessage
                        defaultMessage="Šalji email voditelju"
                        description="managereq-change-email-manager"
                      />
                    }
                  />
                }
              />
            </Col>
          </Row>
          <Row style={{'height': '100px'}}/>
        </>
      }
      <Row style={{'height': '50px'}}/>
      <Row className="justify-content-end fst-italic">
        <Col md={{span: 4}} className="fs-6 mt-3">
          <span className="fw-bold">
            <FormattedMessage
              defaultMessage="Obradio:"
              description="managereq-change-handled"
            />{'  '}
          </span>
          {
            ['approve', 'extend', 'expire'].indexOf(initialProjectState) >= 0 ?
              approvedBy ? approvedBy.first_name + ' ' + approvedBy.last_name : '\u2212'
            :
              initialProjectState === 'deny' ?
                approvedBy ?
                  approvedBy.first_name + ' ' + approvedBy.last_name
                :
                  deniedBy ?
                    deniedBy.first_name + ' ' + deniedBy.last_name
                  :  '\u2212'
              :  '\u2212'
          }
        </Col>
      </Row>
      {
        changedBy &&
        <Row className="justify-content-end fst-italic">
          <Col md={{span: 4}} className="fs-6 mt-1">
            <span className="fw-bold">
              <FormattedMessage
                defaultMessage="Promijenio:"
                description="managereq-change-changed"
              />{'  '}
            </span>
            {
              changedBy ? changedBy.first_name + ' ' + changedBy.last_name : '\u2212'
            }
          </Col>
        </Row>
      }
      <Row className="mt-5 mb-5 text-center">
        <Col>
          <Button disabled={!disabledFields} size="lg" variant="success"
            id="submit-button" type="submit">
            <FontAwesomeIcon icon={faSave}/>{' '}
            <FormattedMessage
              defaultMessage="Spremi promjene"
              description="managereq-change-button-save"
            />
          </Button>
        </Col>
      </Row>
    </>
  )
}
