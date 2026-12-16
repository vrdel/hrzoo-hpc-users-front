import React, { useContext } from 'react';
import { ThemeContext } from 'Components/ThemeContextProvider';
import headHr from 'Assets/srce-logo-head.svg';
import headEn from 'Assets/srce-logo-head-en.svg';
import headHrDark from 'Assets/srce-logo-head-dark.svg';
import headEnDark from 'Assets/srce-logo-head-en-dark.svg';
import footHr from 'Assets/srce-logo-foot-55.svg';
import footEn from 'Assets/srce-logo-foot-55-en.svg';
import footHrDark from 'Assets/srce-logo-foot-55-dark.svg';
import footEnDark from 'Assets/srce-logo-foot-55-en-dark.svg';

const logos = {
  head: { hr: { light: headHr, dark: headHrDark }, en: { light: headEn, dark: headEnDark } },
  foot: { hr: { light: footHr, dark: footHrDark }, en: { light: footEn, dark: footEnDark } },
};

const SrceLogo = ({ locale, footer = false, style, ...props }) => {
  const { theme } = useContext(ThemeContext);
  const language = locale === 'en' ? 'en' : 'hr';
  return <img {...props} className="hzsi-brand-logo" src={logos[footer ? 'foot' : 'head'][language][theme]}
    alt={`SRCE Logo ${language.toUpperCase()}`} style={{ maxWidth: '100%', ...style }} />;
};

export default SrceLogo;
