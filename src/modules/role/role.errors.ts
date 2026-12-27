import { AppError } from '../common/errors.js';

export class RoleNotFoundError extends AppError {
  constructor() {
    super(404, 'Role not found.');
  }
}

export class RoleNameAlreadyExistsError extends AppError {
  constructor() {
    super(409, 'Role name already exists.');
  }
}
