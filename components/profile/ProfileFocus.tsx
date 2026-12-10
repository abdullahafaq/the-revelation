'use client';

import { createContext, useContext } from 'react';

const ProfileFocusContext = createContext<'goal' | null>(null);

export const ProfileFocusProvider = ProfileFocusContext.Provider;

/** What `#goal` asked Settings to bring into view; null for every other way in. */
export function useProfileFocus(): 'goal' | null {
  return useContext(ProfileFocusContext);
}
