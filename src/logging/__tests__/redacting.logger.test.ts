import { RedactingLogger } from '../redacting.logger.js';

describe('RedactingLogger', () => {
  const written = (stream: 'stdout' | 'stderr') => {
    const write = vi
      .spyOn(process[stream], 'write')
      .mockImplementation(() => true);
    return () => write.mock.calls.map(([chunk]) => String(chunk)).join('');
  };

  afterEach(() => vi.restoreAllMocks());

  it('masks emails in messages', () => {
    const output = written('stdout');

    new RedactingLogger('Test', { colors: false }).log(
      'mail sent to alice@example.com',
    );

    expect(output()).toContain('mail sent to a***@example.com');
    expect(output()).not.toContain('alice');
  });

  it('masks emails in error stacks, in JSON mode too', () => {
    const output = written('stderr');

    new RedactingLogger('Test', { json: true }).error(
      'failed',
      'Error: rejected bob@example.com\n    at x (y.js:1:1)',
    );

    expect(output()).toContain('b***@example.com');
    expect(output()).not.toContain('bob@');
  });
});
