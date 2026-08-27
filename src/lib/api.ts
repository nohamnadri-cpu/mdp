import type { AppSnapshot, MemberRole } from '../types/app';
import { requireSupabase } from './supabase';

type SnapshotPayload = {
  profile: {
    id: string;
    full_name: string;
    notifications_enabled: boolean;
    notification_hour: number;
    timezone: string;
  };
  membership: { role: MemberRole } | null;
  circle: {
    id: string;
    name: string;
    invite_code: string;
    invite_expires_at: string;
    owner_id: string;
  } | null;
  members: Array<{
    id: string;
    full_name: string;
    role: MemberRole;
    joined_at: string;
  }>;
  today: { secret_date: string; secret_phrase: string } | null;
};

function mapSnapshot(payload: SnapshotPayload): AppSnapshot {
  return {
    profile: {
      id: payload.profile.id,
      fullName: payload.profile.full_name,
      notificationsEnabled: payload.profile.notifications_enabled,
      notificationHour: payload.profile.notification_hour,
      timezone: payload.profile.timezone,
    },
    membership: payload.membership,
    circle: payload.circle
      ? {
          id: payload.circle.id,
          name: payload.circle.name,
          inviteCode: payload.circle.invite_code,
          inviteExpiresAt: payload.circle.invite_expires_at,
          ownerId: payload.circle.owner_id,
        }
      : null,
    members: payload.members.map((member) => ({
      id: member.id,
      fullName: member.full_name,
      role: member.role,
      joinedAt: member.joined_at,
    })),
    today: payload.today
      ? {
          date: payload.today.secret_date,
          phrase: payload.today.secret_phrase,
        }
      : null,
  };
}

export async function fetchSnapshot(): Promise<AppSnapshot> {
  const { data, error } = await requireSupabase().rpc('get_app_snapshot');

  if (error) throw error;
  if (!data) throw new Error('Impossible de charger votre cercle.');

  return mapSnapshot(data as SnapshotPayload);
}

export async function createCircle(name: string): Promise<void> {
  const { error } = await requireSupabase().rpc('create_circle', {
    p_name: name.trim(),
  });

  if (error) throw error;
}

export async function joinCircle(code: string, role: MemberRole): Promise<void> {
  const { error } = await requireSupabase().rpc('join_circle', {
    p_invite_code: code.replace(/\s/g, '').toUpperCase(),
    p_role: role,
  });

  if (error) throw error;
}

export async function updateFullName(fullName: string): Promise<void> {
  const client = requireSupabase();
  const { data: userData, error: userError } = await client.auth.getUser();
  if (userError) throw userError;
  if (!userData.user) throw new Error('Session expirée.');

  const { error } = await client
    .from('profiles')
    .update({ full_name: fullName.trim() })
    .eq('id', userData.user.id);

  if (error) throw error;
}

export async function updateNotificationPreference(enabled: boolean): Promise<void> {
  const client = requireSupabase();
  const { data: userData, error: userError } = await client.auth.getUser();
  if (userError) throw userError;
  if (!userData.user) throw new Error('Session expirée.');

  const { error } = await client
    .from('profiles')
    .update({ notifications_enabled: enabled })
    .eq('id', userData.user.id);

  if (error) throw error;
}

export async function savePushToken(token: string, platform: string): Promise<void> {
  const client = requireSupabase();
  const { data: userData, error: userError } = await client.auth.getUser();
  if (userError) throw userError;
  if (!userData.user) throw new Error('Session expirée.');

  const { error } = await client.from('push_tokens').upsert(
    {
      token,
      user_id: userData.user.id,
      platform,
      active: true,
      updated_at: new Date().toISOString(),
    },
    { onConflict: 'token' },
  );

  if (error) throw error;
}

export async function refreshInviteCode(): Promise<void> {
  const { error } = await requireSupabase().rpc('refresh_invite_code');
  if (error) throw error;
}
