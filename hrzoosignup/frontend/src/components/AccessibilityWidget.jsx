import { useContext, useEffect } from 'react';
import { IntlContext } from 'Components/IntlContextProvider';
import accessibilityWidget from '../vendor/sienna-pristupacnost-v2';
import 'Styles/accessibility.css';

export default function AccessibilityWidget() {
  const { locale } = useContext(IntlContext);

  useEffect(() => {
    accessibilityWidget.initialize({ lang: locale, position: 'bottom-right' });
  }, [locale]);

  useEffect(() => {
    let frame;
    const refresh = () => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(() => accessibilityWidget.refresh());
    };
    const observer = new MutationObserver(refresh);
    observer.observe(document.getElementById('root'), { childList: true, subtree: true, characterData: true });
    window.addEventListener('resize', refresh);
    accessibilityWidget.refresh();
    return () => {
      observer.disconnect();
      window.removeEventListener('resize', refresh);
      cancelAnimationFrame(frame);
    };
  }, []);

  return null;
}
