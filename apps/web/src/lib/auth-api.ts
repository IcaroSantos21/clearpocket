import type {
  Locale,
  LoginRequest,
  RegisterRequest,
  UpdateProfileRequest,
} from "@clearpocket/shared";
import { apiFetch } from "./api-client";

export interface User {
  id: string;
  email: string;
  locale: Locale;
  currency: string;
  openingBalanceCents: number;
}

const post = <T>(path: string, body: unknown) =>
  apiFetch<T>(path, { method: "POST", body: JSON.stringify(body) });

export const login = (credentials: LoginRequest) => post<User>("/auth/login", credentials);

export const register = (account: RegisterRequest) => post<User>("/auth/register", account);

export const logout = () => apiFetch<undefined>("/auth/logout", { method: "POST" });

export const updateProfile = (changes: UpdateProfileRequest) =>
  apiFetch<User>("/me", { method: "PATCH", body: JSON.stringify(changes) });
