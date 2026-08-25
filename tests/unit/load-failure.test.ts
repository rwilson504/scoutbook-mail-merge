import { describe, expect, it } from 'vitest';
import { describeLoadFailure } from '../../src/ui/messages.js';

describe('telling a failed download from an unreadable file (T134, FR-024a)', () => {
  it('names the connection when part of the app never arrived', () => {
    const browserErrors = [
      new TypeError('Failed to fetch dynamically imported module: https://example/app.js'),
      new TypeError('error loading dynamically imported module'),
      new Error('Importing a module script failed.'),
      new Error('NetworkError when attempting to fetch resource.'),
    ];

    for (const error of browserErrors) {
      expect(describeLoadFailure(error), error.message).toMatch(/could not be downloaded/);
    }
  });

  it('never blames the connection for a file the parser rejected', () => {
    expect(describeLoadFailure(new Error('End of central directory not found'))).toBeNull();
    expect(describeLoadFailure(new Error('Invalid zip'))).toBeNull();
    expect(describeLoadFailure('something odd')).toBeNull();
  });

  it('says nothing was sent anywhere, since that is the leader’s first worry', () => {
    const message = describeLoadFailure(new TypeError('Failed to fetch dynamically imported module'));

    expect(message).toMatch(/nothing you selected was sent anywhere/);
  });
});
