import { AppError } from '../common/errors.js';

export class InvalidCredentialsError extends AppError {
  constructor() {
    super(401, 'Invalid email or password');
  }
}

export class UserInactiveError extends AppError {
  constructor() {
    super(403, 'User account is inactive');
  }
}
