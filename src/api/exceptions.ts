import {
  AppError,
  ForbiddenError,
  NotAuthenticatedError,
  TokenInvalidError,
} from '../modules/common/errors.js';

// Aliases mantidos para as rotas antigas (issues 06 a 08 as substituem pelos módulos).
export {
  AppError as CoreException,
  ForbiddenError as ForbiddenException,
  NotAuthenticatedError as NotAuthenticatedException,
  TokenInvalidError as TokenInvalidException,
};
