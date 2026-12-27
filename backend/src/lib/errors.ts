export class ApiError extends Error {
  constructor(public status: number, message: string, public code = 'ERROR') {
    super(message);
  }
}

interface DbError { code?: string; message: string }

/** Convert a database error into a safe API error. Business rules raise "CODE: message". */
export function fromDb(error: DbError): ApiError {
  if (error.code === 'P0001') {
    const match = /^([A-Z_]+):\s*(.*)$/s.exec(error.message);
    const code = match?.[1] ?? 'RULE';
    return new ApiError(code === 'NOT_FOUND' ? 404 : 409, match?.[2] ?? error.message, code);
  }
  if (error.code === '23505') return new ApiError(409, 'That value is already in use (check slug, SKU or size/colour combination).', 'DUPLICATE');
  if (error.code === '23503') return new ApiError(409, 'This record is still linked to other data.', 'IN_USE');
  if (error.code === '23514') return new ApiError(400, 'A value is outside the allowed range.', 'INVALID');
  console.error('Database error:', error);
  return new ApiError(500, 'Something went wrong. Please try again.', 'DB');
}

/** Unwrap a Supabase response, throwing on error. */
export function check<T>(result: { data: T; error: DbError | null }): NonNullable<T> {
  if (result.error) throw fromDb(result.error);
  return result.data as NonNullable<T>;
}
