import type { ReactNode } from 'react';
import { Box, createStyled } from '../adapter';

const Frame = createStyled(Box, {
  flex: 1,
  minHeight: '100%',
  alignItems: 'center',
  justifyContent: 'center',
  padding: '$4',
  backgroundColor: '$background',
});

export interface ScreenProps {
  children: ReactNode;
}

/** Full-screen container in the theme's background color, content centered. */
export function Screen({ children }: ScreenProps) {
  return <Frame>{children}</Frame>;
}
