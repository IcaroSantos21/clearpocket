import { useQuery } from "@tanstack/react-query";
import { today } from "../../lib/calendar";
import { dashboardKey, getSafeToSpend, getSummary, listAlerts } from "../../lib/dashboard-api";

// Other screens change these numbers, so coming back to the dashboard always asks again.
const fresh = { staleTime: 0 } as const;

export const useSummary = () => {
  const date = today();
  return useQuery({
    queryKey: [...dashboardKey, "summary", date],
    queryFn: () => getSummary(date),
    ...fresh,
  });
};

export const useSafeToSpend = () => {
  const date = today();
  return useQuery({
    queryKey: [...dashboardKey, "safe-to-spend", date],
    queryFn: () => getSafeToSpend(date),
    ...fresh,
  });
};

export const useAlerts = () => {
  const date = today();
  return useQuery({
    queryKey: [...dashboardKey, "alerts", date],
    queryFn: () => listAlerts(date),
    ...fresh,
  });
};
