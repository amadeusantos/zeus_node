import { AppError } from '../common/errors.js';

export class UserNotFoundError extends AppError {
  constructor() {
    super(404, 'User not found');
  }
}

export class UserEmailAlreadyExistsError extends AppError {
  constructor() {
    super(409, 'User email already exists');
  }
}
