"use client";

export function FieldError({ error }: { error?: string }) {
  if (!error) return null;
  return (
    <p role="alert" className="text-[11.5px] text-danger mt-1 font-medium leading-tight">
      {error}
    </p>
  );
}
