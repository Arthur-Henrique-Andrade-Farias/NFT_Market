# Lighthouse — resumo (mediana de 3 medições)

Metas: Performance ≥ 90, Accessibility ≥ 95, Best Practices ≥ 95, SEO ≥ 90.

| Página | Perfil | Performance | Accessibility | Best Practices | SEO | LCP | CLS | TBT |
| --- | --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| Início | mobile | 94 ✅ | 100 ✅ | 100 ✅ | 100 ✅ | 2947 ms | 0 | 88 ms |
| Início | desktop | 100 ✅ | 100 ✅ | 100 ✅ | 100 ✅ | 667 ms | 0.009 | 0 ms |
| Detalhe do NFT | mobile | 91 ✅ | 100 ✅ | 100 ✅ | 100 ✅ | 3403 ms | 0 | 111 ms |
| Detalhe do NFT | desktop | 100 ✅ | 100 ✅ | 100 ✅ | 100 ✅ | 749 ms | 0 | 0 ms |

## Medições individuais

| Página | Perfil | # | Perf. | A11y | BP | SEO | LCP | CLS | TBT |
| --- | --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| Início | mobile | 1 | 96 | 100 | 100 | 100 | 2605 ms | 0 | 88 ms |
| Início | mobile | 2 | 94 | 100 | 100 | 100 | 2967 ms | 0 | 96 ms |
| Início | mobile | 3 | 94 | 100 | 100 | 100 | 2947 ms | 0 | 80 ms |
| Início | desktop | 1 | 100 | 100 | 100 | 100 | 781 ms | 0.009 | 0 ms |
| Início | desktop | 2 | 100 | 100 | 100 | 100 | 664 ms | 0.009 | 0 ms |
| Início | desktop | 3 | 100 | 100 | 100 | 100 | 667 ms | 0.009 | 0 ms |
| Detalhe do NFT | mobile | 1 | 91 | 100 | 100 | 100 | 3406 ms | 0 | 106 ms |
| Detalhe do NFT | mobile | 2 | 90 | 100 | 100 | 100 | 3403 ms | 0 | 159 ms |
| Detalhe do NFT | mobile | 3 | 91 | 100 | 100 | 100 | 3397 ms | 0 | 111 ms |
| Detalhe do NFT | desktop | 1 | 100 | 100 | 100 | 100 | 754 ms | 0 | 0 ms |
| Detalhe do NFT | desktop | 2 | 100 | 100 | 100 | 100 | 749 ms | 0 | 0 ms |
| Detalhe do NFT | desktop | 3 | 100 | 100 | 100 | 100 | 746 ms | 0 | 0 ms |

## Ambiente

- **date**: 2026-11-29T16:58:22.871Z
- **lighthouse**: 13.6.0
- **chromeLauncher**: 1.2.3
- **vite**: 8.4.0
- **node**: v24.19.0
- **chrome**: Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) HeadlessChrome/159.0.0.0 Safari/537.36
- **os**: Linux 6.18.58.1-microsoft-standard-WSL2 (x64)
- **cpu**: 13th Gen Intel(R) Core(TM) i7-13700H × 20
- **memoryGb**: 8
- **server**: scripts/serve.mjs — estático com brotli/gzip e cache imutável em /assets, localhost
- **mocks**: ativos, cenário "default" (latência fixa de 120 ms)
- **runsPerTarget**: 3
