import { styled, Text as TamaguiText, View } from '@tamagui/core';

// Project-owned names for the base primitives. Components build on these and
// never import Tamagui directly.
export const Box = View;
export const Text = TamaguiText;
export const createStyled = styled;
