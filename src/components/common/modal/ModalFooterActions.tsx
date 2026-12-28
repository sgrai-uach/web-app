'use client';

import React from 'react';

export interface ModalFooterActionsProps {
  children: React.ReactNode;
}

export function ModalFooterActions({ children }: ModalFooterActionsProps) {
  return <>{children}</>;
}

export default ModalFooterActions;
