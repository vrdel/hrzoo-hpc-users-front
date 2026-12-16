import React, { useState, useEffect } from 'react';
import { IntlProvider } from 'react-intl';
import Cookies from 'js-cookie';


export const IntlContext = React.createContext({
  locale: '',
  setLocale: () => {}
});


function extractCookieLang() {
  let cookieLang = Cookies.get('hzsi-lang')

  if (cookieLang && ['en', 'hr'].indexOf(cookieLang) !== -1)
    return cookieLang
  else
    return 'hr'
}
const defaultLocale = extractCookieLang()


export const IntlContextProvider = ( {children} ) => {
  const [locale, setLocale] = useState(defaultLocale)
  const [loadedMsgs, setLoadedMsgs] = useState(undefined)

  useEffect(() => {
    let active = true
    import(`../compiled-lang/${locale}.json`).then(messages => {
      if (active) setLoadedMsgs({ locale, messages: messages.default || messages })
    })
    return () => { active = false }
  }, [locale])

  if (locale && loadedMsgs) {
    return (
      <IntlContext.Provider value={{locale, setLocale}}>
        <IntlProvider
          defaultLocale={defaultLocale}
          locale={loadedMsgs.locale}
          messages={loadedMsgs.messages}
        >
          {children}
        </IntlProvider>
      </IntlContext.Provider>
    );
  }
  else
    return null
}
