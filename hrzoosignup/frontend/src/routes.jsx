import React, { useContext } from 'react'
import {
  Routes, Route, BrowserRouter, Navigate
} from 'react-router';
import BasePage from 'Components/BasePage';
import LoginPrivate from 'Pages/login-private';
import LoginOffical from 'Pages/login-official';
import MyRequestsList from 'Pages/my-requests/list';
import { MyRequestChange } from 'Pages/my-requests/change';
import { ProjectChange } from 'Pages/projects/change';
import NewRequest from 'Pages/new-request';
import { ManageRequestsChange } from 'Pages/manage-requests/change';
import { ManageRequestsList } from 'Pages/manage-requests/list';
import ResearchProjectRequest from 'Pages/new-requests/research-project';
import ResearchProjectRequestSelected from 'Pages/new-requests/research-project-selected';
import GeneralRequest from 'Pages/new-requests/general';
import InstituteRequest from 'Pages/new-requests/institute-project';
import InternalRequest from 'Pages/new-requests/internal-project';
import SrceWorkShopRequest from 'Pages/new-requests/srce-workshop';
import NewRequestIndex from 'Pages/new-requests/index';
import EmailInvitation from 'Pages/email-invite';
import Saml2LoginRedirect from 'Pages/saml2-login-redirect';
import Saml2Error from 'Pages/saml2-error';
import PublicKeys from 'Pages/public-keys/list';
import NewPublicKey from 'Pages/public-keys/add';
import MembershipsChange from 'Pages/memberships/change';
import MembershipsList from 'Pages/memberships/list';
import MyInfo from 'Pages/my-info';
import NotFound from 'Pages/notfound';
import Root from 'Pages/root';
import {
  MyAccounting,
  ProjectAccounting,
  ProjectUsersAccounting
} from "Pages/accounting";
import { isActiveSession } from 'Api/auth';
import { useQuery } from '@tanstack/react-query';
import { AuthContext } from 'Components/AuthContextProvider';
import { UsersList, UsersInactiveList } from 'Pages/users/list';
import UserChange from 'Pages/users/change';
import { ProjectsList } from 'Pages/projects/list';


function getAndSetReferrer() {
  let referrer = localStorage.getItem('referrer');
  let stackUrls = undefined;

  if (referrer)
    stackUrls = JSON.parse(referrer);
  else
    stackUrls = new Array();

  // track only last 3 urls
  if (stackUrls.length === 3) {
    stackUrls = new Array();
    stackUrls.push(window.location.pathname);
  }
  else if (stackUrls.indexOf(window.location.pathname) === -1)
    stackUrls.push(window.location.pathname);
  localStorage.setItem('referrer', JSON.stringify(stackUrls));
}


const ProtectedRoute = ({sessionData, children}) => {
  const { isLoggedIn, userDetails } = useContext(AuthContext)

  if ((isLoggedIn || sessionData.active)
    && (userDetails.is_staff || userDetails.is_superuser))
    return children
  else
    return null
}


const ProjectLeaderRoute = ({sessionData, children}) => {
  const { userDetails } = useContext(AuthContext)
  const user = sessionData?.userdetails || userDetails
  const isLead = user?.userproject_set?.some(item => item.role?.name === "lead")

  return isLead ? children : <Navigate to="/ui/my-accounting" replace />
}


const BaseRoutes = () => {
  const { status: sessionStatus, data: sessionData} = useQuery({
    queryKey: ['sessionactive'],
    queryFn: isActiveSession,
  })


  getAndSetReferrer();

  if (sessionStatus == 'success' && sessionData) {
    return (
      <BrowserRouter
        future={{
          v7_startTransition: true,
        }}
      >
        <Routes>
          <Route path="ui" element={
            <Root /> }
          >
            <Route path="login-priv" element={
              <LoginPrivate sessionData={sessionData} />}
            />
            <Route path="login" element={
              <LoginOffical sessionData={sessionData} />}
            />
            <Route path="saml2-error/" element={
              <Saml2Error sessionData={sessionData} />}
            >
              <Route path=":errorType" element={
                <Saml2Error sessionData={sessionData} />}
              />
            </Route>
            <Route path="login-email/:inviteKey" element={
              <EmailInvitation sessionData={sessionData} /> }
            />
            <Route path="login-email/:inviteKey/en" element={
              <EmailInvitation sessionData={sessionData} lang="en"/> }
            />
            <Route element={<BasePage sessionData={sessionData} />}>
              <Route path="saml2-login-redirect" element={
                <Saml2LoginRedirect sessionData={sessionData} /> }
              />
              <Route path="requests" element={
                <ProtectedRoute sessionData={sessionData}>
                  <ManageRequestsList />
                </ProtectedRoute> }
              />
              <Route path="requests/:projId" element={
                <ProtectedRoute sessionData={sessionData}>
                  <ManageRequestsChange />
                </ProtectedRoute> }
              />
              <Route path="projects" element={
                <ProtectedRoute sessionData={ sessionData }>
                  <ProjectsList />
                </ProtectedRoute> }
              />
              <Route path="projects/:projId" element={
                <ProtectedRoute sessionData={ sessionData }>
                  <ProjectChange />
                </ProtectedRoute> }
              />
              <Route path="users" element={
                <ProtectedRoute sessionData={sessionData}>
                  <UsersList />
                </ProtectedRoute> }
              />
              <Route path="users/:userId" element={
                <ProtectedRoute sessionData={sessionData}>
                  <UserChange />
                </ProtectedRoute> }
              />
              <Route path="users/inactive" element={
                <ProtectedRoute sessionData={sessionData}>
                  <UsersInactiveList />
                </ProtectedRoute> }
              />
              <Route path="users/inactive/:userId" element={
                <ProtectedRoute sessionData={sessionData}>
                  <UserChange />
                </ProtectedRoute> }
              />
              <Route path="my-requests" element={
                <MyRequestsList /> }
              />
              <Route path="my-requests/extend/:projId" element={
                <MyRequestsList /> }
              />
              <Route path="my-requests/:projId" element={
                <MyRequestChange /> }
              />
              <Route path="new-request" element={
                <NewRequest /> }
              >
                <Route index element={
                  <NewRequestIndex /> }
                />
                <Route path="research-project" element={
                  <ResearchProjectRequest /> }
                />
                <Route path="research-project/:projId" element={
                  <ResearchProjectRequestSelected projectType="research-croris" /> }
                />
                <Route path="practical-class" element={
                  <GeneralRequest projectType="practical" /> }
                />
                <Route path="thesis-project" element={
                  <GeneralRequest projectType="thesis" /> }
                />
                <Route path="institutional-project" element={
                  <InstituteRequest /> }
                />
                <Route path="internal-project" element={
                  <ProtectedRoute sessionData={sessionData}>
                    <InternalRequest/>
                  </ProtectedRoute> }
                />
                <Route path="srce-workshop" element={
                  <ProtectedRoute sessionData={sessionData}>
                    <SrceWorkShopRequest />
                  </ProtectedRoute> }
                />
              </Route>
              <Route path="public-keys" element={
                <PublicKeys /> }
              />
              <Route path="public-keys/new" element={
                <NewPublicKey /> }
              />
              <Route path="memberships" element={
                <MembershipsList /> }
              />
              <Route path="memberships/inactive" element={
                <MembershipsList inactive={true} /> }
              />
              <Route path="memberships/:projId" element={
                <MembershipsChange /> }
              />
              <Route path="my-info" element={
                <MyInfo /> }
              />
              {
                sessionData.config.enable_accounting &&
                  <>
                    <Route path="project-accounting" element={
                      <ProjectLeaderRoute sessionData={sessionData}>
                        <ProjectAccounting />
                      </ProjectLeaderRoute>
                    } />
                    <Route path="project-users-accounting" element={
                      <ProjectLeaderRoute sessionData={sessionData}>
                        <ProjectUsersAccounting />
                      </ProjectLeaderRoute>
                    } />
                    <Route path="my-accounting" element={ <MyAccounting /> } />
                  </>
              }
            </Route>
            <Route path="*" element={<NotFound />}/>
          </Route>
        </Routes>
      </BrowserRouter>
    )
  }
  else
    return false
}

export default BaseRoutes;
