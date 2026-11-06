import React, { useContext } from 'react'
import { SharedData } from 'Pages/root';
import { useLocation } from 'react-router'
import { useIntl } from 'react-intl'


const HeadTitle = () => {
  const { LinkTitles } = useContext(SharedData);
  const intl = useIntl()
  const { pathname } = useLocation()

  const mainTitle = intl.formatMessage({
    defaultMessage: "Napredno računanje",
    description: "headtitle-main"
  })

  const routeTitle = LinkTitles(pathname, intl)
  return <title>{routeTitle ? `${mainTitle} | ${routeTitle}` : mainTitle}</title>
}

export default HeadTitle
