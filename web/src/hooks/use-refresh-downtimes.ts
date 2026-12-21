import { useQueryClient } from '@tanstack/react-query'

export function useRefreshDowntimes() {
  const queryClient = useQueryClient()
  return () => {
    void queryClient.invalidateQueries({ queryKey: ['downtimes'] })
    void queryClient.invalidateQueries({ queryKey: ['activity'] })
  }
}
