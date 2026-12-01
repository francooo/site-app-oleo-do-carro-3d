"use client";

import { ArrowRight, Mail } from "lucide-react";
import { Suspense, useActionState } from "react";

import { registerUser } from "@/lib/auth/actions";
import { NextInput, NextLink } from "@/components/auth/next-input";
import { FormError } from "@/components/ui/form-error";
import { PasswordField } from "@/components/ui/password-field";
import { SubmitButton } from "@/components/ui/submit-button";
import { TextField } from "@/components/ui/text-field";

export default function SignupPage() {
  const [state, formAction, pending] = useActionState(registerUser, undefined);

  return (
    <div className="flex flex-col gap-6">
      <h1 className="font-heading text-2xl font-bold tracking-tight">Criar conta</h1>

      <form action={formAction} className="flex flex-col gap-4">
        <Suspense fallback={null}>
          <NextInput />
        </Suspense>
        <TextField
          label="E-mail"
          name="email"
          type="email"
          icon={Mail}
          autoComplete="email"
          required
        />
        <PasswordField
          label="Senha"
          name="password"
          autoComplete="new-password"
          minLength={8}
          required
        />
        <label className="text-foreground-muted flex items-start gap-2 py-1 text-sm">
          <input
            name="acceptedTerms"
            type="checkbox"
            required
            className="accent-accent mt-0.5 h-5 w-5 shrink-0"
          />
          Li e aceito os Termos de Uso e a Política de Privacidade.
        </label>
        {state?.error ? <FormError>{state.error}</FormError> : null}
        <SubmitButton disabled={pending}>
          {pending ? (
            "Criando conta…"
          ) : (
            <>
              Criar conta
              <ArrowRight
                className="absolute right-5 h-5 w-5 transition-transform group-hover:translate-x-1"
                strokeWidth={2.4}
                aria-hidden="true"
              />
            </>
          )}
        </SubmitButton>
      </form>

      <p className="text-foreground-muted text-center text-sm">
        Já tem conta?{" "}
        <Suspense fallback={null}>
          <NextLink
            href="/login"
            className="text-accent-text font-medium underline-offset-4 hover:underline"
          >
            Entrar
          </NextLink>
        </Suspense>
      </p>
    </div>
  );
}
