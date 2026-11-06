import React from 'react';
import HeadTitle from 'Components/HeadTitle';
import { Outlet } from 'react-router';
import { LinkTitles } from 'Config/link-titles';
import { RequestTypesToSelect, UrlToRequestType } from 'Config/request-types';
import { ResourceTypesToSelect, ResourceTypesToSelectAdmin } from 'Config/resource-types';
import { buildOptionsFromArray } from 'Utils/select-tools';
import { AuthContextProvider } from 'Components/AuthContextProvider';

export const SharedData = React.createContext()

const Root = () => {
  return (
    <SharedData.Provider value={{
      LinkTitles,
      RequestTypesToSelect,
      UrlToRequestType,
      ResourceTypesToSelect,
      ResourceTypesToSelectAdmin,
      buildOptionsFromArray
    }}>
      <HeadTitle />
      <AuthContextProvider>
        <Outlet />
      </AuthContextProvider>
    </SharedData.Provider>
  )
};

export default Root;
