'use client';

import { useEffect, useState } from 'react';

/** Shows a token's computed value, read from the page, so the styleguide can't drift from tokens.css. */
export function TokenValue({ name }: { name: string }) {
  const [value, setValue] = useState('');
  useEffect(() => {
    setValue(getComputedStyle(document.documentElement).getPropertyValue(name).trim());
  }, [name]);
  return <code>{value}</code>;
}
