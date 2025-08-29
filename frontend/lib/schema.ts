import { z } from 'zod';

export const InviteBodySchema = z.object({
  orgId: z.string().uuid(),
  email: z.string().email().toLowerCase(),
});

export type InviteBody = z.infer<typeof InviteBody>;

export const ProfileSchema = z.object({
  email: z.string().email(),
  full_name: z.string().nullable(),
});

export const OrgWithMembersSchema = z.object({
  org: z.object({
    id: z.string().uuid(),
    name: z.string(),
    ownerId: z.string().uuid(),
  }),
  members: z.array(ProfileSchema),
});
