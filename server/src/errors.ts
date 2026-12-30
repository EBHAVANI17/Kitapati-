/** An expected failure that the game can act on. Anything else becomes a plain 500 with no details. */
export class ApiError extends Error {
  constructor(readonly statusCode: number, readonly code: string, message: string) { super(message); }
}
export const unauthorized = () => new ApiError(401, 'unauthorized', 'This phone is not signed in.');
