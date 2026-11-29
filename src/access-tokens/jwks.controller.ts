import { Controller, Get, Header, Inject } from '@nestjs/common';
import { ApiOkResponse, ApiOperation, ApiTags } from '@nestjs/swagger';
import type { JSONWebKeySet } from 'jose';
import { z } from 'zod';
import { AccessTokens } from './access-tokens.js';

const jwksDto = z
  .object({
    keys: z.array(
      z.object({
        kty: z.literal('OKP'),
        crv: z.literal('Ed25519'),
        x: z.string(),
        kid: z.string(),
        alg: z.literal('EdDSA'),
        use: z.literal('sig'),
      }),
    ),
  })
  .meta({ id: 'JsonWebKeySet' });

@ApiTags('keys')
@Controller('.well-known')
export class JwksController {
  constructor(@Inject(AccessTokens) private readonly tokens: AccessTokens) {}

  /** The public keys that verify the access tokens. */
  @Get('jwks.json')
  @Header('Cache-Control', 'public, max-age=300')
  @ApiOperation({
    summary: 'Returns the public keys that verify the access tokens',
    description:
      'The current key, and during a rotation the previous one. Cacheable 5 minutes: ' +
      'a service that meets an unknown `kid` fetches it again, once.',
  })
  @ApiOkResponse({ standardSchema: jwksDto })
  jwks(): JSONWebKeySet {
    return this.tokens.jwks();
  }
}
