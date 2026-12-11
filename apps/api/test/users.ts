import { request, sessionFrom } from "./client";

export const TEST_PASSWORD = "correct-horse-battery";

export const createTestUser = async (baseUrl: string, email: string) => {
  const response = await request(baseUrl, "POST", "/auth/register", {
    body: { email, password: TEST_PASSWORD },
  });
  if (response.status !== 201) throw new Error(`Could not register ${email}: ${response.status}`);

  const { id } = (await response.json()) as { id: string };
  return { id, email, ...sessionFrom(response) };
};

/**
 * Two logged-in users, for tests that prove one cannot reach the other's data. Pass either one to
 * `request` as its options to act as that user.
 */
export const createTwoUsers = async (baseUrl: string) => ({
  ana: await createTestUser(baseUrl, "ana@example.com"),
  bia: await createTestUser(baseUrl, "bia@example.com"),
});
