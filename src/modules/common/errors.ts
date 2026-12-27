export class AppError extends Error {
  constructor(readonly statusCode: number, readonly message: string) {
    super(message);
    this.name = 'AppError';
  }
}

export class NotAuthenticatedError extends AppError {
  constructor() {
    super(401, 'Not authenticated');
  }
}

export class TokenInvalidError extends AppError {
  constructor() {
    super(401, 'Token is invalid or expired');
  }
}

export class ForbiddenError extends AppError {
  constructor() {
    super(403, 'User not authorized');
  }
}
