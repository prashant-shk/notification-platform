import { z } from "zod";

export const notificationChannelSchema = z.enum(["email", "sms", "inapp"]);
export type NotificationChannel = z.infer<typeof notificationChannelSchema>;

export const createTemplateBodySchema = z.object({
  name: z.string().trim().min(1),
  type: z.enum(["promotional", "standard", "transactional"]),
  channel: notificationChannelSchema,
  content: z
    .string()
    .refine((value) => value.trim().length > 0, { message: "Content is required" }),
  variables: z.array(z.string()),
  version: z.number().int().min(1).max(2147483647),
});

export type CreateTemplateInterface = z.infer<typeof createTemplateBodySchema> & {
  client_id: string;
};

export interface Template_Record {
  template_id: string;
  client_id: string;
  name: string;
  type: string;
  channel: string;
  content: string;
  variables: string[];
  version: number;
  is_active: boolean;
  created_at: Date;
  updated_at: Date;
}
