import React, { useContext } from 'react';
import { Button } from 'react-bootstrap';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import { faMoon, faSun } from '@fortawesome/free-solid-svg-icons';
import { useIntl } from 'react-intl';
import { ThemeContext } from 'Components/ThemeContextProvider';

const ThemeSwitch = () => {
  const { theme, toggleTheme } = useContext(ThemeContext);
  const intl = useIntl();
  const isDark = theme === 'dark';
  const label = isDark
    ? intl.formatMessage({ defaultMessage: 'Svijetli način', description: 'theme-light-mode' })
    : intl.formatMessage({ defaultMessage: 'Tamni način', description: 'theme-dark-mode' });

  return (
    <Button
      type="button"
      variant="link"
      id="hzsi-theme-button"
      className="hzsi-theme-button text-body d-inline-flex align-items-center justify-content-center"
      onClick={toggleTheme}
      aria-label={label}
      title={label}
    >
      <FontAwesomeIcon icon={isDark ? faSun : faMoon} size="lg" />
    </Button>
  );
};

export default ThemeSwitch;
