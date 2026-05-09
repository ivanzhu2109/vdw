import { seedData } from '../shared/mockData.js';
import { hashSecret } from './security.js';

export function createState() {
  const state = structuredClone(seedData);

  state.apiTokens = state.apiTokens.map(({ secret, ...token }) => ({
    ...token,
    secretHash: hashSecret(secret),
  }));

  return state;
}
