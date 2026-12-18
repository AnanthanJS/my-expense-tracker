import React from 'react';
import { createPortal } from 'react-dom';

interface ModalPortalProps {
  children: React.ReactNode;
}

/**
 * Renders modals and bottom sheets directly into document.body so parent
 * CSS animations or transforms never trap fixed positioning behind the nav bar.
 */
const ModalPortal: React.FC<ModalPortalProps> = ({ children }) => {
  if (typeof document === 'undefined') return <>{children}</>;
  return createPortal(children, document.body);
};

export default ModalPortal;
