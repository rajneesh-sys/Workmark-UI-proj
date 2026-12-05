import { z } from "zod";

export const loginSchema = z.object({
  email: z
    .string()
    .trim()
    .min(1, "Enter your email address.")
    .pipe(z.email("Enter a valid email address.")),
  password: z.string().min(1, "Enter your password."),
});

export type LoginFormValues = z.infer<typeof loginSchema>;

export const emailSchema = z.object({
  email: z
    .string()
    .trim()
    .min(1, "Enter your email address.")
    .pipe(z.email("Enter a valid email address.")),
});

export const accountPasswordSchema = z
  .string()
  .min(12, "Use at least 12 characters.")
  .max(72, "Use no more than 72 characters.")
  .refine(
    (password) => new TextEncoder().encode(password).length <= 72,
    "Use no more than 72 UTF-8 bytes.",
  );

export const activationSchema = z
  .object({
    password: accountPasswordSchema,
    confirmPassword: z.string().min(1, "Confirm your password."),
  })
  .refine((values) => values.password === values.confirmPassword, {
    path: ["confirmPassword"],
    message: "Passwords do not match.",
  });

export const resetPasswordSchema = z.object({
  newPassword: accountPasswordSchema,
});

export type EmailFormValues = z.infer<typeof emailSchema>;
export type ActivationFormValues = z.infer<typeof activationSchema>;
export type ResetPasswordFormValues = z.infer<typeof resetPasswordSchema>;
