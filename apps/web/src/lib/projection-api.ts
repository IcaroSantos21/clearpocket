import type { Projection } from "@clearpocket/shared";
import { apiFetch } from "./api-client";

// `today` goes along because only the browser knows the date where the user is.
export const getProjection = (today: string, days: number) =>
  apiFetch<Projection>(`/projection?today=${today}&days=${days}`);
