import { Controller, Get, Inject } from '@nestjs/common';
import { ApiOkResponse, ApiOperation, ApiTags } from '@nestjs/swagger';
import { z } from 'zod';
import { RequirePermissions } from '../../../../access-tokens/access-token.guard.js';
import { AuthorizationService } from '../authorization.service.js';
import { type PermissionDto, permissionDto } from './authorization.dto.js';

@ApiTags('authorization')
@Controller('permissions')
export class PermissionsController {
  constructor(
    @Inject(AuthorizationService)
    private readonly authorization: AuthorizationService,
  ) {}

  /** Every permission of the catalog, to compose roles. */
  @Get()
  @RequirePermissions('roles:read')
  @ApiOperation({
    summary: 'Lists the permissions',
    description:
      'Declared by the services in the catalog of this repository; not created by the API.',
  })
  @ApiOkResponse({ standardSchema: z.array(permissionDto) })
  listPermissions(): Promise<PermissionDto[]> {
    return this.authorization.listPermissions();
  }
}
