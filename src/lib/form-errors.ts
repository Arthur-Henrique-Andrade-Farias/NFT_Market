import type { FieldValues, Path, UseFormReturn } from 'react-hook-form'
import { errorMessage, toApiError } from './api-error'

/**
 * Aplica no formulário os erros por campo devolvidos pela API.
 * Retorna a mensagem geral quando o erro não pertence a nenhum campo conhecido.
 */
export function applyApiErrors<T extends FieldValues>(form: UseFormReturn<T>, error: unknown, known: Path<T>[]): string | null {
  const apiError = toApiError(error)
  let matched = false
  for (const [field, message] of Object.entries(apiError.fields)) {
    const path = known.find((candidate) => candidate === field || candidate.endsWith(`.${field}`))
    if (path) {
      form.setError(path, { message }, { shouldFocus: !matched })
      matched = true
    }
  }
  return matched ? null : errorMessage(error)
}

/** Só aceita caminhos internos como destino de retorno após o login. */
export function safeRedirect(target: string | undefined): string {
  return target && target.startsWith('/') && !target.startsWith('//') ? target : '/'
}
