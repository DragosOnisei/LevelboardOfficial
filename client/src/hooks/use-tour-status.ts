import { useQuery, useMutation } from "@tanstack/react-query";
import { apiRequest, queryClient } from "@/lib/queryClient";

interface TourStatus {
  employeeTourCompleted: boolean;
  managerTourCompleted: boolean;
  ownerTourCompleted: boolean;
}

export function useTourStatus(enabled: boolean = true) {
  const { data: tourStatus, isLoading } = useQuery<TourStatus>({
    queryKey: ["/api/tour-status"],
    staleTime: 1000 * 60 * 5,
    enabled,
    retry: false,
  });

  const updateTourStatusMutation = useMutation({
    mutationFn: async (updates: Partial<TourStatus>) => {
      const response = await apiRequest("POST", "/api/tour-status", updates);
      return response.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/tour-status"] });
    },
  });

  const markEmployeeTourCompleted = () => {
    updateTourStatusMutation.mutate({ employeeTourCompleted: true });
  };

  const markManagerTourCompleted = () => {
    updateTourStatusMutation.mutate({ managerTourCompleted: true });
  };

  const markOwnerTourCompleted = () => {
    updateTourStatusMutation.mutate({ ownerTourCompleted: true });
  };

  return {
    tourStatus: tourStatus ?? {
      employeeTourCompleted: false,
      managerTourCompleted: false,
      ownerTourCompleted: false,
    },
    isLoading,
    markEmployeeTourCompleted,
    markManagerTourCompleted,
    markOwnerTourCompleted,
  };
}
