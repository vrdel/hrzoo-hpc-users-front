import React from 'react'
import {
  Badge,
  Col,
  Form,
} from 'react-bootstrap';
import { ProjectTypeLabel, TypeColor } from 'Config/map-projecttypes';
import { FormattedMessage } from 'react-intl';
import _ from "lodash";


const ExtractUsers = ({projectUsers}) => {
  return (
    projectUsers.map((user, i) =>
      <React.Fragment key={`wrap-project-users-${i}`}>
        <Badge bg="secondary" className="fs-6 mb-2 fw-normal" key={`project-users-${i}`}>
          { user.first_name }
          {' '}
          { user.last_name }
        </Badge>
        {'   '}
      </React.Fragment>
    )
  )
}


export const GeneralInfo = ({project, isSubmitted}) => {
  let leadInstitute = project.institute.filter(inst => inst['class'] === 'nositelj')

  if (leadInstitute.length === 0)
    leadInstitute = project.institute[0]
  else
    leadInstitute = leadInstitute[0]

  return (
    <>
      <Col className="text-left fw-bold" md={{span: 2}}>
        <FormattedMessage
          defaultMessage="Šifra:"
          description="generalproject-identifier"
        />
      </Col>
      <Col md={{span: 3}}>
        <Form.Label
          htmlFor="projectTime"
          aria-label="projectTime"
          className="mr-1 fw-bold">
          <FormattedMessage
            defaultMessage="Trajanje:"
            description="generalproject-duration"
          />
        </Form.Label>
      </Col>
      <Col md={{span: 3}}>
        <Form.Label
          htmlFor="projectType"
          aria-label="projectType"
          className="mr-1 fw-bold">
          <FormattedMessage
            defaultMessage="Vrsta:"
            description="generalproject-type"
          />
        </Form.Label>
      </Col>
      <Col md={{span: 4}}>
        <Form.Label
          htmlFor="projectInstitution"
          aria-label="projectInstitution"
          className="mr-1 fw-bold">
          <FormattedMessage
            defaultMessage="Ustanova:"
            description="generalproject-institute"
          />
        </Form.Label>
      </Col>

      <div className="w-100"></div>

      <Col md={{span: 2}}>
        <div className="p-2 fs-5">
          {
            project.identifier ?
              <Badge bg={isSubmitted ? "secondary" : "primary"} className="fw-normal">
                { project.identifier }
              </Badge>
            :
              '\u2212'
          }
        </div>
      </Col>
      <Col md={{span: 3}}>
        <div className="p-2 fs-5 font-monospace">
          { project.start } &minus; { project.end }
        </div>
      </Col>
      <Col md={{span: 3}}>
        <div className="p-2 fs-5">
          <Badge bg={isSubmitted ? "secondary" : "dark"} className="fw-normal">
            {project.type}
          </Badge>
        </div>
      </Col>
      <Col md={{span: 4}}>
        <div className="p-2">
          <span className="fst-italic">
            <Badge className="bg-secondary-subtle fw-normal text-dark fs-6">
              {leadInstitute.name}
            </Badge>
          </span>
          <br/>
          <small>{leadInstitute.class}</small>
        </div>
      </Col>
    </>
  )
}


export const Persons = ({project, person_info, projectsLeadUsers}) => {
  return (
    <>
      <Col md={{span: 12}}>
        <Form.Label
          htmlFor="projectPersons"
          aria-label="projectPersons"
          className="mr-1 form-label fw-bold">
          <FormattedMessage
            defaultMessage="Osobe:"
            description="generalproject-persons"
          />
        </Form.Label>
      </Col>

      <Col md={{span: 12}}>
        <div className="p-2">
          <Badge bg="dark" className="fs-6 mb-2 fw-normal">
            { person_info.first_name }
            {' '}
            { person_info.last_name }
          </Badge>
          {'   '}
          <ExtractUsers projectUsers={[...projectsLeadUsers[project['croris_id']]]} />
        </div>
      </Col>
    </>
  )
}


export const Finance = ({project}) => {
  return (
    <>
      <Col md={{span: 12}}>
        <Form.Label
          htmlFor="projectFinance"
          aria-label="projectFinance"
          className="mr-1 mt-3 form-label fw-bold">
          <FormattedMessage
            defaultMessage="Financijer:"
            description="generalproject-finance"
          />
        </Form.Label>
      </Col>
      <Col md={{span: 12}} className="mb-2">
        <div className="p-2">
          {
            project.finance.length > 1
              ?
                project.finance.map((finance, i) =>
                  <span key={`croris-finance-${i}`} className="fst-italic">
                    <Badge className="bg-warning-subtle fw-normal text-dark fs-6 me-2" key="project-institute">
                      { finance.name }
                    </Badge>
                  </span>
                )
              :
                <span className="fst-italic">
                  <Badge className="bg-warning-subtle fw-normal fs-6 text-dark">
                    { project.finance[0].name }
                  </Badge>
                </span>
          }
        </div>
      </Col>
    </>
  )
}


export const CrorisUrl = ({project}) => {
  return (
    <>
      <Col md={{span: 12}}>
        <Form.Label
          htmlFor="projectCrorisUrl"
          aria-label="projectCrorisUrl"
          className="mr-1 mt-3 form-label fw-bold">
          <FormattedMessage
            defaultMessage="CroRIS poveznica:"
            description="generalproject-crorislink"
          />
        </Form.Label>
      </Col>
      <Col md={{span: 10}}>
        <a href={`https://www.croris.hr/projekti/projekt/${project.croris_id}`} className="ps-2" target="_blank" style={{'textDecoration': 'none'}} rel="noopener noreferrer">
          https://www.croris.hr/projekti/projekt/{project.croris_id}
        </a>
      </Col>
    </>
  )
}


export const Summary = ({project, isSubmitted}) => {
  return (
    <>
      <Col md={{span: 12}}>
        <Form.Label
          htmlFor="projectSummary"
          aria-label="projectSummary"
          className="mr-1 mt-2 form-label fw-bold">
          <FormattedMessage
            defaultMessage="Opis:"
            description="generalproject-description"
          />
        </Form.Label>
      </Col>
      <Col md={{span: 12}} className="mb-3">
        <textarea
          id="projectSummary"
          className="form-control fst-italic"
          rows="6"
          style={{backgroundColor: "rgba(255, 255, 255, 0)"}}
          disabled={isSubmitted}
          defaultValue={
            project.summary
          }
        />
      </Col>
    </>
  )
}


export const ProjectTypeBadge = ({projectInfo}) => {
  if (projectInfo)
    return (
      <span className={`badge fw-normal position-relative ${TypeColor(projectInfo.project_type.name)}`} >
        <ProjectTypeLabel type={projectInfo.project_type.name} />
        {
          _.findIndex(projectInfo.croris_finance, (fin) => fin.name?.toLowerCase().includes('euro')) > -1 &&
          <span className="position-absolute fw-normal top-100 start-100 translate-middle badge rounded-pill bg-danger">
            EU
            <span className="visually-hidden">EU</span>
          </span>
        }
        {
          projectInfo.uses_ai_tech &&
          <span className="position-absolute fw-normal top-100 start-0 translate-middle badge rounded-pill bg-danger">
            AI
            <span className="visually-hidden">AI</span>
          </span>
        }
        {
          projectInfo.approved_by?.username === 'merlin@srce.hr' &&
          <span className="position-absolute fw-normal top-100 start-100 translate-middle badge rounded-pill bg-danger">
            Merlin
            <span className="visually-hidden">Merlin</span>
          </span>
        }
      </span>
    )
  else
    return null
}
