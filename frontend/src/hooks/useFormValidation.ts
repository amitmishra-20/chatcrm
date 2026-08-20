"use client";

import { useState, useCallback } from "react";
import type { z, ZodType } from "zod";

type FieldErrors<T> = Partial<Record<keyof T, string>>;

export function useFormValidation<T extends Record<string, unknown>>(
  schema: ZodType<T>
) {
  const [errors, setErrors] = useState<FieldErrors<T>>({});

  const validate = useCallback(
    (data: T): boolean => {
      const result = schema.safeParse(data);
      if (result.success) {
        setErrors({});
        return true;
      }
      const fieldErrors: FieldErrors<T> = {};
      for (const issue of result.error.issues) {
        const path = issue.path[0] as keyof T | undefined;
        if (path && !fieldErrors[path]) {
          fieldErrors[path] = issue.message;
        }
      }
      setErrors(fieldErrors);
      return false;
    },
    [schema]
  );

  const validateField = useCallback(
    (name: keyof T, value: unknown) => {
      const result = schema.safeParse({ [name]: value } as Partial<T>);
      if (result.success) {
        setErrors((prev) => {
          const next = { ...prev };
          delete next[name];
          return next;
        });
      } else {
        const issue = result.error.issues.find(
          (issue) => issue.path[0] === name
        );
        if (issue) {
          setErrors((prev) => ({ ...prev, [name]: issue.message }));
        }
      }
    },
    [schema]
  );

  const clearErrors = useCallback(() => setErrors({}), []);

  const clearFieldError = useCallback((name: keyof T) => {
    setErrors((prev) => {
      const next = { ...prev };
      delete next[name];
      return next;
    });
  }, []);

  return { errors, validate, validateField, clearErrors, clearFieldError, setErrors };
}

export type { FieldErrors };

export function getFirstError<T>(errors: FieldErrors<T>): string | null {
  const keys = Object.keys(errors) as (keyof T)[];
  return keys.length > 0 ? (errors[keys[0]] as string) : null;
}
