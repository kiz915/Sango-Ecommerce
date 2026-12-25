"use client";

import { Backups } from "@/admin/backups";
import { publish, useApi } from "@/admin/client";
import { Field, Form, number, Title, Waiting } from "@/admin/ui";
import type { Shop } from "@/lib/types";

export default function SettingsPage() {
  const { data: s, error } = useApi<Shop & { paymentWindowMinutes: number }>("/settings");
  if (!s) return <Waiting error={error} />;
  return (
    <>
      <Title>Settings</Title>
      <Form
        onSave={async (v) => {
          await publish("/settings", "PUT", {
            ...v,
            whatsapp: v.whatsapp.replace(/\D/g, ""),
            deliveryFee: number(v.deliveryFee),
            freeDeliveryAbove: number(v.freeDeliveryAbove),
            deliveryDays: number(v.deliveryDays),
            gstPercent: number(v.gstPercent),
            paymentWindowMinutes: number(v.paymentWindowMinutes),
          });
        }}
      >
        <h2 className="text-2xl">Shop</h2>
        <div className="grid gap-5 sm:grid-cols-2">
          <Field label="Name" name="name" defaultValue={s.name ?? ""} />
          <Field label="Email" name="email" type="email" defaultValue={s.email ?? ""} help="Shown to customers. New orders are also sent here." />
          <Field label="Phone" name="phone" type="tel" defaultValue={s.phone ?? ""} />
          <Field label="WhatsApp number" name="whatsapp" type="tel" defaultValue={s.whatsapp ?? ""} help="With 91 in front" />
          <Field label="Address" name="address" defaultValue={s.address ?? ""} className="sm:col-span-2" />
          <Field label="Instagram link" name="instagram" type="url" defaultValue={s.instagram ?? ""} className="sm:col-span-2" />
        </div>
        <h2 className="mt-6 text-2xl">Delivery and payment</h2>
        <div className="grid gap-5 sm:grid-cols-2">
          <Field label="Delivery charge in rupees" name="deliveryFee" type="number" inputMode="numeric" min={0} defaultValue={s.deliveryFee} />
          <Field label="Free delivery from, in rupees" name="freeDeliveryAbove" type="number" inputMode="numeric" min={0} defaultValue={s.freeDeliveryAbove} />
          <Field label="Days to deliver" name="deliveryDays" type="number" inputMode="numeric" min={1} max={60} defaultValue={s.deliveryDays} />
          <Field
            label="Minutes to pay"
            name="paymentWindowMinutes"
            type="number"
            inputMode="numeric"
            min={16}
            max={40}
            defaultValue={s.paymentWindowMinutes}
            help="After this, an unpaid order is cancelled and its plants go back on sale"
          />
          <Field label="GST in percent" name="gstPercent" type="number" inputMode="numeric" min={0} max={28} defaultValue={s.gstPercent} help="Keep 0 until the shop is registered for GST" />
        </div>
      </Form>
      <Backups />
    </>
  );
}
