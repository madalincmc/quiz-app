/** Every URL inside a certification starts with its id: /<cert>/exam, /<cert>/practice, … */
export function certHref(certId: string, path: "" | `/${string}` | `?${string}` = ""): string {
  return `/${certId}${path}`;
}
