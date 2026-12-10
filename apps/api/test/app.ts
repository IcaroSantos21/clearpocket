import type { AddressInfo } from "node:net";
import { createApp, type AppDependencies } from "../src/app";

/** Serves the app on a free port, so tests exercise it over real HTTP. */
export const startApp = async (dependencies: AppDependencies) => {
  const server = createApp(dependencies).listen(0);
  await new Promise((resolve) => server.once("listening", resolve));
  const { port } = server.address() as AddressInfo;

  return {
    url: `http://127.0.0.1:${port}/api/v1`,
    close: () => new Promise<void>((resolve) => server.close(() => resolve())),
  };
};
