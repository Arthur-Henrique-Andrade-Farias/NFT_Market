import { zodResolver } from '@hookform/resolvers/zod'
import { useState, type ReactNode } from 'react'
import { useForm } from 'react-hook-form'
import { z } from 'zod'
import { signIn, signUp } from '@/auth/session'
import { TextField } from '@/components/FormField'
import { Notice } from '@/components/states'
import { Button } from '@/components/ui/button'
import { loginInputSchema, signupInputSchema } from '@/contracts'
import { env } from '@/env'
import { applyApiErrors } from '@/lib/form-errors'
import { toast } from '@/lib/notify'

/**
 * Formulários de autenticação, usados tanto nas rotas (/login, /signup)
 * quanto no diálogo aberto pelo cabeçalho no desktop.
 */
interface FormProps {
  /** Chamado após autenticar com sucesso. */
  onDone: () => void
  /** Link ou botão para alternar entre entrar e criar conta. */
  switcher: ReactNode
}

export function LoginForm({ onDone, switcher, expired = false }: FormProps & { expired?: boolean }) {
  const [formError, setFormError] = useState<string | null>(null)
  const form = useForm({ resolver: zodResolver(loginInputSchema), defaultValues: { email: '', password: '' } })

  const onSubmit = form.handleSubmit(async (values) => {
    setFormError(null)
    try {
      await signIn(values)
      toast.success('Bem-vindo de volta!')
      onDone()
    } catch (error) {
      setFormError(applyApiErrors(form, error, ['email', 'password']))
    }
  })

  return (
    <>
      {expired ? (
        <Notice tone="warning" className="mb-4">
          Sua sessão expirou. Entre novamente para continuar de onde parou.
        </Notice>
      ) : null}
      <form onSubmit={onSubmit} noValidate className="grid gap-4">
        {formError ? <Notice tone="error">{formError}</Notice> : null}
        <TextField label="E-mail" type="email" autoComplete="email" error={form.formState.errors.email?.message} {...form.register('email')} />
        <TextField label="Senha" type="password" autoComplete="current-password" error={form.formState.errors.password?.message} {...form.register('password')} />
        <Button type="submit" size="lg" disabled={form.formState.isSubmitting}>
          {form.formState.isSubmitting ? 'Entrando…' : 'Entrar'}
        </Button>
      </form>
      <p className="mt-4 text-center text-sm text-muted-foreground">Ainda não tem conta? {switcher}</p>
      {env.enableMocks ? (
        <p className="mt-4 rounded-md border border-dashed p-3 text-xs text-muted-foreground">
          Demonstração — credenciais fictícias: <strong>ana@jungle.test</strong> / <strong>Senha@123</strong> ou{' '}
          <strong>bruno@jungle.test</strong> / <strong>Senha@456</strong>.
        </p>
      ) : null}
    </>
  )
}

const signupFormSchema = signupInputSchema
  .extend({ confirmPassword: z.string().min(1, 'Confirme a senha') })
  .refine((value) => value.password === value.confirmPassword, { path: ['confirmPassword'], message: 'As senhas não conferem' })

export function SignupForm({ onDone, switcher }: FormProps) {
  const [formError, setFormError] = useState<string | null>(null)
  const form = useForm({ resolver: zodResolver(signupFormSchema), defaultValues: { name: '', email: '', password: '', confirmPassword: '' } })

  const onSubmit = form.handleSubmit(async ({ confirmPassword: _confirm, ...values }) => {
    setFormError(null)
    try {
      await signUp(values)
      toast.success('Conta criada com sucesso!')
      onDone()
    } catch (error) {
      setFormError(applyApiErrors(form, error, ['name', 'email', 'password']))
    }
  })
  const errors = form.formState.errors

  return (
    <>
      <form onSubmit={onSubmit} noValidate className="grid gap-4">
        {formError ? <Notice tone="error">{formError}</Notice> : null}
        <TextField label="Nome completo" autoComplete="name" error={errors.name?.message} {...form.register('name')} />
        <TextField label="E-mail" type="email" autoComplete="email" error={errors.email?.message} {...form.register('email')} />
        <TextField label="Senha" type="password" autoComplete="new-password" hint="Mínimo de 8 caracteres, com letras e números." error={errors.password?.message} {...form.register('password')} />
        <TextField label="Confirmar senha" type="password" autoComplete="new-password" error={errors.confirmPassword?.message} {...form.register('confirmPassword')} />
        <Button type="submit" size="lg" disabled={form.formState.isSubmitting}>
          {form.formState.isSubmitting ? 'Criando conta…' : 'Criar conta'}
        </Button>
      </form>
      <p className="mt-4 text-center text-sm text-muted-foreground">Já tem conta? {switcher}</p>
    </>
  )
}
