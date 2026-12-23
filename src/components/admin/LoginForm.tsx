"use client";
import { useActionState } from "react";
import { loginAction, type ActionState } from "@/app/admin/actions";
import { Field, Notice, SubmitButton, TextInput } from "./ui";

export default function LoginForm({ withEmail }: { withEmail: boolean }) {
  const [state, action] = useActionState<ActionState, FormData>(loginAction, { ok: false, message: "" });
  return (
    <form action={action} className="space-y-5">
      <Notice state={state} />
      {withEmail && <Field label="Email" htmlFor="email"><TextInput id="email" name="email" type="email" autoComplete="username" required /></Field>}
      <Field label="Password" htmlFor="password"><TextInput id="password" name="password" type="password" autoComplete="current-password" required /></Field>
      <SubmitButton>Sign in</SubmitButton>
    </form>
  );
}
