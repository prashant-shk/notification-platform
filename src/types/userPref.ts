import { z } from "zod";

export const userPreferencesSchema = z.object({
  email: z.boolean(),
  sms: z.boolean(),
  inapp: z.boolean(),
});

export const userPrefSchema = z.object({
  user_id: z.string().min(1),
  preferences: userPreferencesSchema,
});

export type UserPreferences = z.infer<typeof userPreferencesSchema>;
export type UserPref = z.infer<typeof userPrefSchema>;
