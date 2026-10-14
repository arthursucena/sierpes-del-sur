import { expect, it } from 'vitest';
import { getDriveReaderError } from '../../src/features/library/utils/driveReaderError';
it('distinguishes access problems from connectivity and missing documents', () => {
  expect(getDriveReaderError({ code: 'functions/permission-denied' }).requiresSignIn).toBe(true);
  expect(getDriveReaderError({ code: 'functions/unauthenticated' }).requiresSignIn).toBe(true);
  expect(getDriveReaderError({ code: 'functions/unavailable' }).requiresSignIn).toBe(false);
  expect(getDriveReaderError({ code: 'functions/not-found' }).message).toContain(
    'ya no está disponible',
  );
  expect(getDriveReaderError(null).requiresSignIn).toBe(false);
});
