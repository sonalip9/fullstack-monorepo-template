import nextPlugin from '@next/eslint-plugin-next';
import { react } from '@template/config/eslint/react';

export default [...react, nextPlugin.configs['core-web-vitals']];
