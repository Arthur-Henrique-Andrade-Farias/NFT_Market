import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import * as api from '@/api'
import { updateStoredUser, useAuth } from '@/auth/session-store'
import type { NetworkId, ProfileInput, Wallet, WalletInput } from '@/contracts'
import { queryKeys } from '@/lib/query-client'

export function useUpdateProfile() {
  return useMutation({ mutationFn: (input: ProfileInput) => api.updateProfile(input), onSuccess: updateStoredUser })
}

export function useUpdateAvatar() {
  return useMutation({ mutationFn: (dataUrl: string | null) => api.updateAvatar(dataUrl), onSuccess: updateStoredUser })
}

export function useChangePassword() {
  return useMutation({
    mutationFn: (input: { currentPassword: string; newPassword: string }) =>
      api.changePassword(input.currentPassword, input.newPassword),
  })
}

export function useWallets() {
  const { user } = useAuth()
  return useQuery({
    queryKey: queryKeys.wallets(user?.id ?? 'guest'),
    queryFn: ({ signal }) => api.fetchWallets(signal),
    enabled: Boolean(user),
  })
}

function useWalletMutation<TVariables>(mutationFn: (variables: TVariables) => Promise<Wallet>) {
  const queryClient = useQueryClient()
  const { user } = useAuth()
  return useMutation({
    mutationFn,
    onSettled: () => queryClient.invalidateQueries({ queryKey: queryKeys.wallets(user?.id ?? 'guest') }),
  })
}

export function useSaveWallet() {
  return useWalletMutation(({ input, walletId }: { input: WalletInput; walletId?: string }) => api.saveWallet(input, walletId))
}

export function useConnectWallet() {
  return useWalletMutation(({ walletId, network }: { walletId: string; network: NetworkId }) => api.connectWallet(walletId, network))
}

export function useDisconnectWallet() {
  return useWalletMutation((walletId: string) => api.disconnectWallet(walletId))
}
