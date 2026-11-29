import { useQuery } from "@tanstack/react-query";
import { apiFetch } from "../lib/api-client";

export function ApiStatus() {
  const { data, isPending, isError } = useQuery({
    queryKey: ["health"],
    queryFn: () => apiFetch<{ status: string }>("/health"),
  });

  if (isPending) return <p>API: checking...</p>;
  if (isError) return <p>API: unavailable</p>;
  return <p>API: {data.status}</p>;
}
