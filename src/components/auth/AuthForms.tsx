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

// A biblioteca de ícones não traz logotipos de marcas, então desenhei os dois em SVG.
// São só ilustração: o botão continua desabilitado e o nome fica no texto.
function GoogleIcon() {
  return (
    <svg aria-hidden="true" viewBox="0 0 48 48" className="size-5 shrink-0">
      <path fill="#EA4335" d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z" />
      <path fill="#4285F4" d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z" />
      <path fill="#FBBC05" d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z" />
      <path fill="#34A853" d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z" />
    </svg>
  )
}

function FacebookIcon() {
  return (
    <svg aria-hidden="true" viewBox="0 0 24 24" className="size-5 shrink-0">
      <path fill="#4267B2" d="M9.5 21v-8H7v-3h2.5V7.8C9.5 5.4 11 4 13.2 4c1 0 1.9.1 2.2.1v2.6h-1.5c-1.2 0-1.4.6-1.4 1.4V10h2.9l-.4 3h-2.5v8z" />
    </svg>
  )
}

const SOCIAL_PROVIDERS = [
  { name: 'Google', Icon: GoogleIcon },
  { name: 'Facebook', Icon: FacebookIcon },
]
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
        {SOCIAL_PROVIDERS.map(({ name, Icon }) => (
          <button key={name} type="button" disabled title="Indisponível nesta demonstração" className="flex h-10 cursor-not-allowed items-center justify-center gap-3 rounded-[3px] border border-border text-xs font-bold text-muted-foreground">
            <Icon />
            Continuar com {name}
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
        {/* Recuperação de senha está fora do escopo: aparece como no layout, mas desabilitada. */}
        <button type="button" disabled title="Indisponível nesta demonstração" className="cursor-not-allowed justify-self-end text-sm text-highlight">
          Esqueceu a senha?
          <span className="sr-only"> (indisponível nesta demonstração)</span>
        </button>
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
