import { useContext } from 'react';
import { useIntl } from 'react-intl'
import { SharedData } from "Pages/root";


export function usePageTitle(location) {
  const { LinkTitles } = useContext(SharedData)
  const intl = useIntl()
  return LinkTitles(location.pathname, intl)
}
