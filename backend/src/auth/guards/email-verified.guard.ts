import { Injectable, CanActivate, ExecutionContext, ForbiddenException } from '@nestjs/common';

@Injectable()
export class EmailVerifiedGuard implements CanActivate {
  canActivate(context: ExecutionContext): boolean {
    const { user } = context.switchToHttp().getRequest();
    if (!user) {
      return true;
    }
    if (!user.isEmailVerified) {
      throw new ForbiddenException('Email verification required before accessing this resource');
    }
    return true;
  }
}
