/** Tests delete data, so they refuse to run against anything but a `_test` database. */
export const testDatabaseUrl = () => {
  const url = process.env.TEST_DATABASE_URL;
  if (!url || !new URL(url).pathname.endsWith("_test")) {
    throw new Error("TEST_DATABASE_URL must point to a database whose name ends with _test");
  }
  return url;
};
