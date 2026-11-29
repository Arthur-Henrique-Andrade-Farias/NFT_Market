import { useQuery, useQueryClient } from '@tanstack/react-query'
import { FlaskConical } from 'lucide-react'
import { useState } from 'react'
import { toast } from '@/lib/notify'
import { Button } from '@/components/ui/button'
import { Label } from '@/components/ui/label'
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle, SheetTrigger } from '@/components/ui/sheet'
import { useCart } from '@/features/cart'
import { useOrders } from '@/features/orders'
import { fromWei, toWei } from '@/lib/eth'
import { http } from '@/lib/http'
import type { Scenario } from './scenarios'

/**
 * Painel de demonstração: escolhe/reseta cenários e dispara, pela rede
 * (`/api/__mock/*`), as mudanças que um backoffice faria. Só é carregado com
 * VITE_ENABLE_MOCKS e VITE_MOCK_TOOLS ativos.
 */
export default function MockLab() {
  const queryClient = useQueryClient()
  const [open, setOpen] = useState(false)
  const [selected, setSelected] = useState<string | null>(null)
  const cart = useCart()
  const orders = useOrders()
  const scenario = useQuery({
    queryKey: ['mock-lab', 'scenario'],
    queryFn: async () => (await http.get<{ active: Scenario; presets: Scenario[] }>('/__mock/scenario')).data,
    enabled: open,
    staleTime: 0,
  })

  const run = async (label: string, action: () => Promise<unknown>) => {
    try {
      await action()
      toast.info(`Mock Lab: ${label}`)
      void scenario.refetch()
    } catch {
      toast.error(`Mock Lab: falha em "${label}"`)
    }
  }

  const active = scenario.data?.active
  const chosen = selected ?? active?.name ?? 'default'
  const firstItem = cart.data?.items[0]
  const pending = orders.data?.filter((order) => order.status === 'pending') ?? []
  const editionUrl = firstItem ? `/__mock/nfts/${firstItem.nftId}/editions/${firstItem.editionId}` : null

  return (
    <Sheet open={open} onOpenChange={setOpen}>
      <SheetTrigger asChild>
        <Button variant="secondary" size="sm" className="fixed bottom-18 left-3 z-30 border shadow-lg md:bottom-3" aria-label="Abrir Mock Lab (cenários de simulação)">
          <FlaskConical aria-hidden="true" /> Mock Lab
        </Button>
      </SheetTrigger>
      <SheetContent side="left" className="w-88 overflow-y-auto">
        <SheetHeader>
          <SheetTitle>Mock Lab</SheetTitle>
          <SheetDescription>Cenários determinísticos da API e do Socket.IO simulados.</SheetDescription>
        </SheetHeader>
        <div className="grid gap-5 px-4 pb-6 text-sm">
          <div className="grid gap-2">
            <Label htmlFor="mock-scenario">Cenário</Label>
            <select
              id="mock-scenario"
              className="h-9 rounded-md border bg-background px-2"
              value={chosen}
              onChange={(event) => setSelected(event.target.value)}
            >
              {scenario.data?.presets.map((preset) => (
                <option key={preset.name} value={preset.name}>
                  {preset.label}
                </option>
              ))}
            </select>
            <p className="text-xs text-muted-foreground" data-testid="mock-scenario-description">
              {scenario.data?.presets.find((preset) => preset.name === chosen)?.description}
            </p>
            <p className="text-xs text-muted-foreground">
              Ativo: <strong data-testid="mock-active-scenario">{active?.label ?? '…'}</strong>
            </p>
            <div className="flex flex-wrap gap-2">
              <Button
                size="sm"
                onClick={() =>
                  run(`cenário "${chosen}" aplicado com dados resetados`, async () => {
                    await http.post('/__mock/reset', { scenario: chosen })
                    window.location.assign('/')
                  })
                }
              >
                Aplicar e resetar dados
              </Button>
              <Button
                size="sm"
                variant="outline"
                onClick={() =>
                  run(`cenário "${chosen}" aplicado`, async () => {
                    await http.put('/__mock/scenario', { name: chosen })
                    await queryClient.invalidateQueries()
                  })
                }
              >
                Aplicar sem resetar
              </Button>
            </div>
          </div>

          <div className="grid gap-2">
            <p className="font-medium">Eventos em tempo real</p>
            <Button size="sm" variant="outline" disabled={!editionUrl || !firstItem} onClick={() => run('preço do 1º item do carrinho +10%', () => http.patch(editionUrl as string, { priceEth: fromWei((toWei(firstItem?.unitPriceEth ?? '0') * 110n) / 100n) }))}>
              Subir 10% o preço do 1º item do carrinho
            </Button>
            <Button size="sm" variant="outline" disabled={!editionUrl} onClick={() => run('1º item do carrinho esgotado', () => http.patch(editionUrl as string, { stock: 0, available: false }))}>
              Esgotar o 1º item do carrinho
            </Button>
            {pending.map((order) => (
              <div key={order.id} className="flex flex-wrap items-center gap-2">
                <span>Pedido {order.id}:</span>
                <Button size="sm" variant="outline" onClick={() => run(`pedido ${order.id} confirmado`, () => http.post(`/__mock/orders/${order.id}/settle`, { outcome: 'confirm' }))}>
                  Confirmar
                </Button>
                <Button size="sm" variant="outline" onClick={() => run(`pedido ${order.id} recusado`, () => http.post(`/__mock/orders/${order.id}/settle`, { outcome: 'decline' }))}>
                  Recusar
                </Button>
              </div>
            ))}
          </div>

          <div className="grid gap-2">
            <p className="font-medium">Conexão e sessão</p>
            <Button size="sm" variant="outline" onClick={() => run('socket derrubado', () => http.post('/__mock/socket/drop'))}>
              Derrubar conexão Socket.IO
            </Button>
            <Button size="sm" variant="outline" onClick={() => run('sessões expiradas', () => http.post('/__mock/sessions/expire'))}>
              Expirar sessões agora
            </Button>
          </div>
        </div>
      </SheetContent>
    </Sheet>
  )
}
