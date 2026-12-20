import { describe, expect, it } from 'vitest';

import { getUserId } from '../../../src/utils/get-user-id.js';

describe('getUserId', () => {
  it('returns the subject of the access token', () => {
    expect(getUserId({ accessTokenPayload: { sub: 'user-1' } })).toBe('user-1');
  });

  it('throws when the route did not authenticate the request', () => {
    expect(() => getUserId({ accessTokenPayload: null })).toThrow('app.authenticate');
  });
});
