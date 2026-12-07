"use client";

import { useEffect, useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { motion } from "framer-motion";
import { CheckCircle2 } from "lucide-react";

import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { bookingSchema, type BookingFormValues } from "@/lib/schemas";
import { allServiceNames, budgetRanges } from "@/data/services";
import { Turnstile } from "@/components/shared/turnstile";

const TURNSTILE_SITE_KEY = process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY;

export function BookingForm() {
  const [submitted, setSubmitted] = useState(false);
  const [serverError, setServerError] = useState<string | null>(null);
  const [presetService, setPresetService] = useState("");
  const [turnstileToken, setTurnstileToken] = useState<string | null>(null);
  // Bumped after each failed send to load a fresh challenge (tokens are single-use).
  const [turnstileKey, setTurnstileKey] = useState(0);

  const {
    register,
    handleSubmit,
    setValue,
    watch,
    formState: { errors, isSubmitting },
  } = useForm<BookingFormValues>({
    resolver: zodResolver(bookingSchema),
    defaultValues: { type: "booking", serviceInterest: "" },
  });

  // Links like /services?service=Consultation#book (from the Tools page)
  // arrive with that service already picked.
  useEffect(() => {
    const wanted = new URLSearchParams(window.location.search).get("service");
    const match = wanted && allServiceNames.find((n) => n.toLowerCase() === wanted.toLowerCase());
    if (match) {
      setPresetService(match);
      setValue("serviceInterest", match, { shouldDirty: true });
    }
  }, [setValue]);

  const serviceInterest = watch("serviceInterest") || presetService;
  const budgetRange = watch("budgetRange");

  function resetTurnstile() {
    setTurnstileToken(null);
    setTurnstileKey((k) => k + 1);
  }

  async function onSubmit(values: BookingFormValues) {
    setServerError(null);
    if (TURNSTILE_SITE_KEY && !turnstileToken) {
      setServerError("Please complete the verification check above the button.");
      return;
    }
    try {
      const res = await fetch("/api/contact", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ...values, turnstileToken }),
      });
      if (res.status === 403) {
        setServerError("Verification failed. Please complete the check again and resubmit.");
        resetTurnstile();
        return;
      }
      if (!res.ok) throw new Error("Request failed");
      setSubmitted(true);
    } catch {
      setServerError("Something went wrong. Please try again or email us directly.");
      resetTurnstile();
    }
  }

  if (submitted) {
    return (
      <Card className="mx-auto max-w-xl p-10 text-center">
        <CheckCircle2 className="mx-auto h-10 w-10 text-drip-500" />
        <h3 className="mt-4 font-display text-2xl text-white">Inquiry Sent</h3>
        <p className="mt-2 text-sm text-text-secondary">
          Thanks for reaching out — we&apos;ll get back to you shortly.
        </p>
      </Card>
    );
  }

  return (
    <motion.div
      initial={{ opacity: 0, y: 24 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, margin: "-80px" }}
      transition={{ duration: 0.6 }}
    >
      <Card className="mx-auto max-w-2xl p-8 sm:p-10">
        <h3 className="font-display text-2xl text-white">Booking / Inquiry Form</h3>
        <p className="mt-1 text-sm text-text-secondary">
          Tell us what you need — we&apos;ll follow up within 1–2 business days.
        </p>

        <form onSubmit={handleSubmit(onSubmit)} className="mt-6 space-y-5">
          <input type="hidden" value="booking" {...register("type")} />

          <div className="grid gap-5 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label htmlFor="fullName">Full Name</Label>
              <Input id="fullName" {...register("fullName")} />
              {errors.fullName && <p className="text-xs text-red-400">{errors.fullName.message}</p>}
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="email">Email</Label>
              <Input id="email" type="email" {...register("email")} />
              {errors.email && <p className="text-xs text-red-400">{errors.email.message}</p>}
            </div>
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="phone">Phone</Label>
            <Input id="phone" type="tel" {...register("phone")} />
            {errors.phone && <p className="text-xs text-red-400">{errors.phone.message}</p>}
          </div>

          <div className="grid gap-5 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label>Service Interested In</Label>
              <Select
                value={serviceInterest ?? ""}
                onValueChange={(v) => {
                  // Radix's hidden native <select> can report "" right after a
                  // programmatic preset (before its options exist); ignore that.
                  if (!v) return;
                  setPresetService(v);
                  setValue("serviceInterest", v, { shouldValidate: true });
                }}
              >
                <SelectTrigger>
                  <SelectValue placeholder="Select a service" />
                </SelectTrigger>
                <SelectContent>
                  {allServiceNames.map((name) => (
                    <SelectItem key={name} value={name}>
                      {name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              {errors.serviceInterest && (
                <p className="text-xs text-red-400">{errors.serviceInterest.message}</p>
              )}
            </div>

            <div className="space-y-1.5">
              <Label>Budget Range</Label>
              <Select
                value={budgetRange ?? ""}
                onValueChange={(v) => v && setValue("budgetRange", v, { shouldValidate: true })}
              >
                <SelectTrigger>
                  <SelectValue placeholder="Select a range" />
                </SelectTrigger>
                <SelectContent>
                  {budgetRanges.map((range) => (
                    <SelectItem key={range} value={range}>
                      {range}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              {errors.budgetRange && <p className="text-xs text-red-400">{errors.budgetRange.message}</p>}
            </div>
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="message">Message / Details</Label>
            <Textarea id="message" {...register("message")} />
            {errors.message && <p className="text-xs text-red-400">{errors.message.message}</p>}
          </div>

          {TURNSTILE_SITE_KEY && (
            <Turnstile key={turnstileKey} siteKey={TURNSTILE_SITE_KEY} onToken={setTurnstileToken} />
          )}

          {serverError && <p className="text-sm text-red-400">{serverError}</p>}

          <Button type="submit" size="lg" className="w-full" disabled={isSubmitting}>
            {isSubmitting ? "Sending..." : "Submit Inquiry"}
          </Button>
        </form>
      </Card>
    </motion.div>
  );
}
