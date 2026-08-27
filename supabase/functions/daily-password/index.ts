import { createClient } from 'npm:@supabase/supabase-js@2.112.4';

type DueProfile = {
  id: string;
  notification_hour: number;
  timezone: string;
};

type PushToken = {
  token: string;
};

type ExpoTicket = {
  status: 'ok' | 'error';
  id?: string;
  message?: string;
  details?: { error?: string };
};

function getSecretKey(): string {
  const secretKeys = Deno.env.get('SUPABASE_SECRET_KEYS');
  if (secretKeys) {
    const parsed = JSON.parse(secretKeys) as Record<string, string>;
    if (parsed.default) return parsed.default;
  }

  const legacyKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY');
  if (legacyKey) return legacyKey;

  throw new Error('Supabase secret key is missing.');
}

function localClock(now: Date, timezone: string): { date: string; hour: number } | null {
  try {
    const parts = new Intl.DateTimeFormat('en-CA', {
      timeZone: timezone,
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      hourCycle: 'h23',
    }).formatToParts(now);
    const values = Object.fromEntries(parts.map((part) => [part.type, part.value]));
    return {
      date: `${values.year}-${values.month}-${values.day}`,
      hour: Number(values.hour),
    };
  } catch {
    return null;
  }
}

async function sendExpoNotification(token: string, accessToken?: string): Promise<ExpoTicket> {
  const response = await fetch('https://exp.host/--/api/v2/push/send', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      ...(accessToken ? { Authorization: `Bearer ${accessToken}` } : {}),
    },
    body: JSON.stringify({
      to: token,
      sound: 'default',
      channelId: 'mot-du-jour',
      title: 'Votre mot du jour est prêt',
      body: 'Ouvrez l’application avant tout appel important.',
      data: { screen: 'today' },
    }),
  });

  if (!response.ok) {
    throw new Error(`Expo Push responded with ${response.status}.`);
  }

  const payload = (await response.json()) as { data: ExpoTicket };
  return payload.data;
}

Deno.serve(async (request) => {
  const cronSecret = Deno.env.get('CRON_SECRET');
  const authorization = request.headers.get('authorization');

  if (!cronSecret || authorization !== `Bearer ${cronSecret}`) {
    return new Response(JSON.stringify({ error: 'Unauthorized' }), {
      status: 401,
      headers: { 'Content-Type': 'application/json' },
    });
  }

  const supabaseUrl = Deno.env.get('SUPABASE_URL');
  if (!supabaseUrl) {
    return new Response(JSON.stringify({ error: 'SUPABASE_URL is missing.' }), { status: 500 });
  }

  const client = createClient(supabaseUrl, getSecretKey(), {
    auth: { persistSession: false, autoRefreshToken: false },
  });
  const now = new Date();
  const expoAccessToken = Deno.env.get('EXPO_ACCESS_TOKEN') ?? undefined;

  const { data: profiles, error: profilesError } = await client
    .from('profiles')
    .select('id, notification_hour, timezone')
    .eq('notifications_enabled', true);

  if (profilesError) throw profilesError;

  let sent = 0;
  let skipped = 0;
  const errors: string[] = [];

  for (const profile of (profiles ?? []) as DueProfile[]) {
    const clock = localClock(now, profile.timezone);
    if (!clock || clock.hour !== profile.notification_hour) {
      skipped += 1;
      continue;
    }

    const { data: membership, error: membershipError } = await client
      .from('circle_members')
      .select('circle_id')
      .eq('user_id', profile.id)
      .maybeSingle();

    if (membershipError) {
      errors.push(`membership:${profile.id}`);
      continue;
    }
    if (!membership) {
      skipped += 1;
      continue;
    }

    const { error: passwordError } = await client.rpc('ensure_daily_password_for_service', {
      p_circle_id: membership.circle_id,
      p_secret_date: clock.date,
    });

    if (passwordError) {
      errors.push(`password:${profile.id}`);
      continue;
    }

    const { data: tokens, error: tokensError } = await client
      .from('push_tokens')
      .select('token')
      .eq('user_id', profile.id)
      .eq('active', true);

    if (tokensError) {
      errors.push(`tokens:${profile.id}`);
      continue;
    }

    for (const { token } of (tokens ?? []) as PushToken[]) {
      const { data: priorDelivery } = await client
        .from('notification_deliveries')
        .select('token')
        .eq('token', token)
        .eq('secret_date', clock.date)
        .maybeSingle();

      if (priorDelivery) {
        skipped += 1;
        continue;
      }

      try {
        const ticket = await sendExpoNotification(token, expoAccessToken);

        if (ticket.status === 'ok') {
          await client.from('notification_deliveries').insert({
            token,
            secret_date: clock.date,
            expo_ticket_id: ticket.id ?? null,
          });
          sent += 1;
        } else if (ticket.details?.error === 'DeviceNotRegistered') {
          await client.from('push_tokens').update({ active: false }).eq('token', token);
          errors.push(`unregistered:${profile.id}`);
        } else {
          errors.push(`expo:${profile.id}:${ticket.message ?? 'unknown'}`);
        }
      } catch (error) {
        console.error('Push delivery failed', { profileId: profile.id, error });
        errors.push(`delivery:${profile.id}`);
      }
    }
  }

  return new Response(JSON.stringify({ sent, skipped, errors }), {
    status: errors.length > 0 && sent === 0 ? 500 : 200,
    headers: { 'Content-Type': 'application/json' },
  });
});
