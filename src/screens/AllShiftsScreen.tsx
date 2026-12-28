import { router } from 'expo-router';
import { StyleSheet, Text, View } from 'react-native';
import AppButton from '../components/AppButton';
import ScreenBackground from '../components/ScreenBackground';
import { useSession } from '../hooks/AuthProvider';
import { useTheme } from '../theme/ThemeProvider';
import { dateKey } from '../utils/calendar';
import ShiftBoard from './ShiftBoard';

export default function AllShiftsScreen() {
  const session = useSession();
  const { colors } = useTheme();
  if (session.status !== 'ready') return null;
  return (
    <ScreenBackground includeBottom={false}>
      <View style={styles.board}>
        <AppButton title="Back to calendar" variant="secondary"
          onPress={() => router.navigate('/(tabs)/calendar')} />
        <Text accessibilityRole="header" style={[styles.title, { color: colors.text }]}>All shifts</Text>
        {session.role === 'company' && (
          <AppButton title="Add shift" onPress={() => router.push({
            pathname: '/(tabs)/add-shift', params: { date: dateKey(new Date()) },
          })} />
        )}
        <ShiftBoard user={session.user} role={session.role} />
      </View>
    </ScreenBackground>
  );
}

const styles = StyleSheet.create({
  board: { flex: 1, paddingHorizontal: 20, paddingTop: 16, gap: 14 },
  title: { fontSize: 24, fontWeight: '700' },
});
