import { useRouter } from 'expo-router';
import { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { Avatar, ConfirmDialog, GameButton, XPBar } from '../../src/components';
import { AVATAR_OPTIONS, levelForXp, levelTitleForLevel, useAuth } from '../../src/services/auth';
import { useTheme } from '../../src/theme';

/**
 * Profile (Stage 1, Step 3) — real Supabase profile when signed in.
 * Level/XP use the shared formula (level 1 = 0–99 XP, cumulative
 * 100·L·(L+1)/2 XP to complete level L); titles: Beginner 1, Explorer 5,
 * Expert 10, Master 20, Legend 50, God 100. Stats come from the
 * profiles row, never from local mock data. Daily reward is claimed
 * through the grant-daily-reward Edge Function (server-side, atomic
 * via grant_daily_reward_tx). Delete account goes through the
 * delete-account Edge Function — it is not a local clear.
 */
export default function ProfileScreen() {
  const { theme, toggleTheme, mode } = useTheme();
  const router = useRouter();
  const auth = useAuth();
  const { profile, user } = auth;

  const [editing, setEditing] = useState(false);
  const [displayName, setDisplayName] = useState('');
  const [bio, setBio] = useState('');
  const [avatar, setAvatar] = useState<string>(AVATAR_OPTIONS[0] ?? '😂');
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [showLogout, setShowLogout] = useState(false);
  const [showDelete, setShowDelete] = useState(false);

  const startEditing = () => {
    setDisplayName(profile?.displayName ?? '');
    setBio(profile?.bio ?? '');
    setAvatar(profile?.avatarEmoji ?? (AVATAR_OPTIONS[0] ?? '😂'));
    setEditing(true);
  };

  const saveEdits = async () => {
    setError(null);
    setBusy(true);
    try {
      await auth.updateProfile({ displayName, avatarEmoji: avatar, bio });
      setEditing(false);
      setMessage('Profile saved.');
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Could not save profile.');
    } finally {
      setBusy(false);
    }
  };

  const claimReward = async () => {
    setError(null);
    setMessage(null);
    setBusy(true);
    try {
      const result = await auth.claimDailyReward();
      setMessage(
        result.alreadyClaimed
          ? `Already claimed today — ${result.streak}-day streak. Come back tomorrow.`
          : `Daily reward claimed: +${result.coins} coins. ${result.streak}-day streak!`,
      );
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Could not claim the daily reward.');
    } finally {
      setBusy(false);
    }
  };

  const doLogout = async () => {
    setShowLogout(false);
    await auth.signOut();
    router.replace('/auth');
  };

  const doDelete = async () => {
    setShowDelete(false);
    setError(null);
    setBusy(true);
    try {
      await auth.deleteAccount();
      router.replace('/auth');
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Could not delete the account.');
    } finally {
      setBusy(false);
    }
  };

  if (!auth.backendConfigured) {
    return (
      <ScrollView style={[styles.container, { backgroundColor: theme.colors.background }]} contentContainerStyle={styles.content}>
        <Text style={[styles.title, { color: theme.colors.text }]}>Profile</Text>
        <Text style={[styles.note, { color: theme.colors.muted }]}>
          Backend not configured yet — set EXPO_PUBLIC_SUPABASE_URL and EXPO_PUBLIC_SUPABASE_ANON_KEY in .env to enable sign-in and
          synced stats.
        </Text>
      </ScrollView>
    );
  }

  if (!user) {
    return (
      <ScrollView style={[styles.container, { backgroundColor: theme.colors.background }]} contentContainerStyle={styles.content}>
        <Text style={[styles.title, { color: theme.colors.text }]}>Profile</Text>
        <Text style={[styles.note, { color: theme.colors.muted }]}>Sign in to sync your level, coins, streak and stats.</Text>
        <GameButton label="Sign in" onPress={() => router.replace('/auth')} />
      </ScrollView>
    );
  }

  const xp = profile?.xp ?? 0;
  const level = levelForXp(xp);
  const levelTitle = levelTitleForLevel(level);
  const stats: { label: string; value: string }[] = [
    { label: 'Games played', value: String(profile?.gamesPlayed ?? 0) },
    { label: 'Correct', value: `${Math.round(profile?.correctPct ?? 0)}%` },
    { label: 'Best score', value: String(profile?.bestScore ?? 0) },
    { label: 'Coins', value: String(profile?.coins ?? 0) },
    { label: 'Current streak', value: `${profile?.currentStreak ?? 0} days` },
    { label: 'Longest streak', value: `${profile?.longestStreak ?? 0} days` },
  ];
  const inputStyle = { backgroundColor: theme.colors.surface, borderColor: theme.colors.border, color: theme.colors.text };

  return (
    <ScrollView style={[styles.container, { backgroundColor: theme.colors.background }]} contentContainerStyle={styles.content}>
      <Text style={[styles.title, { color: theme.colors.text }]}>Profile</Text>

      <View style={[styles.card, { backgroundColor: theme.colors.card, borderColor: theme.colors.border }]}>
        <Avatar name={profile?.displayName ?? profile?.username ?? 'M'} size={64} emoji={profile?.avatarEmoji ?? undefined} />
        <Text style={[styles.name, { color: theme.colors.text }]}>{profile?.displayName ?? profile?.username ?? 'Player'}</Text>
        <Text style={[styles.username, { color: theme.colors.muted }]}>{profile?.username ? `@${profile.username}` : 'No username yet'}</Text>
        <Text style={[styles.level, { color: theme.colors.primary }]}>
          Level {level} · {levelTitle}
        </Text>
        <View style={styles.xp}>
          <XPBar level={level} xp={xp} />
        </View>
        {profile?.bio ? <Text style={[styles.bio, { color: theme.colors.muted }]}>{profile.bio}</Text> : null}
        {profile?.isVip ? <Text style={[styles.vip, { color: theme.colors.amber }]}>★ VIP</Text> : null}
      </View>

      {!profile?.username ? (
        <View style={styles.section}>
          <GameButton label="Pick a username" onPress={() => router.push('/setup-profile')} />
        </View>
      ) : null}

      <View style={styles.section}>
        <GameButton label={busy ? 'Please wait…' : 'Claim daily reward'} onPress={claimReward} disabled={busy} />
        {message ? <Text style={[styles.message, { color: theme.colors.success }]}>{message}</Text> : null}
        {error ? <Text style={[styles.message, { color: theme.colors.danger }]}>{error}</Text> : null}
      </View>

      <Text style={[styles.sectionTitle, { color: theme.colors.text }]}>Stats</Text>
      <View style={styles.stats}>
        {stats.map((s) => (
          <View key={s.label} style={[styles.stat, { backgroundColor: theme.colors.surface }]}>
            <Text style={[styles.statValue, { color: theme.colors.text }]}>{s.value}</Text>
            <Text style={[styles.statLabel, { color: theme.colors.muted }]}>{s.label}</Text>
          </View>
        ))}
      </View>

      <Text style={[styles.sectionTitle, { color: theme.colors.text }]}>Edit profile</Text>
      {editing ? (
        <View style={[styles.card, { backgroundColor: theme.colors.card, borderColor: theme.colors.border }]}>
          <View style={styles.avatars}>
            {AVATAR_OPTIONS.map((emoji) => (
              <Pressable
                key={emoji}
                onPress={() => setAvatar(emoji)}
                style={[styles.avatarPick, { borderColor: avatar === emoji ? theme.colors.primary : theme.colors.border }]}>
                <Avatar name={displayName || 'M'} size={40} emoji={emoji} />
              </Pressable>
            ))}
          </View>
          <TextInput style={[styles.input, inputStyle]} placeholder="Display name" placeholderTextColor={theme.colors.muted} value={displayName} onChangeText={setDisplayName} />
          <TextInput style={[styles.input, inputStyle]} placeholder="Bio" placeholderTextColor={theme.colors.muted} value={bio} onChangeText={setBio} />
          <GameButton label={busy ? 'Saving…' : 'Save'} onPress={saveEdits} disabled={busy} />
          <Pressable onPress={() => setEditing(false)} style={styles.cancel}>
            <Text style={{ color: theme.colors.muted }}>Cancel</Text>
          </Pressable>
        </View>
      ) : (
        <GameButton label="Edit profile" variant="secondary" onPress={startEditing} />
      )}

      <Text style={[styles.sectionTitle, { color: theme.colors.text }]}>Settings</Text>
      <View style={[styles.card, { backgroundColor: theme.colors.card, borderColor: theme.colors.border }]}>
        <Text style={[styles.setting, { color: theme.colors.text }]} onPress={toggleTheme}>
          Theme: {mode === 'light' ? 'Light' : 'Dark'} — tap to switch
        </Text>
        <Text style={[styles.setting, { color: theme.colors.muted }]}>Language: English (more languages in Stage 2)</Text>
        <Text style={[styles.setting, { color: theme.colors.muted }]}>Email: {user.email ?? '—'}</Text>
        <Text style={[styles.setting, { color: theme.colors.muted }]}>
          Privacy: your profile is public on leaderboards; your email is never shown to other players.
        </Text>
      </View>

      <View style={styles.section}>
        <GameButton label="Log out" variant="secondary" onPress={() => setShowLogout(true)} />
      </View>
      <Pressable onPress={() => setShowDelete(true)} style={styles.delete}>
        <Text style={{ color: theme.colors.danger, fontWeight: '700' }}>Delete my account</Text>
      </Pressable>
      <Text style={[styles.note, { color: theme.colors.muted }]}>
        Deleting your account permanently removes your profile, stats and coins from the server. This cannot be undone.
      </Text>

      <ConfirmDialog
        visible={showLogout}
        title="Log out?"
        message="You will need to sign in again to sync your progress."
        confirmLabel="Log out"
        onConfirm={doLogout}
        onCancel={() => setShowLogout(false)}
      />
      <ConfirmDialog
        visible={showDelete}
        title="Delete your account?"
        message="This permanently deletes your profile, stats and coins from the server. This cannot be undone."
        confirmLabel="Delete account"
        onConfirm={doDelete}
        onCancel={() => setShowDelete(false)}
      />
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  avatarPick: { borderRadius: 999, borderWidth: 2, padding: 2 },
  avatars: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, justifyContent: 'center', marginBottom: 12 },
  bio: { fontSize: 14, lineHeight: 20, marginTop: 8, textAlign: 'center' },
  cancel: { alignSelf: 'center', marginTop: 12, padding: 8 },
  card: { alignItems: 'center', borderRadius: 16, borderWidth: 1, gap: 6, marginTop: 16, padding: 20 },
  container: { flex: 1 },
  content: { padding: 16, paddingBottom: 32 },
  delete: { alignSelf: 'center', marginTop: 8, padding: 10 },
  input: { alignSelf: 'stretch', borderRadius: 12, borderWidth: 1, fontSize: 16, marginBottom: 12, paddingHorizontal: 14, paddingVertical: 12 },
  level: { fontSize: 15, fontWeight: '800' },
  message: { fontSize: 14, lineHeight: 20, marginTop: 10, textAlign: 'center' },
  name: { fontSize: 20, fontWeight: '900' },
  note: { fontSize: 13, lineHeight: 19, marginTop: 12 },
  section: { marginTop: 16 },
  sectionTitle: { fontSize: 18, fontWeight: '800', marginTop: 20 },
  setting: { fontSize: 15, paddingVertical: 6, textAlign: 'center' },
  stat: { alignItems: 'center', borderRadius: 14, flex: 1, minWidth: '45%', padding: 14 },
  statLabel: { fontSize: 12, marginTop: 2 },
  statValue: { fontSize: 22, fontWeight: '900' },
  stats: { flexDirection: 'row', flexWrap: 'wrap', gap: 10, marginTop: 10 },
  title: { fontSize: 26, fontWeight: '900' },
  username: { fontSize: 14 },
  vip: { fontSize: 14, fontWeight: '800', marginTop: 4 },
  xp: { alignSelf: 'stretch', marginTop: 10 },
});
