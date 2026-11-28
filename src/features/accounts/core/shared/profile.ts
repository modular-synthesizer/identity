import type { Profile, StoredProfile } from '../data/Profile.type.js';
import { normalizeUsername } from './identifiers.js';

export type StoreProfileFct = (profile: Profile) => StoredProfile;

/** Adds the derived fields to a profile. */
export const storeProfile: StoreProfileFct = (profile) => ({
  ...profile,
  usernameNormalized: normalizeUsername(profile.username),
});
