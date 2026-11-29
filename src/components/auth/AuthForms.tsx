import { zodResolver } from '@hookform/resolvers/zod'
import { useState, type ReactNode } from 'react'
import { useForm } from 'react-hook-form'
import { z } from 'zod'
import { signIn, signUp } from '@/auth/session'
import { PasswordField, TextField } from '@/components/FormField'
import { Notice } from '@/components/states'
import { Button } from '@/components/ui/button'
import { loginInputSchema, signupInputSchema } from '@/contracts'
import { env } from '@/env'
import { applyApiErrors } from '@/lib/form-errors'
import { toast } from '@/lib/notify'

/**
 * Formulários de autenticação, usados tanto nas rotas (/login, /signup)
 * quanto no diálogo aberto pelo cabeçalho no desktop. Seguem o layout:
 * campos com placeholder (rótulo só para leitores de tela), botão largo e
 * a área "Ou continue com".
 */
interface FormProps {
  /** Chamado após autenticar com sucesso. */
  onDone: () => void
  /** Conteúdo extra abaixo do formulário (ex.: link para alternar de tela). */
  footer?: ReactNode
  submitLabel?: string
}

const fieldClass = 'h-10 px-4'

/** Login social está fora do escopo: os botões aparecem como no layout, mas desabilitados. */
function SocialLogin() {
  return (
    <div className="mt-7">
      <p className="flex items-center gap-3 text-xs before:h-px before:flex-1 before:bg-border after:h-px after:flex-1 after:bg-border">Ou continue com</p>
      <div className="mt-4 grid gap-3">
        {['Google', 'Facebook'].map((provider) => (
          <button key={provider} type="button" disabled title="Indisponível nesta demonstração" className="h-10 cursor-not-allowed rounded-[3px] border border-border text-xs font-bold text-muted-foreground">
            Continuar com {provider}
            <span className="sr-only"> (indisponível nesta demonstração)</span>
          </button>
        ))}
      </div>
    </div>
  )
}

export function LoginForm({ onDone, footer, expired = false }: FormProps & { expired?: boolean }) {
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
      <form onSubmit={onSubmit} noValidate className="grid gap-3">
        {formError ? <Notice tone="error">{formError}</Notice> : null}
        <TextField label="E-mail" hideLabel placeholder="contato@email.com" type="email" autoComplete="email" className={fieldClass} error={form.formState.errors.email?.message} {...form.register('email')} />
        <PasswordField label="Senha" hideLabel placeholder="Senha" autoComplete="current-password" className={fieldClass} error={form.formState.errors.password?.message} {...form.register('password')} />
        <Button type="submit" className="mt-6 h-[45px] text-[15px]" disabled={form.formState.isSubmitting}>
          {form.formState.isSubmitting ? 'Entrando…' : 'Entrar'}
        </Button>
      </form>
      <SocialLogin />
      {footer}
      {env.enableMocks ? (
        <p className="mt-5 rounded-[3px] border border-dashed border-border p-3 text-xs leading-5 text-muted-foreground">
          Demonstração — credenciais fictícias: <strong>ana@jungle.test</strong> / <strong>Senha@123</strong> ou <strong>bruno@jungle.test</strong> / <strong>Senha@456</strong>.
        </p>
      ) : null}
    </>
  )
}

const signupFormSchema = signupInputSchema
  .extend({ confirmPassword: z.string().min(1, 'Confirme a senha') })
  .refine((value) => value.password === value.confirmPassword, { path: ['confirmPassword'], message: 'As senhas não conferem' })

export function SignupForm({ onDone, footer, submitLabel = 'Criar conta' }: FormProps) {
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
      <form onSubmit={onSubmit} noValidate className="grid gap-3">
        {formError ? <Notice tone="error">{formError}</Notice> : null}
        <TextField label="Nome de usuário" hideLabel placeholder="Nome de usuário" autoComplete="name" className={fieldClass} error={errors.name?.message} {...form.register('name')} />
        <TextField label="E-mail" hideLabel placeholder="Digite seu e-mail" type="email" autoComplete="email" className={fieldClass} error={errors.email?.message} {...form.register('email')} />
        <PasswordField label="Senha" hideLabel placeholder="Senha" autoComplete="new-password" hint="Mínimo de 8 caracteres, com letras e números." className={fieldClass} error={errors.password?.message} {...form.register('password')} />
        <PasswordField label="Confirmar senha" hideLabel placeholder="Confirmar senha" autoComplete="new-password" className={fieldClass} error={errors.confirmPassword?.message} {...form.register('confirmPassword')} />
        <Button type="submit" className="mt-6 h-[45px] text-[15px]" disabled={form.formState.isSubmitting}>
          {form.formState.isSubmitting ? 'Criando conta…' : submitLabel}
        </Button>
      </form>
      <SocialLogin />
      {footer}
    </>
  )
}
