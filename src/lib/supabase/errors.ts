/**
 * True when the database doesn't have a function that this version of the app
 * calls, because its latest migration hasn't been applied. Pages that need it
 * say so, and the rest of the app keeps working.
 */
export const isDatabaseBehind = (error: { code?: string } | null) => error?.code === "PGRST202";
