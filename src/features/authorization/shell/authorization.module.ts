import { Module } from '@nestjs/common';
import { AuthorizationService } from './authorization.service.js';
import { AccountRolesController } from './http/account-roles.controller.js';
import { PermissionsController } from './http/permissions.controller.js';
import { RolesController } from './http/roles.controller.js';

@Module({
  controllers: [PermissionsController, RolesController, AccountRolesController],
  providers: [AuthorizationService],
})
export class AuthorizationModule {}
