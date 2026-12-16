import React, { useContext } from 'react';
import { Form } from 'react-bootstrap';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import { faMoon } from '@fortawesome/free-solid-svg-icons';
import { useIntl } from 'react-intl';
import { ThemeContext } from 'Components/ThemeContextProvider';

const ThemeSwitch = () => {
  const { theme, toggleTheme } = useContext(ThemeContext);
  const intl = useIntl();
  const label = intl.formatMessage({ defaultMessage: 'Tamni način', description: 'theme-dark-mode' });

  return (
    <Form.Check
      type="switch"
      role="switch"
      id="hzsi-theme-switch"
      className="hzsi-theme-switch mb-0"
      checked={theme === 'dark'}
      onChange={toggleTheme}
      label={<><FontAwesomeIcon icon={faMoon} /><span className="visually-hidden">{label}</span></>}
      title={label}
    />
  );
};

export default ThemeSwitch;
