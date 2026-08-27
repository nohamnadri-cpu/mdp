export type MemberRole = 'organizer' | 'protected';

export type Profile = {
  id: string;
  fullName: string;
  notificationsEnabled: boolean;
  notificationHour: number;
  timezone: string;
};

export type Circle = {
  id: string;
  name: string;
  inviteCode: string;
  inviteExpiresAt: string;
  ownerId: string;
};

export type CircleMember = {
  id: string;
  fullName: string;
  role: MemberRole;
  joinedAt: string;
};

export type DailyPassword = {
  date: string;
  phrase: string;
};

export type AppSnapshot = {
  profile: Profile;
  membership: { role: MemberRole } | null;
  circle: Circle | null;
  members: CircleMember[];
  today: DailyPassword | null;
};

export type MainTab = 'today' | 'circle' | 'settings';
