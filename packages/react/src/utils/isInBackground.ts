/** Somebody looks at another tab. A server has no `document`. */
export const isInBackground = () =>
  typeof document !== "undefined" && document.visibilityState === "hidden";
