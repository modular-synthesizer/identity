import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  HttpStatus,
  Inject,
  Param,
  Patch,
  Post,
  Put,
} from '@nestjs/common';
import {
  ApiCreatedResponse,
  ApiNoContentResponse,
  ApiOkResponse,
  ApiOperation,
  ApiTags,
} from '@nestjs/swagger';
import { z } from 'zod';
import { RequirePermissions } from '../../../../access-tokens/access-token.guard.js';
import { ApiProblemResponse } from '../../../../problem/problem.openapi.js';
import { AuthorizationService } from '../authorization.service.js';
import {
  type CreateRoleDto,
  createRoleDto,
  idParam,
  type RoleDto,
  roleDto,
  type UpdateRoleDto,
  updateRoleDto,
} from './authorization.dto.js';

@ApiTags('authorization')
@Controller('roles')
export class RolesController {
  constructor(
    @Inject(AuthorizationService)
    private readonly authorization: AuthorizationService,
  ) {}

  @Get()
  @RequirePermissions('roles:read')
  @ApiOperation({ summary: 'Lists the roles, with what each grants' })
  @ApiOkResponse({ standardSchema: z.array(roleDto) })
  listRoles(): Promise<RoleDto[]> {
    return this.authorization.listRoles();
  }

  @Get(':id')
  @RequirePermissions('roles:read')
  @ApiOperation({ summary: 'Returns a role, with what it grants' })
  @ApiOkResponse({ standardSchema: roleDto })
  @ApiProblemResponse(400, ['request/invalid'])
  @ApiProblemResponse(404, ['role/not-found'])
  getRole(@Param('id', { schema: idParam }) id: string): Promise<RoleDto> {
    return this.authorization.getRole(id);
  }

  @Post()
  @RequirePermissions('roles:manage')
  @ApiOperation({
    summary: 'Creates a role',
    description:
      'Without permissions. A default role is given to every account created afterwards.',
  })
  @ApiCreatedResponse({ standardSchema: roleDto })
  @ApiProblemResponse(400, ['request/invalid', 'role/invalid-name'])
  @ApiProblemResponse(409, ['role/name-taken'])
  createRole(
    @Body({ schema: createRoleDto }) body: CreateRoleDto,
  ): Promise<RoleDto> {
    return this.authorization.createRole(body);
  }

  @Patch(':id')
  @RequirePermissions('roles:manage')
  @ApiOperation({
    summary: 'Changes a role',
    description:
      'Fields left out are kept. Marking a role as default, or no longer, changes nothing ' +
      'for existing accounts.',
  })
  @ApiOkResponse({ standardSchema: roleDto })
  @ApiProblemResponse(400, ['request/invalid', 'role/invalid-name'])
  @ApiProblemResponse(404, ['role/not-found'])
  @ApiProblemResponse(409, ['role/name-taken'])
  updateRole(
    @Param('id', { schema: idParam }) id: string,
    @Body({ schema: updateRoleDto }) body: UpdateRoleDto,
  ): Promise<RoleDto> {
    return this.authorization.updateRole(id, body);
  }

  @Delete(':id')
  @HttpCode(HttpStatus.NO_CONTENT)
  @RequirePermissions('roles:manage')
  @ApiOperation({
    summary: 'Deletes a role',
    description: 'Takes it from every account that has it.',
  })
  @ApiNoContentResponse({ description: 'Deleted.' })
  @ApiProblemResponse(400, ['request/invalid'])
  @ApiProblemResponse(404, ['role/not-found'])
  @ApiProblemResponse(
    409,
    ['role/last-admin'],
    '`role/last-admin`: no account would hold `roles:manage` any more.',
  )
  async deleteRole(
    @Param('id', { schema: idParam }) id: string,
  ): Promise<void> {
    await this.authorization.deleteRole(id);
  }

  @Put(':id/permissions/:permission')
  @HttpCode(HttpStatus.NO_CONTENT)
  @RequirePermissions('roles:manage')
  @ApiOperation({
    summary: 'Grants a permission to a role',
    description:
      'Idempotent. The role’s accounts get it at their next token renewal.',
  })
  @ApiNoContentResponse({ description: 'Granted.' })
  @ApiProblemResponse(400, ['request/invalid'])
  @ApiProblemResponse(404, ['role/not-found', 'permission/not-found'])
  async grantPermission(
    @Param('id', { schema: idParam }) id: string,
    @Param('permission') permission: string,
  ): Promise<void> {
    await this.authorization.grantPermission(id, permission);
  }

  @Delete(':id/permissions/:permission')
  @HttpCode(HttpStatus.NO_CONTENT)
  @RequirePermissions('roles:manage')
  @ApiOperation({
    summary: 'Takes a permission from a role',
    description:
      'Idempotent. The role’s accounts lose it at their next token renewal, within 5 minutes.',
  })
  @ApiNoContentResponse({ description: 'Revoked.' })
  @ApiProblemResponse(400, ['request/invalid'])
  @ApiProblemResponse(404, ['role/not-found', 'permission/not-found'])
  @ApiProblemResponse(
    409,
    ['role/last-admin'],
    '`role/last-admin`: no account would hold `roles:manage` any more.',
  )
  async revokePermission(
    @Param('id', { schema: idParam }) id: string,
    @Param('permission') permission: string,
  ): Promise<void> {
    await this.authorization.revokePermission(id, permission);
  }
}
