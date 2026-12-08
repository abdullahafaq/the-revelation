type Values = Readonly<Record<string, string | number>>;

/** Fills `{name}` placeholders; an unknown name is left as written so a missing value shows up in review. */
export function fill(template: string, values?: Values): string {
  if (!values) return template;
  return template.replace(/\{(\w+)\}/g, (placeholder, name: string) => String(values[name] ?? placeholder));
}
