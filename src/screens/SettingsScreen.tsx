import { Alert, ScrollView, StyleSheet, Text } from 'react-native';
import AppButton from '../components/AppButton';
import AppearanceControl from '../components/AppearanceControl';
import GlassCard from '../components/GlassCard';
import ScreenBackground from '../components/ScreenBackground';
import { useSession } from '../hooks/AuthProvider';
import { logOut } from '../services/auth';
import { useTheme } from '../theme/ThemeProvider';

export default function SettingsScreen() {
  const session = useSession();
  const { colors } = useTheme();

  if (session.status !== 'ready') return null;
  return (
    <ScreenBackground includeBottom={false}>
      <ScrollView contentContainerStyle={styles.content}>
        <Text style={[styles.title, { color: colors.text }]}>Settings</Text>
        <GlassCard>
          <Text style={[styles.heading, { color: colors.text }]}>Profile</Text>
          <Text style={{ color: colors.muted }}>Email</Text>
          <Text style={{ color: colors.text }}>{session.user.email ?? 'Not available'}</Text>
          <Text style={{ color: colors.muted }}>Role</Text>
          <Text style={{ color: colors.text }}>{session.role === 'worker' ? 'Worker' : 'Company'}</Text>
        </GlassCard>
        <GlassCard>
          <AppearanceControl />
        </GlassCard>
        <GlassCard>
          <Text style={[styles.heading, { color: colors.text }]}>Notifications</Text>
          <Text style={[styles.detail, { color: colors.muted }]}>
            In-app notifications are not available yet. Push notifications are not enabled.
          </Text>
        </GlassCard>
        <GlassCard>
          <Text style={[styles.heading, { color: colors.text }]}>About</Text>
          <Text style={[styles.detail, { color: colors.muted }]}>Brigade helps workers and companies manage shifts.</Text>
        </GlassCard>
        <AppButton title="Log out" variant="secondary" onPress={() => {
          logOut().catch((error: unknown) => {
            Alert.alert('Error', error instanceof Error ? error.message : 'Could not log out.');
          });
        }} />
      </ScrollView>
    </ScreenBackground>
  );
}

const styles = StyleSheet.create({
  content: { padding: 20, gap: 16, paddingBottom: 28 },
  title: { fontSize: 26, fontWeight: '700' },
  heading: { fontSize: 17, fontWeight: '700' },
  detail: { fontSize: 14, lineHeight: 21 },
});
